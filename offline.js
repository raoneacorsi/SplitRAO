// ===== 01. BANCO LOCAL POR CONTA =====
const clone = x => structuredClone(x);
let banco;
function abrirBanco() {
  return banco ||= new Promise((resolve,reject) => {
    const r = indexedDB.open('splitrao-offline-v31',1);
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
export async function lerFila(uid) {
  return (await executar(['fila'],'readonly',tx=>tx.objectStore('fila').getAll())).filter(x=>x.uid===uid).sort((a,b)=>a.ordem-b.ordem || a.id.localeCompare(b.id));
}
// ===== 02. OPERAÇÕES DURÁVEIS =====
export async function enfileirar(uid,grupo,antes,depois,state,restaurar=false) {
  const op = {uid, grupo:grupo.id, id:crypto.randomUUID(), ordem:Date.now(), antes:clone(antes), depois:clone(depois), restaurar,
    moedaReferencia:grupo.moedaReferencia || grupo.moedaBase || 'BRL', vinculos:clone(grupo.vinculos||{}), pessoas:clone(grupo.pessoas||[])};
  await executar(['cache','fila'],'readwrite',tx=>{tx.objectStore('cache').put(clone(state),uid);tx.objectStore('fila').add(op);});
  return op;
}
export const removerOperacao = id => executar(['fila'],'readwrite',tx=>tx.objectStore('fila').delete(id));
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
  return {...grupo,gastos:fila.filter(op=>op.grupo===grupo.id).reduce((g,op)=>aplicarOperacao(g,op),grupo.gastos||[])};
}
