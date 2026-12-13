import { unidadesMonetarias } from './monetario.js';
import { idLancamento } from './offline.js?rev=2';

export function financeError(reason) {
  return Object.assign(new Error(reason), { reason });
}

export function financeRetry(error, failures, now = Date.now(), random = Math.random()) {
  const paused = error.reason === 'remote-commands-paused';
  const quota = error.code === 'resource-exhausted' && !error.reason || error.reason === 'finance-quota-retryable';
  const temporary = paused || quota || error.reason === 'finance-retryable' ||
    ['unavailable', 'deadline-exceeded', 'aborted', 'internal'].includes(error.code);
  const permanent = error.reason || ['invalid-argument', 'permission-denied', 'failed-precondition', 'not-found',
    'already-exists', 'out-of-range', 'resource-exhausted', 'unimplemented', 'data-loss'].includes(error.code);
  if (!temporary && permanent) return null;
  const floor = paused ? 30_000 : quota ? 15_000 : 5_000;
  const backoff = Math.min(600_000, floor * 3 ** Math.min(failures, 6));
  const delay = Math.max(backoff * (1 + random / 2), Math.min(3_600_000, error.retryAfterMs || 0));
  return { failures: Math.min(failures + 1, 7), paused, nextAt: now + Math.ceil(delay) };
}

function participantId(directory, name) {
  const match = directory.find(person => person.name === name);
  if (!match) throw financeError('finance-participant-changed');
  return match.id;
}

function inputFor(entry, {base, factor}, directory) {
  const type = entry.tipo === 'pagamento' ? 'settlement' : 'expense';
  const displayRate = entry.taxaCambio * factor;
  // O campo legado guarda a taxa na referência. A ida e volta pode deslocar 1 em um ULP.
  const exchangeRate = entry.moeda === base && Math.abs(displayRate - 1) <= Number.EPSILON ? 1 : displayRate;
  const common = {
    type, date: entry.data, currency: entry.moeda,
    amountMinor: unidadesMonetarias(entry.valor), exchangeRate
  };
  const resolve = name => participantId(directory, name);
  if (type === 'settlement') return { ...common, fromId: resolve(entry.de), toId: resolve(entry.para), note: entry.obs ?? '' };
  const mode = entry.modoDivisao === 'cotas' ? 'shares' : entry.modoDivisao === 'exato' ? 'exact' : 'equal';
  const weights = entry.cotas ?? {};
  const parts = mode === 'shares' ? Object.keys(weights) : entry.participantes ?? Object.keys(entry.divisao ?? {});
  const shares = parts.map(name => {
    const participantId = resolve(name);
    if (mode === 'shares') return { participantId, weight: weights[name] };
    if (mode === 'exact') return { participantId, units: unidadesMonetarias((entry.divisao?.[name] ?? 0) * factor) };
    return { participantId };
  });
  return { ...common, payerId: entry.pagadorNaoIdentificado ? null : resolve(entry.pagador),
    description: entry.descricao, category: entry.categoria || 'Geral',
    division: { mode, parts: mode === 'exact' ? shares.filter(part => part.units > 0) : shares } };
}

export function commandForFinance(op, context, directory, previous) {
  const body = { groupId: op.grupo, entryId: idLancamento(op), operationId: op.id };
  if (op.restaurar) {
    if (!previous?.undo || (op.undoId && previous.operationId !== op.undoId)) throw financeError('finance-undo-unavailable');
    return { ...body, operation: 'undo', undoId: previous.undo.undoId, snapshot: previous.undo.snapshot,
      expectedRevision: previous.revision };
  }
  if (!op.depois) return { ...body, operation: 'delete', expectedRevision: previous?.revision };
  const entry = inputFor(op.depois, context, directory);
  if (op.antes && op.depois.valor === op.antes.valor) entry.keepHistoricalAmount = true;
  if (op.antes?.modoDivisao === 'exato' && op.depois.modoDivisao === 'exato' &&
      ['valor', 'valorBRL', 'moeda', 'taxaCambio', 'divisao', 'participantes'].every(key =>
        JSON.stringify(op.antes[key]) === JSON.stringify(op.depois[key]))) entry.keepHistoricalDivision = true;
  return {
    ...body, expectedCurrency: context, operation: op.antes ? 'edit' : 'create',
    ...(op.antes ? { expectedRevision: previous?.revision } : {}),
    entry
  };
}
