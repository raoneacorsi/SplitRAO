const deletedReasons = new Set(['finance-entry-deleted', 'finance-entry-not-found']);
const accessReasons = new Set(['finance-access-lost', 'permission-denied', 'unauthenticated',
  'email-verification-required', 'account-deletion-pending']);

function reasonOf(operation) {
  const failure = operation.failure ?? operation.blocked ?? operation.bloqueio;
  return operation.reason ?? (typeof failure === 'string' ? failure : failure?.reason ?? failure?.code);
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, className, action) {
  const node = element('button', text, className);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function nameOf(operation, t) {
  const entry = operation.depois ?? operation.antes;
  return entry?.descricao || entry?.obs || t('financePendingEntry');
}

function fields(entry) {
  if (!entry) return {};
  const result = {};
  for (const key of ['descricao', 'obs', 'data', 'valor', 'moeda', 'valorBRL', 'taxaCambio',
    'categoria', 'pagador', 'de', 'para', 'modoDivisao', 'participantes', 'divisao', 'cotas']) {
    if (entry[key] !== undefined && entry[key] !== null && entry[key] !== '') result[key] = entry[key];
  }
  if (Array.isArray(result.participantes)) result.participantes = [...result.participantes].sort();
  result.de ??= entry.from ?? entry.quemPagou ?? entry.origem;
  result.para ??= entry.to ?? entry.quemRecebeu ?? entry.recebedor ?? entry.destino;
  return result;
}

function comparable(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return JSON.stringify(Object.keys(value).sort().map(key => [key, value[key]]));
  }
  return JSON.stringify(value);
}

const labels = {
  descricao: 'financeFieldDescription', obs: 'financeFieldNote', data: 'financeFieldDate',
  valor: 'financeFieldAmount', moeda: 'financeFieldCurrency', valorBRL: 'financeFieldReference',
  taxaCambio: 'financeFieldRate', categoria: 'financeFieldCategory', pagador: 'financeFieldPayer',
  de: 'financeFieldFrom', para: 'financeFieldTo', modoDivisao: 'financeFieldMode',
  participantes: 'financeFieldPeople', divisao: 'financeFieldParts', cotas: 'financeFieldShares'
};

function shownValue(key, value, entry, operation, t, money) {
  if (value === undefined) return '—';
  const reference = operation.moedaReferencia || 'BRL';
  if (key === 'valor' || key === 'valorBRL') return money(value, key === 'valor' ? entry.moeda : reference);
  if (key === 'modoDivisao') return t({ igual: 'financeModeEqual', exato: 'financeModeExact', cotas: 'financeModeShares' }[value] ?? value);
  if (Array.isArray(value)) return value.join(', ');
  if (value && typeof value === 'object') {
    return Object.entries(value).map(([name, amount]) => `${name}: ${key === 'divisao' ? money(amount, reference) : amount}`).join('\n');
  }
  return String(value);
}

function appendDifferences(body, operation, current, t, money) {
  const groupEntry = current?.entry ?? null;
  const pendingEntry = operation.depois;
  const remote = fields(groupEntry);
  const pending = fields(pendingEntry);
  const keys = Object.keys(labels).filter(key => comparable(remote[key]) !== comparable(pending[key]));
  const comparison = element('div', undefined, 'finance-conflict-versions');
  const versions = [
    ['financeGroupVersion', groupEntry, remote, 'financeNoCurrentEntry'],
    ['financePendingVersion', pendingEntry, pending, 'financePendingDelete']
  ];
  for (const [title, entry, values, empty] of versions) {
    const section = element('section', undefined, 'finance-conflict-version');
    section.append(element('h3', t(title)));
    if (!entry) section.append(element('p', t(empty)));
    else if (!keys.length) section.append(element('p', t('financeNoDifferences')));
    else {
      const list = element('dl');
      for (const key of keys) {
        list.append(element('dt', t(labels[key])), element('dd', shownValue(key, values[key], entry, operation, t, money)));
      }
      section.append(list);
    }
    comparison.append(section);
  }
  body.append(comparison);
}

export function revisarConflitosFinanceiros({ operations, t, formatMoney, loadCurrent, confirmDiscard }) {
  if (!operations.length) return Promise.resolve(null);
  return new Promise(resolve => {
    const dialog = element('dialog', undefined, 'aviso-v364 finance-conflict');
    const title = element('h2', t('financeReviewConflict'));
    title.id = 'finance-conflict-title';
    dialog.setAttribute('aria-labelledby', title.id);
    const body = element('div', undefined, 'finance-conflict-body');
    const footer = element('div', undefined, 'finance-conflict-actions');
    let result = null;
    let generation = 0;
    const finish = value => { result = value; dialog.close(); };
    const later = button(t('financeResolveLater'), 'btn-secondary', () => finish(null));
    later.autofocus = true;
    footer.append(later);
    dialog.append(title, body, footer);
    dialog.addEventListener('close', () => { generation++; dialog.remove(); resolve(result); }, { once: true });

    async function select(operation) {
      const turn = ++generation;
      let reason = reasonOf(operation);
      const groupTooLarge = reason === 'finance-group-too-large';
      const legacyUncertain = reason === 'finance-legacy-review';
      let current = null;
      let comparisonReady = false;
      const label = element('strong', nameOf(operation, t));
      const status = element('p', t('financeLoadingCurrent'));
      status.setAttribute('role', 'status');
      body.replaceChildren(label, status);
      footer.replaceChildren(later);
      if (!reason && operation.conflictId) {
        status.textContent = t('financeResolutionPending');
        return;
      }
      if (!accessReasons.has(reason)) {
        try {
          current = await loadCurrent(operation);
          comparisonReady = Boolean(current?.entry);
          if (comparisonReady) reason = null;
        } catch (error) {
          reason = error?.reason ?? error?.code ?? reason;
        }
      }
      if (turn !== generation || !dialog.open) return;
      const deleted = deletedReasons.has(reason);
      const denied = accessReasons.has(reason);
      const message = denied ? 'financeAccessLost' : groupTooLarge ? 'financeGroupTooLarge' :
        legacyUncertain ? 'financeLegacyUncertain' : deleted ? 'financeEntryDeleted' :
          comparisonReady ? 'financeConflictChanged' : 'financeCurrentUnavailable';
      status.textContent = t(message);
      if (comparisonReady || deleted) appendDifferences(body, operation, current, t, formatMoney);
      const keep = button(t(denied ? 'financeDiscardLocal' : 'financeKeepGroup'), 'btn-secondary', async () => {
        keep.disabled = true;
        try {
          if (await confirmDiscard(t('financeDiscardConfirmation')) && dialog.open) finish({ action: 'discard', operation, current });
        } finally {
          keep.disabled = false;
        }
      });
      footer.append(keep);
      if (!denied && ((comparisonReady && !deleted) || (deleted && operation.depois))) {
        footer.append(button(t(deleted ? 'financeReviewAsNew' : 'financeReviewMine'), 'btn-primary', () => {
          finish({ action: 'review', operation, current: deleted ? null : current });
        }));
      }
    }

    document.body.append(dialog);
    dialog.showModal();
    if (operations.length === 1) void select(operations[0]);
    else {
      body.append(element('p', t('financeChooseConflict')));
      for (const operation of operations) body.append(button(nameOf(operation, t), 'btn-secondary', () => void select(operation)));
    }
  });
}
