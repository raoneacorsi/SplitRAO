import { firebaseConfig } from './environment.js';
import { fonteFotoDiretorio } from './content-safety.js';

const INTERVALO = 300_000;
const RETENCAO = 30 * 86_400_000;
const LIMITE_GRUPOS = 12;
const LOJA = 'grupos';
let banco;

function abrirBanco() {
  return banco ??= new Promise((resolve, reject) => {
    const pedido = indexedDB.open('splitrao-fotos-' + firebaseConfig.projectId, 1);
    pedido.onupgradeneeded = () => {
      pedido.result.createObjectStore(LOJA, { keyPath: ['uid', 'grupo'] }).createIndex('atualizado', 'atualizado');
    };
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

async function executar(modo, operacao) {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LOJA, modo);
    const pedido = operacao(tx.objectStore(LOJA));
    tx.oncomplete = () => resolve(pedido?.result);
    tx.onabort = () => reject(tx.error);
  });
}

function persistir(uid, grupo, fotos, atualizado, vigente) {
  return executar('readwrite', loja => {
    if (!vigente()) return;
    loja.put({ uid, grupo, fotos: [...fotos], atualizado });
    const cursor = loja.index('atualizado').openKeyCursor(null, 'prev');
    let quantidade = 0;
    cursor.onsuccess = () => {
      const item = cursor.result;
      if (!item) return;
      if (++quantidade > LIMITE_GRUPOS || item.key < atualizado - RETENCAO) loja.delete(item.primaryKey);
      item.continue();
    };
  });
}

async function baixarFoto(fonte) {
  if (fonte.startsWith('data:')) return fonte;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  img.src = fonte;
  await img.decode();
  const canvas = document.createElement('canvas');
  const escala = Math.min(1, 256 / Math.max(img.naturalWidth, img.naturalHeight));
  canvas.width = Math.max(1, Math.round(img.naturalWidth * escala));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * escala));
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  const data = canvas.toDataURL('image/webp', .72);
  if (data.length <= 120_000 && fonteFotoDiretorio(data)) return data;
  throw new Error('Foto fora do limite local');
}

export function criarCacheFotosGrupo(aoMudar) {
  const entradas = new Map();
  const canal = typeof BroadcastChannel === 'function' ? new BroadcastChannel('splitrao-fotos-' + firebaseConfig.projectId) : null;
  let conta = null;

  function apagar(grupo) {
    entradas.delete(grupo);
    const uid = conta;
    if (uid) void executar('readwrite', loja => loja.delete([uid, grupo])).catch(() => {});
  }

  function limparConta(uid, anunciar) {
    if (uid === conta) entradas.clear();
    if (!uid) return;
    if (anunciar) canal?.postMessage(uid);
    void executar('readwrite', loja => loja.delete(IDBKeyRange.bound([uid], [uid, []]))).catch(() => {});
  }

  if (canal) canal.onmessage = ({ data }) => {
    if (data !== conta) return;
    entradas.clear();
    aoMudar();
  };

  return {
    sessao(uid) {
      if (conta !== uid) limparConta(conta, true);
      else entradas.clear();
      conta = uid;
    },
    apagar,
    ler(grupo, escopo) {
      const entrada = entradas.get(grupo);
      return entrada?.escopo === escopo && entrada.fotos ?
        new Map([...entrada.fotos].filter(([, item]) => navigator.onLine || item.persistivel).map(([uid, valor]) => [uid, valor.foto])) : null;
    },
    carregar(grupo, escopo, consultar, membros, forcar = false) {
      if (!escopo || !conta) return;
      let entrada = entradas.get(grupo);
      if (entrada?.escopo !== escopo) {
        entrada = { escopo, atualizado: 0, tentarDepois: 0 };
        entradas.set(grupo, entrada);
        if (entradas.size > LIMITE_GRUPOS) entradas.delete(entradas.keys().next().value);
      }
      if (entrada.pendente || Date.now() < entrada.tentarDepois) return;
      if (entrada.fotos && (!membros.size || !navigator.onLine || (!forcar && Date.now() - entrada.atualizado < INTERVALO))) return;
      const uid = conta;
      const vigente = () => conta === uid && entradas.get(grupo) === entrada;
      entrada.pendente = true;
      void (async () => {
        try {
          if (!entrada.fotos) {
            const salvo = await executar('readonly', loja => loja.get([uid, grupo])).catch(() => null);
            if (!vigente()) return;
            entrada.atualizado = salvo?.atualizado ?? 0;
            entrada.fotos = new Map(Date.now() - entrada.atualizado < RETENCAO ?
              salvo.fotos.filter(([id, item]) => membros.has(id) && fonteFotoDiretorio(item.foto)) : []);
            if (salvo && entrada.fotos.size !== salvo.fotos.length) {
              await persistir(uid, grupo, entrada.fotos, entrada.atualizado, vigente).catch(() => {});
            }
            if (vigente()) aoMudar(grupo, escopo);
          }
          if (!vigente() || !membros.size || !navigator.onLine || (!forcar && Date.now() - entrada.atualizado < INTERVALO)) return;
          const known = Object.fromEntries([...entrada.fotos].filter(([,item]) => item.persistivel !== false)
            .map(([id, item]) => [id, item.versao]));
          const { photos } = await consultar(known);
          if (!vigente()) return;
          const novas = await Promise.all(photos.filter(item => membros.has(item.uid)).map(async item => {
            const anterior = entrada.fotos.get(item.uid);
            if (!item.photo) return anterior?.versao === item.version ? [item.uid, anterior] : null;
            const fonte = fonteFotoDiretorio(item.photo);
            if (!fonte) return null;
            const foto = await baixarFoto(fonte).catch(() => null);
            return [item.uid, {versao:item.version, foto:foto || fonte, persistivel:!!foto}];
          }));
          if (!vigente()) return;
          entrada.atualizado = Date.now();
          entrada.fotos = new Map(novas.filter(Boolean));
          const persistiveis = new Map();
          let tamanho = 0;
          for (const [id, item] of entrada.fotos) {
            if (!item.persistivel || tamanho + item.foto.length > 2 * 1024 * 1024) continue;
            persistiveis.set(id, item);
            tamanho += item.foto.length;
          }
          await persistir(uid, grupo, persistiveis, entrada.atualizado, vigente).catch(() => {});
          if (vigente()) aoMudar(grupo, escopo);
        } catch (error) {
          if (!vigente()) return;
          if (error?.code === 'permission-denied' || error?.code === 'unauthenticated') {
            apagar(grupo);
            aoMudar(grupo, escopo);
          } else entrada.tentarDepois = Date.now() + 60_000;
        } finally { entrada.pendente = false; }
      })();
    }
  };
}
