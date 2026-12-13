import { isLocal, firebaseConfig } from "./environment.js";

// ===== 01. BANCO LOCAL POR CONTA =====
const clone = x => structuredClone(x);
let banco;
function abrirBanco() {
  return banco ||= new Promise((resolve,reject) => {
    const r = indexedDB.open(isLocal ? 'splitrao-offline-v31-' + firebaseConfig.projectId : 'splitrao-offline-v31',1);
    r.onupgradeneeded = () => { r.result.createObjectStore('cache'); r.result.createObjectStore('fila',{keyPath:'id'}); };
    r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
  });
}
async function executar(lojas, modo, fn) {
  const db = await abrirBanco();
  return new Promise((resolve,reject) => {
    const tx = db.transaction(lojas,modo); let resultado;
    tx.oncomplete = () => resolve(resultado?.result);
    tx.onabort = tx.onerror = () => reject(tx.error || new Error('IndexedDB'));
    try { resultado = fn(tx); } catch(e) { tx.abort(); reject(e); }
  });
}
export const lerCache = uid => executar(['cache'],'readonly',tx=>tx.objectStore('cache').get(uid));
export const salvarCache = (uid,state) => executar(['cache'],'readwrite',tx=>tx.objectStore('cache').put(clone(state),uid));
export const removerCacheConta = uid => executar(['cache'], 'readwrite', tx => {
  const cache = tx.objectStore('cache');
  cache.delete(uid);
  cache.delete(['perfil', uid]);
  cache.delete(['categorias-v34', uid]);
  cache.delete(backupKey(uid));
  cache.delete(backupDataKey(uid));
  cache.delete(IDBKeyRange.bound(['finance-undo', uid], ['finance-undo', uid, []]));
});
export async function lerFila(uid) {
  return (await executar(['fila'],'readonly',tx=>tx.objectStore('fila').getAll())).filter(x=>x.uid===uid).sort((a,b)=>a.ordem-b.ordem || a.id.localeCompare(b.id));
}

const financeRetryKey = uid => ['finance-retry', uid];

export async function reservarTentativaFinanceira(uid) {
  let result;
  await executar(['cache'], 'readwrite', tx => {
    const cache = tx.objectStore('cache'), key = financeRetryKey(uid);
    const read = cache.get(key);
    read.onsuccess = () => {
      const state = read.result ?? {};
      const now = Date.now();
      const nextAt = Math.max(state.nextAt ?? 0, state.leaseUntil ?? 0);
      result = { nextAt, paused: state.paused === true, failures: state.failures ?? 0 };
      if (nextAt > now) return;
      result.lease = crypto.randomUUID();
      // Protege abas sem Web Locks e expira se a aba proprietária fechar.
      cache.put({ ...state, lease: result.lease, leaseUntil: now + 90_000 }, key);
    };
  });
  return result;
}

export function concluirTentativaFinanceira(uid, lease, retry) {
  return executar(['cache'], 'readwrite', tx => {
    const cache = tx.objectStore('cache'), key = financeRetryKey(uid);
    const read = cache.get(key);
    read.onsuccess = () => {
      if (read.result?.lease !== lease) return;
      if (retry) cache.put(retry, key);
      else cache.delete(key);
    };
  });
}

const importKey = scope => ['splitwise-import', ...scope];
export function escopoImportacao(uid) {
  if (uid) return ['conta', uid];
  const key = 'splitrao-splitwise-visitor-session';
  let session = sessionStorage.getItem(key);
  if (!session) {
    session = crypto.randomUUID();
    sessionStorage.setItem(key, session);
  }
  return ['visitante', session];
}
export const lerImportacao = scope => lerCache(importKey(scope));
export const guardarImportacao = (scope, data) => executar(['cache'], 'readwrite', tx =>
  tx.objectStore('cache').add({ id: crypto.randomUUID(), data }, importKey(scope)));

export async function atualizarImportacao(scope, id, draft) {
  let result;
  await executar(['cache'], 'readwrite', tx => {
    const cache = tx.objectStore('cache'), key = importKey(scope);
    const read = cache.get(key);
    read.onsuccess = () => {
      if (read.result?.id !== id) return;
      if (!draft) { cache.delete(key); return; }
      result = read.result.draft ?? draft;
      if (!read.result.draft) cache.put({ ...read.result, draft }, key);
    };
  });
  return result;
}

const backupKey = uid => ['backup-import', uid];
const backupDataKey = uid => ['backup-import-data', uid];
export async function lerImportacaoBackup(uid) {
  const lote = await lerCache(backupKey(uid));
  return lote && { ...lote, total:lote.total ?? lote.grupos.length };
}
export const lerDadosImportacaoBackup = uid => lerCache(backupDataKey(uid));
export const iniciarImportacaoBackup = (uid, id, grupos) => executar(['cache'], 'readwrite', tx => {
  const store = tx.objectStore('cache');
  store.add({id, total:grupos.length, confirmados:[]}, backupKey(uid));
  store.add({id, grupos}, backupDataKey(uid));
});

export async function confirmarGrupoImportado(uid, id, indice, grupoId) {
  let resultado;
  await executar(['cache'], 'readwrite', tx => {
    const store = tx.objectStore('cache'), key = backupKey(uid);
    const read = store.get(key);
    read.onsuccess = () => {
      const lote = read.result;
      if (lote?.id !== id) return;
      const atuais = lote.confirmados;
      if (indice < atuais.length && atuais[indice] === grupoId) { resultado = lote; return; }
      if (indice !== atuais.length) return;
      resultado = {...lote, total:lote.total ?? lote.grupos.length, confirmados: [...atuais, grupoId]};
      store.put(resultado, key);
    };
  });
  return resultado;
}

export async function concluirImportacaoBackup(uid, id, interromper = false) {
  await executar(['cache'], 'readwrite', tx => {
    const store = tx.objectStore('cache'), key = backupKey(uid);
    const read = store.get(key);
    read.onsuccess = () => {
      const lote = read.result;
      if (lote?.id === id && (interromper || lote.confirmados.length === (lote.total ?? lote.grupos.length))) {
        store.delete(key);
        store.delete(backupDataKey(uid));
      }
    };
  });
}

export async function descartarFila(uid, ids) {
  let discarded = false;
  await executar(['cache','fila'], 'readwrite', tx => {
    const queue = tx.objectStore('fila'), cache = tx.objectStore('cache');
    const all = queue.getAll();
    all.onsuccess = () => {
      const items = all.result.filter(item => item.uid === uid);
      if (items.length !== ids.size || items.some(item => !ids.has(item.id) ||
        item.version !== 2 || item.legacy || item.command)) return;
      for (const item of items) queue.delete(item.id);
      const snapshot = cache.get(uid);
      snapshot.onsuccess = () => {
        const state = snapshot.result;
        if (!state?.grupos) return;
        for (const { grupo } of items) delete state.grupos[grupo];
        cache.put(state, uid);
      };
      discarded = true;
    };
  });
  return discarded;
}
// ===== 02. OPERAÇÕES DURÁVEIS =====
export const idLancamento = op => (op.depois || op.antes).id;
export async function enfileirar(uid, grupo, antes, depois, state, options = {}) {
  const op = {version:2, uid, grupo:grupo.id, groupName:grupo.nome, id:crypto.randomUUID(), ordem:Date.now(), antes:clone(antes), depois:clone(depois),
    restaurar: Boolean(options.undoId), undoId: options.undoId, revision: options.revision,
    moedaBase:grupo.moedaBase, fator:options.factor,
    moedaReferencia:grupo.moedaReferencia || grupo.moedaBase || 'BRL', vinculos:clone(grupo.vinculos||{}), pessoas:clone(grupo.pessoas||[])};
  await executar(['cache','fila'],'readwrite',tx=>{
    const queue = tx.objectStore('fila');
    const cache = tx.objectStore('cache');
    const all = queue.getAll();
    all.onsuccess = () => {
      const ordered = all.result.filter(item => item.uid === uid && item.grupo === grupo.id)
        .sort((a,b)=>a.ordem-b.ordem || a.id.localeCompare(b.id));
      const replaced = ordered.find(item => item.id === options.replace);
      if (options.replace && !replaced) { tx.abort(); return; }
      const previous = ordered.filter(item => idLancamento(item) === idLancamento(op)).at(-1);
      if (replaced && idLancamento(replaced) === idLancamento(op)) {
        op.ordem = replaced.ordem;
        for (const item of ordered.filter(item => item.prev === replaced.id)) queue.put({ ...item, prev: op.id, reason: undefined });
      } else if (previous && (op.undoId === previous.id ||
          (op.antes && JSON.stringify(op.antes) === JSON.stringify(previous.depois)))) {
        op.prev = previous.id;
        op.ordem = Math.max(op.ordem, previous.ordem + 1);
      } else if (previous) {
        op.reason = 'finance-revision-conflict';
      }
      if (replaced) {
        // A revisão enviada ainda representa o mesmo conflito até a confirmação.
        op.conflictId = replaced.conflictId ?? replaced.id;
        queue.delete(replaced.id);
        if (idLancamento(replaced) !== idLancamento(op)) blockDependents(queue, ordered, replaced.id);
      }
      cache.put(clone(state),uid);
      if (op.undoId && !op.prev) {
        const receipt = cache.get(undoKey(uid, grupo.id));
        receipt.onsuccess = () => {
          if (receipt.result?.operationId === op.undoId) op.afterConfirmation = receipt.result;
          queue.add(op);
        };
      } else queue.add(op);
    };
  });
  return op;
}

function blockDependents(queue, items, id) {
  for (const item of items.filter(item => item.prev === id)) queue.put({ ...item, reason: 'finance-predecessor-discarded' });
}

export function atualizarOperacao(op, change) {
  let result;
  return executar(['fila'],'readwrite',tx=>{
    const queue = tx.objectStore('fila');
    const read = queue.get(op.id);
    read.onsuccess = () => {
      if (!read.result || read.result.uid !== op.uid) return;
      result = change(read.result);
      queue.put(result);
    };
  }).then(() => result);
}

export function adaptarFilaLegada(uid) {
  return executar(['fila'],'readwrite',tx=>{
    const queue = tx.objectStore('fila');
    const all = queue.getAll();
    all.onsuccess = () => {
      const previous = new Map();
      for (const op of all.result.filter(item => item.uid === uid).sort((a,b)=>a.ordem-b.ordem || a.id.localeCompare(b.id))) {
        const key = JSON.stringify([op.grupo, idLancamento(op)]);
        if (!op.version) queue.put({ ...op, version: 2, legacy: true, prev: previous.get(key) });
        previous.set(key, op.id);
      }
    };
  });
}

const undoKey = (uid, grupo) => ['finance-undo', uid, grupo];
export const lerDesfazer = (uid, grupo) => lerCache(undoKey(uid, grupo));
export function finalizarOperacao(op, confirmed) {
  return executar(['cache','fila'],'readwrite',tx=>{
    const queue = tx.objectStore('fila');
    const all = queue.getAll();
    all.onsuccess = () => {
      const items = all.result.filter(item => item.uid === op.uid);
      if (!items.some(item => item.id === op.id)) return;
      if (confirmed) {
        for (const item of items.filter(item => item.prev === op.id)) {
          queue.put({ ...item, prev: null, afterConfirmation: confirmed });
        }
        if (confirmed.undo) tx.objectStore('cache').put(confirmed, undoKey(op.uid, op.grupo));
        if (op.restaurar) tx.objectStore('cache').delete(undoKey(op.uid, op.grupo));
      } else blockDependents(queue, items, op.id);
      queue.delete(op.id);
    };
  });
}
// ===== 03. MESCLAGEM POR LANÇAMENTO =====
export function aplicarOperacao(gastos,op) {
  const lista = clone(gastos||[]), id = (op.depois||op.antes).id, i=lista.findIndex(g=>g.id===id);
  if (!op.depois) { if(i>=0) lista.splice(i,1); }
  else if(i>=0) lista[i]=clone(op.depois);
  else if(!op.antes || op.restaurar) lista.push(clone(op.depois));
  // Uma edição não ressuscita lançamento excluído por outro participante.
  return lista;
}
export function sobreporFila(grupo,fila) {
  const blocked = new Set();
  const entries = fila.filter(op => op.grupo === grupo.id).reduce((current, op) => {
    if (op.reason || blocked.has(op.prev)) { blocked.add(op.id); return current; }
    return aplicarOperacao(current,op);
  }, grupo.gastos || []);
  return { ...grupo, gastos: entries };
}
