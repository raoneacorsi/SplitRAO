import { criarCacheFotosGrupo } from "./group-photos.js";
import { nomeDentroDoLimite, textoDoAcerto } from "./ocean-display.js";
import { unidadesMonetarias, distribuirUnidades, simplificarTransferencias } from "./monetario.js";
import { emulators, firebaseConfig } from "./environment.js";
import { criarConvites } from "./convites.js?rev=9";
import { adicionarFotoDiretorio, adicionarImagemAvatar, arquivoInvalido, celulaCSV, chaveImportavel, imagemSegura, lerLinhasCSV, numeroImportado, objetoImportavel, parametrosConvite, validarEstruturaImportada, verificarArquivo } from "./content-safety.js";
import { lerVisitante, salvarVisitante, salvarMigracaoVisitante } from "./visitante.js?rev=2";
import { diagnostico as diag, instrumentarFirestore } from "./diagnostico.js";
import { normalizarPix, payloadPix, desenharPix } from "./pix.js";
import { tabelaCambio, taxaCambioAtual } from "./cambio.js";
import { icone, textoComIcone, hidratarIcones } from "./icons.js?rev=2";
import { pesquisarGastos, calcularEstatisticas } from "./estatisticas.js?rev=1";
import { app, auth } from "./firebase-session.js";
import {
  initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager,
  doc,
  getDoc as sdkGetDoc, getDocFromServer as sdkGetDocFromServer,
  setDoc as sdkSetDoc, arrayUnion,
  onSnapshot as sdkOnSnapshot,
  runTransaction as sdkRunTransaction, FieldPath
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getAdditionalUserInfo,
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail, sendEmailVerification, reload, getIdToken,
  signOut,
  updateProfile,
  EmailAuthProvider, reauthenticateWithCredential, updatePassword, reauthenticateWithPopup,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { LANG_STORAGE_KEY, createTranslator } from "./i18n.js?rev=37";
import { CATALOGO_CATEGORIAS, SEM_CATEGORIA, subcategoria, nomeCatalogo,
  detectarCategoriaAutomatica, converterCategoriaSplitwise } from "./category-catalog.js?rev=2";

import {Aprendizado, mesclar as mesclarAprendizado} from "./categorias-learning.js?rev=2";
import {lerCache, salvarCache, lerFila, enfileirar, atualizarOperacao, finalizarOperacao, adaptarFilaLegada,
  lerDesfazer, idLancamento, removerCacheConta, aplicarOperacao, sobreporFila, reservarTentativaFinanceira, concluirTentativaFinanceira,
  escopoImportacao, lerImportacao, atualizarImportacao, descartarFila,
  lerImportacaoBackup, lerDadosImportacaoBackup, iniciarImportacaoBackup, confirmarGrupoImportado, concluirImportacaoBackup} from "./offline.js?rev=7";
import { commandForFinance, financeError, financeRetry } from "./finance-sync.js?rev=3";
import { revisarConflitosFinanceiros } from "./finance-conflict.js?rev=4";

// ===== 01. CONFIGURAÇÃO FIREBASE =====
const db = initializeFirestore(app, {localCache: persistentLocalCache({tabManager:persistentMultipleTabManager()})});
if (emulators) connectFirestoreEmulator(db, emulators.firestoreHost, emulators.firestorePort);
const {getDoc,getDocFromServer,setDoc,onSnapshot,runTransaction} = instrumentarFirestore({getDoc:sdkGetDoc,getDocFromServer:sdkGetDocFromServer,setDoc:sdkSetDoc,onSnapshot:sdkOnSnapshot,runTransaction:sdkRunTransaction});
const googleProvider = new GoogleAuthProvider();
const recovery = document.getElementById('legacy-recovery');
let timerTentativaFinanceira, operacoesRemotasPausadas = false;

// ===== 02. CONSTANTES E ESTADO =====
const STORAGE_KEY_LEGACY = 'raodev_split_v3_multi';
const USER_NAME_STORAGE_KEY = 'raodev_split_user_name_v1';
const ME_BY_GROUP_STORAGE_KEY = 'raodev_split_me_by_group_v1';
const DEFAULT_GROUP_ID = 'grp_padrao';

const CATEGORIAS = [
  {
    "id": "Mercado",
    "icon": icone("categoria-28",15)
  },
  {
    "id": "Comer fora",
    "icon": icone("categoria-29",15)
  },
  {
    "id": "Entretenimento",
    "icon": icone("categoria-30",15)
  },
  {
    "id": "Transporte",
    "icon": icone("categoria-31",15)
  },
  {
    "id": "Saúde",
    "icon": icone("categoria-32",15)
  },
  {
    "id": "Casa",
    "icon": icone("categoria-33",15)
  },
  {
    "id": "Educação",
    "icon": icone("categoria-34",15)
  },
  {
    "id": "Presentes",
    "icon": icone("categoria-35",15)
  },
  {
    "id": "Lazer",
    "icon": icone("categoria-36",15)
  },
  {
    "id": "Vestuário",
    "icon": icone("categoria-37",15)
  },
  {
    "id": "Seguros / Impostos",
    "icon": icone("categoria-38",15)
  },
  {
    "id": "Animais de estimação",
    "icon": icone("categoria-39",15)
  },
  {
    "id": "Geral",
    "icon": icone("categoria-40",15)
  }
];
// Categorias antigas preservadas para histórico e edição.
const CATEGORIAS_LEGADAS = [
{ id: 'Comida', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>' },
{ id: 'Carro', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2"/><circle cx="6.5" cy="16.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/></svg>' },
{ id: 'Vida', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>' }
];

const MOEDAS = {
  BRL: { code: 'BRL', symbol: 'R$', name: 'Real' },
  USD: { code: 'USD', symbol: 'US$', name: 'Dólar EUA' },
  CLP: { code: 'CLP', symbol: 'CLP$', name: 'Peso Chileno' },
  ARS: { code: 'ARS', symbol: 'ARS$', name: 'Peso Argentino' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro' },
  BOB: { code: 'BOB', symbol: 'Bs', name: 'Boliviano' },
  GBP: {symbol:'£'}, UYU: {symbol:'UYU$'}, PYG: {symbol:'₲'}, AUD: {symbol:'A$'}, CAD: {symbol:'C$'}, MXN: {symbol:'MXN$'}, JPY: {symbol:'¥'}, CHF: {symbol:'CHF'}, COP: {symbol:'COP$'},
  PEN: { code: 'PEN', symbol: 'S/', name: 'Sol Peruano' },
  CNY:{symbol:'CN¥'}, RUB:{symbol:'₽'}, INR:{symbol:'₹'}, THB:{symbol:'฿'}, TRY:{symbol:'₺'}, KRW:{symbol:'₩'}, IDR:{symbol:'Rp'}, VND:{symbol:'₫'}, EGP:{symbol:'E£'}, ZAR:{symbol:'R'}, AED:{symbol:'AED'}, NZD:{symbol:'NZ$'}, SGD:{symbol:'S$'}, HKD:{symbol:'HK$'}, SEK:{symbol:'SEK'}, NOK:{symbol:'NOK'}, DKK:{symbol:'DKK'}, PLN:{symbol:'zł'}, HUF:{symbol:'Ft'}, CZK:{symbol:'Kč'}, ILS:{symbol:'₪'}, MAD:{symbol:'MAD'}
};

function normalizarTexto(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}



const idiomasDisponiveis = ['pt', 'en', 'es'];
const raizIdiomas = new URL('../', import.meta.url);
const idiomaValido = idioma => idiomasDisponiveis.includes(idioma);
const idiomaDoCaminho = () => idiomasDisponiveis.find(idioma => location.pathname === new URL(idioma, raizIdiomas).pathname);
const idiomaSalvo = () => localStorage.getItem(LANG_STORAGE_KEY);
function idiomaInicial() {
  return idiomaDoCaminho() || (idiomaValido(idiomaSalvo()) ? idiomaSalvo() :
    (navigator.languages?.length ? navigator.languages : [navigator.language]).map(idioma => idioma?.toLowerCase().split('-')[0]).find(idiomaValido) || 'en');
}
function atualizarCaminhoIdioma(idioma) {
  const url = new URL(location.href);
  url.pathname = new URL(idioma, raizIdiomas).pathname;
  if (url.searchParams.has('_splitrao_lang')) url.searchParams.delete('_splitrao_lang');
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}
function salvarIdiomaDasConfiguracoes(idioma) {
  if (idioma === currentLang || !idiomaValido(idioma)) return;
  localStorage.setItem(LANG_STORAGE_KEY, idioma);
  idiomaNoRetornoOcean = idioma;
  atualizarCaminhoIdioma(idioma);
}
const idiomaDaRotaEstatica = new URL(location.href).searchParams.get('_splitrao_lang');
if (idiomaValido(idiomaDaRotaEstatica) && !idiomaDoCaminho()) atualizarCaminhoIdioma(idiomaDaRotaEstatica);
let currentLang = idiomaInicial();
const { t, getNomeCategoriaTraduzido } = createTranslator(() => currentLang);
const convites383 = criarConvites({db,auth,t,diag,onSnapshot,online:exigirOnline,solicitarIdentidadesConvite, alertasOrcamento:()=>modoVisitante?[]:Object.values(state.grupos).filter(g=>g&&!g.deleted).map(g=>{const r=calcularOrcamento(g);return {id:g.id,nome:g.nome,excedido:!!r&&Math.round(r.gasto*100)>Math.round(r.limite*100),periodo:r?JSON.stringify([r.o.tipo,r.periodo,r.o.limite]):'',valor:r?formatMoney(r.gasto-r.limite,moedaBase(g)):'',limite:r?formatMoney(r.limite,moedaBase(g)):'',gasto:r?formatMoney(r.gasto,moedaBase(g)):'',pct:r?new Intl.NumberFormat(currentLang,{maximumFractionDigits:1}).format(r.pct):''};}), alertasFinanceiros, revisarConflito: id => revisarFilaFinanceira(id).catch(()=>avisoV364(t('offlineLocalError'))), abrirGrupo: id=>trocarGrupoAtivo(id,{abrirDetalhe:true}),aviso:avisoV364,avisarFalhaConvite,groupCommand,aposAceitar: async id => abrirGruposAdmitidos([id])});

let currentUser = null;
let currentUserName = '';
let meByGroupCache = {};
function lerIdentidadesLocais(uid) {
  if (!uid) return {};
  try {
    return JSON.parse(localStorage.getItem(ME_BY_GROUP_STORAGE_KEY + ':' + uid) || '{}') || {};
  } catch {
    return {};
  }
}
function salvarIdentidadesLocais() {
  if (!currentUser || auth.currentUser !== currentUser) return;
  try { localStorage.setItem(ME_BY_GROUP_STORAGE_KEY + ':' + currentUser.uid, JSON.stringify(meByGroupCache)); } catch {}
}

let authMode = 'login';
let unsubscribeGroupDoc = null;
let unsubscribeUserDoc = null;
let cloudGroupsCache = {};
const fotosDosGrupos = criarCacheFotosGrupo(atualizarFotosDosParticipantes);
let revalidarFotosAoVoltar = null;
let isSavingCloud = false;
let gravandoLocal=false;
let filaOffline = [], sincronizandoOffline = false, erroOffline = false, cachePronto = false, servidorConfirmado = false;
let geracaoConexao = 0, verificacaoReconexao = null;
let sessaoRemotaPronta = false;
let assinaturaAlertasFinanceiros = '';
let saidaEmCurso = null;
let gravacaoFilaAtual = null;

function conflitosFinanceiros(uid) {
  return new Map(filaOffline.filter(op => op.uid === uid && (op.reason || op.conflictId))
    .map(op => [op.conflictId ?? op.id, op]));
}

function nomeDoGrupoPendente(op) {
  return state.grupos[op.grupo]?.nome || cloudGroupsCache[op.grupo]?.nome || op.groupName;
}

function alertasFinanceiros(uid) {
  if (modoVisitante || currentUser?.uid !== uid) return [];
  return [...conflitosFinanceiros(uid)].map(([id, op]) => {
    const entry = op.depois ?? op.antes;
    return { id, group: nomeDoGrupoPendente(op) || op.grupo,
      entry: entry.descricao || entry.obs || idLancamento(op), waiting: !op.reason };
  });
}

function atualizarStatusOffline() {
  if (!currentUser) return;
  const alerts = JSON.stringify([currentUser.uid, alertasFinanceiros(currentUser.uid)]);
  if (alerts !== assinaturaAlertasFinanceiros) {
    assinaturaAlertasFinanceiros = alerts;
    convites383.atualizar();
  }
  const el = document.getElementById('offline-status');
  if (!el) return;
  const blocked = filaOffline.some(op => op.reason);
  const aguardando = filaOffline.some(op => !op.reason && !op.prev);
  const chave = !navigator.onLine ? 'offlineMode' : operacoesRemotasPausadas ? 'offlinePaused' : erroOffline ? 'offlineError' : sincronizandoOffline ? 'offlineSyncing' :
    aguardando ? 'offlinePending' : servidorConfirmado ? 'offlineOnline' : 'offlineConnecting';
  // Ícones locais: não dependem de fontes ou bibliotecas externas.
  const desenhos = {
    offlineOnline: '<path d="M2 8.8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8.5 15.5a5.5 5.5 0 0 1 7 0"/><circle cx="12" cy="19" r="1" fill="currentColor"/>',
    offlineMode: '<path d="m2 2 20 20M8.5 16a5.5 5.5 0 0 1 7 0M2 8.8a16 16 0 0 1 3-2M9 5.3a16 16 0 0 1 13 3.5M5 12a11 11 0 0 1 3-1.7M14 10a11 11 0 0 1 5 2"/><circle cx="12" cy="19" r="1" fill="currentColor"/>',
    offlineError: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/>',
    offlineSyncing: '<path d="M20 7v5h-5M4 17v-5h5M5.5 8a7 7 0 0 1 12-2L20 12M4 12l2.5 6a7 7 0 0 0 12-2"/>'
  };
  // Atualiza o desenho somente quando o estado ou o contador muda.
  const pendentes = filaOffline.length;
  const assinatura = `${chave}:${pendentes}:${blocked ? t('financeReviewConflict') : ''}`;
  if (el.dataset.desenho !== assinatura) {
    el.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${desenhos[chave] || desenhos.offlineSyncing}</svg>${pendentes > 0 ? `<span class="offline-count" aria-hidden="true">${pendentes}</span>` : ''}`;
    if (blocked) {
      const label = document.createElement('span');
      label.className = 'offline-conflict-label';
      label.textContent = t('financeReviewConflict');
      el.append(label);
    }
    el.dataset.desenho = assinatura;
  }
  const rotulo = t(chave) + (pendentes ? ` (${pendentes})` : '');
  el.setAttribute('aria-label', blocked ? rotulo + '. ' + t('financeReviewConflict') : rotulo);
  el.dataset.status = chave;
  const antigo=document.getElementById("save-status"); if(antigo) antigo.hidden=true;
}
async function registrarOperacaoOffline(grupo, antes, depois, options = {}) {
  if (modoVisitante) { grupo.updatedAt=Date.now(); gravandoLocal=true; try { await salvarVisitante(state,currentUserName,contaPrefs); } finally {gravandoLocal=false;} void verificarArquivosAutomaticos(grupo.id); return; }
  if (!currentUser || auth.currentUser !== currentUser || saidaEmCurso || !cachePronto) throw new Error('Local cache unavailable');
  const sessao = contaSessao;
  const uid=currentUser.uid;
  gravandoLocal=true;
  let op;
  const gravacao = enfileirar(uid, grupo, antes, depois, state, { ...options, factor: fatorMoeda(grupo) });
  gravacaoFilaAtual = gravacao;
  try {
    op = await gravacao;
    const fila = await lerFila(uid);
    if (sessao !== contaSessao || auth.currentUser?.uid !== uid) throw new Error('Session changed');
    filaOffline = fila;
    atualizarStatusOffline();
  } finally {
    if (gravacaoFilaAtual === gravacao) { gravacaoFilaAtual = null; gravandoLocal = false; }
  }
  void sincronizarOffline();
  return op;
}

function financeRevision(op) {
  if (auth.currentUser?.uid !== op.uid || currentUser?.uid !== op.uid) throw new Error('Session changed');
  return groupCommand('finance', { groupId: op.grupo, operation: 'revision', entryId: idLancamento(op) });
}

async function contextoFinanceiro(groupId) {
  return (await groupCommand('finance', { groupId, operation: 'context' })).group;
}

function atualizarGrupoFinanceiro(id, raw) {
  registrarFonteArquivo(id, raw);
  const grupo = normalizarEstruturaGrupo(id, raw);
  cloudGroupsCache[id] = grupo;
  if (state.grupos[id]) state.grupos[id] = sobreporFila(grupo, filaOffline);
  salvarEstadoLocal();
  renderTudo();
}

function assinaturaLancamentoFinanceiro(entry) {
  const { createdBy, updatedBy, ...fields } = entry;
  // A descrição da quitação é derivada da observação no idioma da sessão.
  if (fields.tipo === 'pagamento') delete fields.descricao;
  return assinaturaMonetaria(fields);
}

function validarRecuperacaoLegada(op, raw, context) {
  // A fila antiga usa nomes e não guarda o fator da moeda de exibição.
  if (assinaturaMonetaria(raw.vinculos || {}) !== assinaturaMonetaria(op.vinculos) ||
      assinaturaMonetaria(raw.pessoas || []) !== assinaturaMonetaria(op.pessoas)) {
    throw financeError('finance-participant-changed');
  }
  if (context.base !== context.reference || context.factor !== 1) throw financeError('finance-currency-conflict');
  const entry = op.depois;
  if (!entry || op.restaurar) return;
  const perto = (a, b) => Math.abs(a - b) <= 1e-10 * Math.max(1, Math.abs(a), Math.abs(b));
  const total = unidadesMonetarias(entry.valorBRL);
  const valor = unidadesMonetarias(entry.valor) / 100;
  const convertido = valor * entry.taxaCambio;
  const equivalente = entry.tipo === 'pagamento' ? convertido : unidadesMonetarias(convertido) / 100;
  if (!perto(entry.valor, valor) || !perto(entry.valorBRL, equivalente)) throw financeError('finance-legacy-values');
  if (entry.tipo === 'pagamento') return;
  const parts = Object.entries(entry.divisao || {});
  const pesos = entry.modoDivisao === 'cotas' ? entry.cotas || {} :
    Object.fromEntries((entry.participantes || Object.keys(entry.divisao || {})).map(name => [name, 1]));
  const expected = entry.modoDivisao === 'exato' ?
    Object.fromEntries(parts.map(([name, value]) => [name, unidadesMonetarias(value)])) :
    distribuirUnidades(total, pesos, idLancamento(op));
  if (Object.values(expected).reduce((sum, value) => sum + value, 0) !== total ||
      parts.some(([name, value]) => !perto(value, (expected[name] ?? 0) / 100)) ||
      Object.keys(expected).some(name => !perto(entry.divisao?.[name] ?? 0, expected[name] / 100))) {
    throw financeError('finance-legacy-values');
  }
}

async function prepararComandoFinanceiro(op, vigente) {
  const raw = await contextoFinanceiro(op.grupo);
  if (!vigente()) return null;
  if (op.legacy && raw.offlineReceipts?.[op.id]) throw financeError('finance-legacy-review');
  const context = { base: moedaBase(raw), reference: moedaReferencia(raw), factor: fatorMoeda(raw) };
  if (op.legacy && recovery && !recovery.hidden) validarRecuperacaoLegada(op, raw, context);
  if (context.reference !== op.moedaReferencia ||
      (op.moedaBase && (context.base !== op.moedaBase || context.factor !== op.fator))) throw financeError('finance-currency-conflict');
  const previous = op.afterConfirmation;
  let prior = previous;
  if (op.restaurar) {
    prior ??= await lerDesfazer(op.uid, op.grupo);
  } else if (op.antes) {
    prior = await financeRevision(op);
    if (!vigente()) return null;
    const required = op.revision ?? previous?.revision;
    const base = normalizarEstruturaGrupo(op.grupo, { ...raw, gastos: [prior.entry], pagamentos: [], quitacoes: [], acertos: [] }).gastos[0];
    if (required ? required !== prior.revision : assinaturaLancamentoFinanceiro(base) !== assinaturaLancamentoFinanceiro(op.antes)) {
      throw financeError('finance-revision-conflict');
    }
  }
  let directory = raw.participantDirectory;
  if (op.depois && !op.restaurar && !directory) {
    directory = (await groupCommand('finance', { groupId: op.grupo, operation: 'participants' })).participants;
    if (!vigente()) return null;
  }
  const command = commandForFinance(op, context, directory, prior);
  return atualizarOperacao(op, current => current.command ? current : { ...current, command, rawBefore: prior?.entry });
}

async function sincronizarOffline() {
  if (!currentUser || auth.currentUser !== currentUser || saidaEmCurso || !cachePronto || !navigator.onLine || sincronizandoOffline) { atualizarStatusOffline(); return; }
  clearTimeout(timerTentativaFinanceira);
  const uid=currentUser.uid;
  const sessao = contaSessao;
  const vigente = () => currentUser?.uid === uid && auth.currentUser === currentUser && contaSessao === sessao && !saidaEmCurso;
  const execucao = {};
  sincronizandoOffline=execucao; atualizarStatusOffline();
  const fimSync=diag.tempo("sync"); const medirSync=diag.marcador();
  let processouOperacao = false;
  try {
    // Serializa a fila entre abas quando Web Locks estiver disponível.
    const executarFila=async()=>{
      await adaptarFilaLegada(uid);
      while (vigente() && navigator.onLine) {
        const filaAtual = await lerFila(uid);
        if (!vigente()) break;
        filaOffline = filaAtual;
        atualizarStatusOffline();
        const op = filaAtual.find(item => !item.reason && !item.prev);
        if (!op || !navigator.onLine) {
          if (!op) { erroOffline = false; operacoesRemotasPausadas = false; }
          break;
        }
        const attempt = await reservarTentativaFinanceira(uid);
        if (!attempt.lease) {
          if (vigente()) {
            operacoesRemotasPausadas = attempt.paused;
            timerTentativaFinanceira = setTimeout(() => { if (vigente()) void sincronizarOffline(); },
              Math.max(200, attempt.nextAt - Date.now()));
          }
          break;
        }
        let retry;
        erroOffline = false;
        operacoesRemotasPausadas = false;
        atualizarStatusOffline();
        processouOperacao=true;
        let remoto;
        try {
          if (!vigente()) break;
          const prepared = op.command ? op : await prepararComandoFinanceiro(op, vigente);
          if (!prepared || !vigente()) break;
          const result = await groupCommand('finance', prepared.command);
          if (!['completed', 'already-completed'].includes(result.outcome) || result.entryId !== idLancamento(op) ||
              result.operationId !== op.id || result.updatedBy !== uid || !/^[a-f0-9]{64}$/.test(result.revision)) throw new Error('Invalid financial confirmation');
          const undo = result.undo && { ...result.undo, snapshot: result.undo.snapshot ?? prepared.rawBefore };
          await finalizarOperacao(op, { operationId: op.id, revision: result.revision, ...(undo ? { undo } : {}) });
          medirSync("ops"); medirSync("lotes");
        } catch (error) {
          retry = financeRetry(error, attempt.failures);
          if (!vigente()) break;
          if (retry) {
            erroOffline = true;
            operacoesRemotasPausadas = retry.paused;
            medirSync('falhas');
            timerTentativaFinanceira = setTimeout(() => { if (vigente()) void sincronizarOffline(); },
              Math.max(200, retry.nextAt - Date.now()));
            break;
          }
          const reason = error.reason ?? (error.code === 'permission-denied' ? 'finance-access-lost' : 'finance-invalid-operation');
          await atualizarOperacao(op, current => ({ ...current, reason, groupName: nomeDoGrupoPendente(current) }));
        } finally {
          await concluirTentativaFinanceira(uid, attempt.lease, retry);
        }
        if (!vigente()) break;
        const fila = await lerFila(uid);
        if (!vigente()) break;
        filaOffline = fila;
        atualizarStatusOffline();
        const conexao = geracaoConexao;
        remoto = await contextoFinanceiro(op.grupo).catch(() => null);
        if (!vigente()) break;
        if (remoto) {
          marcarServidorConfirmado(conexao);
          diagnosticarGrupoV371(op.grupo, remoto);
          atualizarGrupoFinanceiro(op.grupo, remoto);
        }
      }
    };
    if(navigator.locks) await navigator.locks.request('splitrao-sync-'+uid,executarFila); else await executarFila();
  } catch(e) { if (vigente()) { erroOffline=true; medirSync('falhas'); } }
  finally {
    fimSync();
    if (sincronizandoOffline === execucao) {
      sincronizandoOffline = false;
      atualizarStatusOffline();
    }
    if (vigente()) {
      if(processouOperacao && !erroOffline && state.grupos[state.grupoAtivoId]) assinarGrupoAtivo(state.grupoAtivoId);
    } else if (currentUser && cachePronto) {
      void sincronizarOffline();
    }
  }
}

async function revisarFilaFinanceira(conflictId = null) {
  const uid = currentUser?.uid, sessao = contaSessao;
  if (!uid || document.querySelector('dialog.finance-conflict')) return;
  const conflicts = conflitosFinanceiros(uid);
  const bloqueadas = conflictId ? [conflicts.get(conflictId)].filter(Boolean) : [...conflicts.values()].filter(op => op.reason);
  if (!bloqueadas.length) {
    if (conflictId) return;
    void confirmarReconexao();
    return sincronizarOffline();
  }
  const selection = await revisarConflitosFinanceiros({
    operations: bloqueadas, t, formatMoney,
    loadCurrent: async op => {
      const current = await financeRevision(op);
      const group = await contextoFinanceiro(op.grupo);
      const normalized = normalizarEstruturaGrupo(op.grupo, { ...group, gastos: [current.entry] }).gastos[0];
      return { ...current, entry: normalized };
    },
    confirmDiscard: message => janelaV364(message, { confirmar: true, acao: t('financeKeepGroup') })
  });
  if (!selection || currentUser?.uid !== uid || contaSessao !== sessao) return;
  const { operation, current } = selection;
  if (selection.action === 'discard') {
    await finalizarOperacao(operation);
    const queue = await lerFila(uid);
    if (currentUser?.uid !== uid || contaSessao !== sessao) return;
    filaOffline = queue;
    atualizarStatusOffline();
    const raw = await contextoFinanceiro(operation.grupo).catch(() => null);
    if (currentUser?.uid !== uid || contaSessao !== sessao) return;
    if (raw) atualizarGrupoFinanceiro(operation.grupo, raw);
    void sincronizarOffline();
    return;
  }
  if (!state.grupos[operation.grupo]) return;
  await trocarGrupoAtivo(operation.grupo, { abrirDetalhe: true });
  if (currentUser?.uid !== uid || contaSessao !== sessao) return;
  if (!operation.depois) {
    const grupo = state.grupos[operation.grupo];
    if (!current || !await solicitarExclusaoV36(current.entry, grupo) ||
        currentUser?.uid !== uid || contaSessao !== sessao) return;
    await registrarOperacaoOffline(grupo, current.entry, null, { revision: current.revision, replace: operation.id });
    grupo.gastos = aplicarOperacao(grupo.gastos, { antes: current.entry, depois: null });
    renderTudo();
  } else if (operation.depois.tipo === 'pagamento') {
    abrirModalQuitar('', '', '', operation.depois, selection);
  } else iniciarEdicaoGasto(idLancamento(operation), selection);
}
function exigirOnline() {
  if (modoVisitante) return !gravandoLocal;
  if (!navigator.onLine) { mostrarAvisoV33('connectionTitle','offlineOnlineRequired'); return false; }
  return true;
}

function exigirFilaResolvida(id) {
  if (!exigirOnline()) return false;
  if (gravandoLocal || filaOffline.some(op => !id || op.grupo === id)) {
    avisoV364(t('financeResolveBeforeAction'));
    return false;
  }
  return true;
}


let modoVisitante = false;
let visitantePronto = false;
let state = {
  grupoAtivoId: DEFAULT_GROUP_ID,
  grupos: {}
};

let telaAtiva = 'lista'; // 'lista' | 'detalhe'
let modoDivisaoAtual = 'igual';
let categoriaSelecionada = null;
let categoriaDetectadaAuto = null;
let categoriaManualV34 = false;
let aprendizadoV34 = null;
let filtroCategoriaAtual = 'todas';

let formGastoAberto = false;
let menu3DotsAberto = false;
let menuHome3DotsAberto = false;
let dataGastoSelecionada = '';
let undoPendente = null;

// ===== 03. NAVEGAÇÃO ENTRE TELAS =====
// Histórico real do navegador: uma entrada para a lista e outra para o grupo.
const NAV_KEY = 'splitraoTela';
const paginasOcean = {
  'modal-conta': ['conta-fechar', 'ocean-nav-profile'],
  'ocean-summary': ['ocean-summary-close', 'ocean-nav-summary'],
  'modal-graficos': ['stats-close'],
  'modal-orcamento': ['orcamento-fechar', 'ocean-nav-budget'],
  'modal-arquivados': ['arquivados-fechar'],
  'ocean-expense-details': ['ocean-expense-back']
};
let pilhaOcean = [];
let voltandoOcean = false;
let aposVoltarOcean;
let idiomaNoRetornoOcean;
let destinoVoltarOcean;
const rolagemOcean = new Map();
const focosOcean = new Map();
const paginaAtualOcean = () => pilhaOcean.at(-1);
function exibirPaginaOcean() {
  const atual = paginaAtualOcean();
  const app = document.getElementById('main-app');
  app.classList.toggle('ocean-page-active', !!atual);
  for (const [id, [, nav]] of Object.entries(paginasOcean)) {
    const pagina = document.getElementById(id);
    pagina.classList.toggle('ocean-page-current', id === atual);
    if (nav) {
      const botao = document.getElementById(nav);
      if (id === atual) botao.setAttribute('aria-current', 'page');
      else botao.removeAttribute('aria-current');
    }
  }
  atualizarNavegacaoOcean();
}
function abrirPaginaOcean(id) {
  if (pilhaOcean.includes(id)) return;
  const app = document.getElementById('main-app');
  delete document.getElementById(id).dataset.edicao;
  focosOcean.set(id, document.activeElement);
  rolagemOcean.set(paginaAtualOcean(), app.scrollTop);
  pilhaOcean = [...pilhaOcean, id];
  history.pushState({ ...history.state, splitraoPaginas: pilhaOcean }, '', location.href);
  document.getElementById(id).classList.remove('hidden');
  exibirPaginaOcean();
  app.scrollTop = 0;
  document.getElementById(paginasOcean[id][0]).focus();
}
function concluirPaginaOcean(id) {
  document.getElementById(id).classList.add('hidden');
}
function iniciarPaginasOcean() {
  const app = document.getElementById('main-app');
  const container = app.querySelector('.app-container') || app;
  const observador = new MutationObserver(() => {
    if (voltandoOcean || !paginaAtualOcean()) return;
    const atual = document.getElementById(paginaAtualOcean());
    if (atual.classList.contains('hidden')) {
      voltandoOcean = true;
      history.back();
    }
  });
  const seta = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m12 5-7 7 7 7M5 12h14"/></svg>';
  document.addEventListener('keydown', event => {
    const atual = paginaAtualOcean();
    if (event.key !== 'Escape' || !atual || document.querySelector('.modal-overlay:not(.hidden), .modal-gasto-overlay:not(.hidden), dialog[open]')) return;
    event.stopImmediatePropagation();
    document.getElementById(paginasOcean[atual][0]).click();
  }, true);
  for (const [id, [voltar]] of Object.entries(paginasOcean)) {
    const pagina = document.getElementById(id);
    pagina.classList.replace('modal-overlay', 'ocean-page');
    pagina.setAttribute('role', 'region');
    pagina.removeAttribute('aria-modal');
    container.append(pagina);
    pagina.addEventListener('input', event => {
      if (event.target.closest('#orcamento-form, #conta-panel-perfil, #conta-panel-prefs')) pagina.dataset.edicao = 'true';
    });
    const botao = document.getElementById(voltar);
    botao.dataset.i18nAriaLabel = 'oceanChartBack';
    botao.innerHTML = seta + '<span data-i18n="oceanChartBack"></span>';
    botao.classList.add('ocean-page-back');
    botao.addEventListener('click', () => {
      if (paginaAtualOcean() === id) destinoVoltarOcean = id;
    }, true);
    observador.observe(pagina, { attributes: true, attributeFilter: ['class'] });
  }
}
function voltarPaginaOcean(destino) {
  const anterior = paginaAtualOcean();
  if (!anterior) return false;
  if (!voltandoOcean) {
    // Reutiliza o fechamento da página para proteger formulários e janelas rápidas.
    history.pushState({ ...history.state, splitraoPaginas: pilhaOcean }, '', location.href);
    if (!fecharModalPeloVoltar()) document.getElementById(paginasOcean[anterior][0]).click();
    return true;
  }
  voltandoOcean = false;
  pilhaOcean = destino || [];
  if (!pilhaOcean.length) idiomaNoRetornoOcean = null;
  exibirPaginaOcean();
  document.getElementById('main-app').scrollTop = rolagemOcean.get(paginaAtualOcean()) || 0;
  focosOcean.get(anterior)?.focus({ preventScroll: true });
  focosOcean.delete(anterior);
  if (destinoVoltarOcean && paginaAtualOcean()) {
    concluirPaginaOcean(paginaAtualOcean());
    return true;
  }
  if (anterior === 'ocean-expense-details') limparDetalhesDespesa();
  const paginaDeSaida = destinoVoltarOcean;
  destinoVoltarOcean = null;
  if (paginaDeSaida === 'modal-conta' || paginaDeSaida === 'modal-arquivados') {
    if (telaAtiva === 'detalhe') abrirTelaListaGrupos();
  }
  const seguinte = aposVoltarOcean;
  aposVoltarOcean = null;
  seguinte?.();
  return true;
}
function limparPaginasOcean() {
  if (!pilhaOcean.length) return;
  pilhaOcean = [];
  voltandoOcean = false;
  aposVoltarOcean = null;
  destinoVoltarOcean = null;
  limparDetalhesDespesa();
  rolagemOcean.clear();
  idiomaNoRetornoOcean = null;
  focosOcean.clear();
  for (const id of Object.keys(paginasOcean)) concluirPaginaOcean(id);
  history.replaceState({ ...history.state, splitraoPaginas: [] }, '', location.href);
  exibirPaginaOcean();
}
function estadoNavegacao(tela, grupoId = null) {
  return { ...history.state, [NAV_KEY]: tela, splitraoGrupo: grupoId };
}
function iniciarNavegacao() {
  iniciarPaginasOcean();
  history.replaceState({...estadoNavegacao('lista'), splitraoPaginas: []}, '', location.href);
  window.addEventListener('popstate', e => {
    if (voltandoOcean && idiomaNoRetornoOcean) atualizarCaminhoIdioma(idiomaNoRetornoOcean);
    const idioma = idiomaDoCaminho() || (idiomaValido(idiomaSalvo()) ? idiomaSalvo() :
      (idiomaValido(contaPrefs.language) ? contaPrefs.language : idiomaInicial()));
    if (idioma !== currentLang) {
      currentLang = idioma;
      aplicarIdiomaNaInterface();
    }
    if (voltarPaginaOcean(e.state?.splitraoPaginas)) return;
    if (e.state?.[NAV_KEY] === 'lista') {
      // Se houver um modal no grupo, fecha pelo botão original (inclui limpeza de listeners).
      if (telaAtiva === 'detalhe' && fecharModalPeloVoltar()) {
        history.pushState(estadoNavegacao('detalhe', state.grupoAtivoId), '', location.href);
        return;
      }
      abrirTelaListaGrupos(true);
    } else if (e.state?.[NAV_KEY] === 'detalhe') {
      const id = e.state.splitraoGrupo;
      if (state.grupos[id]) {
        assinarGrupoAtivo(id);
        abrirTelaDetalheGrupo(id, true);
      } else abrirTelaListaGrupos(true);
    }
  });
}
function fecharModalPeloVoltar() {
  const botoes = {
    'modal-graficos': 'stats-close',
    'modal-form-gasto': 'btn-fechar-form-gasto',
    'modal-escolher-grupo-gasto': 'btn-fechar-escolher-grupo',
    'modal-entrar-codigo': 'btn-fechar-entrar-codigo',
    'ocean-manual-person': 'ocean-manual-close',
    'ocean-summary': 'ocean-summary-close',
    'modal-novo-grupo': 'btn-fechar-novo-grupo',
    'modal-sair-grupo': 'btn-fechar-sair-grupo',
    'modal-convite': 'btn-fechar-convite',
    'modal-orcamento': 'orcamento-fechar',
    'modal-orcamento-desativar': 'orcamento-desativar-cancelar',
    'modal-aviso-v33': 'aviso-v33-fechar',
    'modal-v26': 'v26-cancelar',
    'modal-global': 'btn-fechar-global',
    'modal-quitar': 'btn-fechar-quitar',
    'modal-relatorio': 'btn-fechar-modal'
  };
  const abertos = [...document.querySelectorAll('.modal-overlay:not(.hidden), .modal-gasto-overlay:not(.hidden)')].filter(el => el.getClientRects().length);
  const modal = abertos.at(-1);
  const botao = modal && document.getElementById(botoes[modal.id]);
  if (!botao) return false;
  botao.click();
  return true;
}
function abrirTelaListaGrupos(viaHistorico = false) {
  if (viaHistorico === true) limparPaginasOcean();
  if (viaHistorico !== true && paginaAtualOcean()) {
    aposVoltarOcean = abrirTelaListaGrupos;
    document.getElementById(paginasOcean[paginaAtualOcean()][0]).click();
    return;
  }
  if (viaHistorico !== true && history.state?.[NAV_KEY] === 'detalhe') history.back();
  fecharBuscaHistorico();
  telaAtiva = 'lista';
  document.getElementById('ocean-summary').classList.add('hidden');
  document.getElementById('menu-3dots-home-wrap')?.classList.remove('hidden');
  cancelarEdicao();
  setFormGastoVisivel(false);
  setMenu3DotsAberto(false);
  setMenu3DotsHomeAberto(false);
  document.getElementById('view-lista-grupos')?.classList.remove('hidden');
  document.getElementById('view-detalhe-grupo')?.classList.add('hidden');
  atualizarNavegacaoOcean();
  document.getElementById('main-app').scrollTop = 0;
  renderSeletorGrupos();
  renderResumoGlobalUsuario();
}

function abrirTelaDetalheGrupo(groupId, viaHistorico = false) {
  if (groupId && state.grupos[groupId]) {
    state.grupoAtivoId = groupId;
  }
  if (!viaHistorico) {
    const novoEstado = estadoNavegacao('detalhe', state.grupoAtivoId);
    if (history.state?.[NAV_KEY] === 'detalhe') history.replaceState(novoEstado, '', location.href);
    else history.pushState(novoEstado, '', location.href);
  }
  telaAtiva = 'detalhe';
  document.getElementById('menu-3dots-home-wrap')?.classList.remove('hidden');
  setMenu3DotsHomeAberto(false);
  document.getElementById('view-lista-grupos')?.classList.add('hidden');
  document.getElementById('view-detalhe-grupo')?.classList.remove('hidden');
  atualizarNavegacaoOcean();
  document.getElementById('main-app').scrollTop = 0;
  renderTudo();
}

function atualizarNavegacaoOcean() {
  const detalhe = telaAtiva === 'detalhe';
  const inicio = document.getElementById('btn-voltar-grupos');
  if (detalhe || paginaAtualOcean()) inicio.removeAttribute('aria-current');
  else inicio.setAttribute('aria-current', 'page');
  document.getElementById('ocean-nav-summary').disabled = !detalhe;
  document.getElementById('ocean-nav-budget').disabled = !detalhe;
}

const resumoOcean = document.getElementById('ocean-summary');
const fecharResumoOcean = () => {
  resumoOcean.classList.add('hidden');
  document.getElementById('ocean-nav-summary').focus();
};
document.getElementById('ocean-nav-summary').addEventListener('click', () => {
  document.getElementById('ocean-detail-title').textContent = getGrupoAtivo().nome;
  abrirPaginaOcean('ocean-summary');
  document.getElementById('ocean-summary-close').focus();
});
resumoOcean.addEventListener('click', event => {
  if (event.target === resumoOcean || event.target.closest('#ocean-summary-close')) fecharResumoOcean();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || resumoOcean.classList.contains('hidden')) return;
  if (document.querySelectorAll('.modal-overlay:not(.hidden), .modal-gasto-overlay:not(.hidden), dialog[open]').length === 1) fecharResumoOcean();
}, true);
document.getElementById('ocean-nav-budget')?.addEventListener('click', () => document.getElementById('btn-orcamento-resumo').click());
document.getElementById('ocean-nav-profile')?.addEventListener('click', () => document.getElementById('btn-minha-conta').click());

function abrirFormularioDeNovoGasto() {
  cancelarEdicao();
  setFormGastoVisivel(true);
  renderPagadorSelect(true);
  renderAreaDivisao();
}

function fecharModalEscolherGrupoGasto() {
  document.getElementById('modal-escolher-grupo-gasto')?.classList.add('hidden');
}

async function selecionarGrupoParaNovoGasto(grupoEscolhido) {
  if (!grupoEscolhido) return;
  fecharModalEscolherGrupoGasto();

  state.grupoAtivoId = grupoEscolhido.id;
  salvarEstadoLocal();
  if (currentUser) {
    vincularGrupoAoUsuario(currentUser.uid, grupoEscolhido.id, true).catch(() => {});
  }

  abrirTelaDetalheGrupo(grupoEscolhido.id);
  abrirFormularioDeNovoGasto();
}

async function aoClicarNovoGastoNaHome() {
  const gruposAtivos = getGruposOrdenados().filter(g=>!grupoArquivado(g.id));

  if (gruposAtivos.length === 0) {
    const grupoCriado = await criarNovoGrupo();
    if (grupoCriado) {
      abrirTelaDetalheGrupo(grupoCriado.id);
      abrirFormularioDeNovoGasto();
    }
    return;
  }

  const listaEl = document.getElementById('lista-escolher-grupo-gasto');
  const modalEl = document.getElementById('modal-escolher-grupo-gasto');
  if (!listaEl || !modalEl) return;

  listaEl.innerHTML = '';

  gruposAtivos.forEach(grupo => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'picker-group-btn';

    const nomeSpan = document.createElement('span');
    nomeSpan.textContent = grupo.nome || t('genericGroup');

    const setaSpan = document.createElement('span');
    setaSpan.className = 'picker-group-chevron';
    setaSpan.textContent = '›';

    btn.appendChild(nomeSpan);
    btn.appendChild(setaSpan);
    btn.addEventListener('click', () => selecionarGrupoParaNovoGasto(grupo));

    listaEl.appendChild(btn);
  });

  modalEl.classList.remove('hidden');
}

// ===== 04. UTILITÁRIOS DE IDENTIDADE ("EU") =====
function salvarNomeUsuarioLocal(nome) {
  currentUserName = String(nome || '').trim();
}

function getNomeUsuarioEfetivo() {
  if (currentUserName && currentUserName.trim()) return currentUserName.trim();
  if (currentUser?.displayName && currentUser.displayName.trim()) {
    return currentUser.displayName.trim();
  }
  if (currentUser?.email) {
    return currentUser.email.split('@')[0];
  }
  return '';
}

function getMeParticipantName(grupo) {
  if (!grupo?.pessoas) return null;
  if (currentUser) {
    const nome = grupo.vinculos?.[currentUser.uid];
    if (grupo.pessoas.includes(nome)) return nome;
    return null;
  }
  return grupo.pessoas.includes(grupo.meuParticipante) ? grupo.meuParticipante : null;
}

// Rótulo de interface. Uma referência ambígua conserva os nomes originais.
function participanteDaContaNaInterface(grupo) {
  const nome = (currentUser || modoVisitante) && getMeParticipantName(grupo);
  if (!nome || grupo.pessoas.filter(pessoa => pessoa === nome).length !== 1) return null;
  if (currentUser && Object.values(grupo.vinculos || {}).filter(pessoa => pessoa === nome).length !== 1) return null;
  return nome;
}
function rotuloParticipante(nome, grupo, chave = 'meBadge') {
  return nome && nome === participanteDaContaNaInterface(grupo) ? t(chave) : nome;
}

function setMeParticipantName(grupo, pessoaNome) {
  if (!grupo || !pessoaNome) return;
  grupo.meuParticipante = pessoaNome;
  if (grupo.id && !modoVisitante) {
    meByGroupCache[grupo.id] = pessoaNome;
    salvarIdentidadesLocais();
  }
}

function garantirUsuarioLogadoNoGrupo(grupo) {
  // Renderização nunca cria participantes em grupos compartilhados.
  return false;
}

async function persistirNomeNoPerfil(nome) {
  const limpo = String(nome || '').trim();
  if (!limpo) return;
  const user = currentUser;
  if (!user) { salvarNomeUsuarioLocal(limpo); return; }
  try {
    await groupCommand('updateProfileName', {name:limpo});
    if (currentUser !== user || auth.currentUser !== user) return;
    salvarNomeUsuarioLocal(limpo);
    if (user.displayName !== limpo) await updateProfile(user, { displayName: limpo });
  } catch (e) {
    console.warn('Não foi possível atualizar nome no perfil:', e);
  }
}

// ===== 05. UTILITÁRIOS GERAIS =====
function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateBR(isoDate) {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatDateLabel(isoDate) {
  if (!isoDate || isoDate === getTodayISO()) return t('todayLabel');
  return formatDateBR(isoDate);
}

// valorBRL é o campo legado: armazena o equivalente na referência fixa do grupo.
function moedaBase(grupo = getGrupoAtivo()) { return MOEDAS[grupo?.moedaBase] ? grupo.moedaBase : 'BRL'; }
// Moeda de referência fixa; fatores de exibição não alteram os lançamentos.
function moedaReferencia(grupo) { return MOEDAS[grupo?.moedaReferencia] ? grupo.moedaReferencia : moedaBase(grupo); }
function fatorMoeda(grupo, moeda = moedaBase(grupo)) {
  if (moeda === moedaReferencia(grupo)) return 1;
  const f = grupo?.fatoresMoeda?.[moeda];
  return Number.isFinite(f) && f > 0 ? f : 1;
}
function assinaturaMonetaria(valor) {
  if (Array.isArray(valor)) return '['+valor.map(assinaturaMonetaria).join(',')+']';
  if (valor && typeof valor==='object') return '{'+Object.keys(valor).sort().map(k=>JSON.stringify(k)+':'+assinaturaMonetaria(valor[k])).join(',')+'}';
  return JSON.stringify(valor);
}
function taxaExibida(gasto, grupo = getGrupoAtivo()) { return gasto.taxaCambio * fatorMoeda(grupo); }
function divisaoExibida(gasto, grupo = getGrupoAtivo()) {
  return Object.fromEntries(Object.entries(gasto.divisao || {}).map(([n,v])=>[n,v*fatorMoeda(grupo)]));
}
function formatMoney(valor, currencyCode = moedaBase()) {
  const num = Number(valor) || 0;
  const sinal = num < 0 ? '-' : '';
  const abs = Math.abs(num).toLocaleString({pt:'pt-BR',es:'es-AR',en:'en-US'}[currentLang], {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const info = MOEDAS[currencyCode] || MOEDAS.BRL;
  return `${sinal}${info.symbol} ${abs}`;
}

function getTaxaCambioAtual(moeda) {
  if (!moeda) return 1;
  if (moeda === moedaBase()) {
    const grupo = getGrupoAtivo();
    const anterior = grupo.gastos.find(g=>g.id===document.getElementById('edit-gasto-id')?.value && g.moeda===moeda);
    return anterior ? taxaExibida(anterior, grupo) : 1;
  }
  const inputTaxa = parseFloat(document.getElementById('taxa-cambio')?.value);
  if (!isNaN(inputTaxa) && inputTaxa > 0) return inputTaxa;
  const g = getGrupoAtivo();
  const salva = g?.taxasCambio?.[moeda];
  if (typeof salva === 'number' && salva > 0) return salva;
  return 0;
}

function getValorEmBRL(gasto, grupo = getGrupoAtivo()) {
  const fator = fatorMoeda(grupo);
  if (typeof gasto.valorBRL === 'number' && !isNaN(gasto.valorBRL)) {
    return gasto.valorBRL * fator;
  }
  const moeda = gasto.moeda || 'BRL';
  const taxa = typeof gasto.taxaCambio === 'number' && gasto.taxaCambio > 0 ? gasto.taxaCambio : 1;
  return (Number(gasto.valor) || 0) * (moeda === moedaReferencia(grupo) ? 1 : taxa) * fator;
}

function categoriasDoGrupo(grupo) {
  const presentes = (grupo?.gastos || []).filter(g => g.tipo !== 'pagamento').map(g => g.categoria || 'Sem categoria');
  return [...new Set([...CATEGORIAS.map(item => item.id), ...presentes, ...Object.keys(grupo?.orcamento?.categorias || {})])];
}

function getCategoriaObj(catId) {
  const nova = subcategoria(catId);
  return nova ? { ...nova, icon: icone(nova.icone,15) } :
    [...CATEGORIAS, ...CATEGORIAS_LEGADAS].find(c => c.id === catId) || null;
}

function escapeHTML(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function gerarId(prefixo) {
  return `${prefixo}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
}

async function groupCommand(action, data = {}, refreshToken = false) {
  const user = auth.currentUser;
  const sessao = contaSessao;
  const vigente = () => auth.currentUser === user && currentUser === user && sessao === contaSessao;
  if (!user || !vigente() || !navigator.onLine) throw new Error(t('statusOffline'));
  const token = await getIdToken(user, refreshToken);
  if (!vigente()) throw new Error('Session changed');
  const url = 'https://southamerica-east1-splitrao.cloudfunctions.net/groupCommand';
  let response, payload;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ data: { ...data, action } }),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000)
    });
    payload = await response.json().catch(cause => {
      if (response.ok) throw cause;
      return {};
    });
  } catch (cause) {
    const error = new Error(t('groupBackendUnavailable3910'), { cause });
    error.code = 'unavailable';
    throw error;
  }
  if (!vigente()) throw new Error('Session changed');
  if (!response.ok || payload.error) {
    const verificationRequired = payload.error?.details?.reason === 'email-verification-required';
    if (verificationRequired && user.emailVerified && !refreshToken) return groupCommand(action, data, true);
    const paused = payload.error?.details?.reason === 'remote-commands-paused';
    const error = new Error(paused ? t('offlinePaused') : payload.error?.message || t('multiError'));
    error.code = payload.error?.status?.toLowerCase().replaceAll('_', '-') ??
      (response.status === 429 ? 'resource-exhausted' : response.status === 403 ? 'permission-denied' : 'unavailable');
    error.reason = payload.error?.details?.reason;
    const retryAfter = response.headers.get('Retry-After');
    if (retryAfter) error.retryAfterMs = /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now();
    if (error.reason === 'session-revoked' && auth.currentUser === user) await signOut(auth);
    throw error;
  }
  return payload.result;
}

function groupErrorMessage(error) {
  if (error.reason === 'email-verification-required') return 'verifyPending';
  if (error.reason === 'name-limit-20') return 'nameLimit20';
  return error.code === 'unavailable' ? 'groupBackendUnavailable3910' : 'groupCodeError';
}

async function reservarNovoGrupo(grupo, uid = currentUser?.uid, participanteEscolhido = null, requestId = crypto.randomUUID(), useDefault = undefined, action = 'create') {
  if (modoVisitante) return {...grupo,id:crypto.randomUUID(),members:{},vinculos:{},nomesPadrao:{},participantesSemApp:grupo.pessoas.filter(p=>p!==grupo.meuParticipante)};
  if (!uid || auth.currentUser?.uid !== uid) throw new Error('Authentication required');
  return (await groupCommand(action, {requestId, ...dadosCriacaoGrupo(grupo, participanteEscolhido, useDefault)})).group;
}

function dadosCriacaoGrupo(grupo, participanteEscolhido, useDefault) {
  const participant = participanteEscolhido || grupo.meuParticipante || null;
  return {
    group: grupo, participant,
    useDefault: useDefault ?? (participant === getNomeUsuarioEfetivo())
  };
}

function normalizarDataISOOrdenacao(dataStr) {
  if (!dataStr || typeof dataStr !== 'string') return '0000-00-00';
  const limpo = dataStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpo)) return limpo;
  const brMatch = limpo.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  return '0000-00-00';
}

function ordenarLancamentosPorData(lista) {
  return (lista || [])
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const da = normalizarDataISOOrdenacao(a.item?.data);
      const db = normalizarDataISOOrdenacao(b.item?.data);
      if (db !== da) return db.localeCompare(da);
      return b.idx - a.idx;
    })
    .map(entry => entry.item);
}

function setSaveStatus(statusKey, extraVars = {}) {
  const el = document.getElementById('save-status');
  if (!el) return;

  const textoCompleto = t(statusKey, extraVars) || '';
  el.title = textoCompleto;
  el.setAttribute('aria-label', textoCompleto);

  if (statusKey === 'statusSyncedAt') {
    el.innerHTML = icone("circle",12); el.style.color = "#16a34a";
  } else if (statusKey === 'statusSaving' || statusKey === 'statusConnecting') {
    el.innerHTML = icone("circle",12); el.style.color = "#ca8a04";
  } else {
    el.innerHTML = icone("circle",12); el.style.color = "#dc2626";
  }
}

function comprimirImagemArquivo(file, maxSize = 260, quality = 0.78) {
  return new Promise((resolve, reject) => {
    verificarArquivo(file);
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo de imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));

        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      const fonte = imagemSegura(reader.result);
      if (!fonte) return reject(new Error('Arquivo de imagem inválido.'));
      img.src = fonte;
    };
    reader.readAsDataURL(file);
  });
}

// ===== 06. INICIALIZAÇÃO DE ESTADO =====
function criarGrupoPadrao(id = DEFAULT_GROUP_ID, nome = 'Grupo Principal') {
  return {
    id,
    nome,
    order: 0,
    image: null,
    pessoas: [],
    participantesSemApp: [],
    meuParticipante: null,
    gastos: [],
    moedaBase: 'BRL',
    taxasCambio: {}
  };
}

function parseNumeroFlexivel(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const limpo = v.replace(/[^\d,.-]/g, '').trim();
    if (!limpo) return 0;
    const normalizado = (limpo.includes(',') && limpo.includes('.'))
      ? limpo.replace(/\./g, '').replace(',', '.')
      : limpo.replace(',', '.');
    const n = parseFloat(normalizado);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function extrairPartesPagamento(g) {
  const de = g?.de ?? g?.from ?? g?.quemPagou ?? g?.origem ?? g?.pagador ?? '';

  let para = g?.para ?? g?.to ?? g?.quemRecebeu ?? g?.recebedor ?? g?.destino ?? '';
  if (!para && Array.isArray(g?.participantes) && g.participantes.length > 0) {
    para = g.participantes[0];
  }
  if (!para && g?.divisao && typeof g.divisao === 'object') {
    const chaves = Object.keys(g.divisao).filter(k => k !== de);
    if (chaves.length > 0) para = chaves[0];
  }

  return { de: String(de || '').trim(), para: String(para || '').trim() };
}

// Metadado apenas em memória para apresentar o relatório sem ampliar backups.
const diretorioCsv = Symbol('diretorioCsv');
function normalizarEstruturaGrupo(id, raw) {
  const g = raw && typeof raw === 'object' ? raw : {};
  const pessoas = Array.isArray(g.pessoas) ? [...g.pessoas] : [];

  const resolverNomePessoa = (nomeCandidato) => {
    if (!nomeCandidato || typeof nomeCandidato !== 'string') return '';
    const limpo = nomeCandidato.trim();
    if (!limpo) return '';
    if (pessoas.includes(limpo)) return limpo;
    const alvo = normalizarTexto(limpo);
    const achado = pessoas.find(p => normalizarTexto(p) === alvo);
    if (achado) return achado;
    pessoas.push(limpo);
    return limpo;
  };

  const participantesSemApp = Array.isArray(g.participantesSemApp)
    ? g.participantesSemApp.map(resolverNomePessoa).filter(Boolean)
    : [];

  let meuParticipante = typeof g.meuParticipante === 'string'
    ? (pessoas.includes(g.meuParticipante) ? g.meuParticipante : null)
    : (!modoVisitante && meByGroupCache[id] ? (pessoas.includes(meByGroupCache[id]) ? meByGroupCache[id] : null) : null);

  if (!meuParticipante && currentUserName && pessoas.length > 0) {
    const alvo = normalizarTexto(currentUserName);
    const match = pessoas.find(p => normalizarTexto(p) === alvo);
    if (match) meuParticipante = match;
  }

  const gastosBrutos = Array.isArray(g.gastos) ? [...g.gastos] : [];
  const extrasPagamento = [
    ...(Array.isArray(g.pagamentos) ? g.pagamentos : []),
    ...(Array.isArray(g.quitacoes) ? g.quitacoes : []),
    ...(Array.isArray(g.acertos) ? g.acertos : [])
  ].map(item => ({ ...(item || {}), tipo: 'pagamento' }));

  const todosLancamentos = [...gastosBrutos, ...extrasPagamento];

  const gastosNormalizados = todosLancamentos.map(item => {
    if (!item || typeof item !== 'object') return null;

    const tipoNorm = String(item.tipo || '').toLowerCase().trim();
    const parecePagamento =
      tipoNorm === 'pagamento' ||
      tipoNorm === 'quitacao' ||
      tipoNorm === 'quitação' ||
      tipoNorm === 'acerto' ||
      tipoNorm === 'settlement' ||
      Boolean(item.de || item.from || item.recebedor || item.para || item.quemRecebeu);

    if (parecePagamento) {
      const partes = extrairPartesPagamento(item);
      const de = resolverNomePessoa(partes.de);
      const para = resolverNomePessoa(partes.para);

      const moeda = item.moeda || moedaReferencia(g);
      const taxaCambio = parseNumeroFlexivel(item.taxaCambio) > 0 ? parseNumeroFlexivel(item.taxaCambio) : 1;
      const valBruto = parseNumeroFlexivel(item.valor);
      const valBRLBruto = parseNumeroFlexivel(item.valorBRL);
      const valorBRL = valBRLBruto > 0 ? valBRLBruto : (valBruto * (moeda === moedaReferencia(g) ? 1 : taxaCambio));
      const valorOriginal = valBruto > 0 ? valBruto : valorBRL;

      return {
        ...item,
        id: item.id || gerarId('pgt'),
        tipo: 'pagamento',
        de,
        para,
        moeda,
        taxaCambio,
        valor: valorOriginal,
        valorBRL,
        data: item.data || getTodayISO(),
        descricao: item.descricao || (item.obs ? t('settlementObsDesc', { obs: item.obs }) : t('settlementDefaultDesc'))
      };
    }

    const pagador = item.pagadorNaoIdentificado ? null : resolverNomePessoa(item.pagador ?? item.quemPagou ?? item.de);
    const moeda = item.moeda || moedaReferencia(g);
    const taxaCambio = parseNumeroFlexivel(item.taxaCambio) > 0 ? parseNumeroFlexivel(item.taxaCambio) : 1;
    const valBruto = parseNumeroFlexivel(item.valor);
    const valBRLBruto = parseNumeroFlexivel(item.valorBRL);
    const valorBRL = valBRLBruto > 0 ? valBRLBruto : (valBruto * (moeda === moedaReferencia(g) ? 1 : taxaCambio));

    const divisaoObj = {};
    if (item.divisao && typeof item.divisao === 'object') {
      for (const [k, v] of Object.entries(item.divisao)) {
        const nomeChave = resolverNomePessoa(k);
        if (nomeChave) {
          divisaoObj[nomeChave] = parseNumeroFlexivel(v);
        }
      }
    }

    return {
      ...item,
      id: item.id || gerarId('gst'),
      tipo: item.tipo || 'despesa',
      pagador,
      moeda,
      taxaCambio,
      valor: valBruto > 0 ? valBruto : valorBRL,
      valorBRL,
      divisao: item.pagadorNaoIdentificado ? {} : divisaoObj
    };
  }).filter(Boolean);

  const image = typeof g.image === 'string' && g.image
    ? g.image
    : (typeof g.photo === 'string' && g.photo ? g.photo : null);

  return {
    id: g.id || id,
    nome: g.nome || 'Grupo',
    order: typeof g.order === 'number' ? g.order : 0,
    updatedAt: typeof g.updatedAt === 'number' ? g.updatedAt : null,
    image,
    pessoas,
    [diretorioCsv]: g[diretorioCsv] ?? (Array.isArray(g.participantDirectory)
      ? g.participantDirectory.filter(pessoa => pessoa && typeof pessoa.id === 'string' && typeof pessoa.name === 'string')
        .map(({ id, name }) => ({ id, name }))
      : undefined),
    participantesSemApp: participantesSemVinculo({ ...g, pessoas, participantesSemApp }),
    meuParticipante,
    members: membrosReais(g),
    vinculos: { ...(g.vinculos || {}) },
    nomesPadrao: { ...(g.nomesPadrao || {}) },
    moedaBase: moedaBase(g),
    moedaReferencia: moedaReferencia(g),
    fatoresMoeda: { ...(g.fatoresMoeda || {}) },
    orcamento: normalizarOrcamento(g.orcamento),
    gastos: gastosNormalizados,
    taxasCambio: g.taxasCambio && typeof g.taxasCambio === 'object' ? g.taxasCambio : {}
  };
}

function salvarEstadoLocal() {
  if (modoVisitante) { salvarVisitante(state,currentUserName,contaPrefs).catch(e=>{console.error(e);avisoV364(t("offlineLocalError"));}); return; }
  if(currentUser && cachePronto) salvarCache(currentUser.uid,state).catch(e=>{console.error(e); erroOffline=true; atualizarStatusOffline();});
}

// ===== 07. CAMADA FIREBASE / NUVEM =====
function getUserProfileRef(uid) {
  return doc(db, 'users', uid);
}

function getGroupDocRef(groupId) {
  return doc(db, 'groups', groupId);
}

async function garantirPerfilUsuarioNaNuvem(user) {
  if (!user) return null;
  const sessao = contaSessao;
  const vigente = () => currentUser === user && auth.currentUser === user && contaSessao === sessao;
  const userRef = getUserProfileRef(user.uid);
  const snap = await getDocFromServer(userRef);
  if (!vigente()) return null;

  const nomeEfetivo = user.displayName || user.email?.split('@')[0] || '';
  if (nomeEfetivo && !currentUserName) {
    salvarNomeUsuarioLocal(nomeEfetivo);
  }

  if (!snap.exists()) {
    let nomeInicial = nomeEfetivo;
    const primeiroGoogle = lerConsentimento(user.uid) === 'google';
    if (primeiroGoogle || (nomeInicial && !nomeDentroDoLimite(nomeInicial))) {
      const escolha = await solicitarNomeNovoGrupo({ perfil:true, nomeAtual:nomeInicial, consentimentoGoogle:primeiroGoogle });
      if (!vigente()) return null;
      if (primeiroGoogle) guardarConsentimento(user.uid, escolha?.consentimento ? CONSENTIMENTO_INICIAL : null);
      nomeInicial = primeiroGoogle ? escolha?.nome ?? (nomeDentroDoLimite(nomeEfetivo) ? nomeEfetivo : '') : escolha;
      if (!vigente()) return null;
      salvarNomeUsuarioLocal(nomeInicial || '');
    }
    if (nomeInicial) {
      await groupCommand('updateProfileName', {name:nomeInicial});
      if (!vigente()) return null;
      if (nomeInicial !== user.displayName) await updateProfile(user, {displayName:nomeInicial}).catch(console.warn);
    }
    if (!vigente()) return null;
    const visitante = await lerVisitante().catch(()=>null);
    if (!vigente()) return null;
    const perfil = { email: user.email || '', displayName: nomeInicial || '', groupIds: [], activeGroupId: null, updatedAt: Date.now() };
    await setDoc(userRef, { email: perfil.email, updatedAt: perfil.updatedAt }, { merge: true });
    if (!vigente()) return null;
    if (Object.keys(visitante?.estado?.grupos || {}).length) return perfil;
    const inicial = criarGrupoPadrao(DEFAULT_GROUP_ID, 'Grupo Principal');
    if (nomeInicial) {
      inicial.pessoas.push(nomeInicial);
      inicial.meuParticipante = nomeInicial;
    }
    try {
      await reservarNovoGrupo(inicial, user.uid);
    } catch (error) {
      if (!vigente()) return null;
      console.warn('Grupo inicial indisponível:', error);
      avisoV364(t(groupErrorMessage(error)));
    }
    // O backend atualiza as referências do perfil na mesma transação.
    return (await getDocFromServer(userRef)).data() || perfil;
  }

  if (lerConsentimento(user.uid) === 'google') guardarConsentimento(user.uid, null);
  const data = snap.data();
  const groupIds = Array.isArray(data.groupIds)
    ? data.groupIds
    : [];
  const activeGroupId = data.activeGroupId && groupIds.includes(data.activeGroupId)
    ? data.activeGroupId
    : (groupIds[0] || null);

  const nomeNuvem = data.displayName || nomeEfetivo;
  if (nomeNuvem) {
    salvarNomeUsuarioLocal(nomeNuvem);
  }

  return {
    ...data,
    displayName: nomeNuvem || nomeEfetivo,
    groupIds,
    activeGroupId
  };
}

async function vincularGrupoAoUsuario(uid, groupId, tornarAtivo = true) {
  if (!uid || !groupId || auth.currentUser?.uid !== uid || currentUser?.uid !== uid) return;
  const userRef = getUserProfileRef(uid);
  // União atômica: evita leitura prévia e perda de grupos adicionados em outra aba.
  const payload = {
    groupIds: arrayUnion(groupId),
    updatedAt: Date.now()
  };
  if (tornarAtivo) {
    payload.activeGroupId = groupId;
  }
  await setDoc(userRef, payload, { merge: true });
}

// Compatibilidade com vínculos antigos gravados como campos literais.
function membrosReais(data) {
  const membros = Object.create(null);
  for (const [uid, ativo] of Object.entries(data.members || {})) if (ativo === true) membros[uid] = true;
  for (const [campo, ativo] of Object.entries(data)) {
    if (campo.startsWith('members.') && ativo === true) membros[campo.slice(8)] = true;
  }
  return membros;
}



async function salvarGrupoNaNuvem(grupo) {
  if (modoVisitante) { if(grupo)grupo.updatedAt=Date.now(); await salvarVisitante(state,currentUserName,contaPrefs); void verificarArquivosAutomaticos(grupo?.id); return; }
  salvarEstadoLocal();
  if (!grupo || !grupo.id) return;

  if (!currentUser) {
    setSaveStatus('statusOffline');
    return;
  }

  isSavingCloud = true;
  setSaveStatus('statusSaving');

  try {
    const groupRef = getGroupDocRef(grupo.id);
    const payload = {
      order: typeof grupo.order === 'number' ? grupo.order : 0,
      image: grupo.image || null,

      updatedAt: Date.now(),
      updatedBy: currentUser.uid
    };
    const confirmado = await runTransaction(db, async tx => {
      const snap = await tx.get(groupRef);
      if (!snap.exists() || snap.data().deleted || !membrosReais(snap.data())[currentUser.uid]) throw new Error('Group unavailable');
      const remoto = snap.data();
      // Compara os vínculos pelo conteúdo, sem depender da ordem das chaves.
      if (assinaturaMonetaria(remoto.vinculos || {}) !== assinaturaMonetaria(grupo.vinculos || {})) throw new Error("Participant links changed; reload group");
      if (moedaBase(remoto) !== moedaBase(grupo) || fatorMoeda(remoto) !== fatorMoeda(grupo) || moedaReferencia(remoto) !== moedaReferencia(grupo)) throw new Error("Group currency changed; reload group");
      tx.update(groupRef, payload);
      return {...remoto,...payload};
    });
    cloudGroupsCache[grupo.id] = normalizarEstruturaGrupo(grupo.id, confirmado);
    if(state.grupos[grupo.id]) {
      state.grupos[grupo.id].updatedAt = confirmado.updatedAt;
      state.grupos[grupo.id].gastos=sobreporFila(cloudGroupsCache[grupo.id],filaOffline).gastos;
    }
    salvarEstadoLocal();
    const agora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    setSaveStatus('statusSyncedAt', { time: agora });
  } catch (err) {
    console.error('Erro ao salvar grupo no Firestore:', err);
    setSaveStatus('statusSaveError');
    return false;
  } finally {
    setTimeout(() => {
      isSavingCloud = false;
    }, 300);
  }
}

function renomearNomeEmGrupo(grupo, nomeAntigo, nomeNovo) {
  if (!grupo || !nomeAntigo || !nomeNovo) return false;
  if (nomeAntigo === nomeNovo) return false;

  let alterou = false;
  const alvoAntigo = normalizarTexto(nomeAntigo);
  const alvoNovo = normalizarTexto(nomeNovo);

  const substituirNome = (valor) => {
    if (!valor || typeof valor !== 'string') return valor;
    if (valor === nomeAntigo || normalizarTexto(valor) === alvoAntigo) {
      alterou = true;
      return nomeNovo;
    }
    return valor;
  };

  if (Array.isArray(grupo.pessoas)) {
    const jaTemNovo = grupo.pessoas.some(p => normalizarTexto(p) === alvoNovo && normalizarTexto(p) !== alvoAntigo);
    const mapeadas = [];
    for (const p of grupo.pessoas) {
      if (p === nomeAntigo || normalizarTexto(p) === alvoAntigo) {
        alterou = true;
        if (!jaTemNovo && !mapeadas.some(x => normalizarTexto(x) === alvoNovo)) {
          mapeadas.push(nomeNovo);
        }
      } else if (!mapeadas.some(x => normalizarTexto(x) === normalizarTexto(p))) {
        mapeadas.push(p);
      }
    }
    grupo.pessoas = mapeadas;
  }

  if (Array.isArray(grupo.participantesSemApp)) {
    const semAppAtualizada = [];
    for (const p of grupo.participantesSemApp) {
      const prox = substituirNome(p);
      if (!semAppAtualizada.some(x => normalizarTexto(x) === normalizarTexto(prox))) {
        semAppAtualizada.push(prox);
      }
    }
    grupo.participantesSemApp = semAppAtualizada;
  }

  if (grupo.meuParticipante === nomeAntigo || normalizarTexto(grupo.meuParticipante) === alvoAntigo) {
    grupo.meuParticipante = nomeNovo;
    alterou = true;
  }
  if (!modoVisitante && grupo.id && meByGroupCache[grupo.id]) {
    if (meByGroupCache[grupo.id] === nomeAntigo || normalizarTexto(meByGroupCache[grupo.id]) === alvoAntigo) {
      meByGroupCache[grupo.id] = nomeNovo;
      salvarIdentidadesLocais();
    }
  }

  if (Array.isArray(grupo.gastos)) {
    grupo.gastos = grupo.gastos.map(g => {
      if (!g || typeof g !== 'object') return g;

      if (g.tipo === 'pagamento') {
        const novoDe = substituirNome(g.de);
        const novoPara = substituirNome(g.para);
        return {
          ...g,
          de: novoDe,
          para: novoPara
        };
      }

      const novoPagador = g.pagadorNaoIdentificado ? null : substituirNome(g.pagador);
      const novosParticipantes = Array.isArray(g.participantes)
        ? g.participantes.map(p => substituirNome(p))
        : g.participantes;

      let novaDivisao = g.divisao;
      if (g.divisao && typeof g.divisao === 'object') {
        novaDivisao = {};
        for (const [k, v] of Object.entries(g.divisao)) {
          const chaveAtualizada = substituirNome(k);
          novaDivisao[chaveAtualizada] = (novaDivisao[chaveAtualizada] || 0) + (Number(v) || 0);
        }
      }

      let novasCotas = g.cotas;
      if (g.cotas && typeof g.cotas === 'object') {
        novasCotas = {};
        for (const [k, v] of Object.entries(g.cotas)) {
          const chaveAtualizada = substituirNome(k);
          novasCotas[chaveAtualizada] = (novasCotas[chaveAtualizada] || 0) + (Number(v) || 0);
        }
      }

      return {
        ...g,
        pagador: novoPagador,
        ...(novosParticipantes !== undefined ? { participantes: novosParticipantes } : {}),
        ...(novaDivisao !== undefined ? { divisao: novaDivisao } : {}),
        ...(novasCotas !== undefined ? { cotas: novasCotas } : {})
      };
    });
  }

  return alterou;
}

function assinarGrupoAtivo(groupId) {
  if (unsubscribeGroupDoc) {
    unsubscribeGroupDoc();
    unsubscribeGroupDoc = null;
  }
  if (!groupId || !currentUser) return;

  const uid = currentUser.uid;
  const sessao = contaSessao;
  const conexao = geracaoConexao;
  const vigente = () => currentUser?.uid === uid && auth.currentUser === currentUser && contaSessao === sessao && state.grupoAtivoId === groupId;
  const groupRef = getGroupDocRef(groupId);
  unsubscribeGroupDoc = onSnapshot(groupRef, (snap) => {
    if (!vigente() || isSavingCloud || gravandoLocal || sincronizandoOffline || snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
    marcarServidorConfirmado(conexao);
    if (!snap.exists()) {
      fotosDosGrupos.apagar(groupId);
      atualizarFotosDosParticipantes(groupId);
    }
    if (snap.exists()) {
      const data = snap.data();
      registrarFonteArquivo(groupId, data);
      const norm = normalizarEstruturaGrupo(groupId, data);
      state.grupos[groupId] = sobreporFila(norm,filaOffline);
      cloudGroupsCache[groupId] = norm;
      void verificarArquivosAutomaticos(groupId);
      salvarEstadoLocal();
      if (state.grupoAtivoId === groupId) {
        renderTudo();
      }
      const agora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      setSaveStatus('statusSyncedAt', { time: agora });
    }
  }, (err) => {
    if (!vigente()) return;
    if (err.code === 'permission-denied') {
      fotosDosGrupos.apagar(groupId);
      atualizarFotosDosParticipantes(groupId);
      delete state.grupos[groupId];
      delete cloudGroupsCache[groupId];
      salvarEstadoLocal();
      abrirTelaListaGrupos(true);
      renderSeletorGrupos();
    }
    console.warn('Erro no listener do grupo:', err);
    setSaveStatus('statusOffline');
  });
}



async function carregarGruposDoUsuario(userData) {
  const fim = diag.tempo("grupos");
  try {
  if (!currentUser) return;
  const groupIds = Array.isArray(userData?.groupIds) ? userData.groupIds : [];

  if (groupIds.length === 0) {
    state = { grupos: {}, grupoAtivoId: DEFAULT_GROUP_ID };
    unsubscribeGroupDoc?.();
    unsubscribeGroupDoc = null;
    salvarEstadoLocal();
    abrirTelaListaGrupos(true);
    return;
  }

  const uid = currentUser.uid, sessao = contaSessao;
  const vigente = () => currentUser?.uid === uid && auth.currentUser === currentUser && contaSessao === sessao;
  const novosGrupos = {};
  const resultados = await mapearLimitadoV371(groupIds, 4, async gid => {
    try {
      const snap = await getDocFromServer(getGroupDocRef(gid));
      if (snap.exists() && vigente()) {
        registrarFonteArquivo(gid, snap.data());
        diagnosticarGrupoV371(gid, snap.data());
        const norm = normalizarEstruturaGrupo(gid, snap.data());
        return {norm};
      }
    } catch (e) {
      console.warn(`Erro ao carregar grupo ${gid}:`, e);
      if (e.code === 'permission-denied') return { denied: true };
      if (vigente() && e.code !== 'permission-denied' && state.grupos[gid]) {
        return {fallback: normalizarEstruturaGrupo(gid, state.grupos[gid])};
      }
    }
  });
  if (!vigente()) return;
  groupIds.forEach((gid,i)=>{const r=resultados[i]; if(r?.norm){cloudGroupsCache[gid]=r.norm; novosGrupos[gid]=sobreporFila(r.norm,filaOffline);} else if(r?.fallback) novosGrupos[gid]=r.fallback; else if(r?.denied){fotosDosGrupos.apagar(gid); delete state.grupos[gid]; delete cloudGroupsCache[gid];}});

  if (!Object.keys(novosGrupos).length && resultados.some(r => !r?.denied)) {
    salvarEstadoLocal();
    throw new Error("Groups unavailable");
  }
  state.grupos = novosGrupos;
  const preferredId = userData?.activeGroupId;
  if (!state.grupos[state.grupoAtivoId]) {
    state.grupoAtivoId = state.grupos[preferredId] ? preferredId : Object.keys(state.grupos)[0];
    if (telaAtiva === 'detalhe') abrirTelaListaGrupos(true);
  }

  salvarEstadoLocal();
  assinarGrupoAtivo(state.grupoAtivoId);
  renderTudo();
  } finally { fim(); }
}

function consumirConviteDaURL() {
  const url = new URL(location.href);
  const params = new URLSearchParams(url.search);
  if (!(params.has('grupo') || params.has('group') || params.has('convite'))) return null;
  // Consome a navegação antes da consulta: cancelar, falhar ou reconectar não repete o convite.
  for (const key of ['grupo', 'group', 'convite']) url.searchParams.delete(key);
  history.replaceState(history.state, '', url);
  return params;
}

async function processarConviteDaURL(params) {
  if (!params) return;
  const sessao = contaSessao;
  try {
    await abrirConvites(params);
  } catch (e) {
    if (sessao === contaSessao) avisarFalhaConvite(e);
  }
}

function assinarPerfilUsuario(uid) {
  if (unsubscribeUserDoc) {
    unsubscribeUserDoc();
    unsubscribeUserDoc = null;
  }
  if (!uid) return;

  const sessao = contaSessao;
  const userRef = getUserProfileRef(uid);
  unsubscribeUserDoc = onSnapshot(userRef, async (snap) => {
    if (currentUser?.uid !== uid || contaSessao !== sessao || !snap.exists() || isSavingCloud || snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
    const data = snap.data();
    if (data.displayName && data.displayName !== currentUserName) {
      salvarNomeUsuarioLocal(data.displayName);
      renderAuthUI();
      renderTudo();
    }
    contaAplicarPerfil(data);
    void receberAprendizadoV34(data);
    renderSeletorGrupos();
    void verificarArquivosAutomaticos();
    const groupIds = Array.isArray(data.groupIds) ? data.groupIds : [];
    let mudouLista = false;

    for (const gid of groupIds) {
      if (!state.grupos[gid]) {
        mudouLista = true;
        try {
          const gSnap = await getDocFromServer(getGroupDocRef(gid));
          if (currentUser?.uid !== uid || contaSessao !== sessao) return;
          if (gSnap.exists()) {
            registrarFonteArquivo(gid, gSnap.data());
            const norm = normalizarEstruturaGrupo(gid, gSnap.data());
            state.grupos[gid] = norm;
            cloudGroupsCache[gid] = norm;
          }
        } catch {}
      }
    }

    if (!state.grupos[state.grupoAtivoId] && data.activeGroupId && state.grupos[data.activeGroupId]) {
      state.grupoAtivoId = data.activeGroupId;
      assinarGrupoAtivo(state.grupoAtivoId);
      mudouLista = true;
    }

    if (mudouLista) {
      salvarEstadoLocal();
      renderTudo();
    }
  }, async error => {
    if (error.code !== 'permission-denied' || currentUser?.uid !== uid || contaSessao !== sessao) return;
    const deletion = await groupCommand('accountDeletionStatus').catch(() => null);
    if (currentUser?.uid !== uid || contaSessao !== sessao) return;
    if (deletion?.completed) await concluirExclusaoLocal(uid);
    else if (deletion?.pending) await signOut(auth);
  });
}

// ===== 08. AUTENTICAÇÃO =====
async function solicitarRedefinicaoSenha(email) {
  try { await sendPasswordResetEmail(auth, email); }
  catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
  }
}

function mostrarFeedbackAuth(msg, tipo = 'err') {
  const box = document.getElementById('auth-feedback');
  if (!box) return;
  if (!msg) {
    box.textContent = '';
    box.className = 'auth-feedback hidden';
    return;
  }
  box.textContent = msg;
  box.className = `auth-feedback ${tipo}`;
}

// Validação de novas senhas, sem restringir o login de contas existentes.
function requisitosSenha(senha) {
  return { length: Array.from(senha).length >= 6, letter: /\p{L}/u.test(senha), number: /[0-9]/.test(senha) };
}
function senhaNovaValida(senha) { return Object.values(requisitosSenha(senha)).every(Boolean); }
function atualizarRequisitosSenha(listaId, senhaId, confirmId) {
  const senha = document.getElementById(senhaId).value;
  const confirm = document.getElementById(confirmId).value;
  const regras = { ...requisitosSenha(senha), match: senha.length > 0 && senha === confirm };
  document.querySelectorAll(`#${listaId} [data-rule]`).forEach(item => {
    const ok = regras[item.dataset.rule];
    item.classList.toggle('rule-ok', ok);
    item.querySelector('.password-rule-mark').textContent = ok ? '✓' : '○';
  });
}
function atualizarRequisitosCadastro() { atualizarRequisitosSenha('auth-password-rules','auth-password','auth-confirm-password'); }
function atualizarRequisitosConta() { atualizarRequisitosSenha('account-password-rules','conta-senha-nova','conta-senha-repetir'); }
function setModoAuth(novoModo) {
  authMode = novoModo;
  document.querySelectorAll('#auth-mode-tabs .auth-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.authMode === novoModo);
  });

  const nameGroup = document.getElementById('auth-name-group');
  const nameInput = document.getElementById('auth-name');
  const isRegister = novoModo === 'register';
  document.getElementById('auth-consent-section').classList.toggle('hidden', !isRegister);
  if (!isRegister) document.getElementById('auth-consent').checked = false;

  if (nameGroup) {
    nameGroup.classList.toggle('hidden', !isRegister);
  }
  if (nameInput) {
    nameInput.required = isRegister;
    nameInput.disabled = !isRegister;
    if (!isRegister) nameInput.value = '';
  }

  const btnSubmit = document.getElementById('btn-submit-auth');
  if (btnSubmit) {
    btnSubmit.textContent = isRegister ? t('authSubmitRegisterBtn') : t('authSubmitLoginBtn');
  }
  const confirm = document.getElementById('auth-confirm-password');
  document.getElementById('auth-confirm-group').classList.toggle('hidden', !isRegister);
  document.getElementById('auth-password-rules').classList.toggle('hidden', !isRegister);
  confirm.required = isRegister;
  confirm.disabled = !isRegister;
  if (!isRegister) confirm.value = '';
  atualizarRequisitosCadastro();
  document.getElementById('btn-reset-senha').classList.toggle('hidden', isRegister);
  document.getElementById('auth-password').autocomplete = isRegister ? 'new-password' : 'current-password';
  mostrarFeedbackAuth('');
}

// Contas anteriores ao lançamento ficam dispensadas da verificação.
function precisaVerificarEmail(user) {
  return !!user && !user.emailVerified;
}
function mostrarVerificacao(user) {
  const pending = precisaVerificarEmail(user);
  for (const id of ['form-auth','auth-mode-tabs','btn-login-google','auth-divider-login']) {
    document.getElementById(id).classList.toggle('hidden', pending);
  }
  document.getElementById('auth-verification').classList.toggle('hidden', !pending);
  atualizarBotaoVerificacao();
}
// Intervalo local por UID, persistido para sobreviver ao recarregamento.
let verificacaoEnviando = false;
let verificacaoTimer = null;
const verificacaoPrazos = new Map();
function prazoVerificacao(user) {
  if (!user) return 0;
  let salvo = 0;
  try { salvo = Number(localStorage.getItem('splitrao_verify_until_' + user.uid)) || 0; } catch {}
  return Math.max(salvo, verificacaoPrazos.get(user.uid) || 0);
}
function iniciarPrazoVerificacao(user) {
  const prazo = Date.now() + 60000;
  verificacaoPrazos.set(user.uid, prazo);
  try { localStorage.setItem('splitrao_verify_until_' + user.uid, String(prazo)); } catch {}
}
function atualizarBotaoVerificacao() {
  clearTimeout(verificacaoTimer);
  const user = auth.currentUser;
  const btn = document.getElementById('auth-resend');
  const segundos = Math.max(0, Math.ceil((prazoVerificacao(user) - Date.now()) / 1000));
  btn.disabled = verificacaoEnviando || segundos > 0 || !user;
  btn.textContent = t('verifyResend') + (segundos ? ` (${segundos}s)` : '');
  if (segundos && precisaVerificarEmail(user)) verificacaoTimer = setTimeout(atualizarBotaoVerificacao, 250);
}
async function enviarVerificacao(user) {
  if (verificacaoEnviando || prazoVerificacao(user) > Date.now()) return;
  verificacaoEnviando = true;
  atualizarBotaoVerificacao();
  try {
    auth.languageCode = currentLang;
    await sendEmailVerification(user);
    iniciarPrazoVerificacao(user);
    mostrarFeedbackAuth(t('verifySent'), 'ok');
  } catch (err) {
    if (['auth/too-many-requests','auth/quota-exceeded'].includes(err?.code)) iniciarPrazoVerificacao(user);
    console.warn('Falha no envio de verificação:', err?.code);
    throw err;
  } finally {
    verificacaoEnviando = false;
    atualizarBotaoVerificacao();
  }
}

function iniciaisOcean(nome) {
  return nome.trim().split(/\s+/u, 2).map(parte => Array.from(parte)[0] || '').join('').toLocaleUpperCase();
}

function escopoFotosDoGrupo(grupo) {
  const uid = currentUser?.uid;
  if (!uid || modoVisitante || telaAtiva !== 'detalhe' || grupo.deleted ||
      auth.currentUser !== currentUser || !membrosReais(grupo)[uid]) return null;
  const vinculos = Object.entries(grupo.vinculos || {});
  const membros = membrosReais(grupo);
  const participantes = vinculos.filter(([outro, nome]) => outro !== uid && membros[outro] && grupo.pessoas.includes(nome));
  return JSON.stringify([uid, contaSessao, participantes.sort()]);
}

function carregarFotosDoGrupo(grupo, escopo = escopoFotosDoGrupo(grupo), forcar = false) {
  if (!escopo) return;
  const [uid, , vinculos] = JSON.parse(escopo);
  if (revalidarFotosAoVoltar?.uid === uid && revalidarFotosAoVoltar.grupo === grupo.id) {
    revalidarFotosAoVoltar = null;
    forcar = true;
  }
  fotosDosGrupos.carregar(grupo.id, escopo, known => groupCommand('groupPhotos', { groupId: grupo.id, known }),
    new Set(vinculos.map(([uid]) => uid)), forcar);
}

function atualizarFotosDosParticipantes(grupoId = state.grupoAtivoId, escopo) {
  const grupo = state.grupos[grupoId];
  if (!grupo || state.grupoAtivoId !== grupoId) return;
  const atual = escopoFotosDoGrupo(grupo);
  if (escopo && atual !== escopo) return;
  const fotos = atual && fotosDosGrupos.ler(grupoId, atual);
  for (const avatar of document.querySelectorAll('.ocean-person-avatar[data-foto-grupo]')) {
    if (avatar.dataset.fotoGrupo !== grupoId) continue;
    avatar.querySelector('img')?.remove();
    adicionarFotoDiretorio(avatar, fotos?.get(avatar.dataset.fotoUid));
  }
}

function retratoOcean(nome, daConta) {
  const retrato = document.createElement('span');
  retrato.className = 'ocean-person-avatar';
  retrato.setAttribute('aria-hidden', 'true');
  retrato.textContent = iniciaisOcean(nome);
  const foto = daConta && !modoVisitante && imagemSegura(contaPrefs.photo ?? currentUser?.photoURL);
  if (foto) adicionarImagemAvatar(retrato, foto);
  return retrato;
}

function renderAuthUI() {
  document.getElementById("btn-diagnostico-v373")?.classList.toggle("hidden", !diag.autorizado());
  const loggedBox = document.getElementById('user-logged-box');
  const initials = document.getElementById('user-initials');
  const avatar = document.getElementById('user-avatar');
  const mainApp = document.getElementById('main-app');
  const authGate = document.getElementById('auth-gate');
  document.getElementById('ocean-sync-logo').disabled = modoVisitante || !currentUser;

  document.body.classList.toggle("modo-visitante",modoVisitante);
  document.getElementById('invite-bell383').classList.toggle('hidden',modoVisitante||!currentUser);
  document.getElementById('conta-tab-privacy').classList.toggle('hidden',modoVisitante||!currentUser);
  if (modoVisitante) {
    loggedBox?.classList.remove("hidden");
    initials.textContent = iniciaisOcean(currentUserName || t('guest38'));
    avatar?.classList.add("hidden");
    mainApp?.classList.remove("hidden"); authGate?.classList.add("hidden");
  } else if (currentUser) {
    loggedBox?.classList.remove('hidden');
    const rotulo = currentUserName || currentUser.displayName || t('genericUser');
    initials.textContent = iniciaisOcean(rotulo);
    contaAtualizarAvatar();
    mainApp?.classList.remove('hidden');
    authGate?.classList.add('hidden');
  } else {
    loggedBox?.classList.add('hidden');
    mainApp?.classList.add('hidden');
    authGate?.classList.remove('hidden');
  }
}

function traduzirErroAuth(err) {
  const code = err?.code || '';
  const mapa = {
    'auth/invalid-email': t('authInvalidEmail'),
    'auth/user-not-found': t('authUserNotFound'),
    'auth/wrong-password': t('authWrongPassword'),
    'auth/invalid-credential': t('authInvalidCredential'),
    'auth/email-already-in-use': t('authEmailInUse'),
    'auth/weak-password': t('authWeakPassword'),
    'auth/popup-closed-by-user': t('authPopupClosed'),
    'auth/network-request-failed': t('authNetwork'),
    'auth/too-many-requests': t('verifyRateLimit'),
    'auth/quota-exceeded': t('verifyRateLimit')
  };
  return mapa[code] || t('authGeneric');
}

async function aplicarPersistenciaEscolhida() {
  const chk = document.getElementById('chk-manter-conectado');
  const manter = chk ? chk.checked : true;
  await setPersistence(auth, manter ? browserLocalPersistence : browserSessionPersistence);
}

// ===== 38.2.1. INTENÇÃO EXPLÍCITA DE MIGRAÇÃO =====
let intencaoVisitante3821 = null;
let autenticacaoMigracao3821 = null;
const chaveIntencao3821 = 'splitrao-guest-transfer-uid';
function registrarIntencao3821(uid) {
  if(uid) sessionStorage.setItem(chaveIntencao3821, uid);
  else sessionStorage.removeItem(chaveIntencao3821);
}
const CONSENTIMENTO_INICIAL = 'v40.7.1.2';
const chaveConsentimento = uid => 'splitrao-initial-directory:' + uid;
const consentimentosLocais = new Map();

function lerConsentimento(uid) {
  try { return consentimentosLocais.get(uid) ?? localStorage.getItem(chaveConsentimento(uid)); }
  catch { return consentimentosLocais.get(uid) ?? null; }
}

function guardarConsentimento(uid, valor) {
  if (valor) consentimentosLocais.set(uid, valor);
  else consentimentosLocais.delete(uid);
  try {
    if (valor) localStorage.setItem(chaveConsentimento(uid), valor);
    else localStorage.removeItem(chaveConsentimento(uid));
  } catch { /* O aceite ainda vale durante a sessao atual. */ }
}

async function publicarConsentimentoInicial(user) {
  if (lerConsentimento(user.uid) !== CONSENTIMENTO_INICIAL) return;
  try {
    await groupCommand('initializeDirectory', { accepted:true, textVersion:CONSENTIMENTO_INICIAL });
    guardarConsentimento(user.uid, null);
  } catch (erro) {
    // Preserva a escolha para a proxima ativacao sem bloquear o uso do aplicativo.
    console.warn('Consentimento inicial pendente:', erro.code || 'unavailable');
  }
}

async function autenticarComIntencao3821(acao, permitir, consentimento = null) {
  let liberar;
  autenticacaoMigracao3821 = new Promise(resolve=>{liberar=resolve;});
  try {
    const cred=await acao();
    if (consentimento && getAdditionalUserInfo(cred)?.isNewUser) guardarConsentimento(cred.user.uid, consentimento);
    registrarIntencao3821(permitir(cred) ? cred.user.uid : null);
    intencaoVisitante3821=null;
    return cred;
  } finally { liberar(); autenticacaoMigracao3821=null; }
}

function initAuthListeners() {
  for (const id of ['auth-password','auth-confirm-password']) document.getElementById(id).addEventListener('input', atualizarRequisitosCadastro);
  document.querySelectorAll('[data-password-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const field = document.getElementById(btn.dataset.passwordToggle);
      const visible = field.type === 'password';
      field.type = visible ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(visible));
      btn.setAttribute('aria-label', t(visible ? 'hidePassword' : 'showPassword'));
      btn.dataset.i18nAriaLabel = visible ? 'hidePassword' : 'showPassword';
    });
  });
  document.getElementById('auth-resend').addEventListener('click', async () => {
    try { if (auth.currentUser) await enviarVerificacao(auth.currentUser); }
    catch (err) { mostrarFeedbackAuth(traduzirErroAuth(err)); }
  });
  document.getElementById('auth-check').addEventListener('click', async () => {
    const user = auth.currentUser;
    if (!user) return;
    const btn = document.getElementById('auth-check');
    btn.disabled = true;
    try {
      await reload(user);
      if (precisaVerificarEmail(user)) mostrarFeedbackAuth(t('verifyPending'));
      else { await getIdToken(user, true); await processarSessaoAuth(user); }
    } catch (err) { mostrarFeedbackAuth(traduzirErroAuth(err)); }
    finally { btn.disabled = false; }
  });
  document.getElementById('auth-verification-exit').addEventListener('click', () => signOut(auth).catch(err => mostrarFeedbackAuth(traduzirErroAuth(err))));

  document.querySelectorAll('#auth-mode-tabs .auth-tab').forEach(btn => {
    btn.addEventListener('click', () => setModoAuth(btn.dataset.authMode));
  });

  document.getElementById('btn-login-google')?.addEventListener('click', async () => {
    mostrarFeedbackAuth('');

    try {
      await aplicarPersistenciaEscolhida();
      await autenticarComIntencao3821(()=>signInWithPopup(auth, googleProvider), cred=>intencaoVisitante3821==='transferir' || (intencaoVisitante3821==='cadastro' && getAdditionalUserInfo(cred)?.isNewUser), 'google');
    } catch (err) {
      mostrarFeedbackAuth(traduzirErroAuth(err), 'err');
    }
  });

  document.getElementById('btn-reset-senha')?.addEventListener('click', async () => {
    const email = document.getElementById('auth-email')?.value?.trim();
    if (!email) {
      mostrarFeedbackAuth(t('authEnterEmailFirst'), 'err');
      return;
    }
    try {
      await solicitarRedefinicaoSenha(email);
      mostrarFeedbackAuth(t('authResetSentMsg'), 'ok');
    } catch (err) {
      mostrarFeedbackAuth(traduzirErroAuth(err), 'err');
    }
  });

  document.getElementById('form-auth')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const isRegister = authMode === 'register';
    const aceitouPrivacidade = isRegister && document.getElementById('auth-consent').checked;
    const nomeCadastro = isRegister ? (document.getElementById('auth-name')?.value?.trim() || '') : '';
    const email = document.getElementById('auth-email')?.value?.trim() || '';
    const senha = document.getElementById('auth-password')?.value || '';
    if (!email || !senha) return;
    if (isRegister && !nomeCadastro) return;
    if (isRegister && !nomeDentroDoLimite(nomeCadastro)) { mostrarFeedbackAuth(t('nameLimit20'), 'err'); return; }
    if (isRegister && !senhaNovaValida(senha)) { mostrarFeedbackAuth(t('passwordPolicyError')); return; }
    if (isRegister && senha !== document.getElementById('auth-confirm-password').value) { mostrarFeedbackAuth(t('passwordMismatch')); return; }

    mostrarFeedbackAuth('');

    try {
      await aplicarPersistenciaEscolhida();
      if (!isRegister) {
        await autenticarComIntencao3821(()=>signInWithEmailAndPassword(auth, email, senha), ()=>intencaoVisitante3821==='transferir');
      } else {
        const cred = await autenticarComIntencao3821(()=>createUserWithEmailAndPassword(auth, email, senha), ()=>intencaoVisitante3821==='cadastro' || intencaoVisitante3821==='transferir', aceitouPrivacidade ? CONSENTIMENTO_INICIAL : null);
        if (cred.user) {
          await updateProfile(cred.user, { displayName: nomeCadastro });
          await enviarVerificacao(cred.user);
        }
      }
    } catch (err) {
      mostrarFeedbackAuth(traduzirErroAuth(err), 'err');
    }
  });


  onAuthStateChanged(auth, processarSessaoAuth);
}

async function sairDaConta() {
  if (modoVisitante) return sairVisitante38();
  const user = currentUser, sessao = contaSessao;
  if (!user || user !== auth.currentUser || saidaEmCurso) return;
  const vigente = () => user === auth.currentUser && sessao === contaSessao;
  saidaEmCurso = user;
  try {
    await gravacaoFilaAtual;
    const fila = await lerFila(user.uid);
    if (!vigente()) return;
    if (fila.length) {
      const lockName = 'splitrao-sync-' + user.uid;
      const locks = await navigator.locks?.query().catch(() => null);
      if (!vigente()) return;
      const podeDescartar = locks && !locks.held.some(lock => lock.name === lockName) &&
        !sincronizandoOffline && fila.every(op => op.version === 2 && !op.legacy && !op.command);
      const escolha = await janelaV364(t(navigator.onLine ? 'logoutPendingMessage' : 'logoutOfflinePendingMessage'), {
        titulo: t('logoutTitle'), confirmar: true, acao: t('logoutKeepPending'),
        alternativa: t('logoutDiscardPending'), motivoAlternativa: podeDescartar ? '' : t('logoutDiscardLocked')
      });
      if (!escolha || !vigente()) return;
      if (escolha === 'alternative') {
        const confirmado = await janelaV364(t('logoutDiscardConfirm'), {
          titulo: t('logoutTitle'), confirmar: true, acao: t('logoutDiscardAndExit'), perigo: true
        });
        if (!confirmado || !vigente()) return;
        const descartadas = await navigator.locks.request(lockName, { ifAvailable: true }, lock =>
          lock && vigente() && !gravandoLocal && !sincronizandoOffline &&
          descartarFila(user.uid, new Set(fila.map(op => op.id))));
        if (!vigente()) return;
        if (!descartadas) { avisoV364(t('logoutDiscardUnavailable')); return; }
      } else {
        // A leitura aguarda a transação local e mantém os IDs e comandos originais.
        await lerFila(user.uid);
      }
    }
    if (vigente()) await signOut(auth);
  } catch {
    if (vigente()) avisoV364(t('logoutPersistenceError'));
  } finally {
    if (saidaEmCurso === user) saidaEmCurso = null;
    if (vigente()) void sincronizarOffline();
  }
}

async function concluirExclusaoLocal(uid) {
  if (auth.currentUser?.uid !== uid) return;
  await signOut(auth);
  for (const key of [STORAGE_KEY_LEGACY, USER_NAME_STORAGE_KEY, ME_BY_GROUP_STORAGE_KEY, ME_BY_GROUP_STORAGE_KEY+':'+uid, 'splitrao-budget-ack384:'+uid]) {
    localStorage.removeItem(key);
  }
  await removerCacheConta(uid).catch(() => {});
  location.reload();
}

let uidNavegacao = null;
function limparDetalhesDaSessao() {
  // As janelas podem permanecer montadas e invisíveis após a troca de conta.
  for (const id of [
    'grupo-destaque-nome', 'ocean-detail-title', 'ocean-participant-name', 'ocean-all-list',
    'lista-pessoas', 'lista-gastos', 'lista-acertos', 'ocean-balances', 'saldo-grupo-cabecalho',
    'meu-saldo-box', 'ocean-chart-legend', 'total-grupo-badge',
    'relatorio-titulo', 'relatorio-conteudo', 'stats-summary', 'stats-chart', 'stats-person',
    'stats-category', 'stats-year', 'stats-active-filters', 'ocean-stats-secondary',
    'ocean-stats-budget', 'ocean-budget-summary', 'orcamento-resumo', 'planejamento-v332',
    'orcamento-categorias-barras', 'orcamento-categorias-campos',
    'pagador-gasto', 'quitar-de', 'quitar-para', 'filtro-categoria',
    'sair-grupo-texto', 'arquivar-mensagem', 'arquivar-aviso'
  ]) document.getElementById(id)?.replaceChildren();
  document.querySelector('#ocean-donut svg')?.replaceChildren();
  for (const id of ['convite-link', 'quitar-obs', 'quitar-valor', 'busca-historico-input', 'orcamento-valor', 'novo-grupo-nome']) {
    const campo = document.getElementById(id);
    if (campo) campo.value = '';
  }
  const imagem = document.getElementById('grupo-destaque-img');
  imagem.removeAttribute('src');
  imagem.alt = '';
  imagem.classList.add('hidden');
  document.getElementById('grupo-destaque-fallback').classList.remove('hidden');
}

async function processarSessaoAuth(user) {
    if (auth.currentUser !== user) return;
    if (user?.uid !== currentUser?.uid && currentUser) document.getElementById('main-app').classList.add('hidden');
    if(user && autenticacaoMigracao3821) await autenticacaoMigracao3821;
    if(auth.currentUser !== user)return;
    modoVisitante=false; visitantePronto=false;
    document.getElementById("btn-visitante38").disabled=true;
    fecharDiagnosticoV373?.();
    document.getElementById('btn-fechar-convite')?.click();
    convites383.reset();
    diag.sessao(null);
    unsubscribeGroupDoc?.(); unsubscribeGroupDoc = null;
    unsubscribeUserDoc?.(); unsubscribeUserDoc = null;
    aprendizadoV34 = null;
    contaPrefs = {};
    arquivoExpandido=false; arquivoUltimaVerificacao=0; arquivoUidVerificacao=null;
    const sessao = ++contaSessao;
    invalidarConfirmacaoServidor();
    const vigente = () => sessao === contaSessao && (auth.currentUser?.uid ?? null) === (user?.uid ?? null);
    const mudouConta = uidNavegacao !== (user?.uid ?? null);
    uidNavegacao = user?.uid ?? null;
    if (mudouConta) {
      limparPaginasOcean();
      for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
      document.querySelectorAll('.modal-overlay').forEach(modal => modal.classList.add('hidden'));
      currentUserName = '';
      meByGroupCache = lerIdentidadesLocais(user?.uid);
      contaFotoRascunho = null;
      ultimoTextoWhatsApp = '';
      isSavingCloud = false;
      pixConsultasV362.clear();
      const idioma = idiomaInicial();
      if (idioma !== currentLang) { currentLang = idioma; aplicarIdiomaNaInterface(); }
      contaAplicarTema();
    }
    arqEl("modal-arquivar").classList.add("hidden"); arqEl("modal-arquivados").classList.add("hidden");
    for (const id of ['pix-key', 'pix-name', 'pix-city']) contaEl(id).value = '';
    contaEl('pix-consent').checked = false;
    pixSnapshot384 = null;
    pixDisponibilidadeV371.clear();
    if (mudouConta || document.querySelector('#v26-corpo .pix-payment')) {
      contaEl('v26-cancelar').click();
      contaEl('v26-corpo').replaceChildren();
    }
    contaEl('modal-conta').classList.add('hidden');
    contaEl('modal-conta-senha').classList.add('hidden');
    contaEl('modal-conta-excluir').classList.add('hidden');
    contaEl('conta-excluir-form').reset();
    clearTimeout(timerTentativaFinanceira);
    operacoesRemotasPausadas = false;
    erroOffline = false;
    fontesArquivo.clear();
    if (revalidarFotosAoVoltar?.uid !== user?.uid) revalidarFotosAoVoltar = null;
    fotosDosGrupos.sessao(user?.uid ?? null);
    cachePronto=false; sessaoRemotaPronta=false; filaOffline=[]; cloudGroupsCache={};
    assinaturaAlertasFinanceiros = '';
    state={grupoAtivoId:DEFAULT_GROUP_ID,grupos:{}};
    if (mudouConta) {
      cancelarEdicao();
      fecharModalQuitar();
      esconderToastUndo();
      limparDetalhesDaSessao();
      for (const id of ['auth-email','auth-password','auth-confirm-password']) contaEl(id).value = '';
      for (const id of ['conta-nome','conta-email']) contaEl(id).value = '';
      for (const id of ['user-avatar','conta-foto-img']) contaEl(id).removeAttribute('src');
    }
    mostrarVerificacao(user);
    if (precisaVerificarEmail(user)) {
      currentUser = null;
      renderAuthUI();
      return;
    }
    currentUser = user || null;
    diag.sessao(currentUser?.uid);
    const fimAbertura = diag.tempo('abertura');
    if (mudouConta) {
      history.replaceState(estadoNavegacao('lista'), '', location.href);
      abrirTelaListaGrupos(true);
    }
    if (currentUser) {
      const conviteDaURL = consumirConviteDaURL();
      convites383.start(currentUser);
      // Não exibir nem persistir nomes de outra sessão antes de carregar o perfil.
      salvarNomeUsuarioLocal(currentUser.displayName || currentUser.email?.split('@')[0] || '');
      setSaveStatus('statusConnecting');
      try {
        const uid=currentUser.uid;
        const aprendizado = new Aprendizado(uid);
        await aprendizado.carregar().catch(console.warn);
        if(!vigente()) return;
        aprendizadoV34=aprendizado;
        const cache=await lerCache(uid);
        diag.contar(cache && Object.keys(cache.grupos||{}).length ? "cacheHit" : "cacheMiss");
        const fila=await lerFila(uid);
        if(!vigente()) return;
        filaOffline=fila;
        cachePronto=true;
        // Preferências em chave separada, sem alterar a fila de despesas.
        const perfilLocal = await lerCache(['perfil', uid]).catch(()=>null);
        if(!vigente()) return;
        if(perfilLocal) contaAplicarPerfil(perfilLocal, false);
        for (const op of filaOffline) {
          const groupName = cache?.grupos?.[op.grupo]?.nome;
          if (!op.groupName && groupName) {
            op.groupName = groupName;
            if (op.reason || op.conflictId) {
              await atualizarOperacao(op, current => ({ ...current, groupName: current.groupName || groupName }));
              if (!vigente()) return;
            }
          }
        }
        atualizarStatusOffline();
        if(cache && Object.keys(cache.grupos||{}).length) {
          state=cache;
          for(const [id,g] of Object.entries(state.grupos)) state.grupos[id]=sobreporFila(g,filaOffline);
          renderAuthUI(); renderTudo(); atualizarStatusOffline(); fimAbertura(true);
          assinarGrupoAtivo(state.grupoAtivoId);
          if (filaOffline.length && navigator.onLine) void sincronizarOffline();
        }
        if(!navigator.onLine) { if(!cache) mostrarFeedbackAuth(t('offlineFirstSync')); return; }
        const conexao = geracaoConexao;
        let userData = await garantirPerfilUsuarioNaNuvem(currentUser);
        if(!vigente()) return;
        await publicarConsentimentoInicial(user);
        if(!vigente()) return;
        userData = await oferecerMigracao382(userData, uid);
        if(!vigente()) return;
        await carregarGruposDoUsuario(userData);
        if(!vigente()) return;
        sessaoRemotaPronta=true;
        marcarServidorConfirmado(conexao);
        contaAplicarPerfil(userData);
        await receberAprendizadoV34(userData);
        if(!vigente()) return;
        void sincronizarAprendizadoV34();
        renderAuthUI(); renderSeletorGrupos(); fimAbertura(true);
        void verificarArquivosAutomaticos();
        assinarPerfilUsuario(currentUser.uid);

        void sincronizarOffline();
        await processarConviteDaURL(conviteDaURL);
        if(!vigente()) return;
        await processarImportacaoPendenteSplitwise();
      } catch (e) {
        if (!vigente()) return;
        if (e.code === 'permission-denied' && emulators && currentUser?.uid === user.uid) {
          const deletion = await groupCommand('accountDeletionStatus').catch(() => null);
          if (deletion?.completed && currentUser?.uid === user.uid) {
            await concluirExclusaoLocal(user.uid);
            return;
          }
          if (deletion?.pending && currentUser?.uid === user.uid) {
            contaEl('conta-excluir-abrir').click();
            contaEl('conta-excluir-status').textContent = t('accountDeletePartial');
            return;
          }
        }
        console.error('Erro ao inicializar dados do usuário:', e);
        setSaveStatus('statusOffline');
        if (Object.keys(state.grupos).length) {
          renderAuthUI(); renderTudo();
        } else {
          mostrarFeedbackAuth(t(e.code === 'unavailable' ? 'groupBackendUnavailable3910' : 'offlineFirstSync'));
        }
      }
    } else {
      renderAuthUI();
      setSaveStatus('statusOffline');
      visitantePronto=!user; document.getElementById("btn-visitante38").disabled=!!user;
    }
}

// ===== 38. MODO VISITANTE — PRIMEIRA ETAPA =====
async function entrarVisitante38(){
  if(!visitantePronto || auth.currentUser || currentUser || modoVisitante)return;
  visitantePronto=false;
  try {
    const local=await lerVisitante();
    if(local?.migracaoUid){await janelaV364(t('migrationPending382'));return;}
    if(auth.currentUser || currentUser)return;
    const nome=local?.nomeConfirmado ? local.nome : await solicitarNomeVisitante381(local?.nome||'');
    if(!nome || auth.currentUser || currentUser)return;
    const sessao = ++contaSessao;
    intencaoVisitante3821=null; registrarIntencao3821(null);
    modoVisitante=true; currentUserName=nome;
    contaPrefs=local?.prefs||{};
    const aprendizado = new Aprendizado(['visitante','v38']);
    await aprendizado.carregar();
    if (contaSessao !== sessao || auth.currentUser || !modoVisitante) return;
    aprendizadoV34 = aprendizado;
    contaAplicarPerfil({accountPreferences:contaPrefs},false);
    state=local?.estado || {grupoAtivoId:DEFAULT_GROUP_ID,grupos:{}};
    if(!Object.keys(state.grupos).length){const g=criarGrupoPadrao(crypto.randomUUID(),t("guestGroup38"));state.grupoAtivoId=g.id;g.pessoas=[currentUserName];g.meuParticipante=currentUserName;g.updatedAt=Date.now();state.grupos[g.id]=g;}
    if(!local?.nomeConfirmado && local?.nome && local.nome!==nome){for(const g of Object.values(state.grupos)){if(g.meuParticipante===local.nome&&!g.guestNomePersonalizado381&&!g.pessoas.some(p=>p!==local.nome&&normalizarTexto(p)===normalizarTexto(nome)))renomearNomeEmGrupo(g,local.nome,nome);}}
    await salvarVisitante(state,currentUserName,contaPrefs);
    if(!modoVisitante||auth.currentUser||contaSessao!==sessao)return;
    renderAuthUI(); abrirTelaListaGrupos(); renderTudo(); void verificarArquivosAutomaticos();
    await processarImportacaoPendenteSplitwise();
  } catch(e){console.error(e);modoVisitante=false;renderAuthUI();mostrarFeedbackAuth(t("offlineLocalError"));}
  finally {visitantePronto=!auth.currentUser;}
}
async function sairVisitante38(cadastro=false, transferir=false){
  if(!modoVisitante||gravandoLocal||contaOcupada||arquivoOcupado||arquivoVerificando||orcSalvando)return;
  try{await salvarVisitante(state,currentUserName,contaPrefs);}catch(e){avisoV364(t("offlineLocalError"));return;}
  if (!modoVisitante || auth.currentUser) return;
  contaSessao++;
  intencaoVisitante3821=transferir?'transferir':cadastro?'cadastro':null; registrarIntencao3821(null);
  const nomeCadastro=currentUserName; contaFechar(); modoVisitante=false; aprendizadoV34=null; contaPrefs={}; currentUserName=""; state={grupoAtivoId:DEFAULT_GROUP_ID,grupos:{}}; cancelarEdicao(); fecharModalQuitar(); setMenu3DotsHomeAberto(false); renderAuthUI(); setModoAuth(cadastro?"register":"login"); if(cadastro)document.getElementById("auth-name").value=nomeCadastro;
}
document.getElementById("btn-visitante38").onclick=entrarVisitante38;
for(const id of ['btn-cadastro38','btn-cadastro-grupo381','btn-cadastro-config381'])document.getElementById(id).onclick=()=>sairVisitante38(true);
document.getElementById('btn-transferir-config3821').onclick=()=>sairVisitante38(false,true);
// Primeiro acesso: diálogo local, sem autenticação ou dados pessoais adicionais.
function solicitarNomeVisitante381(anterior){
 const d=document.getElementById('guest-name381'), f=d.querySelector('form'), i=d.querySelector('input');
 i.value=anterior===t('guest38')?'':anterior;
 return new Promise(resolve=>{d.returnValue=''; f.onsubmit=e=>{e.preventDefault();if(!nomeDentroDoLimite(i.value.trim(), anterior || '')) { avisoV364(t('nameLimit20')); return; }if(i.value.trim())d.close('ok');};d.querySelector('.guest-close381').onclick=()=>d.close();d.onclose=()=>resolve(d.returnValue==='ok'?i.value.trim():null);d.showModal();i.focus();});
}

// ===== 09. INTERNACIONALIZAÇÃO (I18N) =====
function atualizarMetadadosIdiomas() {
  for (const idioma of [...idiomasDisponiveis, 'x-default']) {
    let link = document.head.querySelector(`link[rel="alternate"][hreflang="${idioma}"]`);
    if (!link) {
      link = document.createElement('link');
      link.rel = 'alternate';
      link.hreflang = idioma;
      document.head.append(link);
    }
    link.href = new URL(idioma === 'x-default' ? './' : idioma, raizIdiomas).href;
  }
}

function atualizarSeletorIdiomaUI() {
  document.querySelectorAll('.lang-dropdown').forEach(dropdown => {
    dropdown.querySelector('.lang-current-code').textContent = currentLang.toUpperCase();
    dropdown.querySelectorAll('.lang-option').forEach(opt => {
      const ativo = opt.dataset.lang === currentLang;
      opt.classList.toggle('active', ativo);
      opt.setAttribute('aria-pressed', String(ativo));
    });
  });
}

function aplicarIdiomaNaInterface() {
  document.documentElement.lang = currentLang === 'pt' ? 'pt-BR' : currentLang;
  atualizarMetadadosIdiomas();

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    const trad = t(key);
    if (trad) textoComIcone(el, trad, key);
    
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.dataset.i18nPlaceholder;
    const trad = t(key);
    if (trad) el.placeholder = trad;
  });

  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.dataset.i18nTitle;
    const trad = t(key);
    if (trad) el.title = trad;
  });

  document.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
    el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel));
  });

  for(const id of ['moeda-gasto','novo-grupo-moeda','quitar-moeda']) preencherMoedas(document.getElementById(id));
  atualizarTituloQuitar();
  hidratarIcones();
  atualizarSeletorIdiomaUI();

  setModoAuth(authMode);
  atualizarBotaoVerificacao();
  atualizarLabelDataGasto();
  atualizarDataQuitacao();
  atualizarSeletorMoedaUI();

  const btnSubmitGasto = document.getElementById('btn-submit-gasto');
  const editIdAtual = document.getElementById('edit-gasto-id')?.value || '';
  if (btnSubmitGasto) {
    textoComIcone(btnSubmitGasto, editIdAtual ? t('updateExpenseBtn') : t('saveExpenseBtn'), editIdAtual ? 'updateExpenseBtn' : 'saveExpenseBtn');
  }

  renderTudo();
}

function fecharMenusIdioma() {
  document.querySelectorAll('.lang-dropdown').forEach(dropdown => {
    dropdown.querySelector('.lang-menu')?.classList.add('hidden');
    dropdown.querySelector('.lang-current-btn')?.setAttribute('aria-expanded', 'false');
  });
}

function initLanguageSwitcher() {
  document.querySelectorAll('.lang-dropdown').forEach(dropdown => {
    const trigger = dropdown.querySelector('.lang-current-btn');
    const menu = dropdown.querySelector('.lang-menu');

    trigger?.addEventListener('click', (e) => {
      e.stopPropagation();
      const estavaFechado = menu?.classList.contains('hidden');
      fecharMenusIdioma();
      if (estavaFechado) {
        menu?.classList.remove('hidden');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });

    dropdown.querySelectorAll('.lang-option').forEach(opt => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        const novoLang = opt.dataset.lang;
        fecharMenusIdioma();
        if (!idiomaValido(novoLang)) return;
        localStorage.setItem(LANG_STORAGE_KEY, novoLang);
        atualizarCaminhoIdioma(novoLang);
        if (novoLang !== currentLang) {
          currentLang = novoLang;
          aplicarIdiomaNaInterface();
        }
        trigger.focus();
      });
    });
  });

  document.addEventListener('click', fecharMenusIdioma);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const aberto = document.querySelector('.lang-current-btn[aria-expanded="true"]');
    if (aberto) { fecharMenusIdioma(); aberto.focus(); }
  });
}

// Um clique no fundo só fecha a janela se o gesto também começou e terminou ali.
let gestoDeJanela;
document.addEventListener('pointerdown', event => {
  if (event.isPrimary) gestoDeJanela = { inicio: event.target, fim: null };
}, true);
document.addEventListener('pointerup', event => {
  if (event.isPrimary && gestoDeJanela) gestoDeJanela.fim = document.elementFromPoint(event.clientX, event.clientY);
}, true);
document.addEventListener('pointercancel', () => { gestoDeJanela = null; }, true);
document.addEventListener('click', event => {
  const gesto = gestoDeJanela;
  gestoDeJanela = null;
  if (!gesto || event.detail === 0 || !event.target.matches('.modal-overlay, .modal-gasto-overlay, dialog')) return;
  if (gesto.inicio !== event.target || gesto.fim !== event.target) event.stopImmediatePropagation();
}, true);

const camposMonetarios = '#valor-gasto, #quitar-valor, #orcamento-valor, #ocean-fx-amount, [data-valor-monetario], [id^="orc-cat-"]';
const limiteMonetarioExcedido = campo => Math.abs(Number(campo.value)) >= 1_000_000_000;
const valoresMonetariosDigitados = new WeakMap();
function limparAvisoMonetario(campo) {
  valoresMonetariosDigitados.delete(campo);
  campo.removeAttribute('aria-invalid');
  campo.removeAttribute('title');
}
document.addEventListener('input', event => {
  const campo = event.target;
  if (!campo.matches(camposMonetarios)) return;
  valoresMonetariosDigitados.set(campo, campo.value);
  const excedido = limiteMonetarioExcedido(campo);
  if (excedido) campo.setAttribute('aria-invalid', 'true');
  else campo.removeAttribute('aria-invalid');
  campo.title = excedido ? t('oceanMoneyLimit') : '';
}, true);
document.addEventListener('submit', event => {
  const excedido = [...event.target.querySelectorAll(camposMonetarios)].find(campo =>
    valoresMonetariosDigitados.get(campo) === campo.value && limiteMonetarioExcedido(campo));
  if (!excedido) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  avisoV364(t('oceanMoneyLimit'));
}, true);

// ===== 10. MENUS DE 3 TRACINHOS =====
function setMenu3DotsAberto(aberto) {
  menu3DotsAberto = Boolean(aberto);
  if (menu3DotsAberto) setMenu3DotsHomeAberto(false);
  const btn = document.getElementById('btn-menu-3dots');
  const drop = document.getElementById('dropdown-3dots');
  btn?.setAttribute('aria-expanded', String(menu3DotsAberto));
  drop?.classList.toggle('hidden', !menu3DotsAberto);
}

function setMenu3DotsHomeAberto(aberto) {
  menuHome3DotsAberto = Boolean(aberto);
  if (menuHome3DotsAberto) { setMenu3DotsAberto(false); convites383.fecharPainel(); }
  const btn = document.getElementById('btn-menu-3dots-home');
  const drop = document.getElementById('dropdown-3dots-home');
  btn?.setAttribute('aria-expanded', String(menuHome3DotsAberto));
  drop?.classList.toggle('hidden', !menuHome3DotsAberto);
  if (menuHome3DotsAberto) atualizarOpcaoImportacao();
}

// ===== 11. ACESSO E GERENCIAMENTO DE GRUPOS =====
function getGrupoAtivo() {
  if (!state.grupos[state.grupoAtivoId]) {
    const keys = Object.keys(state.grupos);
    if (keys.length > 0) {
      state.grupoAtivoId = keys[0];
    } else {
      if (currentUser && !modoVisitante) return criarGrupoPadrao();
      const novo = modoVisitante ? criarGrupoPadrao(crypto.randomUUID(),t("guestGroup38")) : criarGrupoPadrao();
      if(modoVisitante){novo.pessoas=[currentUserName];novo.meuParticipante=currentUserName;novo.updatedAt=Date.now();}
      state.grupos[novo.id] = novo;
      state.grupoAtivoId = novo.id;
    }
  }
  return state.grupos[state.grupoAtivoId];
}

function getTextoSaldoUsuarioNoGrupo(grupo) {
  garantirUsuarioLogadoNoGrupo(grupo);
  const meName = getMeParticipantName(grupo);
  if (!meName) {
    return { texto: t('myBalanceZero'), classe: 'neutro' };
  }

  const { stats } = calcularBalancoGrupo(grupo);
  const meuSaldo = stats[meName]?.saldo || 0;

  if (meuSaldo > 0) {
    return {
      texto: t('myBalanceReceiveTotal', { val: formatMoney(meuSaldo, moedaBase(grupo)) }),
      classe: 'positivo'
    };
  }
  if (meuSaldo < 0) {
    return {
      texto: t('myBalancePayTotal', { val: formatMoney(Math.abs(meuSaldo), moedaBase(grupo)) }),
      classe: 'negativo'
    };
  }
  return {
    texto: t('myBalanceZero'),
    classe: 'neutro'
  };
}

function getGruposOrdenados() {
  const lista = Object.values(state.grupos || {}).filter(g => g && !g.deleted);
  return lista
    .map((grupo, idx) => ({
      grupo,
      idx,
      ordem: typeof grupo.order === 'number' ? grupo.order : idx
    }))
    .sort((a, b) => (a.ordem !== b.ordem ? a.ordem - b.ordem : a.idx - b.idx))
    .map(item => item.grupo);
}

async function persistirOrdemGrupos(gruposOrdenados) {
  if(!exigirOnline()) return;
  for (let i = 0; i < gruposOrdenados.length; i++) {
    const g = gruposOrdenados[i];
    g.order = i;
    if (state.grupos[g.id]) {
      state.grupos[g.id].order = i;
    }
  }
  salvarEstadoLocal();

  for (const g of gruposOrdenados) {
    await salvarGrupoNaNuvem(g);
  }
}

// Reordenação visual: os cartões abrem espaço sem alterar o estado durante o gesto.
function anexarDragReordenacaoGrupo(itemEl, grupoId, listaEl) {
  const handle = itemEl.querySelector('.group-drag-handle');
  if (!handle) return;
  const areaVisivel = listaEl.closest('#main-app');
  const deslocamento = () => window.scrollY + (areaVisivel?.scrollTop || 0);
  let gesto = null;
  let bloquearClick = false;

  function aoMover(ev) {
    if (!gesto || ev.pointerId !== gesto.id) return;
    if (!itemEl.isConnected) { finalizar(ev, false); return; }
    const g = gesto;
    const delta = ev.clientY - g.y + deslocamento() - g.scroll;
    if (!g.ativo && Math.abs(delta) <= 6) return;
    if (!g.ativo) {
      g.ativo = true;
      bloquearClick = true;
      itemEl.classList.add('is-dragging');
      g.itens.forEach(el => { el.style.transition = el === itemEl ? 'none' : 'transform 180ms ease'; });
    }
    ev.preventDefault();
    const centro = g.top.get(itemEl) + delta + g.altura.get(itemEl) / 2;
    // Posições naturais, sem depender dos retângulos em animação.
    const outros = g.itens.filter(el => el !== itemEl);
    let destino = 0;
    for (const el of outros) {
      if (centro > g.top.get(el) + g.altura.get(el) / 2) destino++;
    }
    g.ordem = [...outros];
    g.ordem.splice(destino, 0, itemEl);
    let y = g.top.get(g.itens[0]);
    for (const el of g.ordem) {
      el.style.transform = el === itemEl
        ? `translateY(${delta}px) scale(1.015)`
        : `translateY(${y - g.top.get(el)}px)`;
      y += g.altura.get(el) + g.gap;
    }
  }

  async function finalizar(ev, confirmar) {
    if (!gesto || ev.pointerId !== gesto.id) return;
    const g = gesto;
    gesto = null;
    window.removeEventListener('pointermove', aoMover);
    window.removeEventListener('pointerup', aoSoltar);
    window.removeEventListener('pointercancel', aoCancelar);
    handle.removeEventListener('lostpointercapture', aoCancelar);
    if (handle.hasPointerCapture(ev.pointerId)) handle.releasePointerCapture(ev.pointerId);
    g.itens.forEach(el => {
      el.classList.remove('is-dragging');
      el.style.transform = '';
      el.style.transition = '';
    });
    if (g.ativo) {
      setTimeout(() => { bloquearClick = false; }, 100);
      if (!confirmar || !itemEl.isConnected || g.ordem.every((el, i) => el === g.itens[i])) return;
      const atuais = getGruposOrdenados().filter(g=>!grupoArquivado(g.id));
      const ids = g.ordem.map(el => el.dataset.groupId);
      if (atuais.length !== ids.length || atuais.some(el => !ids.includes(el.id))) return;
      const ordenados = ids.map(id => state.grupos[id]);
      // A função atualiza a ordem local antes da primeira operação assíncrona.
      const salvamento = persistirOrdemGrupos(ordenados);
      renderSeletorGrupos();
      await salvamento;
    }
  }
  const aoSoltar = ev => finalizar(ev, true);
  const aoCancelar = ev => finalizar(ev, false);

  handle.addEventListener('pointerdown', ev => {
    if (gesto || ev.isPrimary === false || ev.button !== 0) return;
    ev.stopPropagation();
    ev.preventDefault();
    const itens = Array.from(listaEl.querySelectorAll('.group-list-item'));
    const top = new Map(itens.map(el => [el, el.offsetTop]));
    const altura = new Map(itens.map(el => [el, el.offsetHeight]));
    const gap = parseFloat(getComputedStyle(listaEl).rowGap) || 0;
    gesto = { id: ev.pointerId, y: ev.clientY, scroll: deslocamento(), itens, top, altura, gap, ordem: itens, ativo: false };
    handle.setPointerCapture(ev.pointerId);
    window.addEventListener('pointermove', aoMover, { passive: false });
    window.addEventListener('pointerup', aoSoltar);
    window.addEventListener('pointercancel', aoCancelar);
    handle.addEventListener('lostpointercapture', aoCancelar);
  });
  itemEl.addEventListener('click', ev => {
    if (bloquearClick || ev.target.closest('.group-drag-handle')) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }, true);
}

// Gesto lateral: o cartão mantém a rolagem vertical e a alça de reordenação.
function anexarGestoArquivo(item, id, restaurar) {
  const fundo = document.createElement('span');
  fundo.className = 'arquivo-swipe-fundo';
  fundo.setAttribute('aria-hidden', 'true');
  fundo.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8${restaurar?'M12 18v-7m-3 3 3-3 3 3':'M9 12h6'}"/></svg><span>${escapeHTML(t(restaurar?'archiveRestore':'archiveAction'))}</span>`;
  item.append(fundo);
  item.classList.add('arquivo-swipe');
  let gesto = null, bloquearAte = 0;
  function limpar(ev, confirmar) {
    if (!gesto || ev.pointerId !== gesto.id) return;
    const g = gesto; gesto = null;
    window.removeEventListener('pointermove', mover);
    window.removeEventListener('pointerup', soltar);
    window.removeEventListener('pointercancel', cancelar);
    item.removeEventListener('lostpointercapture', perdeuCaptura);
    if (item.hasPointerCapture(ev.pointerId)) item.releasePointerCapture(ev.pointerId);
    item.classList.remove('arquivo-swipe-ativo');
    item.style.setProperty('--arquivo-deslocamento', '0px');
    if (g.horizontal) {
      bloquearAte = Date.now() + 400;
      if (confirmar && item.isConnected && g.dx >= item.clientWidth * .30) confirmarArquivo(id);
    }
  }
  function mover(ev) {
    if (!gesto || ev.pointerId !== gesto.id) return;
    if (!item.isConnected) { limpar(ev, false); return; }
    const dx = gesto.x - ev.clientX, dy = ev.clientY - gesto.y;
    if (!gesto.horizontal) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (dx <= 0 || Math.abs(dy) >= dx) { limpar(ev, false); return; }
      gesto.horizontal = true;
      item.classList.add('arquivo-swipe-ativo');
      item.setPointerCapture(ev.pointerId);
    }
    if (ev.cancelable) ev.preventDefault();
    gesto.dx = Math.max(0, Math.min(dx, item.clientWidth * .65));
    item.style.setProperty('--arquivo-deslocamento', `${gesto.dx}px`);
  }
  const soltar = ev => limpar(ev, true), cancelar = ev => limpar(ev, false);
  // No toque, a captura implícita pode pertencer a um filho do cartão.
  // A transferência para o cartão dispara lostpointercapture no filho.
  // Ignorar esse evento propagado; cancelar somente se o cartão perder a captura.
  const perdeuCaptura = ev => { if (ev.target === item) cancelar(ev); };
  item.addEventListener('pointerdown', ev => {
    if (gesto || ev.isPrimary === false || ev.button !== 0 || ev.target.closest('.group-drag-handle')) return;
    gesto = {id:ev.pointerId,x:ev.clientX,y:ev.clientY,dx:0,horizontal:false};
    window.addEventListener('pointermove', mover, {passive:false});
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', cancelar);
    item.addEventListener('lostpointercapture', perdeuCaptura);
  });
  item.addEventListener('click', ev => {
    if (ev.detail !== 0 && Date.now() < bloquearAte) { ev.preventDefault(); ev.stopImmediatePropagation(); }
  }, true);
  item.addEventListener('dragstart', ev => ev.preventDefault());
}

function renderSeletorGrupos() {
  const grupo = getGrupoAtivo();
  const listaEl = document.getElementById('lista-grupos');

  if (listaEl) {
    listaEl.innerHTML = '';

    getGruposOrdenados().filter(g=>!grupoArquivado(g.id)).forEach(g => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'group-list-item';
      item.dataset.groupId = g.id;
      item.setAttribute('role', 'option');

      const foto = imagemSegura(g.image || g.photo);
      const thumbHTML = foto
        ? `<img referrerpolicy="no-referrer" src="${escapeHTML(foto)}" alt="${escapeHTML(g.nome)}">`
        : `<span class="group-list-thumb-fallback">${icone("users",16)}</span>`;

      const { texto: saldoTexto, classe: saldoClasse } = getTextoSaldoUsuarioNoGrupo(g);

      item.innerHTML = `
        <span class="group-list-thumb">${thumbHTML}</span>
        <span class="group-list-info">
          <span class="group-list-name">${escapeHTML(g.nome)}</span>
          <span class="group-list-balance ${saldoClasse}">${escapeHTML(saldoTexto)}</span>${htmlOrcamento(g,true)}
        </span>
        <span class="group-drag-handle" title="Arrastar para reordenar" aria-label="Arrastar para reordenar">⋮⋮</span>
        <span class="group-list-chevron">›</span>
      `;

      const miniatura = item.querySelector('.group-list-thumb img');
      miniatura?.addEventListener('error', () => substituirMiniatura(miniatura), {once:true});
      item.addEventListener('click', async () => {
        if (state.grupoAtivoId !== g.id) {
          await trocarGrupoAtivo(g.id, { abrirDetalhe: true });
        } else {
          abrirTelaDetalheGrupo(g.id);
        }
      });

      anexarDragReordenacaoGrupo(item, g.id, listaEl);
      anexarGestoArquivo(item, g.id, false);
      listaEl.appendChild(item);
    });
  }

  renderArquivados();
  const nomeDestaque = document.getElementById('grupo-destaque-nome');
  if (nomeDestaque) {
    nomeDestaque.textContent = grupo.nome;
  }

}

function substituirMiniatura(img) {
  const fallback = document.createElement('span');
  fallback.className = 'group-list-thumb-fallback';
  fallback.innerHTML = icone('users',16);
  img.replaceWith(fallback);
}

function renderImagemGrupo(grupo) {
  const imgEl = document.getElementById('grupo-destaque-img');
  const fallbackEl = document.getElementById('grupo-destaque-fallback');
  if (!imgEl || !fallbackEl) return;

  const foto = imagemSegura(grupo?.image || grupo?.photo);
  const ocultarFoto = () => {
    imgEl.removeAttribute('src');
    imgEl.classList.add('hidden');
    fallbackEl.classList.remove('hidden');
  };
  imgEl.onerror = ocultarFoto;
  if (foto) {
    imgEl.referrerPolicy = 'no-referrer';
    imgEl.src = foto;
    imgEl.alt = grupo?.nome || 'Imagem do grupo';
    imgEl.classList.remove('hidden');
    fallbackEl.classList.add('hidden');
  } else ocultarFoto();
}

async function trocarGrupoAtivo(novoId, { abrirDetalhe = false } = {}) {
  fecharBuscaHistorico();
  if (!state.grupos[novoId]) return;
  state.grupoAtivoId = novoId;
  filtroCategoriaAtual = 'todas';
  cancelarEdicao();
  salvarEstadoLocal();
  assinarGrupoAtivo(novoId);
  // Abrir grupos locais não depende de gravação no perfil.
  if (abrirDetalhe || telaAtiva === 'detalhe') {
    abrirTelaDetalheGrupo(novoId);
  } else {
    renderTudo();
  }
}

// Solicita um nome usando o mesmo padrão visual dos demais modais.
// Conversão explícita de uma cópia importada; mantém valores originais.
function converterBaseImportada(grupo, destino, taxa) {
  if (destino===moedaBase(grupo)) return;
  if (!(taxa>0 && Number.isFinite(taxa))) throw new Error('Invalid rate');
  grupo.moedaReferencia = moedaReferencia(grupo);
  grupo.fatoresMoeda = { ...(grupo.fatoresMoeda || {}), [destino]: destino===moedaReferencia(grupo)?1:(grupo.fatoresMoeda?.[destino] || fatorMoeda(grupo)*taxa) };
  grupo.moedaBase=destino; grupo.taxasCambio={};
}
// Lista única de moedas, com nomes localizados pelo navegador.
function preencherMoedas(select) {
  if (!select) return;
  const anterior = select.value;
  const nomes = new Intl.DisplayNames([currentLang], {type:'currency'});
  const principais = ['BRL','USD','EUR','ARS','CLP','UYU','PYG','BOB','PEN'];
  const outras = Object.keys(MOEDAS).filter(c=>!principais.includes(c)).sort((a,b)=>nomes.of(a).localeCompare(nomes.of(b),currentLang));
  select.replaceChildren();
  for (const code of [...principais,...outras]) {
    const compacto = select.id === 'moeda-gasto';
    select.add(new Option(compacto ? code : `${code} — ${nomes.of(code)} (${MOEDAS[code].symbol})`, code));
  }
  select.value = MOEDAS[anterior] ? anterior : 'BRL';
}
// Duas casas quando a perda relativa é pequena; mais precisão para taxas baixas.
function formatarCotacaoSugerida(rate) {
  if (!Number.isFinite(rate)||rate<=0) return '';
  for(let d=2;d<=15;d++) {
    const texto=rate.toFixed(d), n=Number(texto);
    if(n>0 && (d===2 && rate>=1 || Math.abs(n-rate)/rate<=0.001)) return texto;
  }
  return String(rate);
}
// Conversor independente: não altera grupos nem lançamentos.
function abrirConversor361() {
  setMenu3DotsHomeAberto(false);
  return modalSelecao(t('fxTitle361'),(corpo,fechar)=>{
    const painel = document.createElement('div');
    painel.className = 'ocean-fx';
    corpo.append(painel);
    const campo=(texto,el)=>{const l=document.createElement('label');l.className='fx-field-361';l.append(texto,el);return l;};
    const valor=document.createElement('input');valor.type='number';valor.inputMode='decimal';valor.min='0';valor.step='any';valor.value='1';valor.id='ocean-fx-amount';painel.append(campo(t('fxAmount361'),valor));
    const origem=document.createElement('select'), destino=document.createElement('select');preencherMoedas(origem);preencherMoedas(destino);
    let par;try{par=JSON.parse(localStorage.getItem('splitrao-fx-pair'));}catch{} origem.value=MOEDAS[par?.[0]]?par[0]:'BRL';destino.value=MOEDAS[par?.[1]]?par[1]:'USD';
    const moedas = document.createElement('div'); moedas.className = 'ocean-fx-pair';
    const trocar=document.createElement('button');trocar.type='button';trocar.id='ocean-fx-swap';trocar.className='btn-secondary';trocar.innerHTML=icone('currency');trocar.setAttribute('aria-label',t('fxSwap361'));
    moedas.append(campo(t('fxFrom361'),origem),trocar,campo(t('fxTo361'),destino));painel.append(moedas);
    const caixa=document.createElement('div');caixa.className='ocean-fx-result';
    const rotulo=document.createElement('small');rotulo.textContent=t('oceanConvertedAmount');
    const resultado=document.createElement('output');resultado.className='fx-result-361';caixa.append(rotulo,resultado);painel.append(caixa);
    const meta=document.createElement('div');meta.className='ocean-fx-meta';
    const status=document.createElement('small');status.setAttribute('role','status');
    const fonte=document.createElement('a');fonte.href='https://www.exchangerate-api.com/';fonte.target='_blank';fonte.rel='noopener noreferrer';fonte.textContent='ExchangeRate-API';
    const nota=document.createElement('small');nota.textContent=t('fxDisclaimer361');
    const atualizar=document.createElement('button');atualizar.type='button';atualizar.className='btn-text';atualizar.textContent=t('fxRefresh361');
    meta.append(status,fonte,atualizar);painel.append(meta,nota);
    let tabela=null;
    const calcular=()=>{try{localStorage.setItem('splitrao-fx-pair',JSON.stringify([origem.value,destino.value]));}catch{} const n=Number(valor.value),taxa=tabela?.rates[destino.value]/tabela?.rates[origem.value];resultado.textContent=limiteMonetarioExcedido(valor)?t('oceanMoneyLimit'):valor.value!==''&&Number.isFinite(n)&&n>=0&&Number.isFinite(taxa)&&taxa>0?formatMoney(n*taxa,destino.value):'—';};
    const carregar=async(force=false)=>{atualizar.disabled=true;status.textContent=t('fetchingRateMsg');try{tabela=await tabelaCambio(force);status.textContent=(tabela.cached?t('fxCached361')+' · ':'')+t('fxDate361')+' '+new Date(tabela.updated*1000).toLocaleString(currentLang);calcular();}catch{status.textContent=t('rateErrorMsg');}finally{atualizar.disabled=false;}};
    valor.oninput=origem.onchange=destino.onchange=calcular;trocar.onclick=()=>{[origem.value,destino.value]=[destino.value,origem.value];calcular();};atualizar.onclick=()=>carregar(true);botaoV26(corpo,t('closeBtn'),()=>fechar(null));carregar();
  });
}
async function consultarCotacao(origem,destino) {
  return taxaCambioAtual(origem,destino);
}

function solicitarNomeNovoGrupo({ perfil = false, renomear = false, nomeAtual = "", consentimentoGoogle = false } = {}) {
  const modal = document.getElementById('modal-novo-grupo');
  const form = document.getElementById('form-novo-grupo');
  const input = document.getElementById('novo-grupo-nome');
  const campoMoeda = document.getElementById('novo-grupo-moeda-campo');
  campoMoeda.classList.toggle('hidden', perfil || renomear);
  const imagem = document.getElementById('novo-grupo-imagem');
  const arquivo = document.getElementById('novo-grupo-imagem-input');
  const previa = document.getElementById('novo-grupo-imagem-previa');
  const remover = document.getElementById('novo-grupo-imagem-remover');
  const erroImagem = document.getElementById('novo-grupo-imagem-erro');
  const confirmar = document.getElementById('btn-confirmar-novo-grupo');
  let foto = null, selecao = 0;
  const aplicarImagem = valor => {
    foto = valor;
    if (valor) previa.src = valor;
    else previa.removeAttribute('src');
    previa.classList.toggle('hidden', !valor);
    remover.classList.toggle('hidden', !valor);
    const chave = valor ? 'oceanReplaceGroupPhoto' : 'groupImageAdd';
    const texto = imagem.querySelector('label span');
    texto.dataset.i18n = chave; texto.textContent = t(chave);
    arquivo.setAttribute('aria-label', t(chave));
  };
  imagem.classList.toggle('hidden', perfil || renomear);
  arquivo.value = ''; erroImagem.textContent = ''; confirmar.disabled = false;
  aplicarImagem(null);
  remover.onclick = () => {
    selecao++; arquivo.value = ''; erroImagem.textContent = '';
    aplicarImagem(null); confirmar.disabled = false;
  };
  arquivo.onchange = async () => {
    const file = arquivo.files[0];
    arquivo.value = '';
    if (!file) return;
    const atual = ++selecao;
    confirmar.disabled = true; erroImagem.textContent = '';
    try {
      const resultado = await comprimirImagemArquivo(file, 260, .78);
      if (atual === selecao) aplicarImagem(resultado);
    } catch {
      if (atual === selecao) erroImagem.textContent = t('groupImageFailed');
    } finally {
      if (atual === selecao) confirmar.disabled = false;
    }
  };
  const consentimento = document.getElementById('google-consent');
  consentimento.checked = false;
  document.getElementById('google-consent-section').classList.toggle('hidden', !consentimentoGoogle);
  const seletorMoeda = document.getElementById('novo-grupo-moeda');
  seletorMoeda.value = MOEDAS[contaPrefs.currency] ? contaPrefs.currency : 'BRL';
  const focoAnterior = document.activeElement;
  document.getElementById('novo-grupo-titulo').textContent = t(renomear ? 'renameGroupTitle' : perfil ? 'nameLabel' : 'newGroupFull');
  document.getElementById('novo-grupo-label').textContent = t(renomear ? 'renameGroupPrompt' : perfil ? 'askMyNamePrompt' : 'oceanGroupName');
  input.placeholder = perfil || renomear ? '' : t('oceanGroupNameExample');
  document.getElementById('btn-confirmar-novo-grupo').textContent = t(renomear ? 'saveGroupName' : perfil ? 'confirmNameBtn' : 'createGroupBtn');
  input.value = nomeAtual;
  modal.classList.remove('hidden');
  input.focus();
  return new Promise(resolve => {
    const fechar = valor => {
      selecao++; arquivo.onchange = null; remover.onclick = null; aplicarImagem(null);
      modal.classList.add('hidden');
      form.removeEventListener('submit', enviar);
      modal.removeEventListener('click', clicar);
      document.removeEventListener('keydown', teclado);
      focoAnterior?.focus();
      resolve(valor);
    };
    const enviar = e => {
      e.preventDefault();
      if (confirmar.disabled) return;
      if (!nomeDentroDoLimite(input.value.trim(), renomear ? nomeAtual : '')) { avisoV364(t('nameLimit20')); return; }
      if (consentimentoGoogle && input.value.trim()) { fechar({nome:input.value.trim(),consentimento:consentimento.checked}); return; }
      if (input.value.trim()) fechar(perfil || renomear ? input.value.trim() : {nome:input.value.trim(), moeda:seletorMoeda.value, foto});
    };
    const clicar = e => {
      if (e.target === modal || e.target.closest('#btn-fechar-novo-grupo, #btn-cancelar-novo-grupo')) fechar(null);
    };
    const teclado = e => {
      if (e.key === 'Escape') { e.preventDefault(); fechar(null); }
    };
    form.addEventListener('submit', enviar);
    modal.addEventListener('click', clicar);
    document.addEventListener('keydown', teclado);
  });
}

async function criarNovoGrupo() {
  if(!exigirOnline()) return;
  const escolha = await solicitarNomeNovoGrupo();
  if (!escolha) return;
  let novoGrupo = criarGrupoPadrao('', escolha.nome);
  novoGrupo.moedaBase = escolha.moeda;
  novoGrupo.moedaReferencia = escolha.moeda;
  novoGrupo.order = getGruposOrdenados().length;

  let nomeUsuario = getNomeUsuarioEfetivo();
  if (!nomeUsuario) {
    const perguntado = await solicitarNomeNovoGrupo({ perfil: true });
    if (perguntado && perguntado.trim()) {
      nomeUsuario = perguntado.trim();
      await persistirNomeNoPerfil(nomeUsuario);
    }
  }

  if (nomeUsuario) {
    novoGrupo.pessoas.push(nomeUsuario);
    novoGrupo.meuParticipante = nomeUsuario;
    if (currentUser) novoGrupo.nomesPadrao = { [currentUser.uid]: true };
  }

  try {
    novoGrupo = await reservarNovoGrupo(novoGrupo);
  } catch (err) {
    console.error('Erro ao reservar grupo:', err);
    avisoV364(t(groupErrorMessage(err)));
    return;
  }
  const id = novoGrupo.id;
  novoGrupo.image = escolha.foto;
  if (nomeUsuario) setMeParticipantName(novoGrupo, nomeUsuario);
  state.grupos[id] = novoGrupo;
  state.grupoAtivoId = id;
  filtroCategoriaAtual = 'todas';
  cancelarEdicao();
  let imagemFalhou = false;
  try {
    imagemFalhou = (await salvarGrupoNaNuvem(novoGrupo)) === false && !!escolha.foto;
  } catch (erro) {
    if (!escolha.foto || !modoVisitante) throw erro;
    imagemFalhou = true;
    novoGrupo.image = null;
    await salvarGrupoNaNuvem(novoGrupo);
  }
  if (imagemFalhou) {
    novoGrupo.image = null;
    salvarEstadoLocal();
  }
  if (currentUser) {
    await vincularGrupoAoUsuario(currentUser.uid, id, true);
  }
  assinarGrupoAtivo(id);
  abrirTelaDetalheGrupo(id);
  if (imagemFalhou) avisoV364(t('groupImageSaveLater'));
  return novoGrupo;
}

async function renomearGrupoAtual() {
  if(!exigirOnline()) return;
  const grupo = getGrupoAtivo();
  const sessao = contaSessao;
  setMenu3DotsAberto(false);
  const novoNome = await solicitarNomeNovoGrupo({ renomear: true, nomeAtual: grupo.nome });
  if (!novoNome || sessao !== contaSessao || !state.grupos[grupo.id]) return;
  try {
    if (modoVisitante) {
      grupo.nome = novoNome.trim();
      await salvarGrupoNaNuvem(grupo);
    } else {
      const { nome, updatedAt } = await groupCommand('renameGroup', { groupId: grupo.id, name: novoNome.trim() });
      if (sessao !== contaSessao || !state.grupos[grupo.id]) return;
      const remoto = cloudGroupsCache[grupo.id];
      if ((remoto?.updatedAt ?? 0) > (updatedAt ?? 0)) return;
      const metadados = { nome, updatedAt };
      Object.assign(state.grupos[grupo.id], metadados);
      if (remoto) Object.assign(remoto, metadados);
      salvarEstadoLocal();
    }
    renderTudo();
  } catch (error) {
    if (sessao === contaSessao) avisoV364(t(groupErrorMessage(error)));
  }
}

// Exibe as opções de saída e mantém a confirmação explícita para exclusão global.
function solicitarAcaoSaidaGrupo(grupo, confirmarExclusao = false, podeExcluir = false) {
  const modal = document.getElementById('modal-sair-grupo');
  const opcoes = document.getElementById('sair-grupo-opcoes');
  const confirmar = document.getElementById('btn-confirmar-excluir-todos');
  const cancelar = document.getElementById('btn-cancelar-sair-grupo');
  const focoAnterior = document.activeElement;
  document.getElementById('sair-grupo-titulo').textContent = t(confirmarExclusao ? 'deleteEveryoneBtn' : 'leaveDeleteBtn');
  document.getElementById('sair-grupo-texto').textContent = t(confirmarExclusao ? 'deleteGroupConfirm' : (podeExcluir ? 'leaveGroupModalText' : 'leaveOnlyText'), { name: grupo.nome });
  document.getElementById('btn-excluir-todos').classList.toggle('hidden', !podeExcluir);
  opcoes.classList.toggle('hidden', confirmarExclusao);
  confirmar.classList.toggle('hidden', !confirmarExclusao);
  modal.classList.remove('hidden');
  cancelar.focus();
  return new Promise(resolve => {
    const fechar = valor => {
      modal.classList.add('hidden');
      modal.removeEventListener('click', clicar);
      document.removeEventListener('keydown', teclado);
      focoAnterior?.focus();
      resolve(valor);
    };
    const clicar = e => {
      const id = e.target.id;
      if (e.target === modal || ['btn-fechar-sair-grupo', 'btn-cancelar-sair-grupo'].includes(id)) fechar(null);
      else if (!confirmarExclusao && id === 'btn-apenas-sair') fechar('1');
      else if (!confirmarExclusao && podeExcluir && id === 'btn-excluir-todos') fechar('2');
      else if (confirmarExclusao && id === 'btn-confirmar-excluir-todos') fechar(true);
    };
    const teclado = e => {
      if (e.key === 'Escape') { e.preventDefault(); fechar(null); }
    };
    modal.addEventListener('click', clicar);
    document.addEventListener('keydown', teclado);
  });
}

async function excluirOuSairDoGrupo() {
  if(modoVisitante){const g=getGrupoAtivo();if(!await janelaV364(t("guestDelete38"),{confirmar:true,perigo:true,acao:t("deleteEntryAction")}))return;delete state.grupos[g.id];getGrupoAtivo();await salvarVisitante(state,currentUserName,contaPrefs);abrirTelaListaGrupos();return;}
  const grupo = getGrupoAtivo();
  if(!exigirFilaResolvida(grupo.id)) return;
  const uid = currentUser?.uid;
  if (!uid) return;
  const ref = getGroupDocRef(grupo.id);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Group unavailable');
    const membros = membrosReais(snap.data());
    const podeExcluir = membros[uid] === true && Object.keys(membros).length === 1;
    const op = await solicitarAcaoSaidaGrupo(grupo, false, podeExcluir);
    if (!op) return;
    if (op === '2' && (!podeExcluir || !await solicitarAcaoSaidaGrupo(grupo, true, true))) return;
    isSavingCloud = true;
    await groupCommand(op === '2' ? 'delete' : 'leave', { groupId: grupo.id });
    unsubscribeGroupDoc?.();
    unsubscribeGroupDoc = null;
    delete state.grupos[grupo.id];
    fotosDosGrupos.apagar(grupo.id);
    delete cloudGroupsCache[grupo.id];
    delete meByGroupCache[grupo.id];
    const restantes = Object.keys(state.grupos);
    if (!restantes.length) {
      // Mantém o comportamento anterior de criar um grupo inicial vazio.
      let padrao = criarGrupoPadrao('', 'Grupo Principal');
      const nome = getNomeUsuarioEfetivo();
      if (nome) { padrao.pessoas.push(nome); padrao.meuParticipante = nome; }
      padrao = await reservarNovoGrupo(padrao);
      state.grupos[padrao.id] = padrao;
      await vincularGrupoAoUsuario(uid, padrao.id, true);
    }
    state.grupoAtivoId = Object.keys(state.grupos)[0];
    salvarEstadoLocal();
    assinarGrupoAtivo(state.grupoAtivoId);
    abrirTelaListaGrupos();
  } catch (e) {
    console.error('Erro ao sair/excluir grupo:', e);
    avisoV364(t('leaveDeleteError'));
  } finally { isSavingCloud = false; }
}

// Abre o convite sem alertas do navegador; mantém o link original do grupo.
async function ativarCodigoV36(id) {
  if (!exigirOnline()) throw new Error('Online required');
  return (await groupCommand('inviteExternal', { groupIds: [id] })).code;
}
async function compartilharConviteGrupo(linkPersonalizado = null) {
  return compartilharLinkOriginal383(linkPersonalizado);
}
async function compartilharLinkOriginal383(linkPersonalizado = null) {
  const grupo = getGrupoAtivo();
  const interno = typeof linkPersonalizado !== 'string';
  if (interno && !grupo) return;
  let link = linkPersonalizado || '';
  const modal = document.getElementById('modal-convite');
  const campo = document.getElementById('convite-link');
  const feedback = document.getElementById('convite-feedback');
  const compartilhar = document.getElementById('btn-share-convite');
  const copiar = document.getElementById('btn-copy-convite');
  const focoAnterior = document.activeElement;
  const revogar=document.getElementById('btn-revogar-convite-modal');
  revogar.classList.remove('hidden');
  revogar.onclick=()=>{fechar();void revogarConvite382(grupo?.id, new URL(link, location.href).searchParams.get('convite'));};
  campo.value = link;
  feedback.textContent = '';
  compartilhar.classList.toggle('hidden', typeof navigator.share !== 'function');
  const voltar=document.getElementById('invite-back383'), tabLink=document.getElementById('invite-link383');
  const body=document.getElementById('invite-body383'), panel=document.getElementById('invite-link-panel383'), footer=document.getElementById('invite-footer383');
  document.getElementById('invite-tabs383').classList.toggle('hidden',!interno);
  document.getElementById('btn-toggle-sem-app').classList.toggle('hidden', !interno || modoVisitante);
  let aberto=true, linkPronto=!interno, preparando=false;
  async function aba(interna) {
    voltar.setAttribute('aria-selected',String(interna)); tabLink.setAttribute('aria-selected',String(!interna));
    body.classList.toggle('hidden',!interna); panel.classList.toggle('hidden',interna); footer.classList.toggle('hidden',interna);
    if(!interna && !linkPronto && !preparando){
      preparando=true; copiar.disabled=true; compartilhar.disabled=true; revogar.disabled=true;
      try {
        const code = await ativarCodigoV36(grupo.id);
        link = `${location.origin}${location.pathname}?convite=${encodeURIComponent(code)}`;
        campo.value = link;
        linkPronto = true;
      }
      catch(e){if(aberto)feedback.textContent=t('multiError');}
      finally {preparando=false;if(aberto){copiar.disabled=!linkPronto;compartilhar.disabled=!linkPronto;revogar.disabled=!linkPronto;}}
    }
  }
  voltar.onclick=()=>void aba(true); tabLink.onclick=()=>void aba(false);
  copiar.disabled=compartilhar.disabled=revogar.disabled=false;
  modal.classList.remove('hidden');
  if(interno)convites383.mount(body,grupo); else body.replaceChildren();
  void aba(interno);

  const fechar = () => {
    aberto=false; body.replaceChildren(); voltar.onclick=tabLink.onclick=null;
    modal.classList.add('hidden');
    modal.removeEventListener('click', clicar);
    document.removeEventListener('keydown', teclado);
    copiar.removeEventListener('click', copiarLink);
    compartilhar.removeEventListener('click', enviarLink);
    revogar.onclick=null;
    focoAnterior?.focus();
  };
  const clicar = e => {
    if (e.target === modal || e.target.closest('#btn-fechar-convite, #btn-cancelar-convite')) fechar();
  };
  const teclado = e => { if (e.key === 'Escape') { e.preventDefault(); fechar(); } };
  const copiarLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      feedback.textContent = t('inviteCopySuccess');
    } catch {
      campo.focus(); campo.select();
      feedback.textContent = t('inviteCopyManual');
    }
  };
  const enviarLink = async () => {
    try {
      await navigator.share({ title: grupo?.nome || t('multiInvite'), text: t('inviteModalText'), url: link });
    } catch (erro) {
      if (erro.name !== 'AbortError') feedback.textContent = t('inviteShareError');
    }
  };
  modal.addEventListener('click', clicar);
  document.addEventListener('keydown', teclado);
  copiar.addEventListener('click', copiarLink);
  compartilhar.addEventListener('click', enviarLink);
}

// Solicita código sem usar a janela nativa do navegador.
function solicitarCodigoGrupo() {
  const modal = document.getElementById('modal-entrar-codigo');
  const form = document.getElementById('form-entrar-codigo');
  const input = document.getElementById('entrar-codigo-input');
  const foco = document.activeElement;
  input.value = '';
  modal.classList.remove('hidden');
  input.focus();
  return new Promise(resolve => {
    const fechar = valor => {
      modal.classList.add('hidden');
      form.removeEventListener('submit', enviar);
      modal.removeEventListener('click', clicar);
      document.removeEventListener('keydown', teclado);
      foco?.focus();
      resolve(valor);
    };
    const enviar = e => { e.preventDefault(); if (input.value.trim()) fechar(input.value.trim()); };
    const clicar = e => { if (e.target === modal || e.target.closest('#btn-fechar-entrar-codigo, #btn-cancelar-entrar-codigo')) fechar(null); };
    const teclado = e => { if (e.key === 'Escape') { e.preventDefault(); fechar(null); } };
    form.addEventListener('submit', enviar);
    modal.addEventListener('click', clicar);
    document.addEventListener('keydown', teclado);
  });
}
async function entrarPorCodigoOuLink() {
  if (!currentUser) return;
  const sessao = contaSessao;
  const raw = await solicitarCodigoGrupo();
  if (!raw || !currentUser || sessao !== contaSessao) return;
  try {
    const params = parametrosConvite(raw, location.href);
    if (!params) return avisarFalhaConvite({ reason: 'invite-invalid' });
    await abrirConvites(params);
  } catch (e) { if (sessao === contaSessao) avisarFalhaConvite(e); }
}

function avisarFalhaConvite(error) {
  if (error.reason === 'email-verification-required') return avisoV364(t('verifyPending'));
  if (error.reason === 'participant-identity-conflict') return avisoV364(t('ivIdentityConflict3911'));
  if (error.code === 'unavailable') return avisoV364(t('groupBackendUnavailable3910'));
  const mensagens = {
    'invite-revoked': ['ivRevokedTitle3911', 'ivRevokedText3911'],
    'invite-expired': ['ivExpiredTitle3911', 'ivExpiredText3911'],
    'invite-invalid': ['ivInvalidTitle3911', 'ivInvalidText3911']
  };
  const aviso = mensagens[error.reason];
  if (aviso) return janelaV364(t(aviso[1]), { titulo: t(aviso[0]) });
  console.error(error);
  return avisoV364(t('multiError'));
}

// ===== v36.4 — Avisos visuais independentes dos formulários =====
// Fila evita sobreposição; dialog mantém o formulário anterior intacto.
let filaAvisosV364 = Promise.resolve();
function janelaV364(mensagem, {titulo=t('notice364'), confirmar=false, acao='OK', cancelarTexto=t('cancelBtn'), sucesso=false, perigo=false, alternativa=null, motivoAlternativa=''}={}) {
  const sessao = contaSessao;
  const executar = () => new Promise(resolve => {
    if (sessao !== contaSessao) { resolve(false); return; }
    const d=document.createElement('dialog'); d.className='aviso-v364';
    d.setAttribute('aria-labelledby','aviso-v364-titulo');
    d.setAttribute('aria-describedby','aviso-v364-texto');
    const corpo=document.createElement('div'); corpo.className='aviso-v364-corpo';
    const simbolo=document.createElement('span'); simbolo.className='aviso-v364-icone'+(sucesso?' sucesso':perigo?' perigo':'');
    simbolo.textContent=sucesso?'✓':perigo?'!':'i'; simbolo.setAttribute('aria-hidden','true');
    const h=document.createElement('h2'); h.id='aviso-v364-titulo'; h.textContent=titulo;
    const p=document.createElement('p'); p.id='aviso-v364-texto'; p.textContent=String(mensagem);
    const botoes=document.createElement('div'); botoes.className='aviso-v364-acoes';
    const ok=document.createElement('button'); ok.type='button'; ok.className='btn-primary'+(perigo?' aviso-v364-perigo':''); ok.textContent=acao;
    let resultado=false;
    if(confirmar){const cancelar=document.createElement('button'); cancelar.type='button'; cancelar.className='btn-secondary'; cancelar.textContent=cancelarTexto; cancelar.onclick=()=>d.close(); botoes.append(cancelar); cancelar.autofocus=true;}
    else ok.autofocus=true;
    if (alternativa) {
      const botao = document.createElement('button');
      botao.type = 'button'; botao.className = 'btn-secondary'; botao.textContent = alternativa;
      botao.disabled = !!motivoAlternativa;
      botao.onclick = () => { resultado = 'alternative'; d.close(); };
      botoes.append(botao);
    }
    ok.onclick=()=>{resultado=true;d.close();}; botoes.append(ok);
    corpo.append(simbolo,h,p);
    if (motivoAlternativa) {
      const motivo = document.createElement('small'); motivo.textContent = motivoAlternativa;
      corpo.append(motivo);
    }
    corpo.append(botoes); d.append(corpo); document.body.append(d);
    d.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();d.close();}});
    d.addEventListener('cancel',e=>{e.preventDefault();d.close();});
    d.addEventListener('click',e=>{if(e.target===d && confirmar){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
    d.addEventListener('close',()=>{d.remove();resolve(resultado);},{once:true});
    d.showModal();
  });
  const tarefa=filaAvisosV364.then(executar); filaAvisosV364=tarefa.catch(()=>{}); return tarefa;
}
function avisoV364(mensagem){void janelaV364(mensagem);}

// ===== 12. PARTICIPANTES E CONVITES =====
function modalSelecao(titulo, montar, {somenteOK=false}={}) {
  const modal = document.getElementById('modal-v26'), corpo = document.getElementById('v26-corpo');
  document.getElementById('v26-titulo').textContent = titulo;
  corpo.replaceChildren();
  const confirmar = document.getElementById('v26-confirmar');
  confirmar.onclick = null;
  confirmar.disabled = false;
  const cancelar=document.getElementById('v26-cancelar');
  cancelar.classList.toggle('hidden',somenteOK);
  confirmar.parentElement.style.justifyContent=somenteOK?'center':'';
  modal.classList.remove('hidden');
  return new Promise(resolve => {
    let aberto = true;
    const fechar = valor => {
      if (!aberto) return;
      aberto = false;
      modal.classList.add('hidden');
      modal.onclick = null;
      confirmar.onclick = null;
      document.removeEventListener('keydown', tecla);
      resolve(valor);
    };
    const tecla = e => { if (e.key === 'Escape') fechar(null); };
    modal.onclick = e => { if (e.target === modal || e.target.closest('#v26-cancelar, #v26-fechar')) fechar(null); };
    document.addEventListener('keydown', tecla);
    montar(corpo, fechar);
  });
}
function botaoV26(corpo, texto, acao) {
  const b = document.getElementById('v26-confirmar'); b.textContent = texto; b.onclick = acao;
}

function montarIdentidadeConvite(grupo) {
  const bloco = document.createElement('section');
  bloco.className = 'invite-identity';
  bloco.setAttribute('role', 'group');
  bloco.setAttribute('aria-label', grupo.name);
  const titulo = document.createElement('strong');
  titulo.textContent = grupo.name;
  bloco.append(titulo);
  if (grupo.member) {
    const aviso = document.createElement('p');
    aviso.textContent = t('ivAlreadyJoined3911');
    bloco.append(aviso);
    return { bloco, read: () => ({ name: null }) };
  }
  const campo = document.createElement('label');
  campo.className = 'fx-field-361';
  const rotulo = document.createElement('span');
  rotulo.textContent = t('ivDisplayName3911');
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 120;
  input.value = getNomeUsuarioEfetivo();
  campo.append(rotulo, input);
  const escolha = document.createElement('label');
  escolha.className = 'fx-field-361';
  escolha.textContent = t('ivIdentity3911');
  const select = document.createElement('select');
  const choices = grupo.choices ?? [];
  select.append(new Option(t('ivNew3911'), ''));
  for (const pessoa of choices) select.append(new Option(pessoa.name, pessoa.id));
  select.onchange = () => {
    input.value = choices.find(pessoa => pessoa.id === select.value)?.name ?? getNomeUsuarioEfetivo();
  };
  escolha.append(select);
  bloco.append(escolha, campo);
  return { bloco, input, nomeValido: () => nomeDentroDoLimite(input.value.trim(), choices.find(pessoa => pessoa.id === select.value)?.name), read: () => input.value.trim() ? {
    name: input.value.trim(), ...(select.value ? { participantId: select.value } : {})
  } : null };
}
async function solicitarIdentidadesConvite(grupos, enviar, vigente) {
  let aberta = true;
  const titulo = t(grupos.length === 1 ? 'ivAcceptTitle3911' : 'multiJoin');
  const result = await modalSelecao(titulo, (corpo, fechar) => {
    const fields = grupos.map(montarIdentidadeConvite);
    corpo.append(...fields.map(({ bloco }) => bloco));
    const status = document.createElement('small');
    status.id = 'v26-entrada-status';
    status.setAttribute('role', 'status');
    status.hidden = true;
    corpo.append(status);
    const inputs = fields.flatMap(field => field.input ? [field.input] : []);
    if (inputs.length === 1) inputs[0].setAttribute('aria-describedby', status.id);
    const controls = [...corpo.querySelectorAll('input, select')];
    controls.forEach(control => control.addEventListener('input', () => { status.hidden = true; }));
    const confirmar = document.getElementById('v26-confirmar');
    const mensagem = key => {
      status.textContent = t(key);
      status.hidden = false;
    };
    let enviando = false;
    botaoV26(corpo, titulo, async () => {
      if (enviando || !vigente()) return;
      if (fields.some(field => field.nomeValido && !field.nomeValido())) { mensagem('nameLimit20'); return; }
      const choices = fields.map(field => field.read());
      if (choices.some(choice => !choice)) { mensagem('ivNameRequired3911'); return; }
      enviando = true;
      status.hidden = true;
      confirmar.disabled = true;
      controls.forEach(control => { control.disabled = true; });
      try {
        const value = await enviar(choices.map((choice, index) => ({ groupId: grupos[index].groupId, ...choice })));
        if (aberta && vigente()) fechar({ value });
      } catch (error) {
        if (!aberta || !vigente()) return;
        if (error.reason === 'name-limit-20') mensagem('nameLimit20');
        else if (error.reason === 'invite-name-in-use') mensagem('ivNameInUse3911');
        else if (error.reason === 'invite-participant-unavailable') mensagem('ivParticipantUnavailable3911');
        else fechar({ error });
      } finally {
        enviando = false;
        controls.forEach(control => { control.disabled = false; });
        // O botão é compartilhado com outros modais.
        if (aberta && vigente()) confirmar.disabled = false;
      }
    });
  });
  aberta = false;
  if (result?.error) throw result.error;
  return result?.value ?? null;
}
async function criarConviteMultiplo() {
  if (!currentUser) return;
  const ids = await modalSelecao(t('multiInvite'), (corpo, fechar) => {
    const caixas = [];
    const linha = (nome, id) => { const l = document.createElement('label'), c = document.createElement('input'); c.type = 'checkbox'; c.setAttribute('role','switch'); c.checked = true; l.className = 'ocean-invite-switch'; l.append(nome,c); corpo.append(l); if (id) caixas.push([id,c]); return c; };
    const todos = linha(t('multiAll'));
    for (const g of Object.values(state.grupos)) linha(g.nome, g.id);
    todos.onchange = () => caixas.forEach(([,c]) => c.checked = todos.checked);
    caixas.forEach(([,c]) => c.onchange = () => { todos.checked = caixas.every(([,x]) => x.checked); });
    botaoV26(corpo, t('multiGenerate'), () => { const ids = caixas.filter(([,c]) => c.checked).map(([id]) => id); if (ids.length) fechar(ids); });
  });
  if (!ids) return;
  try {
    const { code: codigo } = await groupCommand('inviteExternal', { groupIds: ids });
    compartilharConviteGrupo(`${location.origin}${location.pathname}?convite=${codigo}`);
  } catch (e) { console.error(e); avisoV364(t(e.code === 'permission-denied' ? 'multiPermissionError' : 'multiError')); }
}
// Identifica nomes livres; em grupos legados, preserva identidades incertas.
function participantesSemVinculo(data, uid = null) {
  const vinculos = data.vinculos || {};
  const pessoas = data.pessoas || [];
  const ocupados = new Set(Object.values(vinculos).map(normalizarTexto));
  const legados = Object.keys(membrosReais(data)).some(u => u !== uid &&
    !pessoas.includes(vinculos[u]));
  const marcados = new Set((data.participantesSemApp || []).map(normalizarTexto));
  return pessoas.filter(nome => !ocupados.has(normalizarTexto(nome)) &&
    (!legados || marcados.has(normalizarTexto(nome))));
}

// Campos de seleção de participante para importação.
function camposParticipante(corpo, nomes) {
  const select = document.createElement('select'), input = document.createElement('input');
  select.style.width = input.style.width = '100%'; input.type = 'text';
  const opcao = (v,n) => { const o = document.createElement('option'); o.value=v; o.textContent=n; select.append(o); };
  // Exige escolha explícita quando existem participantes disponíveis.
  if (nomes.length) {
    opcao('__selecionar__', t('chooseExistingParticipant'));
    select.options[0].disabled = true;
  }
  for (const nome of nomes) {
    opcao(nome,nome);
  }
  opcao('', t('multiNew'));
  if (nomes.length) select.value = '__selecionar__';
  const atualizar = () => {
    input.disabled = select.value === '__selecionar__';
    input.value = getNomeUsuarioEfetivo();
  };
  select.onchange=atualizar; atualizar();
  const label = document.createElement('label'); label.textContent=t('multiName');
  const instrucao = document.createElement('label'); instrucao.textContent = t('chooseExistingParticipant');
  // Controles no padrão dos formulários do aplicativo.
  const campoSelecao = document.createElement('div'), campoNome = document.createElement('div');
  campoSelecao.className = campoNome.className = 'form-group';
  campoSelecao.style.marginBottom = campoNome.style.marginBottom = '0';
  instrucao.append(select); label.append(input);
  select.style.marginTop = input.style.marginTop = '6px';
  campoSelecao.append(instrucao); campoNome.append(label);
  corpo.append(campoSelecao, campoNome);
  return {select,input};
}

// Confirma identidades de todos os grupos antes de gravar qualquer importação.
async function selecionarParticipantesImportacao(grupos, restauracao = false, visitante = false, lacunasSplitwise = 0) {
  return modalSelecao(t(visitante ? 'importVisitorIdentity' : 'importParticipantTitle'), (corpo, fechar) => {
    if (lacunasSplitwise) {
      const aviso = document.createElement('p');
      aviso.textContent = t('splitwiseCategoryGaps', { n: lacunasSplitwise });
      corpo.append(aviso);
    }
    if (visitante) {
      const seletores = grupos.map(grupo => {
        const titulo = document.createElement('h3');
        titulo.textContent = grupo.nome;
        const campo = document.createElement('label');
        campo.className = 'form-group';
        campo.textContent = t('importVisitorIdentity');
        const select = document.createElement('select');
        select.style.width = '100%';
        select.add(new Option(t('importVisitorSelect'), ''));
        select.options[0].disabled = true;
        for (const nome of grupo.pessoas) select.add(new Option(nome, nome));
        select.add(new Option(t('importVisitorNew'), ''));
        select.selectedIndex = 0;
        const campoNome = document.createElement('label');
        campoNome.className = 'form-group';
        campoNome.textContent = t('multiName');
        campoNome.hidden = true;
        const input = document.createElement('input');
        input.type = 'text';
        input.autocomplete = 'off';
        input.maxLength = 120;
        input.style.width = '100%';
        input.disabled = true;
        const novo = () => select.selectedIndex === select.options.length - 1;
        select.onchange = () => {
          campoNome.hidden = input.disabled = !novo();
        };
        campo.append(select);
        campoNome.append(input);
        corpo.append(titulo, campo, campoNome);
        return {grupo, select, input, novo};
      });
      botaoV26(corpo, t('importParticipantConfirm'), () => {
        const escolhas = [];
        for (const {grupo, select, input, novo} of seletores) {
          if (select.selectedIndex < 1) {
            select.focus();
            avisoV364(t('importVisitorSelect'));
            return;
          }
          const nome = novo() ? input.value.trim() : select.value;
          if (novo() && !nomeDentroDoLimite(nome)) { avisoV364(t('nameLimit20')); return; }
          if (novo() && (!chaveImportavel(nome) || /[\u0000-\u001f]/.test(nome) ||
              grupo.pessoas.some(p => normalizarTexto(p) === normalizarTexto(nome)))) {
            input.focus();
            avisoV364(t('importParticipantDuplicate'));
            return;
          }
          escolhas.push({nome, novo:novo()});
        }
        fechar(escolhas);
      });
      return;
    }
    const campos = grupos.map(grupo => {
      const titulo = document.createElement('h3'); titulo.textContent = grupo.nome; corpo.append(titulo);
      const moeda = document.createElement('select'); preencherMoedas(moeda); moeda.value=moedaBase(grupo);
      const taxa = document.createElement('input'); taxa.type='number'; taxa.step='any'; taxa.min='0'; taxa.value='1';
      const label = document.createElement('label'); label.textContent=t('baseCurrency'); label.append(moeda); corpo.append(label);
      const labelTaxa=document.createElement('label'); labelTaxa.append(taxa); corpo.append(labelTaxa);
      const atualizar=()=>{labelTaxa.hidden=moeda.value===moedaBase(grupo); labelTaxa.firstChild===taxa && labelTaxa.prepend(document.createTextNode('')); labelTaxa.firstChild.textContent=`1 ${moedaBase(grupo)} = ${moeda.value} `; taxa.value=labelTaxa.hidden?'1':'';}; moeda.onchange=atualizar; atualizar();
      const campos = camposParticipante(corpo, grupo.pessoas);
      if (restauracao) {
        label.hidden = true; labelTaxa.hidden = true;
        const atualizarNome = campos.select.onchange;
        campos.select.onchange = () => { atualizarNome(); if (grupo.pessoas.includes(campos.select.value)) campos.input.value = campos.select.value; };
      }
      return {grupo, moeda, taxa, ...campos};
    });
    botaoV26(corpo, t('importParticipantConfirm'), () => {
      for (const {grupo,select,input,moeda,taxa} of campos) {
        if (moeda.value!==moedaBase(grupo) && !(Number(taxa.value)>0 && Number.isFinite(Number(taxa.value)))) {avisoV364(t("baseRateRequired"));return;}
        const nome = input.value.trim();
        if (!nomeDentroDoLimite(nome, grupo.pessoas.includes(select.value) ? select.value : '')) { avisoV364(t('nameLimit20')); return; }
        if (select.value === '__selecionar__' || !nome || grupo.pessoas.some(p => p !== select.value && normalizarTexto(p) === normalizarTexto(nome))) {
          avisoV364(t('importParticipantDuplicate')); return;
        }
      }
      fechar(campos.map(({select,input,moeda,taxa}) => ({escolha:select.value,nome:input.value.trim(),moeda:moeda.value,taxa:Number(taxa.value)})));
    });
  });
}

async function abrirGruposAdmitidos(ids, {persistirAtivo = false, vigente} = {}) {
  const uid = currentUser?.uid;
  if (!uid || !ids.length) return;
  vigente ??= () => currentUser?.uid === uid;
  const snapshots = await Promise.all(ids.map(id => getDocFromServer(getGroupDocRef(id))));
  if (!vigente()) return;
  if (persistirAtivo && snapshots[0].exists()) {
    await vincularGrupoAoUsuario(uid, snapshots[0].id);
    if (!vigente()) return;
  }
  for (const snapshot of snapshots) {
    if (!snapshot.exists()) continue;
    const group = normalizarEstruturaGrupo(snapshot.id, snapshot.data());
    cloudGroupsCache[group.id] = group;
    state.grupos[group.id] = sobreporFila(group, filaOffline);
  }
  if (!state.grupos[ids[0]]) return;
  state.grupoAtivoId = ids[0];
  salvarEstadoLocal();
  assinarGrupoAtivo(ids[0]);
  if (ids.length === 1) abrirTelaDetalheGrupo(ids[0]); else abrirTelaListaGrupos();
}

async function abrirConvites(params) {
  if (!currentUser) return false;
  if (!navigator.onLine) { mostrarAvisoV33('connectionTitle', 'offlineOnlineRequired'); return false; }
  const code = params.get('convite')?.trim().toUpperCase();
  if (!code) { avisarFalhaConvite({ reason: 'invite-invalid' }); return true; }
  const uid = currentUser.uid;
  const sessao = contaSessao;
  const vigente = () => currentUser?.uid === uid && contaSessao === sessao;
  const { groups } = await groupCommand('inspectExternal', { code });
  if (!vigente()) return false;
  const result = await solicitarIdentidadesConvite(groups,
    selections => groupCommand('redeemExternal', { code, selections }), vigente);
  if (!result || !vigente()) return false;
  await abrirGruposAdmitidos(result.groupIds);
  return true;
}

async function renomearMeuNomeV26(groupId, nome, useDefault = false, defaultOnly = false) {
  return normalizarEstruturaGrupo(groupId, (await groupCommand('participant', {
    groupId, operation: 'rename', name: nome, self: true, useDefault, defaultOnly
  })).group);
}

async function renomearParticipanteSemApp(groupId, currentName, nome) {
  return normalizarEstruturaGrupo(groupId, (await groupCommand('participant', {
    groupId, operation: 'rename', currentName, name: nome
  })).group);
}

async function editarMeuNomeV26(participante = null) {
  const grupo = getGrupoAtivo();
  const proprio = participante === null;
  const atual = proprio ? getMeParticipantName(grupo) : participante;
  if (!proprio && !participantesSemVinculo(grupo).includes(atual)) return;
  if (!atual && modoVisitante) return;
  if (!atual) { await adicionarParticipante(getNomeUsuarioEfetivo(), { marcarComoEu: true }); return; }
  const nome = await modalSelecao(t(proprio ? 'groupMyName' : 'editParticipantName'), (corpo,fechar) => { const input=document.createElement('input'); input.type='text'; input.value=atual; input.style.width='100%'; input.style.marginTop='6px'; const campo=document.createElement('div'); campo.className='form-group'; campo.style.marginBottom='0'; const label=document.createElement('label'); label.textContent=t(proprio ? 'multiName' : 'editParticipantName'); label.append(input); campo.append(label); corpo.append(campo); botaoV26(corpo,t('saveGroupName'),()=>{if(input.value.trim()) fechar({nome:input.value.trim(), padrao:false});}); if (proprio) { const padrao=document.createElement('button'); padrao.type='button'; padrao.className='btn-secondary'; padrao.style.marginTop='10px'; padrao.textContent=t('useAccountName'); padrao.onclick=()=>fechar({nome:getNomeUsuarioEfetivo(),padrao:true}); corpo.append(padrao); } });
  if (!nome) return;
  if (!nomeDentroDoLimite(nome.nome, atual)) { avisoV364(t('nameLimit20')); return; }
  if (!modoVisitante && !exigirFilaResolvida(grupo.id)) return;
  if(modoVisitante){if(grupo.pessoas.some(p=>p!==atual&&normalizarTexto(p)===normalizarTexto(nome.nome))){avisoV364(t("personExistsAlert"));return;}renomearNomeEmGrupo(grupo,atual,nome.nome);if(proprio){grupo.meuParticipante=nome.nome;grupo.guestNomePersonalizado381=!nome.padrao;}await salvarVisitante(state,currentUserName,contaPrefs);renderTudo();return;}
  try { const atualizado = proprio ? await renomearMeuNomeV26(grupo.id,nome.nome,nome.padrao) : await renomearParticipanteSemApp(grupo.id,atual,nome.nome); state.grupos[grupo.id] = cloudGroupsCache[grupo.id] = atualizado; salvarEstadoLocal(); renderTudo(); } catch(e) { console.error(e); avisoV364(t('multiError')); }
}



async function adicionarParticipante(nomeRaw, { marcarComoEu = false, semApp = false } = {}) {
  if(!exigirOnline()) return;
  const nome = String(nomeRaw || '').trim();
  if (!nome) return false;
  if (!nomeDentroDoLimite(nome)) { avisoV364(t('nameLimit20')); return false; }

  const grupo = getGrupoAtivo();
  if (currentUser) {
    try {
      const { group } = await groupCommand('participant', { groupId: grupo.id, operation: 'add', name: nome, self: marcarComoEu });
      cloudGroupsCache[grupo.id] = normalizarEstruturaGrupo(grupo.id, group);
      state.grupos[grupo.id] = sobreporFila(cloudGroupsCache[grupo.id], filaOffline);
      if (marcarComoEu) await persistirNomeNoPerfil(nome);
      salvarEstadoLocal();
      renderTudo();
      return true;
    } catch (error) {
      console.error(error);
      avisoV364(t(error.code === 'failed-precondition' ? 'personExistsAlert' : 'multiError'));
      return false;
    }
  }
  grupo.participantesSemApp = Array.isArray(grupo.participantesSemApp) ? grupo.participantesSemApp : [];
  const existente = grupo.pessoas.find(p => normalizarTexto(p) === normalizarTexto(nome));

  if (existente) {
    if (marcarComoEu) {
      grupo.participantesSemApp = grupo.participantesSemApp.filter(p => p !== existente);
      setMeParticipantName(grupo, existente);
      await salvarGrupoNaNuvem(grupo);
      renderTudo();
      return true;
    }
    avisoV364(t('personExistsAlert'));
    return false;
  }

  grupo.pessoas.push(nome);
  if (semApp && !marcarComoEu) {
    grupo.participantesSemApp.push(nome);
  }
  if (marcarComoEu) {
    setMeParticipantName(grupo, nome);
    await persistirNomeNoPerfil(nome);
  }
  await salvarGrupoNaNuvem(grupo);
  renderTudo();
  return true;
}

function participanteEmUso(grupo, nome) {
  return grupo.gastos.some(g => {
    if (g.tipo === 'pagamento') return g.de === nome || g.para === nome;
    if (g.pagador === nome) return true;
    if (g.divisao && Object.prototype.hasOwnProperty.call(g.divisao, nome)) return true;
    return Array.isArray(g.participantes) && g.participantes.includes(nome);
  });
}

async function removerParticipante(nome) {
  const grupo = getGrupoAtivo();
  if(!exigirFilaResolvida(grupo.id)) return;
  if (Object.values(grupo.vinculos || {}).includes(nome)) { avisoV364(t('multiError')); return; }
  if (participanteEmUso(grupo, nome)) {
    avisoV364(t('personInUseAlert', { name: nome }));
    return;
  }

  if (currentUser) {
    try {
      const { group } = await groupCommand('participant', { groupId: grupo.id, operation: 'remove', currentName: nome });
      cloudGroupsCache[grupo.id] = normalizarEstruturaGrupo(grupo.id, group);
      state.grupos[grupo.id] = sobreporFila(cloudGroupsCache[grupo.id], filaOffline);
      salvarEstadoLocal();
      renderTudo();
    } catch (error) {
      console.error(error);
      avisoV364(t('multiError'));
    }
    return;
  }

  grupo.pessoas = grupo.pessoas.filter(p => p !== nome);
  grupo.participantesSemApp = (grupo.participantesSemApp || []).filter(p => p !== nome);
  if (grupo.meuParticipante === nome) {
    grupo.meuParticipante = null;
  }
  await salvarGrupoNaNuvem(grupo);
  renderTudo();
}

function renderListaPessoas(container = document.getElementById('lista-pessoas')) {
  const grupo = getGrupoAtivo();
  if (!container) return;
  container.innerHTML = '';

  const meName = getMeParticipantName(grupo);
  const semAppSet = new Set(participantesSemVinculo(grupo));
  const vinculados = new Set(Object.values(grupo.vinculos || {}));
  const membros = membrosReais(grupo);
  const contasPorPessoa = new Map();
  for (const [uid, nome] of Object.entries(grupo.vinculos || {})) {
    if (!membros[uid]) continue;
    contasPorPessoa.set(nome, contasPorPessoa.has(nome) ? null : uid);
  }
  const escopo = escopoFotosDoGrupo(grupo);
  const fotos = escopo && fotosDosGrupos.ler(grupo.id, escopo);
  carregarFotosDoGrupo(grupo, escopo);

  if (grupo.pessoas.length === 0) {
    container.innerHTML = `<span class="empty-state-text">${escapeHTML(t('noParticipantsGroup'))}</span>`;
    return;
  }

  grupo.pessoas.forEach(pessoa => {
    const isMe = pessoa === meName;
    const proprioVisivel = pessoa === participanteDaContaNaInterface(grupo);
    const isUnlinked = !isMe && semAppSet.has(pessoa);
    const tag = document.createElement('span');
    tag.className = proprioVisivel ? 'tag tag-is-me' : 'tag';

    const editar = isMe || isUnlinked;
    const remover = (modoVisitante ? !vinculados.has(pessoa) : isUnlinked) && !participanteEmUso(grupo, pessoa);
    const retrato = document.createElement(editar || remover ? 'button' : 'span');
    retrato.className = 'ocean-participant-portrait';
    const avatar = retratoOcean(pessoa, proprioVisivel);
    const uid = contasPorPessoa.get(pessoa);
    if (!isMe && !isUnlinked && uid) {
      avatar.dataset.fotoGrupo = grupo.id;
      avatar.dataset.fotoUid = uid;
      adicionarFotoDiretorio(avatar, fotos?.get(uid));
    }
    retrato.append(avatar);
    if (editar || remover) {
      retrato.type = 'button';
      retrato.setAttribute('aria-label', t('oceanManageParticipant', { nome: rotuloParticipante(pessoa, grupo) }));
      retrato.setAttribute('aria-haspopup', 'dialog');
      retrato.addEventListener('click', () => abrirGerenciamentoParticipante(pessoa, isMe, editar, remover));
    }
    tag.append(retrato);

    const nomeSpan = document.createElement('span');
    nomeSpan.className = 'ocean-person-name';
    const letras = [...pessoa.normalize('NFC')];
    nomeSpan.textContent = container.id === 'lista-pessoas' && letras.length > 12 ? letras.slice(0, 11).join('') + '…' : pessoa;
    nomeSpan.title = pessoa;
    tag.appendChild(nomeSpan);

    if (proprioVisivel) {
      const badge = document.createElement('span');
      badge.className = 'tag-eu-badge';
      badge.textContent = t('meBadge');
      retrato.append(badge);
    } else if (isUnlinked) {
      const unlinkedNote = document.createElement('span');
      unlinkedNote.className = 'tag-unlinked-note';
      unlinkedNote.textContent = t('unlinkedParticipantTag');
      retrato.append(unlinkedNote);
    }
    container.appendChild(tag);
  });
}

function ajustarFaixaOcean() {
  const faixa = document.querySelector('.ocean-people-rail');
  if (!faixa.clientWidth) return;
  const lista = document.getElementById('lista-pessoas');
  const mais = document.getElementById('ocean-more-people');
  const adicionar = document.getElementById('ocean-add-person');
  const itens = [...lista.querySelectorAll('.tag')];
  for (const item of itens) item.classList.remove('hidden');
  const gap = parseFloat(getComputedStyle(faixa).columnGap) || 0;
  const gapItens = parseFloat(getComputedStyle(lista).columnGap) || 0;
  const estilo = getComputedStyle(faixa);
  faixa.classList.remove('ocean-add-on-row');
  const disponivel = faixa.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
  let largura = disponivel - adicionar.offsetWidth - gap;
  const larguras = itens.map(item => item.getBoundingClientRect().width);
  const total = larguras.reduce((soma, valor, i) => soma + valor + (i ? gapItens : 0), 0);
  const primeiros = larguras.slice(0,3).reduce((soma, valor, i) => soma + valor + (i ? gapItens : 0), 0);
  const alvo = primeiros + (itens.length > 3 ? 42 + gap : 0);
  if (itens.length >= 3 && alvo > largura && alvo <= disponivel) {
    faixa.classList.add('ocean-add-on-row');
    largura = disponivel;
  }
  const cabeTudo = total <= largura;
  mais.classList.toggle('hidden', cabeTudo);
  let restante = largura - (cabeTudo ? 0 : mais.offsetWidth + gap);
  let visiveis = 0;
  for (const [i, item] of itens.entries()) {
    restante -= larguras[i] + (i ? gapItens : 0);
    item.classList.toggle('hidden', restante < -0.01);
    if (restante >= -0.01) visiveis++;
  }
  const ocultos = itens.length - visiveis;
  mais.textContent = '+' + ocultos;
  mais.setAttribute('aria-label', t('oceanMorePeople', {count: ocultos}));
}

new ResizeObserver(ajustarFaixaOcean).observe(document.querySelector('.ocean-people-rail'));
document.getElementById('ocean-more-people').addEventListener('click', () => {
  renderListaPessoas(document.getElementById('ocean-all-list'));
  document.getElementById('ocean-all-people').showModal();
});

function abrirGerenciamentoParticipante(pessoa, isMe, editar, remover) {
  const janela = document.getElementById('ocean-participant-menu');
  const botaoEditar = document.getElementById('ocean-participant-edit');
  const botaoRemover = document.getElementById('ocean-participant-remove');
  document.getElementById('ocean-participant-name').textContent = pessoa;
  botaoEditar.classList.toggle('hidden', !editar);
  botaoRemover.classList.toggle('hidden', !remover);
  botaoEditar.textContent = t(isMe ? 'groupMyName' : 'editParticipantName');
  botaoEditar.onclick = () => { janela.close(); void editarMeuNomeV26(isMe ? null : pessoa); };
  botaoRemover.onclick = () => { janela.close(); void removerParticipante(pessoa); };
  document.getElementById('ocean-all-people').close();
  janela.showModal();
}

// ===== 13. CATEGORIAS, DATA E MOEDA =====
function fecharMenuCategoria() {
  document.getElementById('category-selector')?.classList.add('hidden');
  document.getElementById('btn-categoria')?.setAttribute('aria-expanded', 'false');
}
function renderSeletorCategorias() {
  const trigger = document.getElementById('btn-categoria');
  if (!trigger) return;
  const atual = categoriaSelecionada || SEM_CATEGORIA;
  const nome = getNomeCategoriaTraduzido(atual);
  trigger.innerHTML = (getCategoriaObj(atual) || getCategoriaObj('Geral')).icon;
  trigger.title = nome;
  trigger.setAttribute('aria-label', t('categoryLabel') + ': ' + nome);
}

function escolherCategoria(id, manual) {
  categoriaSelecionada = id;
  categoriaManualV34 = manual;
  categoriaDetectadaAuto = manual || id === SEM_CATEGORIA ? null : id;
  atualizarBadgeCategoriaAuto();
  renderSeletorCategorias();
}

function desenharSeletorCategorias() {
  const lista = document.getElementById('categoria-grupos');
  lista.replaceChildren();
  for (const grupo of CATALOGO_CATEGORIAS) {
    const nome = nomeCatalogo(grupo, currentLang);
    const detalhe = document.createElement('details');
    detalhe.style.setProperty('--categoria-cor', grupo.cor);
    const titulo = document.createElement('summary');
    titulo.innerHTML = icone(grupo.icone, 15) + '<span>' + escapeHTML(nome) + '</span>';
    detalhe.append(titulo);
    titulo.addEventListener('click', () => {
      if (detalhe.open) return;
      for (const aberto of lista.querySelectorAll('details[open]')) aberto.open = false;
    });
    for (const item of grupo.itens) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-btn';
      btn.dataset.categoria = item.id;
      btn.setAttribute('aria-pressed', String(categoriaSelecionada === item.id));
      btn.innerHTML = icone(item.icone,15) + '<span>' + escapeHTML(nomeCatalogo(item,currentLang)) + '</span>';
      btn.addEventListener('click', () => {
        escolherCategoria(item.id,true);
        fecharMenuCategoria();
        document.getElementById('btn-categoria').focus();
      });
      detalhe.append(btn);
    }
    lista.append(detalhe);
  }
}

function atualizarBadgeCategoriaAuto() {
  const badge = document.getElementById('auto-cat-badge');
  if (!badge) return;
  badge.classList.toggle('hidden', !categoriaDetectadaAuto || categoriaSelecionada !== categoriaDetectadaAuto);
}

// Data da quitação: mesmo padrão visual e formato das despesas.
function atualizarDataQuitacao() {
  const data = document.getElementById('quitar-data').value;
  document.getElementById('label-quitar-data').textContent = data ? formatDateLabel(data) : t('paymentDate');
  document.getElementById('btn-quitar-data').classList.toggle('custom-date', !!data && data !== getTodayISO());
}
function atualizarLabelDataGasto() {
  const label = document.getElementById('label-data-gasto');
  const btn = document.getElementById('btn-data-gasto');
  const hoje = getTodayISO();
  if (!dataGastoSelecionada) dataGastoSelecionada = hoje;
  if (label) label.textContent = formatDateLabel(dataGastoSelecionada);
  if (btn) btn.classList.toggle('custom-date', dataGastoSelecionada !== hoje);
}

function atualizarSeletorMoedaUI() {
  const moeda = document.getElementById('moeda-gasto')?.value || moedaBase();
  const boxCambio = document.getElementById('box-cambio');
  const currCodeEl = document.getElementById('exchange-curr-code');
  const titleEl = document.getElementById('exchange-rate-label');

  if (moeda === moedaBase()) {
    boxCambio?.classList.add('hidden');
    return;
  }

  boxCambio?.classList.remove('hidden');
  if (currCodeEl) currCodeEl.textContent = moeda;
  document.getElementById('exchange-base-code').textContent = moedaBase();
  if (titleEl) textoComIcone(titleEl, t('exchangeTitle', { curr: moeda, base: moedaBase() }), 'exchangeTitle');

  const inputTaxa = document.getElementById('taxa-cambio');
  const grupo = getGrupoAtivo();
  if (inputTaxa && (!inputTaxa.value || parseFloat(inputTaxa.value) <= 0)) {
    const salva = grupo?.taxasCambio?.[moeda];
    if (typeof salva === 'number' && salva > 0) {
      inputTaxa.value = salva;
    }
  }
  atualizarConversaoCambioUI();
}

function atualizarConversaoCambioUI() {
  const moeda = document.getElementById('moeda-gasto')?.value || moedaBase();
  if (moeda === moedaBase()) return;
  const valor = parseFloat(document.getElementById('valor-gasto')?.value) || 0;
  const taxa = getTaxaCambioAtual(moeda);
  const convertido = valor * taxa;
  const el = document.getElementById('valor-convertido-brl');
  if (el) el.textContent = formatMoney(convertido, moedaBase());
}

async function buscarCotacaoMoeda(moeda) {
  if (!moeda || moeda === moedaBase()) return;
  const statusEl = document.getElementById('cambio-status-msg');
  const inputTaxa = document.getElementById('taxa-cambio');
  if (statusEl) statusEl.textContent = t('fetchingRateMsg');

  const grupo = getGrupoAtivo(), base = moedaBase(grupo);
  try {
    const rate = await taxaCambioAtual(moeda,base);
    if (typeof rate !== 'number' || rate <= 0) throw new Error('Cotação BRL ausente');

    if (getGrupoAtivo().id !== grupo.id || moedaBase() !== base || document.getElementById("moeda-gasto").value !== moeda) return;
    const rounded = rate;
    if (inputTaxa) inputTaxa.value = rounded;

    grupo.taxasCambio = grupo.taxasCambio || {};
    grupo.taxasCambio[moeda] = rounded;
    atualizarConversaoCambioUI();
    if (statusEl) statusEl.textContent = t('rateFetchedMsg', { curr: moeda, base: moedaBase() });
  } catch {
    if (statusEl) statusEl.textContent = t('rateErrorMsg');
  }
}

// ===== 14. FORMULÁRIO DE GASTOS E DIVISÃO =====
function setFormGastoVisivel(visivel) {
  formGastoAberto = Boolean(visivel);
  const modalGasto = document.getElementById('modal-form-gasto');
  const containerForm = document.getElementById('container-form-gasto');

  modalGasto?.classList.toggle('hidden', !formGastoAberto);
  if (containerForm) {
    containerForm.classList.toggle('hidden', !formGastoAberto);
  }
}

function renderPagadorSelect(preferirEu = false) {
  const grupo = getGrupoAtivo();
  const select = document.getElementById('pagador-gasto');
  if (!select) return;

  const valorAnterior = select.value;
  const editId = document.getElementById('edit-gasto-id')?.value;
  const desconhecido = grupo.gastos.some(g => g.id === editId && g.pagadorNaoIdentificado);
  const meName = getMeParticipantName(grupo);
  select.innerHTML = '';

  if (grupo.pessoas.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = t('addSomeoneAbove');
    select.appendChild(opt);
    return;
  }

  grupo.pessoas.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p;
    opt.textContent = rotuloParticipante(p, grupo);
    select.appendChild(opt);
  });

  if (desconhecido) {
    const opt = new Option(t('unknownPayer'), '__splitrao_unknown__');
    select.prepend(opt);
    if (valorAnterior === '__splitrao_unknown__') { select.value = valorAnterior; return; }
  }
  if (preferirEu && !editId && meName && grupo.pessoas.includes(meName)) {
    select.value = meName;
  } else if (valorAnterior && grupo.pessoas.includes(valorAnterior)) {
    select.value = valorAnterior;
  } else if (meName && grupo.pessoas.includes(meName)) {
    select.value = meName;
  }
}

function capturarValoresCustomAtuais() {
  const mapa = {};
  document.querySelectorAll('#area-divisao-dinamica [data-pessoa-custom]').forEach(input => {
    mapa[input.dataset.pessoaCustom] = parseFloat(input.value) || 0;
  });
  return mapa;
}

function renderAreaDivisao(valoresPredefinidos = null) {
  const grupo = getGrupoAtivo();
  const area = document.getElementById('area-divisao-dinamica');
  const feedback = document.getElementById('split-feedback');
  if (!area) return;
  const editId = document.getElementById('edit-gasto-id')?.value;
  const pessoalImportado = grupo.gastos.some(g => g.id === editId && g.pagadorNaoIdentificado);
  for (const id of ['split-mode-tabs','btn-todos']) document.getElementById(id)?.classList.toggle('hidden', pessoalImportado);
  if (pessoalImportado) { area.textContent = t('noSplit'); feedback?.classList.add('hidden'); return; }

  if (grupo.pessoas.length === 0) {
    area.innerHTML = `<span class="empty-state-text">${escapeHTML(t('addPeopleStep1Hint'))}</span>`;
    feedback?.classList.add('hidden');
    return;
  }

  const valoresAtuais = valoresPredefinidos || capturarValoresCustomAtuais();

  if (modoDivisaoAtual === 'igual') {
    const wrap = document.createElement('div');
    wrap.className = 'pills-wrap';

    grupo.pessoas.forEach(p => {
      const label = document.createElement('label');
      label.className = 'person-pill';

      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.value = p;
      chk.checked = true;
      chk.addEventListener('change', atualizarFeedbackDivisao);

      const span = document.createElement('span');
      span.textContent = rotuloParticipante(p, grupo);

      label.appendChild(chk);
      label.appendChild(span);
      wrap.appendChild(label);
    });

    area.innerHTML = '';
    area.appendChild(wrap);
  } else {
    const lista = document.createElement('div');
    lista.className = 'custom-split-list';

    grupo.pessoas.forEach(p => {
      const row = document.createElement('div');
      row.className = 'custom-split-row';

      const nomeSpan = document.createElement('span');
      nomeSpan.className = 'custom-split-name';
      nomeSpan.textContent = rotuloParticipante(p, grupo);

      const grp = document.createElement('div');
      grp.className = 'custom-split-input-group';

      const prefix = document.createElement('span');
      prefix.textContent = modoDivisaoAtual === 'exato' ? MOEDAS[moedaBase()].symbol : '×';

      const inp = document.createElement('input');
      inp.type = 'number';
      inp.min = '0';
      inp.step = modoDivisaoAtual === 'exato' ? 'any' : '1';
      inp.dataset.pessoaCustom = p;
      if (modoDivisaoAtual === 'exato') inp.dataset.valorMonetario = '';
      inp.placeholder = modoDivisaoAtual === 'exato' ? '0,00' : '0';
      if (valoresAtuais[p] !== undefined && valoresAtuais[p] > 0) {
        inp.value = valoresAtuais[p];
      }
      inp.addEventListener('input', atualizarFeedbackDivisao);

      grp.appendChild(prefix);
      grp.appendChild(inp);
      row.appendChild(nomeSpan);
      row.appendChild(grp);
      lista.appendChild(row);
    });

    area.innerHTML = '';
    area.appendChild(lista);
  }

  atualizarFeedbackDivisao();
}

function getValorTotalInformadoEmBRL() {
  const valor = parseFloat(document.getElementById('valor-gasto')?.value) || 0;
  const moeda = document.getElementById('moeda-gasto')?.value || moedaBase();
  const taxa = getTaxaCambioAtual(moeda);
  return valor * taxa;
}

function atualizarFeedbackDivisao() {
  const feedback = document.getElementById('split-feedback');
  if (!feedback) return;

  const grupo = getGrupoAtivo();
  if (grupo.gastos.some(g => g.id === document.getElementById('edit-gasto-id')?.value && g.pagadorNaoIdentificado)) { feedback.classList.add('hidden'); return; }
  if (grupo.pessoas.length === 0) {
    feedback.classList.add('hidden');
    return;
  }

  const totalBRL = getValorTotalInformadoEmBRL();
  feedback.classList.remove('hidden', 'ok', 'warn', 'err');

  const alternar = document.getElementById('btn-todos');
  alternar.classList.toggle('hidden', modoDivisaoAtual !== 'igual');
  if (modoDivisaoAtual === 'igual') {
    const selecionados = Array.from(document.querySelectorAll('#area-divisao-dinamica input[type="checkbox"]:checked')).map(c => c.value);
    alternar.dataset.i18n = selecionados.length === grupo.pessoas.length ? 'oceanUnselectAll' : 'toggleAllBtn';
    alternar.textContent = t(alternar.dataset.i18n);
    if (selecionados.length === 0) {
      feedback.classList.add('err');
      feedback.textContent = t('selectAtLeastOne');
      return;
    }
    const total = unidadesMonetarias(totalBRL);
    const menor = Math.floor(total / selecionados.length);
    const maior = Math.ceil(total / selecionados.length);
    feedback.classList.add('ok');
    const contagem = document.createElement('span');
    contagem.textContent = t('oceanSplitSelected', { n: selecionados.length });
    const valor = document.createElement('strong');
    valor.textContent = t('oceanSplitPerPerson', {
      val: menor === maior ? formatMoney(menor / 100) : [menor, maior].map(parte => formatMoney(parte / 100)).join(' / ')
    });
    feedback.replaceChildren(contagem, valor);
    return;
  }

  if (modoDivisaoAtual === 'exato') {
    let soma = 0;
    document.querySelectorAll('#area-divisao-dinamica [data-pessoa-custom]').forEach(inp => {
      soma += unidadesMonetarias(parseFloat(inp.value) || 0);
    });
    soma /= 100;
    const alvo = unidadesMonetarias(totalBRL) / 100;

    if (alvo <= 0) {
      feedback.classList.add('warn');
      feedback.textContent = t('typedSumFeedback', { val: formatMoney(soma, moedaBase()) });
      return;
    }

    const diff = Math.round((alvo - soma) * 100) / 100;
    if (Math.abs(diff) < 0.01) {
      feedback.classList.add('ok');
      feedback.textContent = t('exactMatchFeedback', { val: formatMoney(alvo, moedaBase()) });
    } else if (diff > 0) {
      feedback.classList.add('warn');
      feedback.textContent = t('missingAmountFeedback', {
        diff: formatMoney(diff, moedaBase()),
        sum: formatMoney(soma, moedaBase())
      });
    } else {
      feedback.classList.add('err');
      feedback.textContent = t('exceededAmountFeedback', {
        diff: formatMoney(Math.abs(diff), moedaBase())
      });
    }
    return;
  }

  if (modoDivisaoAtual === 'cotas') {
    let totalCotas = 0;
    document.querySelectorAll('#area-divisao-dinamica [data-pessoa-custom]').forEach(inp => {
      totalCotas += parseFloat(inp.value) || 0;
    });

    if (totalCotas <= 0) {
      feedback.classList.add('err');
      feedback.textContent = t('sharesZeroErr');
      return;
    }

    if (totalBRL > 0) {
      feedback.classList.add('ok');
      feedback.textContent = t('sharesRateFeedback', {
        n: totalCotas,
        val: formatMoney(totalBRL / totalCotas, moedaBase())
      });
    } else {
      feedback.classList.add('warn');
      feedback.textContent = t('sharesConfigFeedback', { n: totalCotas });
    }
  }
}

function construirDivisaoParaSalvar(totalBRL, id) {
  const total = unidadesMonetarias(totalBRL);
  const ratear = pesos => Object.fromEntries(Object.entries(distribuirUnidades(total, pesos, id)).map(([nome, parte]) => [nome, parte / 100]));
  if (modoDivisaoAtual === 'igual') {
    const selecionados = Array.from(document.querySelectorAll('#area-divisao-dinamica input[type="checkbox"]:checked')).map(c => c.value);
    if (selecionados.length === 0) {
      avisoV364(t('selectAtLeastOne'));
      return null;
    }
    const divisao = ratear(Object.fromEntries(selecionados.map(nome => [nome, 1])));
    return { modoDivisao: 'igual', divisao, participantes: selecionados };
  }

  if (modoDivisaoAtual === 'exato') {
    const divisao = {};
    const participantes = [];
    let soma = 0;
    document.querySelectorAll('#area-divisao-dinamica [data-pessoa-custom]').forEach(inp => {
      const val = parseFloat(inp.value) || 0;
      if (val > 0) {
        divisao[inp.dataset.pessoaCustom] = unidadesMonetarias(val);
        participantes.push(inp.dataset.pessoaCustom);
        soma += divisao[inp.dataset.pessoaCustom];
      }
    });
    if (soma !== total || !participantes.length) {
      avisoV364(t(soma > total ? 'exceededAmountFeedback' : 'missingAmountFeedback', {
        diff: formatMoney(Math.abs(total - soma) / 100, moedaBase()), sum: formatMoney(soma / 100, moedaBase())
      }));
      return null;
    }
    return { modoDivisao: 'exato', divisao: Object.fromEntries(Object.entries(divisao).map(([nome, parte]) => [nome, parte / 100])), participantes };
  }

  const cotas = {};
  let totalCotas = 0;
  document.querySelectorAll('#area-divisao-dinamica [data-pessoa-custom]').forEach(inp => {
    const c = parseFloat(inp.value) || 0;
    if (c > 0) {
      cotas[inp.dataset.pessoaCustom] = c;
      totalCotas += c;
    }
  });
  if (totalCotas <= 0) {
    avisoV364(t('sharesZeroErr'));
    return null;
  }
  const participantes = Object.keys(cotas);
  const divisao = ratear(cotas);
  return { modoDivisao: 'cotas', divisao, participantes, cotas };
}

function cancelarEdicao() {
  edicaoDespesaBase = null;
  categoriaManualV34 = false;
  fecharMenuCategoria();
  document.getElementById('edit-gasto-id').value = '';
  document.getElementById('form-gasto')?.reset();
  limparAvisoMonetario(document.getElementById('valor-gasto'));
  document.getElementById('moeda-gasto').value = moedaBase();
  document.querySelector('#pagador-gasto option[value="__splitrao_unknown__"]')?.remove();
  renderPagadorSelect(true);
  dataGastoSelecionada = getTodayISO();
  atualizarLabelDataGasto();
  categoriaSelecionada = null;
  categoriaDetectadaAuto = null;
  atualizarBadgeCategoriaAuto();
  renderSeletorCategorias();
  modoDivisaoAtual = 'igual';
  document.querySelectorAll('#split-mode-tabs .mode-tab').forEach(b => b.classList.toggle('active', b.dataset.mode === 'igual'));
  document.getElementById('card-form-gasto')?.classList.remove('editing-mode');
  document.getElementById('titulo-form-gasto').textContent = t('sec2TitleNew');
  document.getElementById('btn-cancelar-edicao')?.classList.add('hidden');
  document.getElementById('btn-submit-gasto').textContent = t('saveExpenseBtn');
  atualizarSeletorMoedaUI();
  renderAreaDivisao();
}

let edicaoDespesaBase = null;
function iniciarEdicaoGasto(gastoId, review = null) {
  categoriaManualV34 = false;
  const grupo = getGrupoAtivo();
  const original = review ? review.current?.entry : grupo.gastos.find(item => item.id === gastoId);
  const g = review ? review.operation.depois : original;
  if (!g || g.tipo === 'pagamento') return;

  setFormGastoVisivel(true);
  document.getElementById('edit-gasto-id').value = original?.id ?? '';
  edicaoDespesaBase = { before: original ? structuredClone(original) : null, revision: review?.current?.revision, replace: review?.operation.id };
  document.getElementById('desc-gasto').value = g.descricao || '';
  dataGastoSelecionada = g.data || getTodayISO();
  atualizarLabelDataGasto();

  fecharMenuCategoria();
  categoriaSelecionada = g.categoria || "Geral";
  categoriaManualV34 = true;
  categoriaDetectadaAuto = null;
  atualizarBadgeCategoriaAuto();
  renderSeletorCategorias();

  const moeda = g.moeda || moedaBase();
  document.getElementById('moeda-gasto').value = moeda;
  document.getElementById('valor-gasto').value = g.valor;
  limparAvisoMonetario(document.getElementById('valor-gasto'));
  if (typeof g.taxaCambio === 'number') {
    document.getElementById('taxa-cambio').value = taxaExibida(g, grupo);
  }
  atualizarSeletorMoedaUI();

  if (g.pagadorNaoIdentificado) {
    renderPagadorSelect();
    document.getElementById('pagador-gasto').value = '__splitrao_unknown__';
  } else if (grupo.pessoas.includes(g.pagador)) {
    document.getElementById('pagador-gasto').value = g.pagador;
  }

  modoDivisaoAtual = g.modoDivisao || 'igual';
  document.querySelectorAll('#split-mode-tabs .mode-tab').forEach(b => b.classList.toggle('active', b.dataset.mode === modoDivisaoAtual));

  if (modoDivisaoAtual === 'igual') {
    const marcados = g.participantes || Object.keys(g.divisao || {});
    const wrap = document.createElement('div');
    wrap.className = 'pills-wrap';
    grupo.pessoas.forEach(p => {
      const lbl = document.createElement('label');
      lbl.className = 'person-pill';
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.value = p;
      chk.checked = marcados.includes(p);
      chk.addEventListener('change', atualizarFeedbackDivisao);
      const sp = document.createElement('span');
      sp.textContent = p;
      lbl.appendChild(chk);
      lbl.appendChild(sp);
      wrap.appendChild(lbl);
    });
    const area = document.getElementById('area-divisao-dinamica');
    area.innerHTML = '';
    area.appendChild(wrap);
    atualizarFeedbackDivisao();
  } else if (modoDivisaoAtual === 'exato') {
    renderAreaDivisao(divisaoExibida(g, grupo));
    document.querySelectorAll('#area-divisao-dinamica [data-pessoa-custom]').forEach(i=>i.dataset.valorInicial=i.value);
  } else {
    renderAreaDivisao(g.cotas || {});
  }

  document.getElementById('card-form-gasto')?.classList.add('editing-mode');
  document.getElementById('titulo-form-gasto').textContent = t('sec2TitleEdit');
  document.getElementById('btn-cancelar-edicao')?.classList.remove('hidden');
  textoComIcone(document.getElementById('btn-submit-gasto'), t('updateExpenseBtn'), 'updateExpenseBtn');
  document.getElementById('card-form-gasto')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function esconderToastUndo() {
  const toast = document.getElementById('toast-undo');
  toast?.classList.add('hidden');
}

async function confirmarExclusaoPendente() {
  if (!undoPendente) return;
  const pendente = undoPendente;
  clearTimeout(pendente.timerId);
  undoPendente = null;
  esconderToastUndo();

  // A exclusão já foi registrada de forma durável.
}

async function desfazerExclusaoLancamento() {
  if (!undoPendente) return;
  const pendente = undoPendente;
  clearTimeout(pendente.timerId);
  undoPendente = null;
  esconderToastUndo();

  const grupo = state.grupos[pendente.groupId];
  if (!grupo) return;

  const jaExiste = grupo.gastos.some(g => g.id === pendente.item.id);
  if (!jaExiste) {
    const idx = Math.min(Math.max(0, pendente.index), grupo.gastos.length);
    grupo.gastos.splice(idx, 0, pendente.item);
  }

  try { await registrarOperacaoOffline(grupo,null,pendente.item,{ undoId: pendente.operationId }); } catch(e) { grupo.gastos=grupo.gastos.filter(g=>g.id!==pendente.item.id); avisoV364(t("offlineLocalError")); }
  if (state.grupoAtivoId === pendente.groupId) {
    renderTudo();
  }
}

// ===== 14A. CONFIRMAÇÃO DE EXCLUSÃO (V36) =====
let exclusaoDialogoV36 = false;
function solicitarExclusaoV36(item, grupo) {
  return modalSelecao(t('deleteEntryTitle'), (corpo, fechar) => {
    const p = document.createElement('p');
    const val = formatMoney(getValorEmBRL(item, grupo), moedaBase(grupo));
    p.textContent = item.tipo === 'pagamento' ? t('confirmDeletePayment', {from:item.de, to:item.para, val}) : t('confirmDeleteExpense', {desc:item.descricao || t('genericEntry'), val});
    const data = document.createElement('p'); data.textContent = formatDateBR(item.data) || t('noDateLabel');
    corpo.append(p, data);
    const b = document.getElementById('v26-confirmar');
    b.classList.add('v36-delete-confirm');
    botaoV26(corpo, t('deleteEntryAction'), () => fechar(true));
    document.getElementById('v26-cancelar').focus();
  }).finally(() => document.getElementById('v26-confirmar').classList.remove('v36-delete-confirm'));
}

async function apagarLancamento(id) {
  if(gravandoLocal) return;
  let grupo = getGrupoAtivo();
  let idx = grupo.gastos.findIndex(g => g.id === id);
  if (idx < 0 || exclusaoDialogoV36) return;
  const item = grupo.gastos[idx], uid = currentUser?.uid;
  exclusaoDialogoV36 = true;
  let aceitou;
  try { aceitou = await solicitarExclusaoV36(item, grupo); } finally { exclusaoDialogoV36 = false; }
  if (!aceitou || gravandoLocal || currentUser?.uid !== uid || getGrupoAtivo().id !== grupo.id) return;
  grupo = getGrupoAtivo();
  idx = grupo.gastos.findIndex(g => g.id === id);

  if (undoPendente) {
    await confirmarExclusaoPendente();
  }

  const visivel = idx >= 0 ? grupo.gastos.splice(idx, 1)[0] : null;
  const itemRemovido = item;
  let operation;
  try { operation = await registrarOperacaoOffline(grupo,itemRemovido,null); } catch(e) {
    if (visivel) grupo.gastos.splice(idx,0,visivel);
    avisoV364(t("offlineLocalError")); return;
  }
  if (despesaOcean?.id === id && despesaOcean.grupo === grupo.id) concluirPaginaOcean('ocean-expense-details');
  renderTudo();

  const labelItem = itemRemovido.tipo === 'pagamento'
    ? `${itemRemovido.de || '?'} → ${itemRemovido.para || '?'}`
    : (itemRemovido.descricao || t('genericEntry'));

  const toast = document.getElementById('toast-undo');
  const msgEl = document.getElementById('toast-undo-msg');
  if (msgEl) msgEl.textContent = t('deletedToastMsg', { item: labelItem });
  toast?.classList.remove('hidden');

  const groupId = grupo.id;
  const timerId = setTimeout(async () => {
    if (!undoPendente || undoPendente.item.id !== itemRemovido.id) return;
    undoPendente = null;
    esconderToastUndo();
    // Exclusão já persistida.
  }, 6000);

  undoPendente = {
    groupId,
    operationId: operation?.id,
    item: itemRemovido,
    index: idx,
    timerId
  };
}

// ===== 15. CÁLCULO DE SALDOS E ACERTOS =====
let cacheBalancosRender = null;
function calcularBalancoGrupo(grupo) {
  if (cacheBalancosRender?.has(grupo)) return cacheBalancosRender.get(grupo);
  const pessoas = grupo.pessoas || [];
  const gastos = grupo.gastos || [];

  const stats = Object.create(null);
  pessoas.forEach(p => {
    stats[p] = {
      nome: p,
      pagou: 0,
      consumiu: 0,
      acertosLiquidos: 0,
      saldo: 0
    };
  });

  // Indexa nomes normalizados uma vez; mantém a primeira correspondência.
  const indiceNomes = new Map();
  for (const k of Object.keys(stats)) {
    const normalizado = normalizarTexto(k);
    if (!indiceNomes.has(normalizado)) indiceNomes.set(normalizado, k);
  }
  const acharChaveStats = nome => !nome ? null :
    (Object.hasOwn(stats, nome) ? nome : indiceNomes.get(normalizarTexto(nome)) || null);
  const fator = fatorMoeda(grupo);

  for (const g of gastos) {
    if (!g) continue;
    const totalExibido = getValorEmBRL(g, grupo);
    const valor = unidadesMonetarias(totalExibido);
    if (!Number.isSafeInteger(valor) || valor <= 0) continue;

    if (g.tipo === 'pagamento') {
      const partes = extrairPartesPagamento(g);
      const de = acharChaveStats(partes.de);
      const para = acharChaveStats(partes.para);
      if (de && para) {
        stats[de].acertosLiquidos += valor;
        stats[para].acertosLiquidos -= valor;
      }
      continue;
    }

    const pagador = !g.pagadorNaoIdentificado && acharChaveStats(g.pagador);
    if (!pagador) continue;
    const pesos = Object.create(null);
    for (const [pessoa, parte] of Object.entries(g.divisao || {})) {
      const nome = acharChaveStats(pessoa);
      if (nome && Number.isFinite(parte) && parte > 0) pesos[nome] = (pesos[nome] || 0) + parte;
    }

    // Alguns registros antigos de importação guardam apenas a dívida dos demais.
    const totalReferencia = totalExibido / fator;
    const somaPesos = Object.values(pesos).reduce((soma, peso) => soma + peso, 0);
    const consumoNaoDistribuido = totalReferencia - somaPesos;
    if (unidadesMonetarias(consumoNaoDistribuido * fator) > 2) {
      pesos[pagador] = (pesos[pagador] || 0) + consumoNaoDistribuido;
    }
    if (!Object.keys(pesos).length) pesos[pagador] = 1;

    stats[pagador].pagou += valor;
    for (const [nome, parte] of Object.entries(distribuirUnidades(valor, pesos, g.id))) {
      stats[nome].consumiu += parte;
    }
  }

  const saldos = Object.values(stats).map(s => ({ pessoa: s.nome, saldo: s.pagou - s.consumiu + s.acertosLiquidos }));
  const transferencias = simplificarTransferencias(saldos);
  for (const { pessoa, saldo } of saldos) {
    const s = stats[pessoa];
    s.pagou /= 100;
    s.consumiu /= 100;
    s.acertosLiquidos /= 100;
    s.saldo = saldo / 100;
  }

  const resultado = { stats, transferencias };
  cacheBalancosRender?.set(grupo, resultado);
  return resultado;
}

function ajustarCabecalhoGrupo() {
  const linha = document.querySelector('.group-hero-row');
  const nome = document.getElementById('grupo-destaque-nome');
  const saldo = document.getElementById('saldo-grupo-cabecalho');
  if (!linha.clientWidth || !nome.textContent) return;
  const fonte = getComputedStyle(nome);
  // A medição do conteúdo não deve depender da linha atualmente escolhida.
  const contexto = ajustarCabecalhoGrupo.contexto ||= document.createElement('canvas').getContext('2d');
  contexto.font = `${fonte.fontWeight} ${fonte.fontSize} ${fonte.fontFamily}`;
  const texto = contexto.measureText(nome.textContent).width;
  const fixos = document.getElementById('btn-imagem-grupo').offsetWidth
    + document.getElementById('btn-menu-3dots').offsetWidth + Math.max(0, ...[...saldo.children].map(item => item.offsetWidth), saldo.childElementCount ? 0 : saldo.offsetWidth) + 26;
  linha.classList.toggle('ocean-balance-wrap', !saldo.classList.contains('hidden') && texto + fixos > linha.clientWidth);
}
new ResizeObserver(ajustarCabecalhoGrupo).observe(document.querySelector('.group-hero-row'));

function renderMeuSaldoDestaque(grupo, stats, transferencias) {
  const box = document.getElementById('meu-saldo-box');
  const cabecalho = document.getElementById('saldo-grupo-cabecalho');
  if (!box || !cabecalho) return;
  cabecalho.classList.add('hidden');
  cabecalho.textContent = '';

  if (!grupo.pessoas || grupo.pessoas.length === 0) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }

  const meName = getMeParticipantName(grupo);
  box.classList.remove('hidden');

  if (!meName || !stats[meName]) {
    box.innerHTML = `
      <div class="meu-saldo-top">
        <span class="empty-state-text">${escapeHTML(t('myBalanceLinkHint'))}</span>
      </div>
    `;
    return;
  }

  const meuSaldo = stats[meName].saldo || 0;
  const classeSaldo = meuSaldo > 0 ? 'positivo' : (meuSaldo < 0 ? 'negativo' : 'neutro');
  const valorAbsFmt = formatMoney(Math.abs(meuSaldo), moedaBase());

  cabecalho.className = `saldo-grupo-cabecalho ${classeSaldo}`;
  if (meuSaldo) {
    const inicio = document.createElement('span');
    const valor = document.createElement('strong');
    const fim = document.createElement('span');
    inicio.textContent = t('oceanBalanceStart');
    valor.className = 'saldo-grupo-valor';
    valor.textContent = valorAbsFmt;
    fim.textContent = t(meuSaldo > 0 ? 'oceanBalanceReceive' : 'oceanBalancePay');
    cabecalho.append(inicio, valor, fim);
  } else cabecalho.textContent = t('oceanGroupSettled');
  ajustarCabecalhoGrupo();

  const aReceber = transferencias.filter(tr => tr.para === meName);
  const aPagar = transferencias.filter(tr => tr.de === meName);

  let linhasHTML = '';
  aReceber.forEach(tr => {
    linhasHTML += `
      <div class="meu-saldo-linha">
        <div><span>${escapeHTML(t('myBalanceReceiveFrom'))} <strong>${escapeHTML(tr.de)}</strong></span>
        <strong class="positivo ocean-settlement-value">+${escapeHTML(formatMoney(tr.valor, moedaBase()))}</strong></div>
      </div>
    `;
  });
  aPagar.forEach(tr => {
    linhasHTML += `
      <div class="meu-saldo-linha">
        <div><span>${escapeHTML(t('myBalancePayTo'))} <strong>${escapeHTML(tr.para)}</strong></span>
        <strong class="negativo ocean-settlement-value">-${escapeHTML(formatMoney(tr.valor, moedaBase()))}</strong></div>
        <button type="button" class="btn-quitar-rapido" data-quitar-de="${escapeHTML(tr.de)}" data-quitar-para="${escapeHTML(tr.para)}" data-quitar-valor="${tr.valor.toFixed(2)}"></button>
      </div>
    `;
  });

  box.innerHTML = `
    ${linhasHTML ? `<div class="meu-saldo-detalhes">${linhasHTML}</div>` : ''}
  `;

  box.classList.toggle('hidden', !linhasHTML);
  box.querySelectorAll('.btn-quitar-rapido').forEach(btn => {
    textoComIcone(btn, t('quickSettleBtn'), 'quickSettleBtn');
    btn.addEventListener('click', () => {
      abrirModalQuitar(btn.dataset.quitarDe, btn.dataset.quitarPara, btn.dataset.quitarValor);
    });
  });
}

function renderSaldosEAcertos() {
  const grupo = getGrupoAtivo();
  const lista = document.getElementById('lista-acertos');
  if (!lista) return;

  lista.innerHTML = '';

  if (grupo.pessoas.length === 0) {
    document.getElementById('meu-saldo-box')?.classList.add('hidden');
    document.getElementById('saldo-grupo-cabecalho')?.classList.add('hidden');
    lista.innerHTML = `<li class="empty-state-text" style="background:none;border:none;padding:4px 0;">${escapeHTML(t('registerParticipantsSaldos'))}</li>`;
    document.getElementById('ocean-balances').replaceChildren();
    return;
  }

  const { stats, transferencias } = calcularBalancoGrupo(grupo);

  renderMeuSaldoDestaque(grupo, stats, transferencias);
  const saldos = document.getElementById('ocean-balances');
  saldos.replaceChildren();
  for (const nome of grupo.pessoas) {
    const pessoa = document.createElement('dt');
    const valor = document.createElement('dd');
    pessoa.textContent = rotuloParticipante(nome, grupo);
    valor.textContent = formatMoney(stats[nome]?.saldo || 0, moedaBase(grupo));
    saldos.append(pessoa, valor);
  }

  if (transferencias.length === 0) {
    lista.innerHTML = `<li class="empty-state-text" style="background:none;border:none;padding:4px 0;">${escapeHTML(t('allSettledShort'))}</li>`;
    return;
  }

  transferencias.forEach(tr => {
    const li = document.createElement('li');
    const texto = document.createElement('span');
    const proprio = participanteDaContaNaInterface(grupo);
    const de = rotuloParticipante(tr.de, grupo);
    const para = rotuloParticipante(tr.para, grupo, 'oceanYouIndirect');
    texto.innerHTML = `<strong>${escapeHTML(de)}</strong> ${escapeHTML(t(proprio === tr.de ? 'oceanYouOwe' : 'owesText'))} <strong class="ocean-settlement-value">${escapeHTML(formatMoney(tr.valor, moedaBase()))}</strong> ${escapeHTML(t('toText'))} <strong>${escapeHTML(para)}</strong>`;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-quitar-rapido';
    textoComIcone(btn, t('quickSettleBtn'), 'quickSettleBtn');
    btn.addEventListener('click', () => abrirModalQuitar(tr.de, tr.para, tr.valor.toFixed(2)));

    li.appendChild(texto);
    li.appendChild(btn);
    lista.appendChild(li);
    oferecerPixV362(grupo,tr,btn);
  });
}

// ===== 16. HISTÓRICO, FILTROS E TOTAIS =====
function renderFiltroCategorias() {
  const select = document.getElementById('filtro-categoria');
  if (!select) return;
  const valorAnterior = select.value || filtroCategoriaAtual;

  select.innerHTML = '';
  const optTodas = document.createElement('option');
  optTodas.value = 'todas';
  optTodas.textContent = t('filterAllCategories');
  select.appendChild(optTodas);

  categoriasDoGrupo(getGrupoAtivo()).forEach(id => {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = getNomeCategoriaTraduzido(id);
    select.appendChild(opt);
  });

  if (Array.from(select.options).some(o => o.value === valorAnterior)) {
    select.value = valorAnterior;
    filtroCategoriaAtual = valorAnterior;
  } else {
    select.value = 'todas';
    filtroCategoriaAtual = 'todas';
  }
}

function getLancamentosFiltrados(grupo) {
  const lista = grupo.gastos || [];
  if (filtroCategoriaAtual === 'todas') return lista;
  if (filtroCategoriaAtual === 'pagamentos') return lista.filter(g => g.tipo === 'pagamento');
  if (filtroCategoriaAtual === 'Sem categoria') {
    return lista.filter(g => g.tipo !== 'pagamento' && (!g.categoria || g.categoria === 'Sem categoria'));
  }
  return lista.filter(g => g.tipo !== 'pagamento' && g.categoria === filtroCategoriaAtual);
}

let despesaOcean;
function limparDetalhesDespesa() {
  despesaOcean = null;
  document.getElementById('ocean-expense-content').replaceChildren();
}
document.getElementById('ocean-expense-back').onclick = () => concluirPaginaOcean('ocean-expense-details');
function abrirDetalhesDespesa(grupo, id) {
  despesaOcean = { grupo, id };
  renderDetalhesDespesa();
  if (despesaOcean) abrirPaginaOcean('ocean-expense-details');
}
function renderDetalhesDespesa() {
  if (!despesaOcean) return;
  const pagina = document.getElementById('ocean-expense-details');
  const corpo = document.getElementById('ocean-expense-content');
  const grupo = state.grupos[despesaOcean.grupo];
  const gasto = grupo?.id === state.grupoAtivoId && grupo.gastos.find(item => item.id === despesaOcean.id && item.tipo !== 'pagamento');
  if (!gasto) {
    despesaOcean = null;
    corpo.replaceChildren();
    if (!pagina.classList.contains('hidden')) {
      concluirPaginaOcean(pagina.id);
      avisoV364(t('oceanExpenseUnavailable'));
    }
    return;
  }
  const esc = escapeHTML, moeda = moedaBase(grupo);
  const total = formatMoney(getValorEmBRL(gasto, grupo), moeda);
  const categoria = CATALOGO_CATEGORIAS.find(item => item.id === gruposDeCategorias.get(gasto.categoria));
  const sub = gasto.categoria && getNomeCategoriaTraduzido(gasto.categoria);
  const nomesCategoria = [categoria && nomeCatalogo(categoria, currentLang), sub].filter(Boolean).join(' · ');
  const cat = getCategoriaObj(gasto.categoria);
  const partes = gasto.participantes || Object.keys(gasto.divisao || {});
  const valores = divisaoExibida(gasto, grupo);
  const individual = !gasto.pagadorNaoIdentificado && partes.length === 1 && partes[0] === gasto.pagador;
  const modo = { igual: 'oceanEqualSplit', exato: 'modeExactBadge', cotas: 'modeSharesBadge' }[gasto.modoDivisao];
  const formatoDivisao = gasto.pagadorNaoIdentificado ? t('noSplit') : individual ? t('oceanIndividual') : t(partes.length === 1 ? 'oceanSplitOne' : 'oceanSplitCount', { count: partes.length });
  const cambio = gasto.moeda && gasto.moeda !== moeda;
  corpo.innerHTML = `<section class="ocean-expense-detail-section">
    <div class="ocean-expense-detail-hero"><span class="ocean-expense-category" aria-hidden="true"${cat?.cor ? ` style="--categoria-cor:${cat.cor}"` : ''}>${cat?.icon || icone('file-up', 24)}</span>
    <div><h3>${esc(gasto.descricao || t('oceanExpense'))}</h3>${gasto.data ? `<p>${esc(formatDateBR(gasto.data))}</p>` : ''}${nomesCategoria ? `<p>${esc(nomesCategoria)}</p>` : ''}</div></div>
    <div class="ocean-detail-total"><span>${esc(t('oceanExpenseValue'))}</span><strong class="ocean-detail-money">${esc(total)}</strong></div>
    <div class="ocean-detail-actions"><button type="button" class="btn-secondary" id="ocean-expense-edit">${icone('edit', 18)}${esc(t('oceanEditExpenseAction'))}</button>
    <button type="button" class="btn-secondary ocean-detail-delete" id="ocean-expense-delete">${icone('trash', 18)}${esc(t('deleteEntryAction'))}</button></div></section>
    <section class="ocean-expense-detail-section"><h3>${esc(t('oceanExpensePayer'))}</h3><ul id="ocean-expense-payer"></ul></section>
    <section class="ocean-expense-detail-section"><h3>${esc(t('oceanExpenseSplit'))}</h3><p>${esc(formatoDivisao)}</p>${!individual && modo && !gasto.pagadorNaoIdentificado ? `<p class="ocean-detail-split-mode">${icone('scale', 18)}${esc(t(modo))}</p>` : ''}<ul id="ocean-expense-split"></ul></section>
    ${cambio ? `<section class="ocean-expense-detail-section"><h3>${esc(t('oceanExpenseCurrency'))}</h3><p>${esc(t('oceanExpenseOriginal'))} · ${esc(formatMoney(gasto.valor, gasto.moeda))}</p><p>${esc(t('oceanExpenseRate'))} · ${esc(String(gasto.taxaCambio))}</p><p>${esc(t('oceanExpenseConverted'))} · ${esc(total)}</p></section>` : ''}`;
  const escopo = escopoFotosDoGrupo(grupo);
  const fotos = escopo && fotosDosGrupos.ler(grupo.id, escopo);
  const linha = (lista, nome, valor, retrato = true) => {
    const item = document.createElement('li');
    if (retrato) {
      const daConta = nome === participanteDaContaNaInterface(grupo);
      const avatar = retratoOcean(nome, daConta);
      const uids = Object.entries(grupo.vinculos || {}).filter(([uid, pessoa]) => pessoa === nome && grupo.members?.[uid]);
      if (!daConta && uids.length === 1 && escopo) {
        avatar.dataset.fotoGrupo = grupo.id;
        avatar.dataset.fotoUid = uids[0][0];
        adicionarFotoDiretorio(avatar, fotos?.get(uids[0][0]));
      }
      item.append(avatar);
    }
    const rotulo = document.createElement('span');
    rotulo.textContent = rotuloParticipante(nome, grupo);
    const quantia = document.createElement('strong');
    quantia.className = 'ocean-detail-money';
    quantia.textContent = Number.isFinite(valor) ? formatMoney(valor, moeda) : '—';
    item.append(rotulo, quantia);
    lista.append(item);
  };
  const pagador = !gasto.pagadorNaoIdentificado && gasto.pagador;
  linha(corpo.querySelector('#ocean-expense-payer'), pagador || t('unknownPayer'), pagador ? getValorEmBRL(gasto, grupo) : undefined, !!pagador);
  if (!individual && !gasto.pagadorNaoIdentificado) {
    const lista = corpo.querySelector('#ocean-expense-split');
    for (const nome of partes) linha(lista, nome, valores[nome]);
    if (partes.length && partes.every(nome => Number.isFinite(valores[nome]))) {
      linha(lista, t('oceanExpenseSplitTotal'), partes.reduce((soma, nome) => soma + valores[nome], 0), false);
    }
  }
  corpo.querySelector('#ocean-expense-edit').onclick = () => iniciarEdicaoGasto(gasto.id);
  corpo.querySelector('#ocean-expense-delete').onclick = () => apagarLancamento(gasto.id);
}

function ativarLinhaLancamento(linha, acao) {
  let inicio;
  linha.classList.add('ocean-expense-editable');
  linha.addEventListener('pointerdown', e => { inicio = [e.clientX, e.clientY]; });
  linha.addEventListener('pointercancel', () => { inicio = null; });
  linha.addEventListener('click', e => {
    if (e.target.closest('button,a,input,select,textarea') && !e.target.closest('.btn-edit-gasto')) return;
    if (e.detail && (!inicio || Math.hypot(e.clientX - inicio[0], e.clientY - inicio[1]) > 8 || !getSelection()?.isCollapsed)) return;
    acao();
  });
}

function renderHistorico() {
  const grupo = getGrupoAtivo();
  const ul = document.getElementById('lista-gastos');
  const badgeTotal = document.getElementById('total-grupo-badge');

  const despesas = (grupo.gastos || []).filter(g => g.tipo !== 'pagamento');
  const totalDespesasBRL = despesas.reduce((acc, g) => acc + unidadesMonetarias(getValorEmBRL(g)), 0) / 100;

  if (badgeTotal) {
    badgeTotal.textContent = formatMoney(totalDespesasBRL, moedaBase());
  }

  if (!ul) return;
  ul.innerHTML = '';

  const filtradosOrdenados = ordenarLancamentosPorData(pesquisarGastos(getLancamentosFiltrados(grupo), document.getElementById("busca-historico-input")?.value));
  if (filtradosOrdenados.length === 0) {
    ul.innerHTML = `<li class="empty-state-text">${escapeHTML(t('noEntriesFilter'))}</li>`;
    return;
  }

  filtradosOrdenados.forEach(g => {
    const li = document.createElement('li');
    const valBRL = getValorEmBRL(g);
    const moeda = g.moeda || moedaBase();
    const convertido = escapeHTML(formatMoney(valBRL, moedaBase()));
    const original = moeda !== moedaBase() ? escapeHTML(formatMoney(g.valor, moeda)) : '';
    const valores = `<span class="ocean-money-pair"><span>${convertido}</span>${original ? `<small>${original}</small>` : ''}</span>`;

    if (g.tipo === 'pagamento') {
      const { de: pagadorNome, para: recebedorNome } = extrairPartesPagamento(g);

      li.className = 'gasto-item item-pagamento';
      const observacao = textoDoAcerto(g);
      const dataText = g.data ? formatDateBR(g.data) : '';
      li.innerHTML = `
        <span class="ocean-expense-category ocean-settlement-icon">${icone("currency",15)}</span>
        <div class="gasto-info">
          <button type="button" class="btn-edit-gasto ocean-edit-expense">${escapeHTML(rotuloParticipante(pagadorNome, grupo) || '?')} ${escapeHTML(t(pagadorNome && pagadorNome === participanteDaContaNaInterface(grupo) ? 'oceanYouPaidTo' : 'paidToText'))} ${escapeHTML(rotuloParticipante(recebedorNome, grupo, 'oceanYouIndirect') || '?')}</button>
          <small>${dataText ? escapeHTML(dataText) + ' &middot; ' : ''}<span class="ocean-settlement-tag">${escapeHTML(t('settlementBadge'))}</span>${observacao ? ' &middot; ' + escapeHTML(observacao) : ''}</small>
        </div>
        <div class="gasto-right">
          <span class="gasto-valor pagamento-val">${valores}</span>
          <button type="button" class="btn-icon-action btn-del-gasto" aria-label="${escapeHTML(t('deleteEntryTitle'))}">${icone("trash",16)}</button>
        </div>
      `;
      ativarLinhaLancamento(li, () => abrirModalQuitar('', '', '', g));
      li.querySelector('.btn-del-gasto')?.addEventListener('click', () => apagarLancamento(g.id));
    } else {
      li.className = 'gasto-item ocean-expense-compact';
      const catObj = getCategoriaObj(g.categoria);
      const catNome = getNomeCategoriaTraduzido(g.categoria);
      const catBadge = catObj
        ? `<span class="ocean-expense-category" role="img" aria-label="${escapeHTML(catNome)}" title="${escapeHTML(catNome)}"${catObj.cor ? ` style="--categoria-cor:${catObj.cor}"` : ''}>${catObj.icon}</span>`
        : `<span class="ocean-expense-category" role="img" aria-label="${escapeHTML(catNome)}" title="${escapeHTML(catNome)}">${icone('file-up', 15)}</span>`;

      const modoBadge = g.modoDivisao === 'exato'
        ? `<span class="badge-modo">${escapeHTML(t('modeExactBadge'))}</span>`
        : (g.modoDivisao === 'cotas' ? `<span class="badge-modo">${escapeHTML(t('modeSharesBadge'))}</span>` : '');

      const partLista = g.participantes || Object.keys(g.divisao || {});
      const dataPrefix = g.data ? `${formatDateBR(g.data)} • ` : '';
      const divisao = g.pagadorNaoIdentificado ? t('noSplit')
        : partLista.length === 1 && partLista[0] === g.pagador ? t('oceanIndividual')
        : t(partLista.length === 1 ? 'oceanSplitOne' : 'oceanSplitCount', { count: partLista.length });

      li.innerHTML = `
        ${catBadge}
        <div class="gasto-info">
          <div class="ocean-expense-title"><button type="button" class="btn-edit-gasto ocean-edit-expense">${escapeHTML(g.descricao || t('oceanExpense'))}</button>${modoBadge}</div>
          <small>${escapeHTML(dataPrefix + t('paidByText'))} <strong>${escapeHTML(g.pagadorNaoIdentificado ? t('unknownPayer') : rotuloParticipante(g.pagador, grupo, 'oceanYouIndirect'))}</strong></small>
          <small>${escapeHTML(divisao)}</small>
        </div>
        <div class="gasto-right">
          <span class="gasto-valor">${valores}</span>
        </div>
      `;

      ativarLinhaLancamento(li, () => abrirDetalhesDespesa(grupo.id, g.id));
    }

    if(filaOffline.some(op=>op.grupo===grupo.id && (op.depois||op.antes).id===g.id)) {
      const relogio=document.createElement('span'); relogio.className='offline-clock'; relogio.textContent='◷'; relogio.title=t('offlinePending'); relogio.setAttribute('aria-label',t('offlinePending')); li.querySelector('.gasto-right')?.prepend(relogio);
    }
    ul.appendChild(li);
  });
}

function formatarMesAnoCurto(mesIso) {
  if (!mesIso || mesIso === 'sem-data' || mesIso === (t('noDateLabel') || 'Sem data')) {
    return t('noDateLabel') || 'Sem data';
  }

  const partes = String(mesIso).trim().split('-');
  if (partes.length < 2) return String(mesIso);

  const ano = Number(partes[0]);
  const mesIdx = Number(partes[1]) - 1;
  if (!Number.isFinite(ano) || mesIdx < 0 || mesIdx > 11) {
    return String(mesIso);
  }

  const locale = currentLang === 'en' ? 'en-US' : (currentLang === 'es' ? 'es-ES' : 'pt-BR');
  const nomeMes = new Date(Date.UTC(ano, mesIdx, 1)).toLocaleDateString(locale, {
    month: 'long',
    timeZone: 'UTC'
  });

  const mesCapitalizado = nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1);
  const anoDoisDigitos = String(ano).slice(-2);
  return `${mesCapitalizado}/${anoDoisDigitos}`;
}

// ===== 17. PAGAMENTOS E QUITAÇÕES =====
function sincronizarMoedasQuitar() {
  const origem = document.getElementById('moeda-gasto');
  const destino = document.getElementById('quitar-moeda');
  if (!origem || !destino) return;

  const valorAtual = destino.value;
  preencherMoedas(destino);

  if (valorAtual && Array.from(destino.options).some(o => o.value === valorAtual)) {
    destino.value = valorAtual;
  } else {
    destino.value = moedaBase();
  }
}

function getTaxaQuitar() {
  const moeda = document.getElementById('quitar-moeda')?.value || moedaBase();
  if (moeda === moedaBase()) {
    const grupo = getGrupoAtivo();
    const anterior = grupo.gastos.find(g=>g.id===edicaoPagamento?.id && g.moeda===moeda);
    return anterior ? taxaExibida(anterior, grupo) : 1;
  }

  const taxaDigitada = parseFloat(document.getElementById('quitar-taxa-cambio')?.value);
  if (!isNaN(taxaDigitada) && taxaDigitada > 0) return taxaDigitada;

  const grupo = getGrupoAtivo();
  const taxaSalva = grupo?.taxasCambio?.[moeda];
  if (typeof taxaSalva === 'number' && taxaSalva > 0) return taxaSalva;

  return 0;
}

function atualizarUIQuitarMoeda() {
  const moeda = document.getElementById('quitar-moeda')?.value || moedaBase();
  const boxCambio = document.getElementById('quitar-box-cambio');
  const moedaLabel = document.getElementById('quitar-cambio-moeda');
  const taxaInput = document.getElementById('quitar-taxa-cambio');
  const valorInput = document.getElementById('quitar-valor');
  const convertidoEl = document.getElementById('quitar-valor-convertido-brl');

  if (moeda === moedaBase()) {
    boxCambio?.classList.add('hidden');
    return;
  }

  boxCambio?.classList.remove('hidden');
  if (moedaLabel) moedaLabel.textContent = moeda;
  document.getElementById('quitar-base-code').textContent = moedaBase();

  const grupo = getGrupoAtivo();
  if (taxaInput && (!taxaInput.value || parseFloat(taxaInput.value) <= 0)) {
    const salva = grupo?.taxasCambio?.[moeda];
    if (typeof salva === 'number' && salva > 0) {
      taxaInput.value = salva;
    }
  }

  const valor = parseFloat(valorInput?.value) || 0;
  const taxa = getTaxaQuitar();
  if (convertidoEl) {
    convertidoEl.textContent = formatMoney(valor * taxa, moedaBase());
  }
}

async function buscarCotacaoQuitar() {
  const moeda = document.getElementById('quitar-moeda')?.value || moedaBase();
  if (moeda === moedaBase()) return;

  const statusEl = document.getElementById('quitar-cambio-status');
  const taxaInput = document.getElementById('quitar-taxa-cambio');
  if (statusEl) statusEl.textContent = t('fetchingRateMsg');

  const grupo = getGrupoAtivo(), base = moedaBase(grupo);
  try {
    const rate = await taxaCambioAtual(moeda,base);
    if (typeof rate !== 'number' || rate <= 0) throw new Error('Cotação inválida');

    if (getGrupoAtivo().id !== grupo.id || moedaBase() !== base || document.getElementById("quitar-moeda").value !== moeda) return;
    const rounded = rate;
    if (taxaInput) taxaInput.value = rounded;

    grupo.taxasCambio = grupo.taxasCambio || {};
    grupo.taxasCambio[moeda] = rounded;
    atualizarUIQuitarMoeda();
    if (statusEl) statusEl.textContent = t('rateFetchedMsg', { curr: moeda, base: moedaBase() });
  } catch {
    if (statusEl) statusEl.textContent = t('rateErrorMsg');
  }
}

let edicaoPagamento = null;

function atualizarTituloQuitar() {
  const titulo = document.getElementById('quitar-titulo');
  const botao = document.getElementById('btn-confirmar-quitar');
  titulo.textContent = t(edicaoPagamento?.id ? 'editPaymentTitle' : 'settleModalTitle');
  botao.textContent = t(edicaoPagamento?.id ? 'savePaymentChanges' : 'confirmPaymentBtn');
}

function abrirModalQuitar(dePadrao = '', paraPadrao = '', valorPadrao = '', pagamento = null, review = null) {
  const grupo = getGrupoAtivo();
  limparAvisoMonetario(document.getElementById('quitar-valor'));
  if (!grupo.pessoas || grupo.pessoas.length < 2) {
    avisoV364(t('need2PeopleAlert'));
    return;
  }

  const anterior = review ? review.current?.entry : pagamento;
  edicaoPagamento = pagamento ? { grupoId: grupo.id, id: anterior?.id, before: anterior ? structuredClone(anterior) : null,
    revision: review?.current?.revision, replace: review?.operation.id } : null;
  if (pagamento) {
    const partes = extrairPartesPagamento(pagamento);
    dePadrao = partes.de;
    paraPadrao = partes.para;
    valorPadrao = pagamento.valor;
  }
  atualizarTituloQuitar();
  sincronizarMoedasQuitar();

  const selDe = document.getElementById('quitar-de');
  const selPara = document.getElementById('quitar-para');
  const selMoeda = document.getElementById('quitar-moeda');
  const inpTaxa = document.getElementById('quitar-taxa-cambio');
  const statusEl = document.getElementById('quitar-cambio-status');
  const inpVal = document.getElementById('quitar-valor');
  const inpObs = document.getElementById('quitar-obs');

  if (!selDe || !selPara) return;
  selDe.innerHTML = '';
  selPara.innerHTML = '';

  grupo.pessoas.forEach(p => {
    const o1 = document.createElement('option');
    o1.value = p;
    o1.textContent = rotuloParticipante(p, grupo);
    selDe.appendChild(o1);

    const o2 = document.createElement('option');
    o2.value = p;
    o2.textContent = rotuloParticipante(p, grupo);
    selPara.appendChild(o2);
  });

  if (dePadrao && grupo.pessoas.includes(dePadrao)) selDe.value = dePadrao;
  if (paraPadrao && grupo.pessoas.includes(paraPadrao)) selPara.value = paraPadrao;
  if (selDe.value === selPara.value) {
    selPara.selectedIndex = selDe.selectedIndex === 0 ? 1 : 0;
  }

  if (selMoeda) {
    const moeda = pagamento?.moeda || moedaBase();
    if (!Array.from(selMoeda.options).some(o => o.value === moeda)) selMoeda.add(new Option(moeda, moeda));
    selMoeda.value = moeda;
  }
  if (inpTaxa) inpTaxa.value = pagamento ? taxaExibida(pagamento, grupo) : '';
  if (statusEl) statusEl.textContent = '';
  if (inpVal) inpVal.value = valorPadrao || '';
  if (inpObs) inpObs.value = pagamento?.obs || '';
  document.getElementById('quitar-data').value = pagamento ? normalizarDataISOOrdenacao(pagamento.data).replace('0000-00-00', '') : getTodayISO();
  atualizarDataQuitacao();
  atualizarUIQuitarMoeda();

  document.getElementById('modal-quitar')?.classList.remove('hidden');
}

function fecharModalQuitar() {
  edicaoPagamento = null;
  document.getElementById('modal-quitar')?.classList.add('hidden');
}

// ===== 18. RELATÓRIO E BALANÇO GLOBAL =====
let ultimoTextoWhatsApp = '';

function abrirRelatorio() {
  const grupo = getGrupoAtivo();
  const { stats, transferencias } = calcularBalancoGrupo(grupo);
  const despesas = ordenarLancamentosPorData((grupo.gastos || []).filter(g => g.tipo !== 'pagamento'));
  const pagamentos = ordenarLancamentosPorData((grupo.gastos || []).filter(g => g.tipo === 'pagamento'));
  const totalDespesas = despesas.reduce((acc, g) => acc + unidadesMonetarias(getValorEmBRL(g)), 0) / 100;

  document.getElementById('relatorio-titulo').textContent = `${t('reportTitlePrefix')} • ${grupo.nome}`;

  const pendenciasHTML = transferencias.length === 0
    ? `<p>${escapeHTML(t('reportAllSettled'))}</p>`
    : `<ul>${transferencias.map(tr => `<li><strong>${escapeHTML(tr.de)}</strong> ${escapeHTML(t('reportStillOwes'))} <strong>${escapeHTML(formatMoney(tr.valor, moedaBase()))}</strong> ${escapeHTML(t('toText'))} <strong>${escapeHTML(tr.para)}</strong></li>`).join('')}</ul>`;

  const balancoRows = grupo.pessoas.map(p => {
    const s = stats[p] || { pagou: 0, consumiu: 0, acertosLiquidos: 0, saldo: 0 };
    const cls = s.saldo > 0 ? 'positivo' : (s.saldo < 0 ? 'negativo' : 'neutro');
    return `
      <tr>
        <td>${escapeHTML(p)}</td>
        <td>${escapeHTML(formatMoney(s.pagou, moedaBase()))}</td>
        <td>${escapeHTML(formatMoney(s.consumiu, moedaBase()))}</td>
        <td>${escapeHTML(formatMoney(s.acertosLiquidos, moedaBase()))}</td>
        <td class="${cls}"><strong>${escapeHTML(formatMoney(s.saldo, moedaBase()))}</strong></td>
      </tr>
    `;
  }).join('');

  const porCat = Object.create(null);
  despesas.forEach(g => {
    const k = g.categoria || 'Sem categoria';
    porCat[k] = (porCat[k] || 0) + unidadesMonetarias(getValorEmBRL(g)) / 100;
  });
  const catRows = Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => {
    const pct = totalDespesas > 0 ? ((v / totalDespesas) * 100).toFixed(1) : '0.0';
    return `<tr><td>${escapeHTML(getNomeCategoriaTraduzido(c))}</td><td>${escapeHTML(formatMoney(v, moedaBase()))}</td><td>${pct}%</td></tr>`;
  }).join('');

  const expRows = despesas.length === 0
    ? `<tr><td colspan="4">${escapeHTML(t('noExpensesRecorded'))}</td></tr>`
    : despesas.map(g => `
      <tr>
        <td>${escapeHTML(g.data ? formatDateBR(g.data) : '-')}</td>
        <td>${escapeHTML(g.descricao)}</td>
        <td>${escapeHTML(g.pagadorNaoIdentificado ? t('unknownPayer') : g.pagador)}</td>
        <td>${escapeHTML(formatMoney(getValorEmBRL(g), moedaBase()))}</td>
      </tr>
    `).join('');

  const payRows = pagamentos.map(p => {
    const observacao = textoDoAcerto(p);
    const { de, para } = extrairPartesPagamento(p);
    return `
    <tr>
      <td>${escapeHTML(p.data ? formatDateBR(p.data) : '-')}</td>
      <td>${escapeHTML(de)} &rarr; ${escapeHTML(para)}${observacao ? " (" + escapeHTML(observacao) + ")" : ""}</td>
      <td>${escapeHTML(formatMoney(getValorEmBRL(p), moedaBase()))}</td>
    </tr>
  `; }).join('');

  document.getElementById('relatorio-conteudo').innerHTML = `
    <div class="rel-section">
      <p><strong>${escapeHTML(t('reportGroupLabel'))}</strong> ${escapeHTML(grupo.nome)}</p>
      <p><strong>${escapeHTML(t('reportDateLabel'))}</strong> ${escapeHTML(formatDateBR(getTodayISO()))}</p>
      <p><strong>${escapeHTML(t('reportTotalExpensesLabel'))}</strong> ${escapeHTML(formatMoney(totalDespesas, moedaBase()))}</p>
    </div>
    <div class="rel-section">
      <h3>${escapeHTML(t('reportSec1Title'))}</h3>
      ${pendenciasHTML}
    </div>
    <div class="rel-section">
      <h3>${escapeHTML(t('reportSec2Title'))}</h3>
      <table class="rel-table report-balance">
        <thead><tr><th>${escapeHTML(t('thParticipant'))}</th><th>${escapeHTML(t('thPaid'))}</th><th>${escapeHTML(t('thConsumed'))}</th><th>${escapeHTML(t('thSettlements'))}</th><th>${escapeHTML(t('thFinalBalance'))}</th></tr></thead>
        <tbody>${balancoRows}</tbody>
      </table>
    </div>
    <div class="rel-section">
      <h3>${escapeHTML(t('reportSec3CatTitle'))}</h3>
      <table class="rel-table report-categories">
        <thead><tr><th>${escapeHTML(t('thCategory'))}</th><th>${escapeHTML(t('thAmount'))}</th><th>${escapeHTML(t('thPctTotal'))}</th></tr></thead>
        <tbody>${catRows || '<tr><td colspan="3">-</td></tr>'}</tbody>
      </table>
    </div>
    <div class="rel-section">
      <h3>${escapeHTML(t('reportExpensesExtract'))}</h3>
      <table class="rel-table report-expenses">
        <thead><tr><th>${escapeHTML(t('thDate'))}</th><th>${escapeHTML(t('thDescription'))}</th><th>${escapeHTML(t('thPayer'))}</th><th>${escapeHTML(t('thAmount'))}</th></tr></thead>
        <tbody>${expRows}</tbody>
      </table>
    </div>
    ${pagamentos.length > 0 ? `
      <div class="rel-section">
        <h3>${escapeHTML(t('reportPaymentsExtract'))}</h3>
        <table class="rel-table report-payments">
          <thead><tr><th>${escapeHTML(t('thDate'))}</th><th>${escapeHTML(t('thMovement'))}</th><th>${escapeHTML(t('thAmount'))}</th></tr></thead>
          <tbody>${payRows}</tbody>
        </table>
      </div>
    ` : ''}
  `;

  const linhasWpp = [
    t('wppReportHeader', { name: grupo.nome }),
    t('wppTotalExpenses', { val: formatMoney(totalDespesas, moedaBase()) }),
    '',
    t('wppPendingHeader')
  ];
  if (transferencias.length === 0) {
    linhasWpp.push(t('wppAllSettled'));
  } else {
    transferencias.forEach(tr => {
      linhasWpp.push(t('wppPaysLine', { from: tr.de, val: formatMoney(tr.valor, moedaBase()), to: tr.para }));
    });
  }
  ultimoTextoWhatsApp = linhasWpp.join('\n');

  document.getElementById('modal-relatorio')?.classList.remove('hidden');
}

function calcularBalancoGlobal() {
  const grupos = Object.values(state.grupos || {}).filter(g=>!g.deleted);
  const partes = [...new Set(grupos.map(g=>moedaBase(g)))].map(m=>calcularBalancoGlobalMoeda(grupos.filter(g=>moedaBase(g)===m),m));
  return {totalGrupos:grupos.length, consolidadoPorPessoa:partes.flatMap(p=>p.consolidadoPorPessoa), transferenciasGlobais:partes.flatMap(p=>p.transferenciasGlobais)};
}
function calcularBalancoGlobalMoeda(gruposLista, moeda) {
  const consolidadoPorPessoa = {};

  gruposLista.forEach(g => {
    const { stats } = calcularBalancoGrupo(g);
    const meuNome = getMeParticipantName(g);
    Object.values(stats).forEach(s => {
      // Identifica o próprio usuário pela mesma rotina do saldo individual.
      const uid = currentUser?.uid && s.nome === meuNome
        ? currentUser.uid
        : Object.keys(g.vinculos || {}).find(u=>g.vinculos[u]===s.nome);
      const chave = uid ? `uid:${uid}` : `grupo:${g.id}:${s.nome}`;
      if (!consolidadoPorPessoa[chave]) {
        consolidadoPorPessoa[chave] = { nome: uid && uid === currentUser?.uid ? (getNomeUsuarioEfetivo() || s.nome) : s.nome, moeda, saldoUnidades: 0, porGrupo: [] };
      }
      consolidadoPorPessoa[chave].saldoUnidades += unidadesMonetarias(s.saldo);
      if (Math.abs(s.saldo) > 0) {
        consolidadoPorPessoa[chave].porGrupo.push({ grupoNome: g.nome, saldo: s.saldo });
      }
    });
  });

  const pessoas = Object.values(consolidadoPorPessoa);
  const transferenciasGlobais = simplificarTransferencias(
    pessoas.map(item => ({ pessoa: item.nome, saldo: item.saldoUnidades }))
  ).map(transferencia => ({ ...transferencia, moeda }));

  return {
    totalGrupos: gruposLista.length,
    consolidadoPorPessoa: pessoas.map(({ saldoUnidades, ...item }) => ({ ...item, saldoTotal: saldoUnidades / 100 })),
    transferenciasGlobais
  };
}

function abrirModalGlobal() {
  const { totalGrupos, consolidadoPorPessoa, transferenciasGlobais } = calcularBalancoGlobal();
  const corpo = document.getElementById('global-conteudo');
  if (!corpo) return;

  const transfHTML = transferenciasGlobais.length === 0
    ? `<p>${escapeHTML(t('globalAllSettled'))}</p>`
    : `<ul>${transferenciasGlobais.map(tr => `<li><strong>${escapeHTML(tr.de)}</strong> → <strong>${escapeHTML(tr.para)}</strong>: <strong>${escapeHTML(formatMoney(tr.valor, tr.moeda))}</strong></li>`).join('')}</ul>`;

  const rowsHTML = consolidadoPorPessoa
    .sort((a, b) => a.moeda.localeCompare(b.moeda) || b.saldoTotal - a.saldoTotal)
    .map(p => {
      const cls = p.saldoTotal > 0 ? 'positivo' : (p.saldoTotal < 0 ? 'negativo' : 'neutro');
      const origem = p.porGrupo.length > 0
        ? p.porGrupo.map(og => `${og.grupoNome} (${formatMoney(og.saldo, p.moeda)})`).join(', ')
        : t('zeroedInAll');
      return `
        <tr>
          <td><strong>${escapeHTML(p.nome)}</strong></td>
          <td><small>${escapeHTML(origem)}</small></td>
          <td class="${cls}"><strong>${escapeHTML(formatMoney(p.saldoTotal, p.moeda))}</strong></td>
        </tr>
      `;
    }).join('');

  corpo.innerHTML = `
    <div class="rel-section">
      <p>${t('globalSummaryIntro', { n: totalGrupos })}</p>
    </div>
    <div class="rel-section">
      <h3>${escapeHTML(t('globalSec1Title'))}</h3>
      ${transfHTML}
    </div>
    <div class="rel-section">
      <h3>${escapeHTML(t('globalSec2Title'))}</h3>
      <table class="rel-table">
        <thead><tr><th>${escapeHTML(t('thParticipant'))}</th><th>${escapeHTML(t('thGroupOrigin'))}</th><th>${escapeHTML(t('thGlobalBalance'))}</th></tr></thead>
        <tbody>${rowsHTML || '<tr><td colspan="3">-</td></tr>'}</tbody>
      </table>
    </div>
  `;

  const linhasWpp = [
    t('wppGlobalHeader'),
    `${t('wppGlobalGroups')} ${totalGrupos}`,
    '',
    t('wppGlobalFinalHeader')
  ];
  if (transferenciasGlobais.length === 0) {
    linhasWpp.push(t('wppGlobalAllSettled'));
  } else {
    transferenciasGlobais.forEach(tr => {
      linhasWpp.push(t('wppPaysLine', { from: tr.de, val: formatMoney(tr.valor, tr.moeda), to: tr.para }));
    });
  }
  ultimoTextoWhatsApp = linhasWpp.join('\n');

  document.getElementById('modal-global')?.classList.remove('hidden');
}

// ===== 19. BACKUP E IMPORTAÇÃO (PADRÃO + SPLITWISE) =====
// 19.1. Exportação de backups e lançamentos
function baixarArquivoV30(conteudo, tipo, nome) {
  const url = URL.createObjectURL(new Blob([conteudo], {type: tipo}));
  const a = document.createElement('a'); a.href = url; a.download = nome;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function nomeArquivoV30(nome) { return String(nome || 'grupo').replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0,80); }
function montarBackupV30(grupos, ativo, escopo) {
  return {app:'SplitRAO', version:30, scope:escopo, exportedAt:new Date().toISOString(), userName:currentUserName,
    state:{grupoAtivoId:ativo, grupos}};
}
async function exportarBackupJSON(individual = false) {
  try {
    if (isSavingCloud) throw new Error(t('backupBusy'));
    const ativo = state.grupoAtivoId, usuario = currentUser;
    let grupos = {};
    if (usuario && navigator.onLine && !filaOffline.length) {
      const perfil = await getDocFromServer(getUserProfileRef(usuario.uid));
      const ids = perfil.data()?.groupIds || [];
      if (individual && !ids.includes(ativo)) throw new Error(t('backupInvalid'));
      for (const id of individual ? [ativo] : [...new Set(ids)]) {
        const snap = await getDocFromServer(getGroupDocRef(id));
        if (!snap.exists() || !membrosReais(snap.data())[usuario.uid]) throw new Error(t('backupInvalid'));
        grupos[id] = normalizarEstruturaGrupo(id, snap.data());
      }
      if (currentUser?.uid !== usuario.uid) throw new Error(t('backupInvalid'));
    } else grupos = individual ? {[ativo]:getGrupoAtivo()} : state.grupos;
    if (!Object.keys(grupos).length) throw new Error(t('backupInvalid'));
    const payload = montarBackupV30(grupos, grupos[ativo] ? ativo : Object.keys(grupos)[0], individual?'group':'general');
    payload.localSnapshot = modoVisitante || !navigator.onLine || filaOffline.length>0;
    baixarArquivoV30(JSON.stringify(payload,null,2),'application/json',`splitrao-backup-${individual?nomeArquivoV30(grupos[ativo].nome):'geral'}-${getTodayISO()}.json`);
  } catch(e) { avisoV364(t('importError',{detail:e.message})); }
}
// Relatório tabular. O formato de restauração continua sendo o backup JSON.
function montarCSVV30(grupo) {
  const sep = currentLang === 'en' ? ',' : ';';
  const decimal = currentLang === 'en' ? '.' : ',';
  const registros = ordenarLancamentosPorData(grupo.gastos);
  const temQuitacao = registros.some(g => g.tipo === 'pagamento');
  const colunas = new Map();
  const porNome = new Map();
  const adicionar = (chave, nome) => {
    colunas.set(chave, nome);
    if (!porNome.has(nome)) porNome.set(nome, []);
    porNome.get(nome).push(chave);
  };
  const diretorio = grupo[diretorioCsv] ?? grupo.participantDirectory;
  for (const pessoa of Array.isArray(diretorio) ? diretorio : []) {
    if (pessoa?.id && pessoa.name && !colunas.has(pessoa.id)) adicionar(pessoa.id, pessoa.name);
  }
  const chaveHistorica = nome => {
    if (!nome) return null;
    const chaves = porNome.get(nome);
    if (chaves?.length === 1) return chaves[0];
    if (chaves?.length > 1) return chaves.find(chave => typeof chave === 'symbol') ?? adicionarHistorico(nome);
    return adicionarHistorico(nome);
  };
  const adicionarHistorico = nome => {
    const chave = Symbol(nome);
    adicionar(chave, nome);
    return chave;
  };
  for (const nome of grupo.pessoas || []) if (!porNome.has(nome)) chaveHistorica(nome);
  const dados = registros.map(g => {
    const pagamento = g.tipo === 'pagamento';
    const { de, para } = pagamento ? extrairPartesPagamento(g) : { de: g.pagadorNaoIdentificado ? '' : g.pagador };
    const pagador = chaveHistorica(de);
    const recebedor = chaveHistorica(para);
    const cotas = pagamento ? new Map() : new Map(Object.entries(divisaoExibida(g, grupo)).map(([nome, valor]) => [chaveHistorica(nome), valor]));
    return { g, pagamento, pagador, recebedor, cotas };
  });
  const rotulos = new Map();
  const reservados = new Set(porNome.keys());
  for (const [nome, chaves] of porNome) {
    let numero = 0;
    for (const chave of chaves) {
      let rotulo = nome;
      if (chaves.length > 1) {
        do { rotulo = `${nome} (${++numero})`; } while (reservados.has(rotulo));
        reservados.add(rotulo);
      }
      rotulos.set(chave, rotulo);
    }
  }
  const chaves = ['csvDate','csvType','csvDescription','csvCategory','csvPayer','csvOriginal','csvOriginalCurrency','csvRate','csvBaseCurrency','csvConverted'];
  const ids = [...colunas.keys()];
  const linhas = [[...chaves.map(k => t(k)), ...ids.map(id => t('csvShareColumn', { name: rotulos.get(id) })),
    ...(temQuitacao ? [t('csvReceiver'), t('csvSettlement')] : []), t('csvNotes')]];
  const num = v => Number.isFinite(v) ? v : '';
  const cel = v => typeof v === 'number' ? String(v).replace('.', decimal) : celulaCSV(v, decimal);
  const base = moedaBase(grupo);
  for (const { g, pagamento, pagador, recebedor, cotas } of dados) {
    const total = num(getValorEmBRL(g, grupo));
    linhas.push([g.data, t(pagamento ? 'csvPayment' : 'csvExpense'), g.descricao || '',
      g.categoria ? getNomeCategoriaTraduzido(g.categoria) : '', rotulos.get(pagador), num(g.valor),
      g.moeda || '', Number.isFinite(g.taxaCambio) ? num(taxaExibida(g, grupo)) : '', base, pagamento ? '' : total,
      ...ids.map(id => num(cotas.get(id))), ...(temQuitacao ? [rotulos.get(recebedor), pagamento ? total : ''] : []),
      g.obs || g.observacoes || '']);
  }
  return '\uFEFF'+linhas.map(l=>l.map(cel).join(sep)).join('\r\n');
}
function exportarDespesasCSV() {
  const grupo=getGrupoAtivo(); if(!grupo)return;
  baixarArquivoV30(montarCSVV30(grupo),'text/csv;charset=utf-8',`splitrao-${nomeArquivoV30(grupo.nome)}-${getTodayISO()}.csv`);
}
// 19.2. Validação e confirmação antes de restaurar cópias.
function validarBackupV30(parsed) {
  if(parsed?.app !== 'SplitRAO' || !parsed.state?.grupos || typeof parsed.state.grupos !== 'object') throw new Error(t('backupInvalid'));
  const entradas=extrairGruposDeJSON(parsed);
  if (!entradas.length) arquivoInvalido();
  validarGruposImportados(entradas);
  return entradas;
}
function mensagemArquivo(e) {
  if (e.message === 'sec10FileTooLarge') return t(e.message);
  if (e.reason === 'finance-group-too-large') return t('financeGroupTooLarge');
  if (e.message === t('mixedImport') || e.message === t('backupInvalid')) return e.message;
  return t('sec10InvalidFile');
}
async function restaurarBackupV30(file) {
  if(!file || isSavingCloud)return;
  const user = currentUser, visitante = modoVisitante, sessao = contaSessao;
  const vigente = () => currentUser === user && auth.currentUser === user && modoVisitante === visitante && sessao === contaSessao;
  try {
    verificarArquivo(file);
    const entradas=validarBackupV30(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
    if (!vigente()) return;
    const ok=await modalSelecao(t('restoreBackup'),(corpo,fechar)=>{
      const p=document.createElement('p'); p.textContent=t('backupConfirm'); corpo.append(p);
      const ul=document.createElement('ul'); for(const {gdata} of entradas){const li=document.createElement('li');li.textContent=gdata.nome;ul.append(li);} corpo.append(ul);
      botaoV26(corpo,t('restoreBackup'),()=>fechar(true));
    });
    if(!ok || !vigente())return;
    isSavingCloud=true; setSaveStatus('statusSaving');
    try { const id=await persistirGruposImportados(entradas,{restauracao:true,vigente}); if(!vigente() || id === IMPORTACAO_INTERROMPIDA)return; if(!id && id!==false)throw new Error(t('backupInvalid')); setSaveStatus('statusSyncedAt',{time:new Date().toLocaleTimeString()}); }
    finally {if (vigente()) isSavingCloud=false;}
  } catch(e){if(vigente()){setSaveStatus('statusSaveError');avisoV364(t('importError',{detail:mensagemArquivo(e)}));}}
}

function normalizarDataFlexivel(dataRaw) {
  if (!dataRaw) return getTodayISO();
  const s = String(dataRaw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})[T\s]/);
  if (isoMatch) return isoMatch[1];
  const brMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (brMatch) {
    const d = brMatch[1].padStart(2, '0');
    const m = brMatch[2].padStart(2, '0');
    return `${brMatch[3]}-${m}-${d}`;
  }
  const dt = new Date(s);
  if (!Number.isNaN(dt.getTime())) {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return getTodayISO();
}



function converterSplitwiseCSVParaGrupo(csvText, nomeArquivo = 'Splitwise', registrarLacuna) {
  const linhas = lerLinhasCSV(csvText);
  if (linhas.length < 2) return null;
  const cabecalho = linhas[0].map(normalizarTexto);
  if (new Set(cabecalho.filter(Boolean)).size !== cabecalho.filter(Boolean).length) arquivoInvalido();

  const idxData = cabecalho.findIndex(h => h.includes('date') || h.includes('data'));
  const idxDesc = cabecalho.findIndex(h => h.includes('description') || h.includes('descri'));
  const idxCat = cabecalho.findIndex(h => h.includes('category') || h.includes('categori'));
  const idxCost = cabecalho.findIndex(h => h.includes('cost') || h.includes('valor') || h.includes('amount'));
  const idxCurr = cabecalho.findIndex(h => h.includes('currency') || h.includes('moeda'));
  if (idxData < 0 || idxDesc < 0 || idxCost < 0) arquivoInvalido();

  const pessoasSet = new Set();
  const colPessoas = [];

  cabecalho.forEach((colNome, idx) => {
    if (idx === idxData || idx === idxDesc || idx === idxCat || idx === idxCost || idx === idxCurr) return;
    if (!colNome || colNome.includes('total') || colNome.includes('balance') || colNome.includes('saldo')) return;
    const originalHeader = linhas[0][idx];
    if (originalHeader) {
      if (!chaveImportavel(originalHeader)) arquivoInvalido();
      pessoasSet.add(originalHeader);
      colPessoas.push({ idx, nome: originalHeader });
    }
  });

  const gastos = [];

  for (let i = 1; i < linhas.length; i++) {
    const cols = linhas[i];
    const desc = (idxDesc >= 0 ? cols[idxDesc] : '') || '';
    const descNorm = normalizarTexto(desc);

    if (descNorm === 'total balance' || descNorm === 'saldo total') continue;
    if (!desc) arquivoInvalido();

    const data = normalizarDataFlexivel(idxData >= 0 ? cols[idxData] : '');
    const moedaRaw = idxCurr >= 0 ? String(cols[idxCurr] || '').trim().toUpperCase() : 'BRL';
    if (!Object.hasOwn(MOEDAS, moedaRaw)) arquivoInvalido();
    const moeda = moedaRaw;

    const deltas = {};
    let totalPositivo = 0;

    for (const cp of colPessoas) {
      const val = numeroImportado(cols[cp.idx], true);
      if (Math.abs(val) > 0.001) {
        deltas[cp.nome] = val;
        if (val > 0) totalPositivo += val;
      }
    }

    const custoInformado = Math.abs(numeroImportado(cols[idxCost]));
    const valorTotal = custoInformado > 0 ? custoInformado : totalPositivo;
    if (!(valorTotal > 0)) arquivoInvalido();

    const isPayment =
      descNorm.includes('payment') ||
      descNorm.includes('settle') ||
      descNorm.includes('pagamento') ||
      descNorm.includes('acerto');

    const quemPagou = Object.entries(deltas).sort((a, b) => b[1] - a[1])[0]?.[0] || Array.from(pessoasSet)[0] || 'Participante';
    const quemRecebeu = Object.entries(deltas).sort((a, b) => a[1] - b[1])[0]?.[0] || '';

    if (Object.keys(deltas).length === 0) {
      gastos.push({id: gerarId('gst'), tipo:'despesa', descricao:desc, categoria:converterCategoriaSplitwise(idxCat >= 0 ? cols[idxCat] : '', desc, registrarLacuna), data, valor:valorTotal, moeda, taxaCambio:1, valorBRL:valorTotal, pagador:null, pagadorNaoIdentificado:true, modoDivisao:'exato', divisao:{}, participantes:[]});
      continue;
    }
    if (isPayment && quemPagou && quemRecebeu && quemPagou !== quemRecebeu) {
      gastos.push({
        id: gerarId('pgt'),
        tipo: 'pagamento',
        de: quemPagou,
        para: quemRecebeu,
        valor: valorTotal,
        moeda,
        taxaCambio: 1,
        valorBRL: valorTotal,
        data,
        descricao: desc
      });
    } else {
      const divisao = {};
      const devedoresCol = Object.entries(deltas).filter(([, v]) => v < -0.001);
      if (devedoresCol.length > 0) {
        devedoresCol.forEach(([nomeP, v]) => {
          divisao[nomeP] = Math.abs(v);
        });
      } else {
        const listaP = Array.from(pessoasSet);
        const parcela = listaP.length > 0 ? valorTotal / listaP.length : valorTotal;
        listaP.forEach(p => { divisao[p] = parcela; });
      }

      const catRaw = idxCat >= 0 ? cols[idxCat] : '';
      const categoria = converterCategoriaSplitwise(catRaw, desc, registrarLacuna);

      gastos.push({
        id: gerarId('gst'),
        tipo: 'despesa',
        descricao: desc,
        categoria,
        data,
        valor: valorTotal,
        moeda,
        taxaCambio: 1,
        valorBRL: valorTotal,
        pagador: quemPagou,
        modoDivisao: devedoresCol.length > 0 ? 'exato' : 'igual',
        divisao,
        participantes: Object.keys(divisao)
      });
    }
  }

  const moedasOriginais = [...new Set(gastos.map(g=>g.moeda))];
  if (moedasOriginais.length>1) throw new Error(t('mixedImport'));
  const nomeBase = nomeArquivo.replace(/\.csv$/i, '').trim() || 'Grupo Splitwise';
  return {
    id: gerarId('grp'),
    nome: nomeBase,
    moedaBase: moedasOriginais[0] || 'BRL',
    pessoas: Array.from(pessoasSet),
    gastos
  };
}

function conferirIdsSplitwise(registros) {
  const ids = new Set();
  for (const registro of registros) {
    if (!objetoImportavel(registro)) arquivoInvalido();
    if (registro.id == null) continue;
    const id = Number.isSafeInteger(registro.id) ? String(registro.id) : registro.id;
    if (!chaveImportavel(id) || ids.has(id)) arquivoInvalido();
    ids.add(id);
  }
}

function converterSplitwiseJSONParaGrupos(parsed, registrarLacuna) {
  if (!parsed || typeof parsed !== 'object') return [];

  for (const campo of ['expenses', 'items', 'groups']) {
    if (parsed[campo] != null && !Array.isArray(parsed[campo])) arquivoInvalido();
  }
  const listaDespesas = Array.isArray(parsed.expenses)
    ? parsed.expenses
    : (Array.isArray(parsed.items) ? parsed.items : null);

  if (listaDespesas) {
    conferirIdsSplitwise(listaDespesas);
    const pessoasSet = new Set();
    const gastos = [];

    for (const exp of listaDespesas) {
      if (exp.deleted_at) continue;

      const desc = String(exp.description || exp.name || exp.title || 'Despesa Splitwise').trim();
      const data = normalizarDataFlexivel(exp.date || exp.created_at || exp.updated_at);
      const moedaRaw = String(exp.currency_code || exp.currency || 'BRL').trim().toUpperCase();
      if (!Object.hasOwn(MOEDAS, moedaRaw)) arquivoInvalido();
      const moeda = moedaRaw;
      const valorTotal = Math.abs(numeroImportado(exp.cost ?? exp.amount ?? exp.total, true));

      if (exp.users != null && !Array.isArray(exp.users) || exp.repayments != null && !Array.isArray(exp.repayments)) arquivoInvalido();
      const users = Array.isArray(exp.users) ? exp.users : (Array.isArray(exp.repayments) ? exp.repayments : []);
      let pagador = '';
      let recebedor = '';
      const divisao = {};

      for (const u of users) {
        if (!objetoImportavel(u) || u.user != null && !objetoImportavel(u.user)) arquivoInvalido();
        const objUser = u?.user && typeof u.user === 'object' ? u.user : u;
        const nomeP = [objUser?.first_name, objUser?.last_name].filter(Boolean).join(' ').trim()
          || objUser?.name
          || u?.name
          || u?.from
          || '';
        if (!nomeP) continue;
        if (!chaveImportavel(nomeP)) arquivoInvalido();
        pessoasSet.add(nomeP);

        const paidShare = numeroImportado(u.paid_share ?? objUser.paid_share ?? u.paid, true);
        const owedShare = numeroImportado(u.owed_share ?? objUser.owed_share ?? u.owed, true);

        if (paidShare > 0.001) {
          pagador = nomeP;
        }
        if (owedShare > 0.001) {
          divisao[nomeP] = owedShare;
          if (!recebedor && nomeP !== pagador) recebedor = nomeP;
        }
      }

      if (!pagador) {
        pagador = exp.created_by?.first_name || exp.payer || Array.from(pessoasSet)[0] || 'Participante';
        if (!chaveImportavel(pagador)) arquivoInvalido();
        pessoasSet.add(pagador);
      }

      const valorEfetivo = valorTotal > 0
        ? valorTotal
        : Object.values(divisao).reduce((a, b) => a + b, 0);

      if (!(valorEfetivo > 0)) arquivoInvalido();

      const isPayment = Boolean(exp.payment) || normalizarTexto(desc).includes('payment') || normalizarTexto(desc).includes('pagamento');

      if (isPayment && pagador && recebedor && pagador !== recebedor) {
        gastos.push({
          id: gerarId('pgt'),
          tipo: 'pagamento',
          de: pagador,
          para: recebedor,
          valor: valorEfetivo,
          moeda,
          taxaCambio: 1,
          valorBRL: valorEfetivo,
          data,
          descricao: desc
        });
      } else {
        const chavesDiv = Object.keys(divisao);
        if (chavesDiv.length === 0 && pessoasSet.size > 0) {
          const listaP = Array.from(pessoasSet);
          const parcela = valorEfetivo / listaP.length;
          listaP.forEach(p => { divisao[p] = parcela; });
        }

        const categoria = converterCategoriaSplitwise(exp.category, desc, registrarLacuna);

        gastos.push({
          id: gerarId('gst'),
          tipo: 'despesa',
          descricao: desc,
          categoria,
          data,
          valor: valorEfetivo,
          moeda,
          taxaCambio: 1,
          valorBRL: valorEfetivo,
          pagador,
          modoDivisao: 'exato',
          divisao,
          participantes: Object.keys(divisao)
        });
      }
    }

    const moedasOriginais = [...new Set(gastos.map(g=>g.moeda))];
    if (moedasOriginais.length>1) throw new Error(t('mixedImport'));
    const nomeGrupo = parsed.group?.name || parsed.group_name || 'Grupo Splitwise';
    return [{
      chaveOriginal: parsed.group?.id ? `sw_${parsed.group.id}` : gerarId('grp'),
      gdata: {
        id: gerarId('grp'),
        nome: nomeGrupo,
        moedaBase: moedasOriginais[0] || 'BRL',
        pessoas: Array.from(pessoasSet),
        gastos
      }
    }];
  }

  if (Array.isArray(parsed.groups)) {
    conferirIdsSplitwise(parsed.groups);
    const saida = [];
    for (const grp of parsed.groups) {
      if (grp.members != null && !Array.isArray(grp.members)) arquivoInvalido();
      const nomeG = grp.name || grp.nome || 'Grupo Splitwise';
      const membros = Array.isArray(grp.members)
        ? grp.members.map(m => [m?.first_name, m?.last_name].filter(Boolean).join(' ').trim() || m?.name || String(m || '').trim()).filter(Boolean)
        : [];
      const convertido = converterSplitwiseJSONParaGrupos({
        expenses: grp.expenses || grp.gastos || [],
        group: { name: nomeG, id: grp.id }
      }, registrarLacuna);
      if (convertido[0]) {
        const gObj = convertido[0].gdata;
        gObj.pessoas = Array.from(new Set([...membros, ...(gObj.pessoas || [])]));
        saida.push({ chaveOriginal: gObj.id, gdata: gObj });
      }
    }
    return saida;
  }

  return [];
}

function extrairGruposDeJSON(parsed, registrarLacuna) {
  validarEstruturaImportada(parsed);
  if (!parsed || typeof parsed !== 'object') return [];

  const gruposFonte = parsed?.state?.grupos ?? parsed?.grupos;
  if (Array.isArray(gruposFonte)) {
    return gruposFonte
      .map(item => ({ chaveOriginal: item?.id || '', gdata: item }));
  }
  if (gruposFonte && typeof gruposFonte === 'object') {
    return Object.entries(gruposFonte).map(([chave, gdata]) => ({
      chaveOriginal: chave,
      gdata
    }));
  }

  if (Array.isArray(parsed)) {
    return parsed
      .map(item => ({ chaveOriginal: item?.id || '', gdata: item }));
  }

  const gruposSplitwise = converterSplitwiseJSONParaGrupos(parsed, registrarLacuna);
  if (gruposSplitwise.length > 0) {
    return gruposSplitwise;
  }

  if (parsed.grupo && typeof parsed.grupo === 'object') {
    return [{ chaveOriginal: parsed.grupo.id || '', gdata: parsed.grupo }];
  }

  if (typeof parsed.nome === 'string' || Array.isArray(parsed.pessoas) || Array.isArray(parsed.gastos)) {
    return [{ chaveOriginal: parsed.id || '', gdata: parsed }];
  }

  return [];
}

function validarGruposImportados(entradas) {
  const ids = new Set();
  for (const {gdata: grupo, chaveOriginal} of entradas) {
    if (!objetoImportavel(grupo) || typeof grupo.nome !== 'string' || !grupo.nome.trim()) arquivoInvalido();
    if (grupo.id !== undefined && !chaveImportavel(grupo.id)) arquivoInvalido();
    for (const id of new Set([grupo.id, chaveOriginal].filter(Boolean))) {
      if (!chaveImportavel(id) || ids.has(id)) arquivoInvalido();
      ids.add(id);
    }
    if (grupo.pessoas !== undefined && !Array.isArray(grupo.pessoas)) arquivoInvalido();
    const pessoas = grupo.pessoas ?? [];
    if (pessoas.some(p => !chaveImportavel(p))) arquivoInvalido();
    const conhecidos = new Set(pessoas.map(normalizarTexto));
    if (conhecidos.size !== pessoas.length) arquivoInvalido();
    function referencia(p) {
      if (!chaveImportavel(p) || (pessoas.length && !conhecidos.has(normalizarTexto(p)))) arquivoInvalido();
    }
    const lancamentos = new Set();
    for (const campo of ['gastos', 'pagamentos', 'quitacoes', 'acertos']) {
      if (grupo[campo] !== undefined && !Array.isArray(grupo[campo])) arquivoInvalido();
      for (const item of grupo[campo] ?? []) {
        if (!objetoImportavel(item)) arquivoInvalido();
        if (item.id !== undefined) {
          if (!chaveImportavel(item.id) || lancamentos.has(item.id)) arquivoInvalido();
          lancamentos.add(item.id);
        }
        if (numeroImportado(item.valor ?? item.valorBRL) <= 0) arquivoInvalido();
        for (const campo of ['valorBRL', 'taxaCambio']) {
          if (item[campo] != null && numeroImportado(item[campo]) <= 0) arquivoInvalido();
        }
        for (const campo of ['descricao', 'categoria', 'obs', 'observacoes', 'data', 'tipo', 'modoDivisao']) {
          if (item[campo] != null && typeof item[campo] !== 'string') arquivoInvalido();
        }
        for (const campo of ['pagador', 'de', 'from', 'quemPagou', 'origem', 'para', 'to', 'quemRecebeu', 'recebedor', 'destino']) {
          if (item[campo] != null && item[campo] !== '') referencia(item[campo]);
        }
        if (item.participantes !== undefined) {
          if (!Array.isArray(item.participantes)) arquivoInvalido();
          item.participantes.forEach(referencia);
        }
        for (const campo of ['divisao', 'cotas']) {
          if (item[campo] === undefined) continue;
          if (!objetoImportavel(item[campo])) arquivoInvalido();
          for (const [p, valor] of Object.entries(item[campo])) {
            referencia(p);
            if (numeroImportado(valor) < 0) arquivoInvalido();
          }
        }
        if (item.moeda != null && (typeof item.moeda !== 'string' || !Object.hasOwn(MOEDAS, item.moeda))) arquivoInvalido();
      }
    }
    for (const campo of ['moedaBase', 'moedaReferencia']) {
      if (grupo[campo] != null && (typeof grupo[campo] !== 'string' || !Object.hasOwn(MOEDAS, grupo[campo]))) arquivoInvalido();
    }
    for (const campo of ['taxasCambio', 'fatoresMoeda']) {
      if (grupo[campo] == null) continue;
      if (!objetoImportavel(grupo[campo])) arquivoInvalido();
      for (const [moeda, taxa] of Object.entries(grupo[campo])) {
        if (!Object.hasOwn(MOEDAS, moeda) || numeroImportado(taxa) <= 0) arquivoInvalido();
      }
    }
  }
}

const IMPORTACAO_INTERROMPIDA = Symbol();

async function persistirGruposImportados(entradas, { restauracao = false, pendencia = null, vigente, lacunasSplitwise = 0 } = {}) {
  if (!Array.isArray(entradas) || entradas.length === 0) return null;
  const sessao = contaSessao, user = currentUser, visitante = modoVisitante;
  vigente ??= () => sessao === contaSessao && currentUser === user && auth.currentUser === user && modoVisitante === visitante;
  if (!vigente() || (!user && !visitante)) return null;
  if (user && !pendencia && await lerImportacaoBackup(user.uid)) {
    return oferecerRetomadaImportacao(user, vigente);
  }

  let primeiroIdNovo = null;
  validarGruposImportados(entradas);
  let escolhas = null;
  // Importações e backups criam cópias independentes, sem substituir grupos ativos.
  if (visitante || user && !pendencia?.draft) {
    const grupos = entradas.map(({gdata}) => normalizarEstruturaGrupo(gdata.id || '', gdata));
    escolhas = await selecionarParticipantesImportacao(grupos, restauracao, visitante, lacunasSplitwise);
    if (!escolhas || !vigente()) return false;
  }

  const preparados = entradas.map(({ chaveOriginal, gdata }, indice) => {
    const idCandidato = (typeof gdata.id === 'string' && gdata.id.trim())
      ? gdata.id.trim()
      : (typeof chaveOriginal === 'string' && chaveOriginal.trim() ? chaveOriginal.trim() : gerarId('grp'));

    const gid = Object.hasOwn(state.grupos, idCandidato) ? gerarId('grp') : idCandidato;
    const norm = normalizarEstruturaGrupo(gid, { ...gdata, id: gid });
    const escolha = escolhas?.[indice];
    if (visitante) {
      norm.meuParticipante = escolha.nome;
      norm.guestNomePersonalizado381 = true;
      // Importa apenas IDs de participantes, sem as associações de contas da origem.
      if (Array.isArray(gdata.participantDirectory)) {
        const ids = new Set(), nomes = new Set(), directory = [];
        for (const pessoa of gdata.participantDirectory) {
          if (!norm.pessoas.includes(pessoa?.name) || typeof pessoa.id !== 'string' ||
              !/^[A-Za-z0-9_-]{1,180}$/.test(pessoa.id) || ids.has(pessoa.id) || nomes.has(pessoa.name)) continue;
          ids.add(pessoa.id);
          nomes.add(pessoa.name);
          directory.push({id:pessoa.id,name:pessoa.name});
        }
        if (directory.length) norm.participantDirectory = directory;
      }
      if (escolha.novo) {
        // Os lançamentos existentes continuam referenciando apenas os participantes importados.
        norm.pessoas.push(escolha.nome);
        norm.participantDirectory ??= [];
        norm.participantDirectory.push({id:crypto.randomUUID(),name:escolha.nome});
      }
      return {group:norm};
    }
    if (user) {
      if (escolha) {
        converterBaseImportada(norm, escolha.moeda, escolha.taxa);
        if (escolha.escolha) renomearNomeEmGrupo(norm, escolha.escolha, escolha.nome);
        else norm.pessoas.push(escolha.nome);
        norm.meuParticipante = escolha.nome;
        norm.participantesSemApp = norm.pessoas.filter(p => p !== escolha.nome);
      }
    }
    return {group: norm, participant: escolha?.nome, useDefault: escolha && escolha.nome === getNomeUsuarioEfetivo()};
  });
  if (user) {
    for (const preparado of preparados) {
      const draft = pendencia?.draft ?? preparado;
      if (!vigente()) return null;
      await groupCommand('validateGroupImport', dadosCriacaoGrupo(draft.group, draft.participant, draft.useDefault));
    }
    if (!vigente()) return null;
    if (!pendencia) {
      const id = crypto.randomUUID();
      try { await iniciarImportacaoBackup(user.uid, id, preparados); }
      catch (error) {
        if (error.name !== 'ConstraintError') throw error;
        if (vigente()) return oferecerRetomadaImportacao(user, vigente);
        return null;
      }
      return retomarImportacaoBackup(user, id, vigente);
    }
  } else {
    if (!vigente()) return null;
    const grupos = {...state.grupos};
    for (const {group} of preparados) {
      const id = pendencia?.id ?? crypto.randomUUID();
      grupos[id] = {...group,id,members:{},vinculos:{},nomesPadrao:{},participantesSemApp:group.pessoas.filter(p=>p!==group.meuParticipante)};
      primeiroIdNovo ??= id;
    }
    const novoEstado = {...state, grupos, grupoAtivoId: primeiroIdNovo};
    await salvarVisitante(novoEstado, currentUserName, contaPrefs);
    if (!vigente()) return null;
    state = novoEstado;
  }

  for (const preparado of user ? preparados : []) {
    if (!vigente()) return null;
    let norm;
    if (pendencia) {
      const draft = pendencia.draft ?? await atualizarImportacao(pendencia.scope, pendencia.id, preparado);
      if (!draft || !vigente()) return null;
      norm = await reservarNovoGrupo(draft.group, user.uid, draft.participant, pendencia.id, draft.useDefault, 'importGroup');
    } else norm = await reservarNovoGrupo(preparado.group, user.uid, preparado.participant, undefined, preparado.useDefault, 'importGroup');
    if (!vigente()) return null;
    const gid = norm.id;
    state.grupos[gid] = norm;
    cloudGroupsCache[gid] = norm;

    if (!primeiroIdNovo) primeiroIdNovo = gid;

    await vincularGrupoAoUsuario(user.uid, gid, gid === primeiroIdNovo);
    if (!vigente()) return null;
  }

  if (primeiroIdNovo) {
    state.grupoAtivoId = primeiroIdNovo;
    filtroCategoriaAtual = 'todas';
    cancelarEdicao();
    if (user) salvarEstadoLocal();

    if (currentUser) {
      assinarGrupoAtivo(primeiroIdNovo);
      const agora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      setSaveStatus('statusSyncedAt', { time: agora });
    }

    abrirTelaDetalheGrupo(primeiroIdNovo);
  }

  return primeiroIdNovo;
}

function atualizarOpcaoImportacao() {
  const botao = document.getElementById('btn-retomar-importacao');
  botao.classList.add('hidden');
  const user = currentUser, sessao = contaSessao;
  if (user) void lerImportacaoBackup(user.uid).then(lote => {
    if (currentUser === user && auth.currentUser === user && sessao === contaSessao) {
      botao.classList.toggle('hidden', !lote);
    }
  }).catch(() => {});
}

async function retomarImportacaoBackup(user, id, vigente) {
  const executar = async () => {
    let atual = await lerImportacaoBackup(user.uid);
    if (!vigente() || atual?.id !== id) return null;
    try {
      const dados = atual.grupos ? atual : await lerDadosImportacaoBackup(user.uid);
      if (!dados || dados.id !== id) throw new Error('Lote da importação indisponível');
      while (atual.confirmados.length < atual.total) {
        if (!vigente() || !navigator.onLine) throw new Error('Importação interrompida');
        const indice = atual.confirmados.length;
        const {group, participant, useDefault} = dados.grupos[indice];
        const remoto = await reservarNovoGrupo(group, user.uid, participant, atual.id + '-' + indice, useDefault, 'importGroup');
        if (typeof remoto?.id !== 'string' || !remoto.id) throw new Error('Confirmação de importação inválida');
        if (!vigente()) return null;
        atual = await confirmarGrupoImportado(user.uid, atual.id, indice, remoto.id);
        if (!atual || !vigente()) return null;
        state.grupos[remoto.id] = remoto;
        cloudGroupsCache[remoto.id] = remoto;
        renderSeletorGrupos();
      }
      const primeiro = atual.confirmados[0];
      try { await abrirGruposAdmitidos([primeiro], {persistirAtivo:true, vigente}); }
      catch (error) {
        if (!['permission-denied', 'not-found'].includes(error.code)) throw error;
      }
      if (!vigente()) return null;
      await concluirImportacaoBackup(user.uid, atual.id);
      if (!vigente()) return null;
      setSaveStatus('statusSyncedAt', {time:new Date().toLocaleTimeString()});
      return primeiro;
    } catch (error) {
      if (!vigente()) return null;
      setSaveStatus('statusSaveError');
      avisoV364(t('importResumePending', {done:atual.confirmados.length, total:atual.total}) +
        (error.reason === 'finance-group-too-large' ? ' ' + t('financeGroupTooLarge') :
          error.code === 'permission-denied' || error.reason === 'account-deletion-pending' ?
            ' ' + t('importResumeAccess') : ''));
      return IMPORTACAO_INTERROMPIDA;
    } finally {
      if (vigente()) atualizarOpcaoImportacao();
    }
  };
  return navigator.locks ? navigator.locks.request('splitrao-backup-' + user.uid, executar) : executar();
}

async function oferecerRetomadaImportacao(user, vigente) {
  if (!vigente()) return null;
  const lote = await lerImportacaoBackup(user.uid);
  if (!lote || !vigente()) return null;
  const confirmou = await janelaV364(t('importResumePending', {done:lote.confirmados.length, total:lote.total}), {
    titulo:t('importResumeAction'), confirmar:true, acao:t('importResumeAction'),
    alternativa: navigator.locks ? t('importResumeAbandon') : null
  });
  if (confirmou === 'alternative' && vigente()) {
    const descartar = await janelaV364(t('importResumeAbandonConfirm'), {
      confirmar:true, perigo:true, acao:t('importResumeAbandon')
    });
    if (descartar && vigente()) await navigator.locks.request('splitrao-backup-' + user.uid, async () => {
      if (vigente()) await concluirImportacaoBackup(user.uid, lote.id, true);
    });
    if (vigente()) atualizarOpcaoImportacao();
    return false;
  }
  if (confirmou && vigente()) return retomarImportacaoBackup(user, lote.id, vigente);
  return false;
}

async function importarBackupJSON(file) {
  if (!file) return;
  const user = currentUser, visitante = modoVisitante, sessao = contaSessao;
  const vigente = () => currentUser === user && auth.currentUser === user && modoVisitante === visitante && sessao === contaSessao;
  if (!vigente()) return;
  isSavingCloud = true;
  setSaveStatus('statusSaving');

  try {
    verificarArquivo(file);
    const text = await file.text();
    if (!vigente()) return;
    const isCSV = /\.csv$/i.test(file.name) || (
      !text.trim().startsWith('{') &&
      !text.trim().startsWith('[') &&
      /[,;]/.test(text)
    );

    let lacunasSplitwise = 0;
    const registrarLacuna = () => { lacunasSplitwise++; };
    let entradas = [];
    if (isCSV) {
      const grupoCSV = converterSplitwiseCSVParaGrupo(text, file.name, registrarLacuna);
      if (grupoCSV) {
        entradas = [{ chaveOriginal: grupoCSV.id, gdata: grupoCSV }];
      }
    } else {
      const parsed = JSON.parse(text);
      entradas = extrairGruposDeJSON(parsed, registrarLacuna);
    }

    if (entradas.length === 0) {
      setSaveStatus('statusSaveError');
      avisoV364(t('noValidGroups364'));
      return;
    }

    const importadoId = await persistirGruposImportados(entradas, { vigente, lacunasSplitwise });
    if (!vigente() || importadoId === IMPORTACAO_INTERROMPIDA) return;
    if (importadoId === false) {
      setSaveStatus('statusSyncedAt', { time: new Date().toLocaleTimeString() });
      return;
    }
    if (!importadoId) {
      setSaveStatus('statusSaveError');
      avisoV364(t('importGroupsError364'));
    }
  } catch (e) {
    if (!vigente()) return;
    setSaveStatus('statusSaveError');
    avisoV364(t('importError', { detail: mensagemArquivo(e) }));
  } finally {
    setTimeout(() => {
      if (vigente()) isSavingCloud = false;
    }, 400);
  }
}

async function processarImportacaoPendenteSplitwise() {
  const user = currentUser, visitante = modoVisitante, sessao = contaSessao;
  const vigente = () => currentUser === user && auth.currentUser === user && modoVisitante === visitante && sessao === contaSessao;
  if ((!user && !visitante) || !vigente()) return;
  const scope = escopoImportacao(user?.uid);
  const importar = async () => {
    const pending = await lerImportacao(scope);
    if (!pending || !vigente()) return;
    const entradas = extrairGruposDeJSON(pending.data);
    if (entradas.length !== 1) return;
    if (visitante && !await janelaV364(t('splitwiseGuestConfirm'), { confirmar: true, acao: t('importParticipantConfirm') })) return;
    if (!vigente()) return;
    isSavingCloud = true;
    setSaveStatus('statusSaving');
    const resultado = await persistirGruposImportados(entradas, { pendencia: { ...pending, scope }, vigente });
    if (!resultado || !vigente()) return;
    await atualizarImportacao(scope, pending.id);
  };
  try {
    if (navigator.locks) await navigator.locks.request('splitrao-import-' + scope.join(':'), { ifAvailable: true }, lock => lock && importar());
    else await importar();
  } catch {
    if (vigente()) { setSaveStatus('statusSaveError'); avisoV364(t('importGroupsError364')); }
  } finally {
    if (vigente()) isSavingCloud = false;
  }
}

// ===== 20. RENDERIZAÇÃO GERAL =====
function renderResumoGlobalUsuario() {
  const banner = document.getElementById('global-user-banner');
  if (!banner) return;
  const saldos = {};
  for (const grupo of getGruposOrdenados()) {
    const nome = getMeParticipantName(grupo);
    if (!nome) continue;
    const moeda = moedaBase(grupo);
    saldos[moeda] = (saldos[moeda] || 0) + unidadesMonetarias(calcularBalancoGrupo(grupo).stats[nome]?.saldo || 0);
  }
  const entradas = Object.entries(saldos).map(([m,v])=>[m,v/100]);
  const painel = (estado, rotulo, valor, caminho) => `<div class="ocean-global-item ${estado}"><span class="ocean-global-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${caminho}"/></svg></span><div><small>${escapeHTML(t(rotulo))}</small><strong>${escapeHTML(valor)}</strong></div></div>`;
  banner.classList.remove('hidden','resumo-devo','resumo-receber','resumo-quitado');
  banner.innerHTML = entradas.filter(([, valor]) => valor !== 0).map(([moeda, valor]) => valor > 0
    ? painel('positivo', 'oceanGlobalReceive', formatMoney(valor, moeda), 'm3 17 6-6 4 4 7-8m-6 0h6v6')
    : painel('negativo', 'oceanGlobalPay', formatMoney(-valor, moeda), 'm3 7 6 6 4-4 7 8m-6 0h6v-6')).join('')
    || painel('neutro', 'oceanGlobalSettled', t('oceanAllGood'), 'm5 12 4 4L19 6');
}

function renderTudo() {
  const fim = diag.tempo("render");
  try {
  atualizarStatusOffline();
  const grupo = getGrupoAtivo();
  const adicionouUsuario = garantirUsuarioLogadoNoGrupo(grupo);
  if (adicionouUsuario) {
    salvarEstadoLocal();
  }

  const cacheAnterior = cacheBalancosRender;
  cacheBalancosRender = new Map();
  try {
  renderSeletorGrupos();
  renderImagemGrupo(grupo);
  renderListaPessoas();
  ajustarFaixaOcean();
  renderPagadorSelect();
  renderSeletorCategorias();
  renderAreaDivisao();
  renderSaldosEAcertos();
  renderOrcamento();
  convites383.atualizar();
  renderResumoGlobalUsuario();
  renderFiltroCategorias();
  renderHistorico();
  if (paginaAtualOcean() === 'ocean-expense-details' && !document.getElementById('ocean-expense-details').classList.contains('hidden')) renderDetalhesDespesa();
  renderRoscaOcean(grupo);

  if (!document.getElementById("modal-graficos")?.classList.contains("hidden")) renderGraficos();
  } finally { cacheBalancosRender = cacheAnterior; }
  } finally { fim(); }
}

// ===== 21. EVENTOS DA INTERFACE =====
function initListeners() {
  iniciarEstatisticas();
  preencherMoedas(document.getElementById('moeda-gasto'));
  preencherMoedas(document.getElementById('novo-grupo-moeda'));
  sincronizarMoedasQuitar();

  document.getElementById('btn-novo-gasto-grupo')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    abrirFormularioDeNovoGasto();
  });
  document.getElementById('btn-voltar-grupos')?.addEventListener('click', abrirTelaListaGrupos);
  document.getElementById('ocean-back').addEventListener('click', abrirTelaListaGrupos);

  // Menu de 3 tracinhos (Dentro do Grupo)
  document.getElementById('btn-menu-3dots')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setMenu3DotsAberto(!menu3DotsAberto);
  });

  document.getElementById('dropdown-3dots')?.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  // Menu global (lista e detalhes dos grupos)
  document.getElementById('btn-sobre-v371')?.addEventListener('click', abrirSobreV371);
  document.getElementById('btn-diagnostico-v373')?.addEventListener('click', abrirDiagnosticoV373);
  document.getElementById('btn-logout-menu')?.addEventListener('click', () => {
    setMenu3DotsHomeAberto(false);
    void sairDaConta();
  });
  document.getElementById('btn-menu-3dots-home')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setMenu3DotsHomeAberto(!menuHome3DotsAberto);
  });

  document.getElementById('dropdown-3dots-home')?.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  document.getElementById('btn-fechar-form-gasto')?.addEventListener('click', () => {
    setFormGastoVisivel(false);
  });

  const modalPessoa = document.getElementById('ocean-manual-person');
  const fecharPessoa = () => {
    modalPessoa.classList.add('hidden');
    document.getElementById('ocean-add-person').focus();
  };
  const abrirPessoa = () => {
    modalPessoa.classList.remove('hidden');
    document.getElementById('nome-pessoa').focus();
  };
  document.getElementById('ocean-add-person')?.addEventListener('click', () => {
    if (modoVisitante) abrirPessoa();
    else void compartilharConviteGrupo();
  });
  document.getElementById('btn-toggle-sem-app')?.addEventListener('click', () => {
    document.getElementById('btn-fechar-convite').click();
    abrirPessoa();
  });
  modalPessoa.addEventListener('click', event => {
    if (event.target === modalPessoa || event.target.closest('#ocean-manual-close')) fecharPessoa();
  });

  document.addEventListener('click', () => {
    if (menu3DotsAberto) setMenu3DotsAberto(false);
    if (menuHome3DotsAberto) setMenu3DotsHomeAberto(false);
  });

  document.getElementById('btn-moeda-grupo')?.addEventListener('click', async()=>{
    const grupo=getGrupoAtivo(); setMenu3DotsAberto(false);
    const origem = moedaBase(grupo), referencia = moedaReferencia(grupo), updatedAt = grupo.updatedAt ?? null;
    const escolha = await modalSelecao(t('oceanGroupCurrency'), (corpo, fechar)=>{
      const sel=document.createElement('select'); preencherMoedas(sel); sel.value=origem;
      const aviso=document.createElement('p'); aviso.className='ocean-currency-note'; aviso.innerHTML=icone('currency',18); aviso.append(t('currencyWarning'));
      const campo=document.createElement('label'); campo.className='ocean-currency-field'; campo.append(t('baseCurrency'), sel);
      const label=document.createElement('label'), taxa=document.createElement('input');
      taxa.type='number'; taxa.min='0'; taxa.step='any';
      const status=document.createElement('small');
      let pedido=0;
      const atualizar=async()=>{
        const token=++pedido, destino=sel.value;
        const conhecida=sel.value===referencia || grupo.fatoresMoeda?.[sel.value]>0;
        label.hidden=sel.value===origem || conhecida || (!grupo.gastos.length && !Object.keys(grupo.fatoresMoeda||{}).length && !grupo.orcamento);
        label.replaceChildren(document.createTextNode(`1 ${origem} = ${sel.value} `),taxa);
        taxa.value=''; status.textContent='';
        if(label.hidden)return;
        status.textContent=t('fetchingRateMsg');
        try {
          const rate=await consultarCotacao(origem,destino);
          if(token!==pedido || sel.value!==destino || !sel.isConnected)return;
          if(!taxa.value)taxa.value=formatarCotacaoSugerida(rate);
          status.textContent=t('rateFetchedMsg',{curr:origem,base:destino});
        } catch {if(token===pedido)status.textContent=t('rateErrorMsg');}
      };
      sel.onchange=atualizar; corpo.append(campo,aviso,label,status); atualizar();
      botaoV26(corpo,t('accountSave'),async()=>{
        if(sel.value===origem){fechar(null);return;}
        const f=sel.value===referencia?1:grupo.fatoresMoeda?.[sel.value] || ((grupo.gastos.length || Object.keys(grupo.fatoresMoeda||{}).length || grupo.orcamento)?Number(taxa.value)*fatorMoeda(grupo):1);
        if(!(f>0 && Number.isFinite(f))){avisoV364(t('baseRateRequired'));return;}
        const destino=sel.value;
        if((grupo.gastos.length || grupo.orcamento) && !await janelaV364(t('currencyConfirm',{from:origem,to:destino}),{titulo:t('baseCurrency'),confirmar:true,acao:t('saveGroupName')}))return;
        if(!sel.isConnected || document.getElementById('modal-v26').classList.contains('hidden') || sel.value!==destino)return;
        fechar({moeda:destino,fator:f});
      });
    });
    if(!escolha)return;
    if(modoVisitante){const vazio=!grupo.gastos.length&&!Object.keys(grupo.fatoresMoeda||{}).length&&!grupo.orcamento;Object.assign(grupo,{moedaBase:escolha.moeda,moedaReferencia:vazio?escolha.moeda:referencia,fatoresMoeda:vazio?{}:{...(grupo.fatoresMoeda||{}),[escolha.moeda]:escolha.fator},taxasCambio:{}});await salvarVisitante(state,currentUserName,contaPrefs);cancelarEdicao();renderTudo();return;}
    try {
      if (!exigirFilaResolvida(grupo.id)) return;
      const { config: atualizado } = await groupCommand('setGroupCurrency', { groupId: grupo.id, currency: escolha.moeda,
        factor: escolha.fator, expected: { base: origem, reference: referencia, factor: fatorMoeda(grupo), updatedAt } });
      Object.assign(grupo,atualizado); Object.assign(state.grupos[grupo.id] || grupo,atualizado); cloudGroupsCache[grupo.id]=state.grupos[grupo.id] || grupo; salvarEstadoLocal(); cancelarEdicao(); fecharModalQuitar(); renderTudo();
    } catch(e){console.error(e);avisoV364(t(e.reason === 'finance-group-too-large' ? 'financeGroupTooLarge' : 'currencyChangeError'));}
  });
  document.getElementById('btn-novo-grupo')?.addEventListener('click', criarNovoGrupo);
  document.getElementById('btn-renomear-grupo')?.addEventListener('click', renomearGrupoAtual);

  const btnImgGrupo = document.getElementById('btn-imagem-grupo');
  const inputImgGrupo = document.getElementById('input-imagem-grupo');

  btnImgGrupo?.addEventListener('click', () => {
    inputImgGrupo?.click();
  });

  inputImgGrupo?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const sessao = contaSessao, user = currentUser, grupoAtual = getGrupoAtivo();

    try {
      const base64Img = await comprimirImagemArquivo(file, 260, 0.78);
      if (contaSessao !== sessao || auth.currentUser !== user || getGrupoAtivo() !== grupoAtual) return;

      grupoAtual.image = base64Img;
      renderImagemGrupo(grupoAtual);
      renderSeletorGrupos();
      await salvarGrupoNaNuvem(grupoAtual);
    } catch (err) {
      console.error('Erro ao processar imagem do grupo:', err);
    }
  });

  document.getElementById('btn-toast-undo')?.addEventListener('click', () => {
    desfazerExclusaoLancamento();
  });
  document.getElementById('btn-importar-splitwise')?.addEventListener('click', () => {
    setMenu3DotsHomeAberto(false);
    window.location.href = 'conversor.html';
  });
  document.getElementById('btn-fab-novo-gasto')?.addEventListener('click', () => {
    if (typeof cancelarEdicao === 'function') cancelarEdicao();
    setFormGastoVisivel(true);
    if (typeof renderPagadorSelect === 'function') renderPagadorSelect(true);
    if (typeof renderAreaDivisao === 'function') renderAreaDivisao();
  });

  document.getElementById('modal-form-gasto')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-form-gasto') {
      setFormGastoVisivel(false);
    }
  });

  document.getElementById('btn-excluir-grupo')?.addEventListener('click', async () => {
    setMenu3DotsAberto(false);
    await excluirOuSairDoGrupo();
  });

  document.getElementById('btn-multi-invite')?.addEventListener('click', () => { setMenu3DotsHomeAberto(false); criarConviteMultiplo(); });

  const acionarEntrarCodigo = async () => {
    setMenu3DotsAberto(false);
    setMenu3DotsHomeAberto(false);
    await entrarPorCodigoOuLink();
  };
  document.getElementById('btn-entrar-codigo')?.addEventListener('click', acionarEntrarCodigo);
  document.getElementById('btn-entrar-codigo-home')?.addEventListener('click', acionarEntrarCodigo);

  document.getElementById('menu-revogar-convite')?.addEventListener('click', async () => {
    setMenu3DotsAberto(false); await revogarConvite382(state.grupoAtivoId);
  });
  document.getElementById('menu-copiar-codigo')?.addEventListener('click', async () => {
    const id = state.grupoAtivoId;
    try {
      const code = await ativarCodigoV36(id);
      await navigator.clipboard.writeText(code);
    } catch(e) { console.error(e); avisoV364(t('multiError')); return; }
    const labelEl = document.getElementById('menu-codigo-label');
    if (labelEl) {
      const prevHTML = labelEl.innerHTML;
      labelEl.textContent = t('codeCopiedBadge');
      setTimeout(() => {
        labelEl.innerHTML = prevHTML;
      }, 1400);
    }
  });

  document.getElementById('btn-exportar-json')?.addEventListener('click', () => {
    setMenu3DotsHomeAberto(false);
    exportarBackupJSON();
  });

  document.getElementById('btn-backup-grupo')?.addEventListener('click',()=>{setMenu3DotsAberto(false);exportarBackupJSON(true);});
  document.getElementById('btn-exportar-csv')?.addEventListener('click',()=>{setMenu3DotsAberto(false);exportarDespesasCSV();});
  document.getElementById('btn-restaurar-backup')?.addEventListener('click',()=>{setMenu3DotsHomeAberto(false);document.getElementById('input-restaurar-backup').click();});
  document.getElementById('btn-retomar-importacao')?.addEventListener('click', () => {
    setMenu3DotsHomeAberto(false);
    const user = currentUser, sessao = contaSessao;
    if (user) void oferecerRetomadaImportacao(user, () =>
      currentUser === user && auth.currentUser === user && sessao === contaSessao)
      .catch(() => avisoV364(t('offlineLocalError')));
  });
  document.getElementById('input-restaurar-backup')?.addEventListener('change',e=>{const f=e.target.files?.[0];e.target.value='';restaurarBackupV30(f);});

  document.getElementById('input-importar-json')?.addEventListener('change', (e) => {
    setMenu3DotsAberto(false);
    setMenu3DotsHomeAberto(false);
    if (e.target.files?.[0]) importarBackupJSON(e.target.files[0]);
    e.target.value = '';
  });

  document.getElementById('form-pessoa')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('nome-pessoa');
    if (!input?.value?.trim()) return;
    const ok = await adicionarParticipante(input.value.trim(), { marcarComoEu: false, semApp: true });
    if (ok) {
      input.value = '';
      fecharPessoa();
    }
  });

  document.getElementById('btn-abrir-form-gasto')?.addEventListener('click', () => {
    setFormGastoVisivel(true);
    renderPagadorSelect(true);
    renderAreaDivisao();
  });
  document.getElementById('btn-cancelar-edicao')?.addEventListener('click', cancelarEdicao);

  document.getElementById('btn-quitar-data')?.addEventListener('click', () => { const inp = document.getElementById('quitar-data'); if (typeof inp.showPicker === 'function') inp.showPicker(); else inp.click(); });
  document.getElementById('quitar-data')?.addEventListener('change', atualizarDataQuitacao);
  document.getElementById('btn-data-gasto')?.addEventListener('click', () => {
    const inp = document.getElementById('input-data-gasto');
    if (!inp) return;
    inp.value = dataGastoSelecionada || getTodayISO();
    if (typeof inp.showPicker === 'function') inp.showPicker();
    else inp.click();
  });

  document.getElementById('input-data-gasto')?.addEventListener('change', (e) => {
    if (e.target.value) {
      dataGastoSelecionada = e.target.value;
      atualizarLabelDataGasto();
    }
  });

  document.getElementById('desc-gasto')?.addEventListener('input', (e) => {
    if (!categoriaManualV34) escolherCategoria(detectarCategoriaAutomatica(e.target.value), false);
  });

  document.getElementById('btn-categoria')?.addEventListener('click', () => {
    const menu = document.getElementById('category-selector');
    const aberto = menu.classList.toggle('hidden') === false;
    document.getElementById('btn-categoria').setAttribute('aria-expanded', String(aberto));
    if (aberto) {
      desenharSeletorCategorias();
      menu.querySelector('summary')?.focus();
    }
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('#category-selector, #btn-categoria')) fecharMenuCategoria();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !document.getElementById('category-selector')?.classList.contains('hidden')) {
      e.preventDefault();
      fecharMenuCategoria();
      document.getElementById('btn-categoria')?.focus();
    }
  });

  document.getElementById('moeda-gasto')?.addEventListener('change', async (e) => {
    document.getElementById('taxa-cambio').value='';
    atualizarSeletorMoedaUI();
    if (e.target.value !== moedaBase()) {
      await buscarCotacaoMoeda(e.target.value);
    }
    atualizarFeedbackDivisao();
  });

  document.getElementById('btn-buscar-cotacao')?.addEventListener('click', async () => {
    const moeda = document.getElementById('moeda-gasto')?.value;
    if (moeda && moeda !== moedaBase()) await buscarCotacaoMoeda(moeda);
  });

  document.getElementById('taxa-cambio')?.addEventListener('input', () => {
    atualizarConversaoCambioUI();
    atualizarFeedbackDivisao();
  });

  document.getElementById('valor-gasto')?.addEventListener('input', () => {
    atualizarConversaoCambioUI();
    atualizarFeedbackDivisao();
  });

  document.querySelectorAll('#split-mode-tabs .mode-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const novoModo = btn.dataset.mode;
      if (!novoModo || novoModo === modoDivisaoAtual) return;
      modoDivisaoAtual = novoModo;
      document.querySelectorAll('#split-mode-tabs .mode-tab').forEach(b => b.classList.toggle('active', b === btn));
      renderAreaDivisao();
    });
  });

  document.getElementById('btn-todos')?.addEventListener('click', () => {
    const checkboxes = Array.from(document.querySelectorAll('#area-divisao-dinamica input[type="checkbox"]'));
    if (checkboxes.length === 0) return;
    const todosMarcados = checkboxes.every(c => c.checked);
    checkboxes.forEach(c => { c.checked = !todosMarcados; });
    atualizarFeedbackDivisao();
  });

  document.getElementById('form-gasto')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if(gravandoLocal) return;
    const grupo = getGrupoAtivo();
    const editId = document.getElementById('edit-gasto-id')?.value || '';
    const desc = document.getElementById('desc-gasto')?.value?.trim() || '';
    const valor = parseFloat(document.getElementById('valor-gasto')?.value) || 0;
    const moeda = document.getElementById('moeda-gasto')?.value || moedaBase();
    const pagador = document.getElementById('pagador-gasto')?.value || '';

    if (!desc || valor <= 0 || !pagador) return;

    let taxaCambio = getTaxaCambioAtual(moeda);
    if (moeda !== moedaBase()) {
      taxaCambio = getTaxaCambioAtual(moeda);
      if (!(taxaCambio > 0)) {
        avisoV364(t('invalidRateAlert'));
        return;
      }
      grupo.taxasCambio = grupo.taxasCambio || {};
      grupo.taxasCambio[moeda] = taxaCambio;
    }

    const valorBRL = valor * taxaCambio;
    const eraDesconhecido = grupo.gastos.some(g => g.id === editId && g.pagadorNaoIdentificado);
    const semPagador = eraDesconhecido && pagador === '__splitrao_unknown__';
    const antigoExato=grupo.gastos.find(g=>g.id===editId && g.modoDivisao==='exato');
    const camposExatos=Array.from(document.querySelectorAll('#area-divisao-dinamica [data-pessoa-custom]'));
    const exatoIntacto=antigoExato && modoDivisaoAtual==='exato' && antigoExato.valor===valor && antigoExato.moeda===moeda && Math.abs(taxaCambio-taxaExibida(antigoExato,grupo))<=1e-10*Math.abs(taxaCambio) && camposExatos.length>0 && camposExatos.every(i=>i.dataset.valorInicial!==undefined && Number(i.value||0)===Number(i.dataset.valorInicial||0));
    const totalUnidades = unidadesMonetarias(valorBRL);
    if (!Number.isSafeInteger(totalUnidades) || totalUnidades <= 0) {
      avisoV364(t('invalidAmountAlert'));
      return;
    }
    const idGasto = editId || gerarId('gst');
    const divisaoObj = eraDesconhecido ? { modoDivisao: 'exato', divisao: semPagador ? {} : { [pagador]: totalUnidades / 100 }, participantes: semPagador ? [] : [pagador] } : exatoIntacto ? {modoDivisao:'exato',divisao:divisaoExibida(antigoExato,grupo),participantes:antigoExato.participantes||Object.keys(antigoExato.divisao||{})} : construirDivisaoParaSalvar(valorBRL, idGasto);
    if (!divisaoObj) return;

    const novoGasto = {
      id: idGasto,
      tipo: 'despesa',
      descricao: desc,
      categoria: categoriaSelecionada || SEM_CATEGORIA,
      data: dataGastoSelecionada || getTodayISO(),
      valor,
      moeda,
      taxaCambio,
      valorBRL: totalUnidades / 100,
      pagador: semPagador ? null : pagador,
      pagadorNaoIdentificado: semPagador,
      ...divisaoObj
    };

    // Salva equivalentes na referência fixa, não na moeda de exibição.
    const fator = fatorMoeda(grupo);
    novoGasto.valorBRL /= fator;
    novoGasto.taxaCambio /= fator;
    for (const n of Object.keys(novoGasto.divisao || {})) novoGasto.divisao[n] /= fator;
    const antesOffline = edicaoDespesaBase?.before ?? (editId ? structuredClone(grupo.gastos.find(g=>g.id===editId)||null) : null);
    const previousVisible = editId ? structuredClone(grupo.gastos.find(g=>g.id===editId)||null) : null;
    if (editId) {
      const idx = grupo.gastos.findIndex(g => g.id === editId);
      if (idx >= 0) {
        const antigo=grupo.gastos[idx];
        const perto=(a,b)=>Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b));
        if (antigo.moeda===novoGasto.moeda && antigo.valor===novoGasto.valor && perto(antigo.taxaCambio,novoGasto.taxaCambio)) {
          novoGasto.valorBRL=antigo.valorBRL; novoGasto.taxaCambio=antigo.taxaCambio;
          for (const n of Object.keys(novoGasto.divisao||{})) if (perto(antigo.divisao?.[n],novoGasto.divisao[n])) novoGasto.divisao[n]=antigo.divisao[n];
        }
        grupo.gastos[idx] = novoGasto;
      }
      else grupo.gastos.push(novoGasto);
    } else {
      grupo.gastos.push(novoGasto);
    }

    try { await registrarOperacaoOffline(grupo,antesOffline,novoGasto,edicaoDespesaBase ?? {}); } catch(e) { grupo.gastos=aplicarOperacao(grupo.gastos,{antes:novoGasto,depois:previousVisible}); avisoV364(t("offlineLocalError")); return; }
    cancelarEdicao();
    setFormGastoVisivel(false);
    renderTudo();
  });


  document.getElementById('btn-abrir-quitar')?.addEventListener('click', () => abrirModalQuitar());
  const cancelarQuitacao = () => { if (!gravandoLocal) fecharModalQuitar(); };
  document.getElementById('btn-fechar-quitar')?.addEventListener('click', cancelarQuitacao);
  document.getElementById('btn-cancelar-quitar')?.addEventListener('click', cancelarQuitacao);
  document.getElementById('modal-quitar').addEventListener('click', event => {
    if (event.target === event.currentTarget) cancelarQuitacao();
  });

  document.getElementById('quitar-moeda')?.addEventListener('change', async (e) => {
    document.getElementById('quitar-taxa-cambio').value='';
    atualizarUIQuitarMoeda();
    if (e.target.value !== moedaBase()) {
      await buscarCotacaoQuitar();
    }
  });

  document.getElementById('btn-quitar-buscar-cotacao')?.addEventListener('click', buscarCotacaoQuitar);
  document.getElementById('quitar-valor')?.addEventListener('input', atualizarUIQuitarMoeda);
  document.getElementById('quitar-taxa-cambio')?.addEventListener('input', atualizarUIQuitarMoeda);

  document.getElementById('form-quitar')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if(gravandoLocal) return;
    const de = document.getElementById('quitar-de')?.value;
    const para = document.getElementById('quitar-para')?.value;
    const moeda = document.getElementById('quitar-moeda')?.value || moedaBase();
    const valor = parseFloat(document.getElementById('quitar-valor')?.value) || 0;
    const obs = document.getElementById('quitar-obs')?.value?.trim() || '';
    const data = document.getElementById('quitar-data').value;
    if (!data) return;

    if (!de || !para || de === para) {
      avisoV364(t('diffPeopleAlert'));
      return;
    }
    if (!(valor > 0)) {
      avisoV364(t('invalidAmountAlert'));
      return;
    }

    const taxaCambio = getTaxaQuitar();
    if (moeda !== moedaBase() && !(taxaCambio > 0)) {
      avisoV364(t('invalidRateAlert'));
      return;
    }

    const valorBRL = valor * taxaCambio;
    const grupo = getGrupoAtivo();

    // Edição substitui o registro original, sem duplicar a transferência.
    const indice = edicaoPagamento?.id ? grupo.gastos.findIndex(g => g.id === edicaoPagamento.id && g.tipo === 'pagamento') : -1;
    if (edicaoPagamento && (edicaoPagamento.grupoId !== grupo.id || (edicaoPagamento.id && indice < 0 && modoVisitante))) {
      fecharModalQuitar();
      return;
    }
    if (moeda !== moedaBase() && !edicaoPagamento) {
      grupo.taxasCambio = grupo.taxasCambio || {};
      grupo.taxasCambio[moeda] = taxaCambio;
    }

    const registro = {
      ...(indice >= 0 ? grupo.gastos[indice] : {}),
      id: edicaoPagamento?.id || gerarId('pgt'),
      tipo: 'pagamento',
      de,
      para,
      valor,
      moeda,
      taxaCambio,
      valorBRL,
      obs,
      data,
      descricao: obs ? t('settlementObsDesc', { obs }) : t('settlementDefaultDesc')
    };
    registro.valorBRL /= fatorMoeda(grupo);
    registro.taxaCambio /= fatorMoeda(grupo);
    const anteriorVisivel = indice>=0 ? structuredClone(grupo.gastos[indice]) : null;
    const antesOffline = edicaoPagamento?.before ?? anteriorVisivel;
    if (indice >= 0) {
      const antigo=grupo.gastos[indice];
      if (antigo.moeda===registro.moeda && antigo.valor===registro.valor && Math.abs(antigo.taxaCambio-registro.taxaCambio)<=1e-10*Math.max(1,Math.abs(antigo.taxaCambio))) {
        registro.valorBRL=antigo.valorBRL; registro.taxaCambio=antigo.taxaCambio;
      }
      grupo.gastos[indice] = registro;
    }
    else grupo.gastos.push(registro);

    try { await registrarOperacaoOffline(grupo,antesOffline,registro,edicaoPagamento ?? {}); } catch(e) { grupo.gastos=aplicarOperacao(grupo.gastos,{antes:registro,depois:anteriorVisivel}); avisoV364(t("offlineLocalError")); return; }
    fecharModalQuitar();
    renderTudo();
  });

  document.getElementById('filtro-categoria')?.addEventListener('change', (e) => {
    filtroCategoriaAtual = e.target.value;
    renderHistorico();
  
  });

  document.getElementById('ocean-detail-report').addEventListener('click', abrirRelatorio);
  document.getElementById('btn-relatorio')?.addEventListener('click', () => {
    setMenu3DotsAberto(false);
    abrirRelatorio();
  });
  document.getElementById('btn-fechar-modal')?.addEventListener('click', () => {
    document.getElementById('modal-relatorio')?.classList.add('hidden');
  });
  document.getElementById('btn-imprimir')?.addEventListener('click', () => window.print());

  const acionarBalancoGlobal = () => {
    setMenu3DotsAberto(false);
    setMenu3DotsHomeAberto(false);
    abrirModalGlobal();
  };
  document.getElementById('btn-balanco-global')?.addEventListener('click', acionarBalancoGlobal);
  document.getElementById('btn-fx-361')?.addEventListener('click',abrirConversor361);
  document.getElementById('btn-balanco-global-home')?.addEventListener('click', acionarBalancoGlobal);

  document.getElementById('modal-global')?.addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.classList.add('hidden'); });
  document.getElementById('btn-fechar-global')?.addEventListener('click', () => {
    document.getElementById('modal-global')?.classList.add('hidden');
  });
  document.getElementById('btn-ok-global')?.addEventListener('click', () => {
    document.getElementById('modal-global')?.classList.add('hidden');
  });

  const copiarWpp = async (btn) => {
    if (!ultimoTextoWhatsApp) return;
    try {
      await navigator.clipboard.writeText(ultimoTextoWhatsApp);
    } catch {}
    if (btn) {
      const prev = btn.textContent;
      textoComIcone(btn, t('copiedBtn'), 'copiedBtn');
      setTimeout(() => { textoComIcone(btn, prev, 'copyWhatsAppBtn'); }, 1600);
    }
  };

  document.getElementById('btn-copiar-texto')?.addEventListener('click', (e) => copiarWpp(e.currentTarget));
  document.getElementById('btn-copiar-global')?.addEventListener('click', (e) => copiarWpp(e.currentTarget));

  // ==================== INSTALAÇÃO DO PWA ====================
  let deferredInstallPrompt = null;
  let instalacaoConfirmada = false;
  let instalacaoEmCurso = false;
  const modoStandalone = window.matchMedia('(display-mode: standalone)');
  const dialogInstalar = document.getElementById('modal-instalar-pwa');

  function isAppStandalone() {
    return modoStandalone.matches || window.navigator.standalone === true;
  }
  function isIOSDevice() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (/Mac/i.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
  }
  function sincronizarBotoesInstalar() {
    const ocultar = isAppStandalone() || instalacaoConfirmada;
    ['btn-instalar-app', 'btn-instalar-app-home', 'btn-instalar-app-gate'].forEach(id => {
      document.getElementById(id)?.classList.toggle('hidden', ocultar);
    });
  }
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstallPrompt = e;
    sincronizarBotoesInstalar();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    instalacaoConfirmada = true;
    sincronizarBotoesInstalar();
  });
  modoStandalone.addEventListener?.('change', sincronizarBotoesInstalar);

  // Instruções localizadas, sem dependências externas.
  function mostrarInstrucoesInstalacao() {
    const tipo = isIOSDevice() ? 'ios' : /android/i.test(navigator.userAgent) ? 'android' : 'desktop';
    const passos = tipo === 'ios' ? ['installIOS1','installIOS2','installIOS3'] :
      tipo === 'android' ? ['installAndroid1','installAndroid2'] : ['installDesktop1','installDesktop2'];
    const icones = tipo === 'ios' ? ['share','plus','check'] : ['menu','plus'];
    const desenhos = {share:'<path d="M12 15V3m-4 4 4-4 4 4M8 10H5v11h14V10h-3"/>',plus:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 7v10M7 12h10"/>',check:'<path d="m5 12 4 4L19 6"/>',menu:'<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'};
    const corpo = document.getElementById('install-steps');
    corpo.replaceChildren();
    passos.forEach((chave,i) => {
      const linha = document.createElement('div'); linha.className = 'install-step';
      const icone = document.createElement('span'); icone.className = 'install-step-icon';
      icone.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${desenhos[icones[i]]}</svg>`;
      const texto = document.createElement('span'); texto.dataset.i18n = chave; texto.textContent = t(chave);
      linha.append(icone,texto); corpo.append(linha);
    });
    if (!dialogInstalar.open) dialogInstalar.showModal();
  }
  async function acionarInstalacaoApp() {
    setMenu3DotsAberto(false);
    setMenu3DotsHomeAberto(false);
    if (isAppStandalone() || instalacaoConfirmada || instalacaoEmCurso) return;
    if (deferredInstallPrompt) {
      const prompt = deferredInstallPrompt;
      deferredInstallPrompt = null;
      instalacaoEmCurso = true;
      try {
        await prompt.prompt();
        const { outcome } = await prompt.userChoice;
        if (outcome === 'accepted') instalacaoConfirmada = true;
      } catch { mostrarInstrucoesInstalacao(); }
      finally { instalacaoEmCurso = false; sincronizarBotoesInstalar(); }
      return;
    }
    mostrarInstrucoesInstalacao();
  }
  ['install-close','install-ok'].forEach(id => document.getElementById(id)?.addEventListener('click', () => dialogInstalar.close()));
  dialogInstalar.addEventListener('click', e => { if (e.target === dialogInstalar) { const r = dialogInstalar.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialogInstalar.close(); } });
  sincronizarBotoesInstalar();
  ['btn-instalar-app','btn-instalar-app-home','btn-instalar-app-gate'].forEach(id => document.getElementById(id)?.addEventListener('click', acionarInstalacaoApp));
  document.getElementById('btn-fechar-escolher-grupo')?.addEventListener('click', fecharModalEscolherGrupoGasto);

  document.getElementById('modal-escolher-grupo-gasto')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-escolher-grupo-gasto') {
      fecharModalEscolherGrupoGasto();
    }
  });

  document.getElementById('btn-escolher-novo-grupo-gasto')?.addEventListener('click', async () => {
    fecharModalEscolherGrupoGasto();
    const grupoCriado = await criarNovoGrupo();
    if (grupoCriado) {
      abrirTelaDetalheGrupo(grupoCriado.id);
      abrirFormularioDeNovoGasto();
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-novo-gasto-home')?.addEventListener('click', aoClicarNovoGastoNaHome);
});


// ===== 23. CONFIGURAÇÕES — perfil e preferências privadas =====
let contaPrefs = {};
let contaFotoRascunho = null;
let contaSessao = 0;
let contaPainel = 0;
let contaOcupada = false;
let contaSomenteSaida = false;
const contaEl = id => document.getElementById(id);
function contaAplicarPerfil(data = {}, persistir = true) {
  contaPrefs = data.accountPreferences || {};
  if (persistir && currentUser) contaSalvarPerfilLocal();
  const idioma = idiomaDoCaminho() || (idiomaValido(idiomaSalvo()) ? idiomaSalvo() : contaPrefs.language);
  if (idiomaValido(idioma) && idioma !== currentLang) {
    currentLang = idioma;
    aplicarIdiomaNaInterface();
  }
  contaAplicarTema();
  contaAtualizarAvatar();
}
function contaSalvarPerfilLocal() {
  if (!currentUser) return;
  salvarCache(['perfil', currentUser.uid], {accountPreferences: contaPrefs}).catch(e=>console.warn('Cache do perfil:',e));
}
// Tema global, com preferência local para a abertura offline.
function contaAplicarTema() {
  const tema = contaPrefs.theme || localStorage.getItem('splitrao-theme') || 'light';
  const escuro = tema === 'dark' || (tema === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = escuro ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = escuro ? '#101f2c' : '#123B56';
}
function contaAtualizarAvatar() {
  const avatar = contaEl('user-avatar');
  const foto = imagemSegura(contaPrefs.photo ?? currentUser?.photoURL);
  avatar.referrerPolicy = 'no-referrer';
  avatar.onerror = () => { avatar.removeAttribute('src'); avatar.classList.add('hidden'); };
  if (foto) avatar.src = foto; else avatar.removeAttribute('src');
  avatar.classList.toggle('hidden', !foto);
}
function contaRenderFoto() {
  const foto = imagemSegura(contaFotoRascunho ?? currentUser?.photoURL);
  const img = contaEl('conta-foto-img');
  img.referrerPolicy = 'no-referrer';
  if (foto) img.src = foto; else img.removeAttribute('src');
  img.classList.toggle('hidden', !foto);
  const iniciais = contaEl('conta-iniciais');
  iniciais.textContent = contaEl('conta-nome').value.trim().split(/\s+/).slice(0,2).map(n=>n[0] || '').join('').toUpperCase() || '?';
  iniciais.classList.toggle('hidden', !!foto);
  contaEl('conta-remover-foto').classList.toggle('hidden', !foto);
  img.onerror = () => {
    img.removeAttribute('src');
    img.classList.add('hidden');
    iniciais.classList.remove('hidden');
  };
}
function contaFechar() {
  if (contaSomenteSaida) {
    contaEl('modal-conta').classList.add('hidden');
    return;
  }
  if (contaOcupada || pixContaOcupada) return;
  for(const id of ['pix-key','pix-name','pix-city']) contaEl(id).value='';
  contaEl('pix-consent').checked=false;
  contaEl('learning-confirm').classList.add('hidden');
  pixSnapshot384=null;
  contaPainel++;
  contaEl('modal-conta').classList.add('hidden');
  contaEl('conta-foto-input').value = '';
}
async function contaAbrir() {
  if (!modoVisitante && !currentUser) return;
  if (contaOcupada || pixContaOcupada) return;
  contaSomenteSaida = !modoVisitante && !navigator.onLine;
  contaEl('modal-conta').classList.toggle('ocean-account-offline', contaSomenteSaida);
  for (const tab of document.querySelectorAll('[data-conta-tab]')) {
    tab.disabled = contaSomenteSaida && tab.dataset.contaTab !== 'perfil';
  }
  for (const id of ['conta-senha-abrir','conta-reset','conta-excluir-abrir']) contaEl(id).disabled = contaSomenteSaida;
  if (contaSomenteSaida) {
    setMenu3DotsHomeAberto(false);
    contaAbaV363('perfil');
    contaEl('conta-status').textContent = '';
    abrirPaginaOcean('modal-conta');
    return;
  }
  if(modoVisitante){
    setMenu3DotsHomeAberto(false); contaAbaV363('perfil'); abrirPaginaOcean('modal-conta');
    contaEl('conta-nome').defaultValue=contaEl('conta-nome').value=currentUserName; contaEl('conta-idioma').value=currentLang; preencherMoedas(contaEl('conta-moeda')); contaEl('conta-moeda').value=contaPrefs.currency||'BRL'; contaEl('conta-tema').value=contaPrefs.theme||'light'; contaEl('conta-auto-arquivo').checked=contaPrefs.archiveAuto===true; contaEl('conta-auto-dias').value=String(periodoArquivo(contaPrefs)); atualizarCamposArquivo(); atualizarAprendizadoV34(); contaEl('conta-status').textContent=''; contaEl('conta-salvar').disabled=false; return;
  }
  if (!currentUser || contaOcupada) return;
  setMenu3DotsHomeAberto(false);
  const uid = currentUser.uid, sessao = contaSessao, painel = ++contaPainel;
  const vigente = () => sessao === contaSessao && painel === contaPainel && currentUser?.uid === uid;
  const status = contaEl('conta-status');
  contaAbaV363('perfil');
  abrirPaginaOcean('modal-conta');
  contaEl('conta-salvar').disabled = true;
  contaEl('conta-foto-btn').disabled = true;
  contaEl('conta-remover-foto').disabled = true;
  status.textContent = t('accountLoading');
  try {
    const snap = await getDoc(getUserProfileRef(uid));
    if (!vigente()) return;
    if (!snap.exists()) throw new Error('profile missing');
    const data = snap.data();
    contaPrefs = data.accountPreferences || {};
    await receberAprendizadoV34(data);
    if (!vigente()) return;
    atualizarAprendizadoV34();
    contaEl('conta-nome').defaultValue = contaEl('conta-nome').value = data.displayName || getNomeUsuarioEfetivo();
    contaEl('conta-email').value = currentUser.email || '';
    contaEl('conta-idioma').value = currentLang;
    preencherMoedas(contaEl('conta-moeda'));
    contaEl('conta-moeda').value = MOEDAS[contaPrefs.currency] ? contaPrefs.currency : 'BRL';
    contaEl('conta-tema').value = contaPrefs.theme || 'light';
    contaEl("conta-auto-arquivo").checked = contaPrefs.archiveAuto === true;
    contaEl("conta-auto-dias").value = String(periodoArquivo(contaPrefs));
    atualizarCamposArquivo();
    contaFotoRascunho = contaPrefs.photo ?? null;
    const dataCriacao = new Date(currentUser.metadata.creationTime);
    contaEl('conta-data').textContent = Number.isFinite(+dataCriacao) ? t('accountSince',{date:dataCriacao.toLocaleDateString(currentLang,{month:'long',year:'numeric'})}) : '';
    contaRenderFoto(); contaAplicarTema();
    status.textContent = '';
    contaEl('conta-foto-btn').disabled = false;
    contaEl('conta-remover-foto').disabled = false;
    contaEl('conta-salvar').disabled = false;
    void carregarPixV362(uid,sessao);
  } catch(e) { if (vigente()) status.textContent = t('accountError'); }
}
// ===== 24. CATEGORIZAÇÃO PERSONALIZADA =====
function atualizarAprendizadoV34(){
  const a=aprendizadoV34;
  contaEl('learning-enabled').checked=a?.dados.ativo!==false;
  contaEl('learning-count').textContent=String(a?.dados.itens.length||0);
}
async function receberAprendizadoV34(data){
  try {await aprendizadoV34?.receber(data.categoryLearning);atualizarAprendizadoV34();} catch(e){console.warn('Aprendizado:',e);}
}
async function sincronizarAprendizadoV34(){
  const a=aprendizadoV34,uid=currentUser?.uid;
  if(modoVisitante||!a||a.uid!==uid||!navigator.onLine||!servidorConfirmado)return;
  try {await a.sincronizar(dados=>runTransaction(db,async tx=>{
    if(currentUser?.uid!==uid)throw new Error('Sessão alterada');
    const ref=getUserProfileRef(uid),snap=await tx.get(ref);
    if(!snap.exists())throw new Error('Perfil ausente');
    const remoto=snap.data().categoryLearning||{};
    if(Date.now()-(remoto.ultimo||0)<86400000)return null;
    const resultado={...mesclarAprendizado(remoto,dados),ultimo:Date.now()};
    tx.update(ref,{categoryLearning:resultado});return resultado;
  }));}catch(e){console.warn('Sincronização de categorias:',e);}
}
// ===== 36.3. Configurações: abas locais e apresentação Pix =====
function contaAbaV363(aba) {
  for (const b of document.querySelectorAll('[data-conta-tab]')) {
    const ativo=b.dataset.contaTab===aba;
    b.setAttribute('aria-selected',String(ativo));
    contaEl('conta-panel-'+b.dataset.contaTab).classList.toggle('hidden',!ativo);
  }
  const especial=contaSomenteSaida || ['pix','privacy'].includes(aba);
  contaEl('conta-salvar').classList.toggle('hidden',especial);
  contaEl('modal-conta').classList.toggle('ocean-account-own-save', ['pix','privacy'].includes(aba));
  contaEl('conta-cancelar').dataset.i18n=especial?'ivOK384':'cancelBtn';
  contaEl('conta-cancelar').textContent=t(contaEl('conta-cancelar').dataset.i18n);
  if(aba==='privacy' && !modoVisitante) void convites383.privacy(contaEl('conta-panel-privacy'));
  contaEl('modal-conta').querySelector('.modal-box').scrollTop=0;
}
function mascaraPixV363() {
  const el=contaEl('pix-key'), tipo=contaEl('pix-type').value;
  el.inputMode=['cpf','cnpj','telefone'].includes(tipo)?'tel':tipo==='email'?'email':'text';
  let v=el.value;
  if(tipo==='cpf') v=v.replace(/\D/g,'').slice(0,11).replace(/^(\d{3})(\d)/,'$1.$2').replace(/^(\d{3}\.\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d{1,2})$/,'$1-$2');
  if(tipo==='cnpj') v=v.replace(/\D/g,'').slice(0,14).replace(/^(\d{2})(\d)/,'$1.$2').replace(/^(\d{2}\.\d{3})(\d)/,'$1.$2').replace(/(\.\d{3})(\d)/,'$1/$2').replace(/(\/\d{4})(\d)/,'$1-$2');
  if(tipo==='telefone') {let n=v.replace(/\D/g,'');if(n.startsWith('55'))n=n.slice(2);n=n.slice(0,11);v='+55'+(n?' ('+n.slice(0,2)+(n.length>=2?')':''):'')+(n.length>2?' '+n.slice(2,n.length>10?7:6):'')+(n.length>(n.length>10?7:6)?'-'+n.slice(n.length>10?7:6):'');}
  if(el.value!==v)el.value=v;
}
function pixSucessoV363(){
  const dialog=contaEl('pix-success-dialog');
  if(!dialog.open)dialog.showModal();
}
function initMinhaConta() {
  for(const b of document.querySelectorAll('[data-conta-tab]')) b.onclick=()=>contaAbaV363(b.dataset.contaTab);
  contaEl('pix-type').onchange=()=>{contaEl('pix-key').value='';mascaraPixV363();};
  contaEl('pix-key').oninput=mascaraPixV363;
  contaEl('pix-success-ok').onclick=()=>contaEl('pix-success-dialog').close();
  contaEl('pix-success-dialog').addEventListener('cancel',e=>e.preventDefault());

  contaEl('pix-save').onclick = () => salvarPixV362(false);
  contaEl('pix-remove').onclick = () => salvarPixV362(true);
  contaEl('learning-enabled').onchange=async e=>{try{await aprendizadoV34?.ativar(e.target.checked);void sincronizarAprendizadoV34();}catch(err){contaEl('conta-status').textContent=t('learningError');}};
  contaEl('learning-clear').onclick=()=>{contaEl('learning-confirm').classList.remove('hidden');};
  contaEl('learning-cancel').onclick=()=>contaEl('learning-confirm').classList.add('hidden');
  contaEl('learning-confirm-btn').onclick=async()=>{try{await aprendizadoV34?.limpar();atualizarAprendizadoV34();contaEl('learning-confirm').classList.add('hidden');void sincronizarAprendizadoV34();}catch(err){contaEl('conta-status').textContent=t('learningError');}};

  for (const id of ['btn-minha-conta', 'ocean-profile-shortcut']) contaEl(id).addEventListener('click', contaAbrir);
  for (const id of ['conta-fechar','conta-cancelar']) contaEl(id).onclick = async()=>{
    if(contaSomenteSaida){contaFechar();return;}
    if(contaOcupada||pixContaOcupada)return;
    const aba=document.querySelector('[data-conta-tab][aria-selected="true"]')?.dataset.contaTab;
    if(aba==='privacy'&&convites383.privacidadeOcupada())return;
    const sujo=contaEl('modal-conta').dataset.edicao || (aba==='privacy'?convites383.privacidadeSuja():aba==='pix'&&pixSnapshot384!==null&&pixSnapshot384!==pixCampos384());
    if(sujo&&!await janelaV364(t('ivDiscard384'),{confirmar:true,acao:'OK'})){aposVoltarOcean=null;destinoVoltarOcean=null;return;}
    contaFechar();
  };
  contaEl('modal-conta').onclick = e => { if(e.target === contaEl('modal-conta')) contaFechar(); };
  contaEl('conta-foto-btn').onclick = () => { if (!contaOcupada) contaEl('conta-foto-input').click(); };
  contaEl('conta-nome').oninput = contaRenderFoto;
  // Salva apenas a foto, sem aplicar os outros campos em edição.
  const salvarFotoConta = async (file = null) => {
    if (!currentUser || contaOcupada || contaEl('conta-salvar').disabled) return;
    const uid = currentUser.uid, sessao = contaSessao;
    const status = contaEl('conta-status');
    const mesmaSessao = () => currentUser?.uid === uid && contaSessao === sessao;
    contaOcupada = true;
    for (const id of ['conta-salvar','conta-foto-btn','conta-remover-foto']) contaEl(id).disabled = true;
    status.textContent = t('accountPhotoSaving');
    try {
      const foto = file ? await comprimirImagemArquivo(file,256,.72) : '';
      if (foto.length > 120000) throw new Error('photo too large');
      if (!mesmaSessao()) return;
      await setDoc(getUserProfileRef(uid), {accountPreferences:{photo:foto}}, {merge:true});
      if (!mesmaSessao()) return;
      contaFotoRascunho = foto;
      contaPrefs = {...contaPrefs, photo:foto};
      contaSalvarPerfilLocal();
      contaRenderFoto(); contaAtualizarAvatar();
      status.textContent = t('accountPhotoSaved');
      void convites383.refreshProfile().catch(console.warn);
    } catch (err) {
      if (mesmaSessao()) status.textContent = t('accountPhotoSaveError');
    } finally {
      contaOcupada = false;
      if (mesmaSessao()) for (const id of ['conta-salvar','conta-foto-btn','conta-remover-foto']) contaEl(id).disabled = false;
    }
  };
  contaEl('conta-remover-foto').onclick = () => salvarFotoConta();
  contaEl('conta-foto-input').onchange = e => {
    const file = e.target.files[0]; e.target.value = '';
    if (file) salvarFotoConta(file);
  };
  contaEl('conta-form').onsubmit = async e => {
    e.preventDefault();
    const campoNome = contaEl('conta-nome');
    if (!nomeDentroDoLimite(campoNome.value.trim(), campoNome.defaultValue)) {
      contaEl('conta-status').textContent = t('nameLimit20');
      return;
    }
    if(modoVisitante){
      if(contaOcupada||gravandoLocal)return;
      const nome=contaEl('conta-nome').value.trim();if(!nome)return;
      const copia=structuredClone(state), anterior=currentUserName;
      for(const g of Object.values(copia.grupos)){if(g.meuParticipante===anterior && !g.guestNomePersonalizado381){if(g.pessoas.some(p=>p!==anterior&&normalizarTexto(p)===normalizarTexto(nome))){contaEl('conta-status').textContent=t('personExistsAlert');return;}renomearNomeEmGrupo(g,anterior,nome);}}
      const prefs={...contaPrefs,language:contaEl('conta-idioma').value,currency:contaEl('conta-moeda').value,theme:contaEl('conta-tema').value,archiveAuto:contaEl('conta-auto-arquivo').checked,archiveDays:Number(contaEl('conta-auto-dias').value)};
      contaOcupada=true;try{await salvarVisitante(copia,nome,prefs);state=copia;currentUserName=nome;salvarIdiomaDasConfiguracoes(prefs.language);contaAplicarPerfil({accountPreferences:prefs},false);renderAuthUI();renderTudo();}catch(e){contaEl('conta-status').textContent=t('offlineLocalError');return;}finally{contaOcupada=false;}contaFechar();void verificarArquivosAutomaticos();return;
    }
    if (!currentUser || contaOcupada || contaEl('conta-salvar').disabled) return;
    const user = currentUser, nome = contaEl('conta-nome').value.trim(); if(!nome) return;
    const renomear = getGruposOrdenados().filter(g => g.nomesPadrao?.[user.uid] === true && g.vinculos?.[user.uid] !== nome);
    if (renomear.some(grupo => !exigirFilaResolvida(grupo.id))) return;
    const prefs = {language:contaEl('conta-idioma').value,currency:contaEl('conta-moeda').value,theme:contaEl('conta-tema').value,archiveAuto:contaEl("conta-auto-arquivo").checked,archiveDays:Number(contaEl("conta-auto-dias").value)};
    contaOcupada = true; contaEl('conta-salvar').disabled = true;
    try {
      // Atualiza exclusivamente campos do perfil; nunca escreve groupIds ou groups.
      if (nome !== campoNome.defaultValue) await groupCommand('updateProfileName', {name:nome});
      if(currentUser?.uid !== user.uid) return;
      await setDoc(getUserProfileRef(user.uid), {accountPreferences:prefs}, {merge:true});
      if(currentUser?.uid !== user.uid) return;
      salvarIdiomaDasConfiguracoes(prefs.language);
      salvarNomeUsuarioLocal(nome);
      try { await updateProfile(user,{displayName:nome}); } catch(err) { console.warn('Nome Auth:',err); }
      renderAuthUI(); contaAplicarPerfil({accountPreferences:{...contaPrefs,...prefs}});
      // Consulta os vínculos no servidor; nomes antigos sem marcação não são alterados.
      let falhas = 0;
      if (renomear.length) {
        for (const grupo of renomear) {
          if (currentUser?.uid !== user.uid) break;
          try {
            const atualizado = await renomearMeuNomeV26(grupo.id, nome, true, true);
            if (atualizado) {
              cloudGroupsCache[grupo.id] = atualizado;
              state.grupos[grupo.id] = sobreporFila(atualizado, filaOffline);
            }
          } catch (err) { falhas++; console.warn('Sincronização de nome:', grupo.id, err); }
        }
        renderTudo();
      }
      void convites383.refreshProfile().catch(console.warn);
      arquivoUltimaVerificacao=0; void verificarArquivosAutomaticos();
      if (falhas) {
        contaEl('conta-status').textContent = t('accountNameSyncError');
        return;
      }
      contaOcupada = false;
      contaFechar();
    } catch(err) { contaEl('conta-status').textContent = t('accountError'); }
    finally { contaOcupada = false; contaEl('conta-salvar').disabled = false; }
  };
  contaEl('conta-sair').onclick = sairDaConta;
  contaEl('conta-reset').onclick = async () => {
    try { if(!currentUser?.email) throw new Error('email'); await solicitarRedefinicaoSenha(currentUser.email); contaEl('conta-status').textContent = t('authResetSentMsg'); }
    catch(e) { contaEl('conta-status').textContent = traduzirErroAuth(e); }
  };
  const senhaForm = contaEl('conta-senha-form');
  for (const id of ['conta-senha-nova','conta-senha-repetir']) contaEl(id).addEventListener('input', atualizarRequisitosConta);
  const fecharSenha = () => { if(contaOcupada) return; senhaForm.reset(); atualizarRequisitosConta(); contaEl('modal-conta-senha').classList.add('hidden'); };
  contaEl('conta-senha-abrir').onclick = () => {
    if(contaOcupada) return;
    if(!currentUser?.providerData.some(p=>p.providerId==='password')) { contaEl('conta-status').textContent=t('accountGooglePassword'); return; }
    senhaForm.reset(); atualizarRequisitosConta(); contaEl('conta-senha-status').textContent=''; contaEl('modal-conta-senha').classList.remove('hidden');
  };
  for(const id of ['conta-senha-fechar','conta-senha-cancelar']) contaEl(id).onclick=fecharSenha;
  contaEl('modal-conta-senha').onclick=e=>{if(e.target===contaEl('modal-conta-senha')) fecharSenha();};
  senhaForm.onsubmit=async e=>{
    e.preventDefault(); if(contaOcupada || !currentUser) return;
    const user=currentUser, nova=contaEl('conta-senha-nova').value, status=contaEl('conta-senha-status');
    if(!senhaNovaValida(nova)){status.textContent=t('passwordPolicyError');return;}
    if(nova!==contaEl('conta-senha-repetir').value){status.textContent=t('accountMismatch');return;}
    contaOcupada=true; contaEl('conta-senha-salvar').disabled=true;
    try { await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,contaEl('conta-senha-atual').value)); await updatePassword(user,nova); contaOcupada=false; fecharSenha(); contaEl('conta-status').textContent=t('accountPasswordSaved'); }
    catch(err){status.textContent=traduzirErroAuth(err);}
    finally{contaOcupada=false;contaEl('conta-senha-salvar').disabled=false;}
  };
  // 24. Exclusão da conta: desvincula sem excluir documentos de grupos.
  const excluirForm = contaEl('conta-excluir-form');
  const excluirModal = contaEl('modal-conta-excluir');
  const fecharExcluir = () => { if (!contaOcupada) { excluirForm.reset(); excluirModal.classList.add('hidden'); } };
  contaEl('conta-excluir-abrir').onclick = () => {
    if (!currentUser || contaOcupada) return;
    excluirForm.reset();
    const senha = currentUser.providerData.some(p => p.providerId === 'password');
    contaEl('conta-excluir-senha-box').classList.toggle('hidden', !senha);
    contaEl('conta-excluir-senha').required = senha;
    contaEl('conta-excluir-google').classList.toggle('hidden', senha);
    contaEl('conta-excluir-instrucao').textContent = t('accountDeleteType', {word:t('accountDeleteWord')});
    contaEl('conta-excluir-status').textContent = '';
    excluirModal.classList.remove('hidden');
  };
  for (const id of ['conta-excluir-fechar','conta-excluir-cancelar']) contaEl(id).onclick = fecharExcluir;
  excluirModal.onclick = e => { if (e.target === excluirModal) fecharExcluir(); };
  excluirForm.onsubmit = async e => {
    e.preventDefault();
    if (!currentUser || contaOcupada || isSavingCloud) return;
    const user = currentUser, uid = user.uid, status = contaEl('conta-excluir-status');
    if (contaEl('conta-excluir-palavra').value.trim() !== t('accountDeleteWord')) { status.textContent = t('accountDeleteType',{word:t('accountDeleteWord')}); return; }
    if (!navigator.onLine) { status.textContent = t('accountDeleteOffline3911'); return; }
    const pendentes = await lerFila(uid).catch(() => null);
    if (!pendentes || pendentes.length) { status.textContent = t('accountDeleteQueue3911'); return; }
    if (auth.currentUser?.uid !== uid || contaOcupada) return;
    contaOcupada = true;
    contaEl('conta-excluir-confirmar').disabled = true;
    status.textContent = t('accountDeleting');
    let paused = false;
    try {
      if (user.providerData.some(p => p.providerId === 'password')) {
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, contaEl('conta-excluir-senha').value));
      } else if (user.providerData.some(p => p.providerId === 'google.com')) {
        await reauthenticateWithPopup(user, googleProvider);
      } else throw new Error('Unsupported provider');
      contaEl('conta-excluir-senha').value = '';
      if (auth.currentUser?.uid !== uid) throw new Error('Session changed');
      unsubscribeUserDoc?.(); unsubscribeUserDoc = null;
      unsubscribeGroupDoc?.(); unsubscribeGroupDoc = null;
      paused = true;
      const { completed } = await groupCommand('deleteAccount', { confirmed: true }, true);
      if (!completed) { status.textContent = t('accountDeletePartial'); return; }
      await concluirExclusaoLocal(uid);
    } catch (err) {
      const deletion = paused && await groupCommand('accountDeletionStatus').catch(() => null);
      if (deletion?.completed && auth.currentUser?.uid === uid) {
        await concluirExclusaoLocal(uid);
        return;
      }
      status.textContent = deletion?.pending || (paused && !deletion) ? t('accountDeletePartial')
        : err?.code?.startsWith('auth/') ? traduzirErroAuth(err) : t('accountDeleteError');
      if (paused && deletion && !deletion.pending && auth.currentUser?.uid === uid) {
        assinarPerfilUsuario(uid);
        if (state.grupoAtivoId) assinarGrupoAtivo(state.grupoAtivoId);
      }
    } finally {
      contaEl('conta-excluir-senha').value = '';
      contaOcupada = false;
      contaEl('conta-excluir-confirmar').disabled = false;
    }
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(contaEl('pix-success-dialog').open)return;if(!excluirModal.classList.contains('hidden')) fecharExcluir();else if(!contaEl('modal-conta-senha').classList.contains('hidden')) fecharSenha();else if(paginaAtualOcean()==='modal-conta') contaEl('conta-fechar').click();}});
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',contaAplicarTema);
}

// ===== 24. ARQUIVAMENTO INDIVIDUAL =====
let arquivoExpandido=false, arquivoOcupado=false, arquivoVerificando=false, arquivoUltimaVerificacao=0, arquivoUidVerificacao=null;
const fontesArquivo = new Map();
const intervaloArquivoRemoto = 30 * 60_000;
const arqEl=id=>document.getElementById(id);
function periodoArquivo(prefs) { return [30,60,90,180,365].includes(Number(prefs.archiveDays))?Number(prefs.archiveDays):90; }
function grupoArquivado(id) { return ['manual','auto'].includes(contaPrefs.archivedGroups?.[id]?.mode); }
function atualizarCamposArquivo() { arqEl('conta-auto-periodo').classList.toggle('hidden',!arqEl('conta-auto-arquivo').checked); }
function renderArquivados() {
  const grupos=getGruposOrdenados().filter(g=>grupoArquivado(g.id));
  const texto=t('archiveList')+' ('+grupos.length+')';
  arqEl('arquivados-texto').textContent=arqEl('arquivados-menu-texto').textContent=texto;
  arqEl('arquivados-home').classList.toggle('hidden',!grupos.length);
  if(!grupos.length) arquivoExpandido=false;
  arqEl('arquivados-toggle').setAttribute('aria-expanded',String(arquivoExpandido));
  arqEl('arquivados-painel').inert=!arquivoExpandido;
  arqEl('arquivados-painel').classList.toggle('expandido',arquivoExpandido);
  arqEl('arquivar-grupo-texto').textContent=t(grupoArquivado(state.grupoAtivoId)?'archiveRestore':'archiveAction');
  for(const [id,modal] of [['lista-arquivados',false],['arquivados-modal-lista',true]]) {
    const lista=arqEl(id); lista.replaceChildren();
    if(modal && !grupos.length) lista.textContent=t('archiveEmpty');
    for(const g of grupos) {
      const linha=document.createElement('div'); linha.className='arquivo-linha';
      const item=document.createElement('button'); item.type='button'; item.className='group-list-item arquivo-card';
      const foto=imagemSegura(g.image||g.photo); const saldo=getTextoSaldoUsuarioNoGrupo(g);
      item.innerHTML=`<span class="group-list-thumb">${foto?`<img referrerpolicy="no-referrer" src="${escapeHTML(foto)}" alt="">`:`<span class="group-list-thumb-fallback">${icone("users",16)}</span>`}</span><span class="group-list-info"><span class="group-list-name">${escapeHTML(g.nome)}</span><span class="group-list-balance ${saldo.classe}">${escapeHTML(saldo.texto)}</span>${htmlOrcamento(g,true)}</span><span class="group-list-chevron">›</span>`;
      const miniatura=item.querySelector('.group-list-thumb img');
      miniatura?.addEventListener('error',()=>substituirMiniatura(miniatura),{once:true});
      const abrir = () => void trocarGrupoAtivo(g.id, { abrirDetalhe: true });
      item.onclick = () => {
        if (!modal) { abrir(); return; }
        aposVoltarOcean = abrir;
        concluirPaginaOcean('modal-arquivados');
      };
      if (!modal) anexarGestoArquivo(item, g.id, true);
      linha.append(item);
      if(modal) { const b=document.createElement('button'); b.type='button'; b.className='btn-secondary'; b.textContent=t('archiveRestore'); b.onclick=()=>confirmarArquivo(g.id); linha.append(b); }
      lista.append(linha);
    }
  }
}
function confirmarArquivo(id) {
  if((!currentUser&&!modoVisitante)||arquivoOcupado||!exigirOnline()||!state.grupos[id]) return;
  const restaurar=grupoArquivado(id), g=state.grupos[id];
  const modal=arqEl('modal-arquivar');
  arqEl('arquivar-titulo').textContent=t(restaurar?'archiveRestore':'archiveAction');
  arqEl('arquivar-mensagem').textContent=t(restaurar?'archiveRestoreConfirm':'archiveConfirm',{name:g.nome});
  const saldo=calcularBalancoGrupo(g).stats[getMeParticipantName(g)]?.saldo||0;
  arqEl('arquivar-aviso').textContent=!restaurar&&Math.abs(saldo)>0?t('archiveDebt',{value:formatMoney(Math.abs(saldo),moedaBase(g))}):'';
  const b=arqEl('arquivar-confirmar'); b.textContent=t(restaurar?'archiveRestore':'archiveAction');
  b.onclick=async()=>{
    if(arquivoOcupado||!exigirOnline()) return;
    arquivoOcupado=true; b.disabled=true;
    if(modoVisitante){try{const prefs={...contaPrefs,archivedGroups:{...contaPrefs.archivedGroups,[id]:{mode:restaurar?'active':'manual',at:Date.now()}}};await salvarVisitante(state,currentUserName,prefs);contaPrefs=prefs;modal.classList.add('hidden');if(!restaurar&&telaAtiva==='detalhe')abrirTelaListaGrupos();renderSeletorGrupos();}catch(e){avisoV364(t('archiveError'));}finally{arquivoOcupado=false;b.disabled=false;}return;}
    const uid=currentUser.uid;
    try {
      const prefs=await runTransaction(db,async tx=>{
        const ref=getUserProfileRef(uid), snap=await tx.get(ref); const gs=await tx.get(getGroupDocRef(id));
        if(!snap.exists()||!gs.exists()||!membrosReais(gs.data())[uid]||!(snap.data().groupIds||[]).includes(id)) throw new Error('Group unavailable');
        const p=snap.data().accountPreferences||{}, atual=p.archivedGroups?.[id];
        if(restaurar!==['manual','auto'].includes(atual?.mode)) return p;
        const entry={mode:restaurar?'active':'manual',at:Date.now()};
        tx.update(ref,new FieldPath('accountPreferences','archivedGroups',id),entry);
        return {...p,archivedGroups:{...p.archivedGroups,[id]:entry}};
      });
      if(currentUser?.uid!==uid) return;
      contaAplicarPerfil({accountPreferences:prefs}); modal.classList.add('hidden');
      if(!restaurar&&telaAtiva==='detalhe'&&state.grupoAtivoId===id) abrirTelaListaGrupos();
      renderSeletorGrupos();
    } catch(e) { console.warn('Arquivamento:',e); avisoV364(t('archiveError')); }
    finally {arquivoOcupado=false;b.disabled=false;}
  };
  modal.classList.remove('hidden');
}
// Impressão compacta das movimentações: detecta edições e exclusões, não apenas novas datas.
function assinaturaArquivo(raw) {
  const texto=assinaturaMonetaria([raw.gastos||[],raw.pagamentos||[],raw.quitacoes||[],raw.acertos||[]]);
  let a=2166136261,b=5381; for(let i=0;i<texto.length;i++){a=Math.imul(a^texto.charCodeAt(i),16777619);b=Math.imul(b,33)^texto.charCodeAt(i);}
  return (a>>>0).toString(16)+':'+(b>>>0).toString(16)+':'+texto.length;
}
function registrarFonteArquivo(id, raw) {
  fontesArquivo.set(id, { signature: assinaturaArquivo(raw), verificadoEm: Date.now() });
}

function decidirArquivo(raw,prefs,id,agora,signature) {
  const atual=prefs.archivedGroups?.[id];
  if(atual?.mode==='manual') return null;
  if(atual?.mode==='auto') return atual.signature!==(signature ?? assinaturaArquivo(raw))?{mode:'active',at:agora}:null;
  if(prefs.archiveAuto!==true) return null;
  const ultima=Number(raw.updatedAt); // Sem data confiável, não arquiva automaticamente.
  if(!Number.isFinite(ultima)||ultima<=0||agora-Math.max(ultima,Number(atual?.at)||0)<periodoArquivo(prefs)*86400000) return null;
  const grupo=normalizarEstruturaGrupo(id,raw);
  if(!grupo.pessoas.length||!Object.values(calcularBalancoGrupo(grupo).stats).every(v=>v.saldo===0)) return null;
  return {mode:'auto',at:agora,signature:signature ?? assinaturaArquivo(raw)};
}
async function verificarArquivosAutomaticos(apenasId=null) {
  if(modoVisitante){if(arquivoVerificando||arquivoOcupado||gravandoLocal)return;arquivoVerificando=true;try{const prefs=structuredClone(contaPrefs);prefs.archivedGroups||={};let mudou=false;for(const id of apenasId?[apenasId]:Object.keys(state.grupos)){const g=state.grupos[id];if(!g)continue;const entry=decidirArquivo(g,prefs,id,Date.now());if(entry){prefs.archivedGroups[id]=entry;mudou=true;}}if(mudou){await salvarVisitante(state,currentUserName,prefs);contaPrefs=prefs;renderSeletorGrupos();}}catch(e){console.warn(e);}finally{arquivoVerificando=false;}return;}

  if(!currentUser||!navigator.onLine||!cachePronto||filaOffline.length||sincronizandoOffline||gravandoLocal||arquivoOcupado||arquivoVerificando) return;
  if(contaPrefs.archiveAuto!==true&&!Object.values(contaPrefs.archivedGroups||{}).some(e=>e?.mode==='auto')) return;
  const uid=currentUser.uid;
  if(!apenasId&&arquivoUidVerificacao===uid&&Date.now()-arquivoUltimaVerificacao<60000) return;
  if(apenasId&&contaPrefs.archivedGroups?.[apenasId]?.mode!=='auto') return;
  arquivoVerificando=true;
  if(!apenasId){arquivoUidVerificacao=uid;arquivoUltimaVerificacao=Date.now();}
  const sessao = contaSessao;
  const vigente = () => currentUser?.uid === uid && auth.currentUser === currentUser && contaSessao === sessao &&
    !saidaEmCurso && !filaOffline.length && !sincronizandoOffline && !gravandoLocal && navigator.onLine;
  try {
    for(const id of apenasId?[apenasId]:Object.keys(state.grupos)) {
      if(!vigente()) break;
      const modo = contaPrefs.archivedGroups?.[id]?.mode;
      const agora = Date.now();
      const fonte = fontesArquivo.get(id);
      let grupo = cloudGroupsCache[id] || state.grupos[id];
      if(!grupo || modo==='manual') continue;
      const antigo = Number(grupo.updatedAt) > 0 &&
        agora-Math.max(Number(grupo.updatedAt),Number(contaPrefs.archivedGroups?.[id]?.at)||0)>=periodoArquivo(contaPrefs)*86400000;
      const candidato = modo==='auto' || (contaPrefs.archiveAuto===true && antigo);
      if(candidato && !apenasId && agora-(fonte?.verificadoEm ?? 0)>=intervaloArquivoRemoto) {
        // Grupos recentes ficam no cache. Grupos antigos ou arquivados sem snapshot fresco são reconciliados.
        fontesArquivo.set(id, { ...fonte, verificadoEm: agora });
        try {
          const snap = await getDocFromServer(getGroupDocRef(id));
          if(!vigente()) break;
          if(!snap.exists()) continue;
          grupo = snap.data();
          registrarFonteArquivo(id, grupo);
          cloudGroupsCache[id] = normalizarEstruturaGrupo(id, grupo);
        } catch { continue; }
      }
      const signature = fontesArquivo.get(id)?.signature;
      if((modo==='auto' && !signature) || !decidirArquivo(grupo,contaPrefs,id,agora,signature)) continue;
      const resultado=await runTransaction(db,async tx=>{
        const ref=getUserProfileRef(uid), ps=await tx.get(ref), gs=await tx.get(getGroupDocRef(id));
        if(!ps.exists()||!gs.exists()||!membrosReais(gs.data())[uid]||!(ps.data().groupIds||[]).includes(id)||!vigente()) return null;
        const raw=gs.data(), p=ps.data().accountPreferences||{}, entry=decidirArquivo(raw,p,id,Date.now());
        if(!entry) return {raw};
        tx.update(ref,new FieldPath('accountPreferences','archivedGroups',id),entry);
        return {raw, prefs:{...p,archivedGroups:{...p.archivedGroups,[id]:entry}}};
      });
      if(resultado&&vigente()) {
        registrarFonteArquivo(id, resultado.raw);
        cloudGroupsCache[id] = normalizarEstruturaGrupo(id, resultado.raw);
        if(resultado.prefs) {
          contaAplicarPerfil({accountPreferences:resultado.prefs});
          renderSeletorGrupos();
        }
      }
    }
  } catch(e){console.warn('Verificação de arquivos:',e);}
  finally{arquivoVerificando=false;}
}
function initArquivamento() {
  arqEl('conta-auto-arquivo').onchange=atualizarCamposArquivo;
  arqEl('arquivados-toggle').onclick=()=>{arquivoExpandido=!arquivoExpandido;renderArquivados();};
  arqEl('btn-arquivados-menu').onclick=()=>{setMenu3DotsHomeAberto(false);renderArquivados();abrirPaginaOcean('modal-arquivados');};
  arqEl('btn-arquivar-grupo').onclick=()=>{setMenu3DotsAberto(false);confirmarArquivo(state.grupoAtivoId);};
  const fechar=id=>{if(id!=='modal-arquivar'||!arquivoOcupado)arqEl(id).classList.add('hidden');};
  arqEl('arquivados-fechar').onclick=()=>fechar('modal-arquivados');
  for(const id of ['arquivar-fechar','arquivar-cancelar'])arqEl(id).onclick=()=>fechar('modal-arquivar');
  for(const id of ['modal-arquivar','modal-arquivados'])arqEl(id).onclick=e=>{if(e.target===arqEl(id))fechar(id);};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!arqEl('modal-arquivar').classList.contains('hidden'))fechar('modal-arquivar');else if(paginaAtualOcean()==='modal-arquivados') fechar('modal-arquivados');}});
  window.addEventListener('online',()=>{arquivoUltimaVerificacao=0;});
  // Sem serviço de fundo: verifica enquanto o aplicativo está aberto e conectado.
  setInterval(()=>void verificarArquivosAutomaticos(),300000);
}

// ===== 21.1. ORÇAMENTO COMPARTILHADO (V33) =====
// Limite na referência monetária fixa; não altera despesas nem saldos.
function dataOrcamentoValida(v) {
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d=new Date(v+'T00:00:00Z'); return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v;
}
function normalizarOrcamento(o) {
  if(!o||!['total','week','month','custom'].includes(o.tipo)) return null;
  const limite=Number.isFinite(o.limite)&&o.limite>0?o.limite:0;
  const categorias=Object.fromEntries(Object.entries(o.categorias || {}).filter(([, valor]) => Number.isFinite(valor) && valor > 0));
  if(!limite&&!Object.keys(categorias).length)return null;
  if(o.tipo==='custom'&&(!dataOrcamentoValida(o.inicio)||!dataOrcamentoValida(o.fim)||o.inicio>o.fim))return null;
  return {limite,tipo:o.tipo,...(Object.keys(categorias).length?{categorias}:{}),...(o.tipo==='custom'?{inicio:o.inicio,fim:o.fim}:{})};
}
function periodoOrcamento(o, hoje=getTodayISO()) {
  if(o.tipo==='total')return null;
  if(o.tipo==='custom')return [o.inicio,o.fim];
  const d=new Date(hoje+'T00:00:00Z'), iso=v=>v.toISOString().slice(0,10);
  if(o.tipo==='month')return [hoje.slice(0,7)+'-01',iso(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)))];
  d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7); const inicio=iso(d); d.setUTCDate(d.getUTCDate()+6); return [inicio,iso(d)];
}
function calcularOrcamento(g, hoje=getTodayISO(), categoria=null) {
  const o=normalizarOrcamento(g?.orcamento); if(!o)return null;
  const periodo=periodoOrcamento(o,hoje), limite=(categoria?o.categorias?.[categoria]:o.limite)*fatorMoeda(g);
  if(!(limite>0))return null;
  const gasto=(g.gastos||[]).filter(x=>{if(x.tipo==='pagamento'||(categoria&&x.categoria!==categoria))return false;if(!periodo)return true;const d=normalizarDataISOOrdenacao(x.data);return dataOrcamentoValida(d)&&d>=periodo[0]&&d<=periodo[1];}).reduce((n,x)=>n+getValorEmBRL(x,g),0);
  const pct=gasto/limite*100, cor=pct>=100?'var(--budget-red)':pct>=90?'var(--budget-orange)':pct>=80?'var(--budget-yellow)':'var(--budget-green)';
  return {o,periodo,limite,gasto,pct,cor};
}
function htmlOrcamento(g, compacto=false, categoria=null) {
  const r=calcularOrcamento(g,getTodayISO(),categoria); if(!r)return '';
  const {o,periodo,limite,gasto,pct,cor}=r, e=escapeHTML, moeda=moedaBase(g), fmt=n=>e(formatMoney(n,moeda)), percent=e(new Intl.NumberFormat(currentLang,{maximumFractionDigits:1}).format(pct)+'%');
  const barra=`<span class="orcamento-barra"><span style="width:${Math.max(0,Math.min(100,pct))}%;background:${cor}"></span></span>`;
  if(compacto)return `<span class="orcamento-mini" aria-label="${e(t('budgetName'))} ${percent}">${barra}<span style="color:${cor}">${percent}</span></span>`;
  const tipo=t({total:'budgetTotal',week:'budgetWeek',month:'budgetMonth',custom:'budgetCustom'}[o.tipo]);
  return `<button type="button" class="orcamento-detalhe" aria-label="${e(t('budgetConfigure'))}"><span class="orcamento-linha"><strong>${categoria?e(getNomeCategoriaTraduzido(categoria)):e(t('budgetName'))}</strong><span style="color:${cor}">${percent} · ✎</span></span><small>${e(tipo)}${periodo?' · '+e(formatDateBR(periodo[0])+' – '+formatDateBR(periodo[1])):''}</small><span class="orcamento-linha"><span>${e(t('budgetSpent'))}: ${fmt(gasto)}</span><span>${e(t('budgetLimit'))}: ${fmt(limite)}</span></span>${barra}<span class="orcamento-linha"><span>${e(t(gasto>limite?'budgetExceeded':'budgetRemaining'))}</span><strong style="color:${cor}">${fmt(Math.abs(limite-gasto))}</strong></span></button>`;
}
const orcEl=id=>document.getElementById(id);
let orcEdicao=null, orcSalvando=false;
function renderOrcamento(){
  const g=getGrupoAtivo(), html=htmlOrcamento(g);
  const el=orcEl('orcamento-resumo');el.innerHTML=html;el.classList.toggle('hidden',!html);
  const resumo = orcEl('ocean-budget-summary');
  resumo.innerHTML = html;
  resumo.classList.toggle('hidden', !html);
  const cats=normalizarOrcamento(g?.orcamento)?.categorias||{};
  const sec=orcEl('orcamento-categorias-resumo');
  sec.classList.toggle('hidden',!Object.keys(cats).length);
  if(sec.dataset.grupo!==g?.id){sec.open=false;sec.dataset.grupo=g?.id||'';}
  orcEl('orcamento-categorias-barras').innerHTML=Object.keys(cats).map(c=>htmlOrcamento(g,false,c)).join('');
  orcEl('btn-orcamento-resumo').classList.remove('hidden');
  renderPlanejamentoV332(g);
}
function mostrarAvisoV33(titulo,mensagem){
  orcEl('aviso-v33-titulo').textContent=t(titulo);orcEl('aviso-v33-texto').textContent=t(mensagem);orcEl('modal-aviso-v33').classList.remove('hidden');orcEl('aviso-v33-ok').focus();
}
function abrirOrcamento(){
  setMenu3DotsAberto(false); if((!currentUser&&!modoVisitante)||orcSalvando)return;
  const g=getGrupoAtivo(), o=normalizarOrcamento(g.orcamento); if(!state.grupos[g.id])return;
  orcEdicao={id:g.id,uid:currentUser?.uid,base:moedaBase(g),ref:moedaReferencia(g),fator:fatorMoeda(g),original:o,updatedAt:g.updatedAt??null};
  orcEl('orcamento-label').textContent=t('budgetLimit')+' ('+moedaBase(g)+')';
  orcEl('orcamento-valor').value=o?.limite?(o.limite*fatorMoeda(g)).toFixed(2):'';orcEdicao.valorInicial=orcEl('orcamento-valor').value;
  limparAvisoMonetario(orcEl('orcamento-valor'));
  orcEl('orcamento-tipo').value=o?.tipo||'total';orcEl('orcamento-inicio').value=o?.inicio||getTodayISO();orcEl('orcamento-fim').value=o?.fim||getTodayISO();
  orcEl('orcamento-categorias-config').open=false;
  orcEdicao.catInicial=Object.create(null);
  orcEdicao.categorias=categoriasDoGrupo(g).map(id=>getCategoriaObj(id) || {id,icon:icone('file-up',15)});
  orcEl('orcamento-categorias-campos').innerHTML=orcEdicao.categorias.map((c,i)=>{const v=o?.categorias?.[c.id]?(o.categorias[c.id]*orcEdicao.fator).toFixed(2):'';orcEdicao.catInicial[c.id]=v;return `<label class="orcamento-cat-campo" for="orc-cat-${i}">${c.icon}<span>${escapeHTML(getNomeCategoriaTraduzido(c.id))}</span><input id="orc-cat-${i}" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="${escapeHTML(t('budgetNoLimit'))}" value="${v}"></label>`;}).join('');
  const prefs=preferenciasPlanejamento(g);
  orcEl('plan-forecast').checked=!!prefs.forecast;
  atualizarDatasOrcamento();atualizarSomaCategorias();
  orcEl('orcamento-remover').classList.toggle('hidden',!o);orcEl('orcamento-erro').textContent='';orcEl('orcamento-tipo').onchange();abrirPaginaOcean('modal-orcamento');
}
async function salvarOrcamento(remover=false){
  if(!orcEdicao||orcSalvando||!exigirOnline())return;
  const ed=orcEdicao, valor=Number(orcEl('orcamento-valor').value), tipo=orcEl('orcamento-tipo').value;
  const categorias=Object.create(null);
  for(const [i,c] of ed.categorias.entries()){const v=orcEl('orc-cat-'+i).value;if(v!=='')categorias[c.id]=v===ed.catInicial[c.id]?ed.original?.categorias?.[c.id]:Number(v)/ed.fator;}
  const novo=remover?null:normalizarOrcamento({categorias,limite:ed.original&&orcEl('orcamento-valor').value===ed.valorInicial?ed.original.limite:valor/ed.fator,tipo,inicio:orcEl('orcamento-inicio').value,fim:orcEl('orcamento-fim').value});
  if(!remover&&!novo){orcEl('orcamento-erro').textContent=t('budgetInvalid');return;}
  orcSalvando=true;for(const id of ['orcamento-salvar','orcamento-remover','orcamento-fechar'])orcEl(id).disabled=true;
  try{
    if(modoVisitante){const g=state.grupos[ed.id];if(!g)throw new Error('Group unavailable');const anterior=g.orcamento;g.orcamento=novo;try{await salvarVisitante(state,currentUserName,contaPrefs);}catch(e){g.orcamento=anterior;throw e;}salvarPreferenciasPlanejamento(ed.id,remover);renderTudo();orcEl('modal-orcamento').classList.add('hidden');orcEdicao=null;return;}
    const { group: remoto } = await groupCommand('setGroupBudget', { groupId: ed.id, budget: novo,
      expected: { base: ed.base, reference: ed.ref, factor: ed.fator, budget: ed.original, updatedAt: ed.updatedAt } });
    if(currentUser?.uid===ed.uid&&state.grupos[ed.id]){const norm=normalizarEstruturaGrupo(ed.id,remoto);cloudGroupsCache[ed.id]=norm;state.grupos[ed.id]=sobreporFila(norm,filaOffline);salvarEstadoLocal();renderTudo();assinarGrupoAtivo(state.grupoAtivoId);}
    salvarPreferenciasPlanejamento(ed.id,remover);renderPlanejamentoV332(getGrupoAtivo());
    orcEl('modal-orcamento').classList.add('hidden');orcEdicao=null;
  }catch(e){console.warn('Orçamento:',e);orcEl('orcamento-erro').textContent=t(e.reason === 'finance-group-too-large' ? 'financeGroupTooLarge' : 'budgetError');}
  finally{orcSalvando=false;for(const id of ['orcamento-salvar','orcamento-remover','orcamento-fechar'])orcEl(id).disabled=false;}
}
function atualizarDatasOrcamento(){
  for(const id of ['orcamento-inicio','orcamento-fim']){const v=orcEl(id).value;orcEl('label-'+id).textContent=v?formatDateBR(v):t(id==='orcamento-inicio'?'budgetStart':'budgetEnd');orcEl('btn-'+id).classList.toggle('custom-date',!!v&&v!==getTodayISO());}
}
function atualizarSomaCategorias(){
  const soma=(orcEdicao?.categorias || []).reduce((n,c,i)=>n+(Number(orcEl('orc-cat-'+i)?.value)||0),0), geral=Number(orcEl('orcamento-valor').value)||0;
  orcEl('orcamento-cat-soma').textContent=t('budgetCategorySum')+': '+formatMoney(soma,orcEdicao?.base||moedaBase());
  orcEl('orcamento-cat-aviso').classList.toggle('hidden',!(geral>0&&soma>geral));
}
function initOrcamento(){
  for(const id of ['orcamento-inicio','orcamento-fim']){orcEl('btn-'+id).onclick=()=>{const inp=orcEl(id);if(typeof inp.showPicker==='function')inp.showPicker();else inp.click();};orcEl(id).onchange=atualizarDatasOrcamento;}
  orcEl('orcamento-categorias-campos').oninput=atualizarSomaCategorias;
  orcEl('orcamento-valor').oninput=atualizarSomaCategorias;
  const fechar=async()=>{
    if(orcSalvando)return;
    if(orcEl('modal-orcamento').dataset.edicao&&!await janelaV364(t('ivDiscard384'),{confirmar:true,acao:'OK'})){aposVoltarOcean=null;destinoVoltarOcean=null;return;}
    concluirPaginaOcean('modal-orcamento');orcEdicao=null;
  };
  const fecharAviso=()=>orcEl('modal-aviso-v33').classList.add('hidden');
  for(const id of ['btn-orcamento-menu','btn-orcamento-resumo','orcamento-resumo','orcamento-categorias-barras','ocean-budget-summary'])orcEl(id).onclick=abrirOrcamento;
  orcEl('orcamento-fechar').onclick=fechar;orcEl('modal-orcamento').onclick=e=>{if(e.target===orcEl('modal-orcamento'))fechar();};
  orcEl('orcamento-tipo').onchange=()=>{const custom=orcEl('orcamento-tipo').value==='custom';orcEl('orcamento-datas').classList.toggle('hidden',!custom);for(const id of ['orcamento-inicio','orcamento-fim'])orcEl(id).required=custom;};
  orcEl('orcamento-form').onsubmit=e=>{e.preventDefault();void salvarOrcamento();};
  // Confirmação separada; cancelar mantém os campos da configuração.
  const confirmacao=orcEl('modal-orcamento-desativar');
  const fecharConfirmacao=()=>{confirmacao.classList.add('hidden');orcEl('orcamento-remover').focus();};
  orcEl('orcamento-remover').onclick=()=>{if(!orcEdicao||orcSalvando||!exigirOnline())return;confirmacao.classList.remove('hidden');orcEl('orcamento-desativar-cancelar').focus();};
  for(const id of ['orcamento-desativar-fechar','orcamento-desativar-cancelar'])orcEl(id).onclick=fecharConfirmacao;
  confirmacao.onclick=e=>{if(e.target===confirmacao)fecharConfirmacao();};
  orcEl('orcamento-desativar-confirmar').onclick=()=>{if(confirmacao.classList.contains('hidden')||orcSalvando)return;fecharConfirmacao();void salvarOrcamento(true);};
  for(const id of ['aviso-v33-fechar','aviso-v33-ok'])orcEl(id).onclick=fecharAviso;
  orcEl('modal-aviso-v33').onclick=e=>{if(e.target===orcEl('modal-aviso-v33'))fecharAviso();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!orcEl('modal-aviso-v33').classList.contains('hidden'))fecharAviso();else if(!confirmacao.classList.contains('hidden'))fecharConfirmacao();else if(paginaAtualOcean()==='modal-orcamento') void fechar();}});
  let dia=getTodayISO();setInterval(()=>{const atual=getTodayISO();if(atual!==dia){dia=atual;if(currentUser||modoVisitante){renderOrcamento();renderSeletorGrupos();}}},60000);
}

// ===== 22. INICIALIZAÇÃO DO APP =====
state = {grupoAtivoId: DEFAULT_GROUP_ID, grupos:{}};
dataGastoSelecionada = getTodayISO();
iniciarNavegacao();
let pixContaOcupada=false;

initLanguageSwitcher();
initMinhaConta();
initArquivamento();
initOrcamento();
initAuthListeners();
initListeners();
aplicarIdiomaNaInterface();
// ===== 23. CONEXÃO E CONTROLES OFFLINE =====
function invalidarConfirmacaoServidor() {
  geracaoConexao++;
  verificacaoReconexao?.abort();
  verificacaoReconexao = null;
  servidorConfirmado = false;
}

function marcarServidorConfirmado(conexao) {
  if (conexao !== geracaoConexao || !navigator.onLine || servidorConfirmado) return;
  servidorConfirmado = true;
  verificacaoReconexao?.abort();
  atualizarStatusOffline();
}

async function confirmarReconexao() {
  const user = currentUser;
  if (!user || !sessaoRemotaPronta || servidorConfirmado || verificacaoReconexao || !navigator.onLine) return;
  const sessao = contaSessao;
  const conexao = geracaoConexao;
  const controller = new AbortController();
  const prazo = setTimeout(() => controller.abort(), 10000);
  verificacaoReconexao = controller;
  const vigente = () => currentUser === user && auth.currentUser === user && sessao === contaSessao &&
    conexao === geracaoConexao && !controller.signal.aborted && navigator.onLine;
  try {
    if (!vigente()) return;
    const token = await getIdToken(user);
    if (!vigente()) return;
    // Uma leitura autenticada e sem cache confirma o servidor fora do canal de snapshots.
    const origem = emulators ? `http://${emulators.firestoreHost}:${emulators.firestorePort}` : 'https://firestore.googleapis.com';
    const documento = `/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/users/${encodeURIComponent(user.uid)}`;
    const response = await fetch(`${origem}${documento}?mask.fieldPaths=updatedAt`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal
    });
    if (response.ok && vigente()) marcarServidorConfirmado(conexao);
  } catch {
    // A escuta ou uma nova reconexão pode confirmar o servidor após uma falha temporária.
  } finally {
    clearTimeout(prazo);
    if (verificacaoReconexao === controller) verificacaoReconexao = null;
  }
}

window.addEventListener('online',()=>{
  atualizarStatusOffline();
  if (currentUser && cachePronto && !sessaoRemotaPronta && !transferenciaEmCurso) {
    if (telaAtiva === 'detalhe') revalidarFotosAoVoltar = {uid:currentUser.uid, grupo:state.grupoAtivoId};
    void processarSessaoAuth(currentUser);
    return;
  }
  if (currentUser && cachePronto && sessaoRemotaPronta) {
    assinarGrupoAtivo(state.grupoAtivoId);
    assinarPerfilUsuario(currentUser.uid);
    void confirmarReconexao();
    const grupo = state.grupos[state.grupoAtivoId];
    if (grupo) carregarFotosDoGrupo(grupo, undefined, true);
  }
  void sincronizarOffline();
});
window.addEventListener('offline',()=>{
  atualizarFotosDosParticipantes(state.grupoAtivoId);
  invalidarConfirmacaoServidor(); atualizarStatusOffline();
});
document.getElementById('ocean-sync-logo').addEventListener('click', () => void revisarFilaFinanceira().catch(() => avisoV364(t('offlineLocalError'))));
document.addEventListener('click',e=>{
  if(modoVisitante && e.target.closest('#btn-multi-invite,#btn-entrar-codigo-home,#btn-entrar-codigo,#menu-copiar-codigo,#menu-revogar-convite,#btn-compartilhar-grupo')){e.preventDefault();e.stopImmediatePropagation();avisoV364(t('guestStage38'));return;}
  const alvo=e.target.closest('#btn-multi-invite,#btn-importar-splitwise,#btn-entrar-codigo-home,#btn-restaurar-backup,#btn-imagem-grupo,.group-drag-handle');
  if(alvo && !exigirOnline()) {e.preventDefault();e.stopImmediatePropagation();}
},true);

// ===== 21.2. PREVISÕES LOCAIS (V33.3) =====
function chavePlanejamento(id){return 'splitrao-plan-v332:'+currentUser?.uid+':'+id;}
function preferenciasPlanejamento(g){try{return JSON.parse(localStorage.getItem(chavePlanejamento(g?.id)))||{};}catch(_){return {};}}
function salvarPreferenciasPlanejamento(id,remover){try{if(remover)localStorage.removeItem(chavePlanejamento(id));else localStorage.setItem(chavePlanejamento(id),JSON.stringify({forecast:orcEl('plan-forecast').checked}));}catch(e){console.warn('Preferências locais:',e);}}
function previsaoV332(g,hoje=getTodayISO()){
  const r=calcularOrcamento(g,hoje);if(!r?.periodo)return null;
  const [inicio,fim]=r.periodo, dias=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);
  const total=dias(inicio,fim)+1, decorridos=Math.max(0,Math.min(total,dias(inicio,hoje)+1)), restantes=total-decorridos;
  const realizado=(g.gastos||[]).filter(x=>{const d=normalizarDataISOOrdenacao(x.data);return x.tipo!=='pagamento'&&dataOrcamentoValida(d)&&d>=inicio&&d<=fim&&d<=hoje;}).reduce((n,x)=>n+getValorEmBRL(x,g),0);
  return {restantes,media:decorridos?realizado/decorridos:null,projecao:decorridos?Math.max(r.gasto,realizado/decorridos*total):null,diario:restantes?Math.max(0,r.limite-r.gasto)/restantes:null};
}
function renderPlanejamentoV332(g){
  const el=orcEl('planejamento-v332');if(!el)return;el.replaceChildren();el.classList.add('hidden');
  const o=normalizarOrcamento(g?.orcamento);if(!o||(!currentUser&&!modoVisitante))return;
  const p=preferenciasPlanejamento(g), f=previsaoV332(g), moeda=moedaBase(g), fmt=n=>formatMoney(n,moeda);
  const linha=(key,value)=>{const div=document.createElement('div');div.className='plan-linha';const label=document.createElement('span');label.textContent=t(key);const val=document.createElement('strong');val.textContent=value;div.append(label,val);el.append(div);};
  if(p.forecast){const titulo=document.createElement('h3');titulo.textContent=t('planTitle');el.append(titulo);if(f){linha('planDays',String(f.restantes));linha('planAverage',f.media===null?'—':fmt(f.media));linha('planProjection',f.projecao===null?'—':fmt(f.projecao));linha('planDaily',f.diario===null?'—':fmt(f.diario));}else linha('planForecast','— '+t('planNeedsPeriod'));}
  el.classList.toggle('hidden',!el.childElementCount);
}

// Verificação local periódica; sem leitura de rede quando não há pendências.
setInterval(()=>void sincronizarAprendizadoV34(),300000);
window.addEventListener("online",()=>void sincronizarAprendizadoV34());

// 35. Pesquisa do histórico e gráficos locais.
function fecharBuscaHistorico(){
  const campo=document.getElementById('busca-historico-input'), btn=document.getElementById('btn-busca-historico');
  if(campo)campo.value=''; document.getElementById('busca-historico')?.classList.add('hidden');
  btn?.setAttribute('aria-expanded','false'); if(btn)btn.querySelector('svg').innerHTML='<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>';
}
let categoriaGrafico = '';
function iniciarEstatisticas(){
  const el=id=>document.getElementById(id), modal=el('modal-graficos'); let origem;
  el('btn-busca-historico').addEventListener('click',()=>{if(el('busca-historico').classList.contains('hidden')){el('busca-historico').classList.remove('hidden');el('btn-busca-historico').setAttribute('aria-expanded','true');el('btn-busca-historico').querySelector('svg').innerHTML='<path d="m6 6 12 12M18 6 6 18"/>';el('busca-historico-input').focus();}else{fecharBuscaHistorico();renderHistorico();}});
  el('busca-historico-input').addEventListener('input',renderHistorico);
  const fechar=()=>{categoriaGrafico='';modal.classList.add('hidden');origem?.focus();};
  const abrir=e=>{categoriaGrafico='';origem=e.currentTarget;setMenu3DotsAberto(false);const g=getGrupoAtivo();const preencher=(id,op)=>{const s=el(id);s.replaceChildren();for(const [v,n] of op)s.add(new Option(n,v));};preencher('stats-person',[['',t('statsAll')],...(g.pessoas||[]).map(n=>[n,rotuloParticipante(n,g)])]);preencher('stats-category',[['',t('filterAllCategories')],...categoriasDoGrupo(g).map(id=>[id,getNomeCategoriaTraduzido(id)])]);el('stats-period').value='all';el('stats-period').querySelector('[value="budget"]').disabled=!normalizarOrcamento(g.orcamento);const hoje = getTodayISO(); const anos = new Set([hoje.slice(0,4), ...registrosEstatisticos(g).map(x=>x.data.slice(0,4)).filter(Boolean)]);preencher('stats-year',[...anos].sort().reverse().map(a=>[a,a]));el('stats-year').value=hoje.slice(0,4);el('ocean-stats-filters').open=false;el('stats-person').value='';el('stats-category').value='';el('stats-analysis').value='month';el('stats-format').value='bar';el('stats-month').value=getTodayISO().slice(0,7);el('stats-start').value='';el('stats-end').value='';abrirPaginaOcean('modal-graficos');renderGraficos();};
  for(const id of ['btn-graficos-menu','ocean-donut','ocean-detail-graphs'])el(id).addEventListener('click',abrir);
  el('stats-close').addEventListener('click',fechar);modal.addEventListener('click',e=>{if(e.target===modal)fechar();});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&paginaAtualOcean()==='modal-graficos'&&!document.querySelector('.modal-overlay:not(.hidden),dialog[open]'))fechar();});
  const tabs = [...el('ocean-stats-tabs').querySelectorAll('button')];
  for (const tab of tabs) tab.onclick = () => {
    categoriaGrafico = '';
    el('stats-analysis').value = tab.dataset.statsTab;
    el('stats-format').value = tab.dataset.statsTab === 'category' ? 'pie' : 'bar';
    renderGraficos();
  };
  el('stats-clear').onclick = () => {
    el('stats-period').value = 'all';
    for (const id of ['stats-person','stats-category','stats-start','stats-end']) el(id).value = '';
    renderGraficos();
  };
  el('ocean-stats-budget').onclick = abrirOrcamento;
  el('stats-chart').addEventListener('click', event => {
    const alvo = event.target.closest('[data-stats-group], [data-stats-back]');
    if (!alvo) return;
    const anterior = categoriaGrafico;
    categoriaGrafico = alvo.dataset.statsGroup ?? '';
    renderGraficos();
    if (categoriaGrafico) el('stats-chart').querySelector('[data-stats-back]')?.focus();
    else el('stats-chart').querySelector(`button[data-stats-group="${anterior}"]`)?.focus();
  });
  for(const id of ['stats-period','stats-start','stats-end','stats-person','stats-category','stats-analysis','stats-format','stats-month','stats-year'])el(id).addEventListener('change',renderGraficos);
}
function registrosEstatisticos(grupo) {
  return (grupo.gastos || []).map(x => {
    const data = normalizarDataISOOrdenacao(x.data);
    return { tipo: x.tipo, data: dataOrcamentoValida(data) ? data : '', categoria: x.categoria || 'Sem categoria',
      valor: getValorEmBRL(x, grupo), pagador: x.pagadorNaoIdentificado ? '' : x.pagador,
      partes: x.pagadorNaoIdentificado ? {} : divisaoExibida(x, grupo) };
  });
}

const coresGraficos = ['#2563eb','#16a34a','#d97706','#9333ea','#0891b2','#dc2626','#64748b','#be185d'];

const gruposDeCategorias = new Map(CATALOGO_CATEGORIAS.flatMap(grupo => grupo.itens.map(item => [item.id, grupo.id])));
const gruposDeCategoriasLegadas = new Map(Object.entries({
  Mercado: 'food', 'Comer fora': 'food', Transporte: 'transport', Casa: 'home',
  'Seguros / Impostos': 'bills', Entretenimento: 'leisure', Lazer: 'leisure', Saúde: 'health',
  Educação: 'personal', Presentes: 'personal', Vestuário: 'personal', 'Animais de estimação': 'personal'
}));

function formatoPercentualGrafico() {
  return new Intl.NumberFormat(document.documentElement.lang, { style: 'percent', maximumFractionDigits: 1 });
}

function fatiasGrafico(items, total, montar) {
  let offset = 0;
  return items.map(([nome, valor, cor], i) => {
    const tamanho = valor / total * 100;
    const fatia = valor > 0 ? montar(nome, valor, tamanho, offset, cor || coresGraficos[i % coresGraficos.length], items[i][3]) : '';
    offset += tamanho;
    return fatia;
  }).join('');
}

function categoriasPrincipaisGrafico(categorias) {
  const porGrupo = new Map();
  for (const [categoria, valor] of categorias) {
    const id = gruposDeCategorias.get(categoria) || gruposDeCategoriasLegadas.get(categoria) || 'other';
    if (!porGrupo.has(id)) porGrupo.set(id, { total: 0, subcategorias: [] });
    const grupo = porGrupo.get(id);
    grupo.total += valor;
    grupo.subcategorias.push([categoria, valor]);
  }
  return CATALOGO_CATEGORIAS.filter(grupo => porGrupo.has(grupo.id)).map(grupo =>
    ({ id: grupo.id, nome: nomeCatalogo(grupo, currentLang), cor: grupo.cor, ...porGrupo.get(grupo.id) })
  ).sort((a, b) => b.total - a.total);
}

function tonalidadesGrafico(cor, quantidade) {
  const canais = cor.slice(1).match(/../g).map(canal => parseInt(canal, 16));
  // Intercala tons claros e escuros para separar fatias consecutivas da mesma família.
  return Array.from({ length: quantidade }, (_, indice) => {
    if (quantidade === 1) return cor;
    const claro = indice % 2 === 0;
    const passo = Math.floor(indice / 2);
    const niveis = claro ? Math.ceil(quantidade / 2) : Math.floor(quantidade / 2);
    const mistura = .19 + .44 * passo / Math.max(1, niveis - 1);
    return '#' + canais.map(canal =>
      Math.round(canal + ((claro ? 255 : 0) - canal) * mistura).toString(16).padStart(2, '0')
    ).join('');
  });
}

function htmlRoscaEstatisticas(itens, total, totalCentral, money, separarFatias = false) {
  if (itens.some(([, valor]) => valor < 0)) return '';
  const esc = escapeHTML;
  const circulo = '<circle cx="160" cy="160" r="123" pathLength="100" fill="none" stroke-width="46"';
  const fatias = total > 0 ? fatiasGrafico(itens, total, (nome, valor, tamanho, offset, cor, id) => {
    const arco = tamanho < 100 && separarFatias ? tamanho - Math.min(.65, tamanho / 8) : tamanho;
    return `${circulo} stroke="${cor}" stroke-dasharray="${arco} ${100 - arco}" stroke-dashoffset="${-offset}" transform="rotate(-90 160 160)"${id ? ` data-stats-group="${id}"` : ''}><title>${esc(nome + ' · ' + money(valor))}</title></circle>`;
  }) : '';
  return `<div class="stats-donut"><svg class="stats-pie" viewBox="0 0 320 320" aria-hidden="true">${circulo} class="ocean-donut-track"/>${fatias}</svg><strong class="stats-donut-total">${esc(money(totalCentral))}</strong></div>`;
}

function renderRoscaOcean(grupo) {
  const svg = document.querySelector('#ocean-donut svg');
  const legenda = document.getElementById('ocean-chart-legend');
  legenda.replaceChildren();
  const { categorias, total } = calcularEstatisticas(registrosEstatisticos(grupo));
  const circulo = '<circle cx="160" cy="160" r="119" pathLength="100" fill="none" stroke-width="50"';
  svg.innerHTML = circulo + ' class="ocean-donut-track"/>';
  const grupos = categoriasPrincipaisGrafico(categorias);
  if (total <= 0 || grupos.some(grupo => grupo.total < 0)) return;
  let visiveis = grupos.filter(grupo => grupo.total > 0);
  if (visiveis.length > 4) {
    const principais = visiveis.filter(grupo => grupo.id !== 'other').slice(0, 3);
    const outros = visiveis.filter(grupo => !principais.includes(grupo)).reduce((soma, grupo) => soma + grupo.total, 0);
    const categoria = CATALOGO_CATEGORIAS.find(grupo => grupo.id === 'other');
    visiveis = [...principais, { nome: nomeCatalogo(categoria, currentLang), total: outros, cor: '#78716C' }];
  }
  const itens = visiveis.map(({ nome, total, cor }) => [nome, total, cor]);
  const percentual = formatoPercentualGrafico();
  svg.innerHTML += fatiasGrafico(itens, total, (nome, valor, tamanho, offset, cor) => {
    const item = document.createElement('li');
    const ponto = document.createElement('span');
    const categoria = document.createElement('span');
    const valorPercentual = document.createElement('strong');
    ponto.className = 'ocean-legend-dot';
    ponto.style.backgroundColor = cor;
    categoria.textContent = nome;
    valorPercentual.textContent = percentual.format(valor / total);
    item.append(ponto, categoria, valorPercentual);
    legenda.append(item);
    return `${circulo} stroke="${cor}" stroke-dasharray="${tamanho} ${100-tamanho}" stroke-dashoffset="${-offset}" transform="rotate(-90 160 160)"><title>${escapeHTML(nome + ' · ' + formatMoney(valor, moedaBase(grupo)))}</title></circle>`;
  });
}

function renderGraficos(){
  const el=id=>document.getElementById(id), g=getGrupoAtivo();if(!g)return;
  const periodo=el('stats-period').value, hoje=getTodayISO();let inicio='',fim='';
  el('stats-month-wrap').classList.toggle('hidden',periodo!=='specific');
  if(periodo==='specific' && /^\d{4}-\d{2}$/.test(el('stats-month').value))[inicio,fim]=periodoOrcamento({tipo:'month'},el('stats-month').value+'-01');
  el('stats-dates').classList.toggle('hidden',periodo!=='custom');
  if(periodo==='month')[inicio,fim]=periodoOrcamento({tipo:'month'},hoje);
  if(periodo==='last'){const d=new Date(hoje.slice(0,7)+'-01T00:00:00Z');d.setUTCDate(0);[inicio,fim]=periodoOrcamento({tipo:'month'},d.toISOString().slice(0,10));}
  if(periodo==='budget'){const o=normalizarOrcamento(g.orcamento);if(o)[inicio,fim]=periodoOrcamento(o,hoje)||['',''];}
  el('stats-year-wrap').classList.toggle('hidden',periodo!=='year');
  if(periodo==='year'){const ano=el('stats-year').value;if(/^\d{4}$/.test(ano)){inicio=ano+'-01-01';fim=ano+'-12-31';}}
  if(periodo==='custom'){inicio=el('stats-start').value;fim=el('stats-end').value;}
  const lista=registrosEstatisticos(g);
  const r=calcularEstatisticas(lista,{inicio,fim,categoria:el('stats-category').value,participante:el('stats-person').value,granularidade:el('stats-analysis').value});
  const money=v=>formatMoney(v,moedaBase(g)), esc=escapeHTML;
  const meusValores = r.pessoas.find(([nome]) => nome === getMeParticipantName(g))?.[1];
  const orcamento = htmlOrcamento(g);
  el('ocean-stats-budget').innerHTML = orcamento ? '<small>'+esc(t('oceanBudgetScope'))+'</small>'+orcamento : '';
  const totais=[[t(el('stats-person').value ? 'oceanSelectionTotal' : 'statsTotal'),money(r.total)],[t('oceanPaid'),money(meusValores?.pago || 0)],[t('oceanShare'),money(meusValores?.consumido || 0)],[t('statsDaily'),money(r.diaria)],[t('statsCount'),r.quantidade],[t('statsAverage'),money(r.media)],[t('statsLargest'),money(r.maior)],[t('statsTop'),r.categorias.length?getNomeCategoriaTraduzido(r.categorias[0][0]):'—']];
  const kpis = lista => lista.map(([rotulo,valor])=>`<div class="stats-kpi"><small>${esc(rotulo)}</small><strong>${esc(String(valor))}</strong></div>`).join('');
  el('stats-summary').innerHTML=kpis(totais.slice(0,3));
  el('ocean-stats-secondary').innerHTML=kpis(totais.slice(3));

  const analysis=el('stats-analysis').value, format=el('stats-format');
  const temporal=['day','week','month','year'].includes(analysis);
  for (const tab of el('ocean-stats-tabs').querySelectorAll('button')) tab.setAttribute('aria-pressed', String(tab.dataset.statsTab === (temporal ? 'month' : analysis === 'compare' ? 'person' : analysis)));
  format.querySelector('[value="line"]').disabled=!temporal;
  format.querySelector('[value="pie"]').disabled=analysis==='compare';
  if(format.selectedOptions[0].disabled)format.value='bar';
  const items=analysis==='category'?r.categorias.map(([c,v])=>[getNomeCategoriaTraduzido(c),v,subcategoria(c)?.cor]):analysis==='person'?r.pessoas.map(([n,p])=>[n,p.consumido]):analysis==='compare'?r.pessoas.flatMap(([n,p])=>[[n+' — '+t('statsPaid'),p.pago],[n+' — '+t('statsConsumed'),p.consumido]]):r.evolucao.map(([d,v])=>[d.length===4?d:d.length===7?formatarMesAnoCurto(d):d==='sem-data'?t('noDateLabel'):formatDateBR(d),v]);
  const max=Math.max(1,...items.map(x=>Math.abs(x[1]))), colors=coresGraficos;
  const nomeSerie = nome => {
    if (analysis === 'person') return rotuloParticipante(nome, g);
    const proprio = participanteDaContaNaInterface(g);
    if (analysis === 'compare' && proprio) {
      for (const chave of ['statsPaid', 'statsConsumed']) {
        const sufixo = ' \u2014 ' + t(chave);
        if (nome === proprio + sufixo) return t('meBadge') + sufixo;
      }
    }
    return nome;
  };
  const montarLinhas = (rotular) => items.map(([n,v,cor],i)=>`<div class="stats-row"><div><span>${esc(rotular(n))}</span><strong>${esc(money(v))}</strong></div>${format.value==='bar'?`<div class="stats-track"><i style="width:${Math.abs(v)/max*100}%;background:${cor || colors[i%colors.length]}"></i></div>`:''}</div>`).join('');
  let visual='';
  const roscaCategorias = format.value === 'pie' && analysis === 'category';
  const gruposRosca = roscaCategorias ? categoriasPrincipaisGrafico(r.categorias).filter(grupo => grupo.total !== 0) : [];
  const categoriaAtiva = gruposRosca.find(grupo => grupo.id === categoriaGrafico);
  categoriaGrafico = categoriaAtiva?.id ?? '';
  const itensRoscaOriginal = format.value === 'pie' ? [...items].sort((a, b) => b[1] - a[1])
    .map(([nome, valor, cor], i) => [nome, valor, cor || colors[i % colors.length]]) : [];
  let itensRosca = itensRoscaOriginal.map(([nome, ...resto]) => [nomeSerie(nome), ...resto]);
  if (categoriaAtiva) {
    const subcategorias = categoriaAtiva.subcategorias.filter(([, valor]) => valor !== 0);
    const tons = tonalidadesGrafico(categoriaAtiva.cor, subcategorias.length);
    itensRosca = subcategorias.map(([id, valor], i) => [getNomeCategoriaTraduzido(id), valor, tons[i]]);
  } else if (roscaCategorias) {
    itensRosca = gruposRosca.map(grupo => [grupo.nome, grupo.total, grupo.cor, grupo.id]);
  }
  const totalRosca = itensRosca.reduce((total, [, valor]) => total + valor, 0);
  const percentualRosca = formatoPercentualGrafico();
  const seta = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m6 3 5 5-5 5"/></svg>';
  const navegacao = categoriaAtiva ? `<div class="stats-drill-heading"><button type="button" data-stats-back>${seta}${esc(t('oceanChartOverview'))}</button><h3>${esc(categoriaAtiva.nome)}</h3></div>` : '';
  if (format.value === 'pie') visual = htmlRoscaEstatisticas(itensRosca, totalRosca, categoriaAtiva?.total ?? r.total, money, roscaCategorias);
  if(format.value==='line'&&items.length){
    const low=Math.min(0,...items.map(x=>x[1])),high=Math.max(1,...items.map(x=>x[1]));
    const width=Math.max(280,Math.min(620,el('stats-chart').clientWidth||320)), height=240;
    const left=16,right=width-16,top=36,bottom=height-44;
    const pts=items.map((x,i)=>[items.length===1?width/2:left+i*(right-left)/Math.max(1,items.length-1),bottom-(x[1]-low)/(high-low)*(bottom-top)]);
    const step=Math.max(1,Math.ceil(items.length/Math.max(2,Math.floor(width/95))));
    const shown=i=>i===0||i===items.length-1||(i%step===0&&items.length-1-i>=step);
    const grid=Array.from({length:5},(_,i)=>{const y=top+i*(bottom-top)/4;return `<line x1="${left}" x2="${right}" y1="${y}" y2="${y}" stroke="currentColor" opacity=".14" stroke-dasharray="4 4"/>`;}).join('');
    visual=`<svg class="stats-line" viewBox="0 0 ${width} ${height}" role="img">${grid}<polyline fill="none" stroke="#2563eb" stroke-width="2.5" stroke-linejoin="round" points="${pts.map(x=>x.join(',')).join(' ')}"/>${pts.map(([x,y],i)=>{
      const [n,v]=items[i], anchor=i===0?'start':i===items.length-1?'end':'middle';
      return `<circle cx="${x}" cy="${y}" r="${shown(i)?4:2}" fill="#2563eb" tabindex="0" aria-label="${esc(n+' · '+money(v))}"><title>${esc(n+' · '+money(v))}</title></circle>${shown(i)?`<text x="${x}" y="${y-10}" text-anchor="${anchor}" font-size="10" font-weight="600" fill="currentColor">${esc(money(v))}</text><text x="${x}" y="${bottom+20}" text-anchor="${anchor}" font-size="10" fill="currentColor">${esc(n)}</text>`:''}`;
    }).join('')}</svg>`;
  }
  const legendaEstatica = (lista, total) => lista.map(([nome, valor, cor]) =>
    `<div class="stats-row"><div><span><i class="stats-swatch" style="background:${cor}"></i>${esc(nome)}</span><strong>${esc(money(valor))} · ${total > 0 ? esc(percentualRosca.format(valor / total)) : '—'}</strong></div></div>`).join('');
  const legend = roscaCategorias ? itensRosca.map(([nome, valor, cor, id]) => {
    const conteudo = `<span class="stats-donut-name"><i class="stats-swatch" style="background:${cor}"></i>${esc(nome)}</span><strong class="stats-donut-value">${esc(money(valor))}</strong><span class="stats-donut-percent">${totalRosca > 0 ? esc(percentualRosca.format(valor / totalRosca)) : '—'}${id ? seta : ''}</span>`;
    if (id) return `<div class="stats-row"><button type="button" class="stats-donut-row" data-stats-group="${id}">${conteudo}</button></div>`;
    return `<div class="stats-row"><div class="stats-donut-row">${conteudo}</div></div>`;
  }).join('') : format.value === 'pie' ? legendaEstatica(itensRosca, totalRosca) : montarLinhas(nomeSerie);
  el('stats-chart').innerHTML=navegacao+visual+(legend||`<p>${esc(t('noExpensesToTotal'))}</p>`);
  // Toque ou teclado: detalhes de qualquer ponto, mesmo em séries longas.
  if(format.value==='line'){
    const detail=document.createElement('div');detail.className='stats-point-detail';detail.setAttribute('aria-live','polite');
    const svg=el('stats-chart').querySelector('svg');
    if(svg){svg.after(detail);svg.querySelectorAll('circle').forEach(point=>{const show=()=>{detail.textContent=point.getAttribute('aria-label');};point.addEventListener('click',show);point.addEventListener('focus',show);});}
  }
  const filtros = (nome) => [el('stats-period').selectedOptions[0].textContent,inicio&&fim?formatDateBR(inicio)+' – '+formatDateBR(fim):inicio||fim,el('stats-person').value&&nome(el('stats-person').value),el('stats-category').value&&el('stats-category').selectedOptions[0]?.textContent].filter(Boolean).join(' · ');
  el('stats-active-filters').textContent=filtros(nome => rotuloParticipante(nome,g));
  const filters=filtros(nome => nome);
  const heading=el('stats-analysis').selectedOptions[0].textContent;
  const title='SplitRAO — '+g.nome+' — '+heading;
  const graficoParaImpressao = format.value === 'pie' ? () => {
    const total = itensRoscaOriginal.reduce((soma, [, valor]) => soma + valor, 0);
    return htmlRoscaEstatisticas(itensRoscaOriginal, total, r.total, money) +
      (legendaEstatica(itensRoscaOriginal, total) || `<p>${esc(t('noExpensesToTotal'))}</p>`);
  } : () => format.value === 'bar'
    ? montarLinhas(nome => nome) || '<p>' + esc(t('noExpensesToTotal')) + '</p>'
    : el('stats-chart').innerHTML;
  el('stats-share').onclick=()=>{const text=[title,filters,t('statsTotal')+': '+money(r.total),...items.map(([n,v])=>n+': '+money(v))].join('\n');window.open('https://api.whatsapp.com/send?text='+encodeURIComponent(text),'_blank','noopener');};
  el('stats-print').onclick=()=>{const w=window.open('','_blank');if(!w)return;w.opener=null;w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4;margin:15mm}body{font:14px Arial;color:#111}h1{font-size:22px}.stats-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.stats-kpi,.stats-row{padding:8px;border-bottom:1px solid #ddd;break-inside:avoid}.stats-kpi small{display:block}.stats-row>div{display:flex;justify-content:space-between}.stats-track{height:9px;background:#eee}.stats-track i{display:block;height:100%;print-color-adjust:exact;-webkit-print-color-adjust:exact}.stats-swatch{display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:2px;print-color-adjust:exact;-webkit-print-color-adjust:exact}.stats-point-detail{display:none}svg{display:block;max-width:100%;width:300px;margin:12px auto;print-color-adjust:exact;-webkit-print-color-adjust:exact} .stats-line{width:100%;color:#111}</style></head><body><h1>${esc(title)}</h1><p>${esc(filters)}</p><div class="stats-grid">${el('stats-summary').innerHTML}${el('ocean-stats-secondary').innerHTML}</div>${graficoParaImpressao()}</body></html>`);w.document.close();w.focus();w.print();};
}

// ===== 36.2. PIX — consentimento e acesso restrito ao grupo =====
let pixSnapshot384=null;
function pixCampos384(){return JSON.stringify([...['pix-type','pix-key','pix-name','pix-city'].map(id=>contaEl(id).value),contaEl('pix-consent').checked]);}
async function carregarPixV362(uid,sessao){
 const painel=contaPainel;
 const vigente=()=>currentUser?.uid===uid&&contaSessao===sessao&&contaPainel===painel;
 const el=contaEl; for(const id of ['pix-key','pix-name','pix-city'])el(id).value='';
 el('pix-consent').checked=false;el('pix-save').disabled=el('pix-remove').disabled=true;
 el('pix-status').textContent=t('accountLoading');
 try{const {pix:p}=await groupCommand('getOwnPix');if(!vigente())return;
 if(!p){el('pix-type').value='email';el('pix-name').value=el('conta-nome').value.trim().slice(0,25);}if(p){el('pix-type').value=p.tipo;el('pix-key').value=p.chave;el('pix-name').value=p.nome;el('pix-city').value=p.cidade;el('pix-consent').checked=true;}
 mascaraPixV363();pixSnapshot384=pixCampos384();el('pix-save').disabled=el('pix-remove').disabled=false;el('pix-status').textContent='';
 }catch(e){if(vigente())el('pix-status').textContent=t('pixUnavailable');}
}
async function salvarPixV362(remover){
 if(!currentUser||pixContaOcupada||contaOcupada)return;
 const uid=currentUser.uid,sessao=contaSessao,el=contaEl;let p;
 if(!navigator.onLine){el('pix-status').textContent=t('pixUnavailable');return;}
 if(!remover){try{if(!el('pix-consent').checked)throw Error();p=normalizarPix(el('pix-type').value,el('pix-key').value,el('pix-name').value,el('pix-city').value);}catch(e){el('pix-status').textContent=t('pixInvalid');return;}}
 pixContaOcupada=true;el('pix-save').disabled=el('pix-remove').disabled=true;
 try{
 await (remover ? groupCommand('revokePix') : groupCommand('savePix', { pix: p, consent: true }));
 pixDisponibilidadeV371.clear();
 if(currentUser?.uid===uid&&contaSessao===sessao){await carregarPixV362(uid,sessao);el('pix-status').textContent=t(remover?'pixRemoved':'pixSaved');if(!remover && currentUser?.uid===uid && contaSessao===sessao)pixSucessoV363();}
 }catch(e){if(currentUser?.uid===uid&&contaSessao===sessao)el('pix-status').textContent=t('pixSaveError');}
 finally{pixContaOcupada=false;if(currentUser?.uid===uid&&contaSessao===sessao)el('pix-save').disabled=el('pix-remove').disabled=false;}
}
// Consulta somente destinatários das dívidas do próprio usuário; deduplicação de consultas simultâneas.
const pixConsultasV362=new Map();
// Cache somente da disponibilidade, nunca da chave Pix.
const pixDisponibilidadeV371=new Map();
function consultarPixV362(grupo,uid,verificar=false){
 const k=contaSessao+'|'+currentUser?.uid+'|'+grupo.id+'|'+uid;
 if(verificar) return groupCommand('getGroupPix', {groupId: grupo.id, recipient: uid, reveal: true})
  .then(({pix}) => pix || null).catch(() => null);
 const agora=Date.now();
 for(const [chave,v] of pixDisponibilidadeV371) if(v.ate<=agora) pixDisponibilidadeV371.delete(chave);
 if(pixDisponibilidadeV371.has(k)) return Promise.resolve(pixDisponibilidadeV371.get(k).disponivel);
 if(!pixConsultasV362.has(k)){
  const p=groupCommand('getGroupPix', {groupId: grupo.id, recipient: uid, reveal: false}).then(({available:disponivel})=>{pixDisponibilidadeV371.set(k,{disponivel,ate:Date.now()+30000});return disponivel;}).catch(()=>false).finally(()=>pixConsultasV362.delete(k));
  pixConsultasV362.set(k,p);
 }
 return pixConsultasV362.get(k);
}
async function oferecerPixV362(grupo,tr,btn){
 const eu=currentUser?.uid;if(!eu||!navigator.onLine||moedaBase(grupo)!=='BRL'||grupo.vinculos?.[eu]!==tr.de)return;
 const destinos=Object.entries(grupo.vinculos||{}).filter(([uid,nome])=>nome===tr.para&&membrosReais(grupo)[uid]);if(destinos.length!==1)return;
 const uid=destinos[0][0];if(uid===eu)return;
 const dados=await consultarPixV362(grupo,uid);if(!dados||!btn.isConnected||currentUser?.uid!==eu||state.grupoAtivoId!==grupo.id)return;
 const b=document.createElement('button');b.type='button';b.className='btn-pix-v362';b.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 8l5-5a3 3 0 0 1 4 0l5 5M3 16l5 5a3 3 0 0 0 4 0l5-5" transform="translate(2 0)"/><path d="M2 12l3-3h3l4 4 4-4h3l3 3-3 3h-3l-4-4-4 4H5z"/></svg> Pix';
 const acoes=document.createElement('span');acoes.className='pix-row-actions';btn.before(acoes);acoes.append(b,btn);b.onclick=async()=>{b.disabled=true;try{
 const atual=await consultarPixV362(grupo,uid,true);const g=getGrupoAtivo();if(!atual||currentUser?.uid!==eu||g?.id!==grupo.id||moedaBase(g)!=='BRL'||g.vinculos?.[uid]!==tr.para||g.vinculos?.[eu]!==tr.de||!calcularBalancoGrupo(g).transferencias.some(x=>x.de===tr.de&&x.para===tr.para&&Math.round(x.valor*100)===Math.round(tr.valor*100)))throw Error();
 const payload=payloadPix(atual,tr.valor);const escolha=await modalSelecao(t('pixPayment'),(corpo,fechar)=>{
 const bloco=document.createElement('div');bloco.className='pix-payment';const nome=document.createElement('strong');nome.textContent=tr.para;const valor=document.createElement('h2');valor.textContent=formatMoney(tr.valor,'BRL');const qr=desenharPix(payload);qr.setAttribute('aria-label','QR Code Pix');bloco.append(nome,valor,qr);
 const status=document.createElement('small');const copiar=(label,texto)=>{const c=document.createElement('button');c.type='button';c.className='btn-secondary pix-copy';c.textContent=t(label);c.onclick=async()=>{try{await navigator.clipboard.writeText(texto);status.textContent=t('pixCopied');}catch(e){status.textContent=t('pixCopyError');}};return c;};
 const aviso=document.createElement('small');aviso.textContent=t('pixWarning');bloco.append(copiar('pixCopyPayload',payload),copiar('pixCopyKey',atual.chave),status,aviso);corpo.append(bloco);botaoV26(corpo,t('pixRegister'),()=>fechar(true));});
 document.getElementById('v26-corpo').replaceChildren();
 if(escolha&&currentUser?.uid===eu&&getGrupoAtivo()?.id===grupo.id&&calcularBalancoGrupo(getGrupoAtivo()).transferencias.some(x=>x.de===tr.de&&x.para===tr.para&&Math.round(x.valor*100)===Math.round(tr.valor*100)))abrirModalQuitar(tr.de,tr.para,tr.valor.toFixed(2));
 }catch(e){avisoV364(t('pixUnavailable'));}finally{b.disabled=false;}};
}

// ===== 37.1. CARREGAMENTO LIMITADO E DIAGNÓSTICO LOCAL =====
async function mapearLimitadoV371(itens,limite,fn){
 const resultados=new Array(itens.length);let proximo=0;
 await Promise.all(Array.from({length:Math.min(limite,itens.length)},async()=>{while(proximo<itens.length){const i=proximo++;resultados[i]=await fn(itens[i]);}}));
 return resultados;
}
function diagnosticarGrupoV371(id,dados){
 // JSON UTF-8 é apenas uma aproximação, não o tamanho faturado pelo Firestore.
 try {const bytes=new TextEncoder().encode(JSON.stringify(dados)).length;
 if(bytes>=700*1024) console.warn('SplitRAO: documento próximo do limite (estimativa JSON)',id,bytes);
 }catch(e){console.warn('SplitRAO: estimativa indisponível',e);}
}
// ===== 37.1. SOBRE O APLICATIVO =====
function abrirSobreV371(){
 setMenu3DotsHomeAberto(false);
 void modalSelecao(t('about371'),(corpo,fechar)=>{
  const topo=document.createElement('div');topo.className='ocean-about-brand';
  const logo=document.createElement('img');logo.src='img/icon-512.png';logo.alt='SplitRAO';
  const nome=document.createElement('h2');nome.textContent='SplitRAO';
  const slogan=document.createElement('p');slogan.textContent=t('oceanSlogan')+'.';
  topo.append(logo,nome,slogan);corpo.append(topo);
  for (const [tag,chave] of [['h3','oceanAboutHook'],['p','oceanAboutIntro'],['h3','oceanAboutFeatures']]) {
    const element=document.createElement(tag);element.textContent=t(chave);corpo.append(element);
  }
  const itens=document.createElement('ul');itens.className='ocean-about-list';
  for (const descricao of t('oceanAboutList').split('|')) {
    const li=document.createElement('li');li.textContent=descricao;itens.append(li);
  }
  corpo.append(itens);
  for (const chave of ['oceanAboutClose','oceanAboutMoments','oceanAboutFree']) {
    const p=document.createElement('p');p.textContent=t(chave);corpo.append(p);
  }
  const licencas=document.createElement('details');
  const resumo=document.createElement('summary');resumo.textContent=t('licenses371');
  const link=document.createElement('a');link.href='./licenses/pix-qr-LICENSE.txt';link.target='_blank';link.rel='noopener noreferrer';link.textContent='QR Code ? LICENSE';
  licencas.append(resumo,link);
  const versao=document.createElement('small');versao.className='ocean-about-version';versao.textContent='v41.0';
  corpo.append(licencas,versao);
  botaoV26(corpo,'OK',()=>fechar(true));
 },{somenteOK:true});
}

// ===== 37.3. DIAGNÓSTICO LOCAL DO DESENVOLVEDOR =====
var fecharDiagnosticoV373;
function abrirDiagnosticoV373(){
 if(!diag.autorizado()) return;
 setMenu3DotsHomeAberto(false);
 void modalSelecao(t('diagTitle'),(corpo,fechar)=>{
  fecharDiagnosticoV373=()=>fechar(null);
  const desenhar=()=>{
   if(!diag.autorizado()){fechar(null);return;}
   diag.painel(corpo,t,()=>({pendentes:filaOffline.length,online:navigator.onLine,grupos:Object.values(cloudGroupsCache),locais:Object.values(state.grupos)}));
  };
  desenhar(); botaoV26(corpo,'OK',()=>fechar(true));
 }).finally(()=>{fecharDiagnosticoV373=undefined;});
}

// ===== 38.2. REVOGAÇÃO COMPARTILHADA E MIGRAÇÃO DO VISITANTE =====
async function revogarConvite382(id, code = null){
  if((!id&&!code)||!currentUser||!exigirOnline())return;
  const sessao = contaSessao;
  const ok=await janelaV364(t(code ? 'revokeQuestion364' : 'revokeSingleQuestion3913'),{titulo:t('inviteRevoke361'),confirmar:true,acao:t('inviteRevoke361'),perigo:true});
  if (!ok || sessao !== contaSessao) return;
  try {
    const { status } = await groupCommand('revokeExternal', code ? { code } : { groupId: id });
    if (sessao !== contaSessao) return;
    if (status === 'revoked') return janelaV364(t('inviteRevoked361'), { titulo:t('success364'), sucesso:true });
    avisoV364(t(status === 'not-found' ? 'noSingleInvite3913' : 'multiError'));
  } catch (error) {
    if (sessao === contaSessao) avisarFalhaConvite(error);
  }
}
// Recibo no perfil privado e criação do grupo na mesma transação: repetição não duplica.
let transferenciaEmCurso = false;
async function oferecerMigracao382(perfil,uid){
  if (transferenciaEmCurso) return perfil;
  let local=await lerVisitante().catch(()=>null);
  const grupos=Object.entries(local?.estado?.grupos||{});
  if(!grupos.length||currentUser?.uid!==uid)return perfil;
  // Login comum não implica autorização; retomada somente na conta de destino.
  if(local.migracaoUid ? local.migracaoUid!==uid : sessionStorage.getItem(chaveIntencao3821)!==uid)return perfil;
  if (grupos.some(([, group]) => !group || typeof group !== 'object' || group.ownerUid ||
      Object.keys(membrosReais(group)).length || Object.keys(group.vinculos || {}).length)) {
    avisoV364(t('migrationInvalidLocal3910'));
    return perfil;
  }
  registrarIntencao3821(null);
  transferenciaEmCurso = true;
  try {
    const aceitou=await modalSelecao(t('migrationTitle382'),(corpo,fechar)=>{
      const p=document.createElement('p');p.textContent=t('migrationText382');corpo.append(p);
      const arquivados=grupos.filter(([id])=>['manual','auto'].includes(local.prefs?.archivedGroups?.[id]?.mode)).length;
      for(const [chave,n] of [['migrationActive382',grupos.length-arquivados],['migrationArchived382',arquivados]]){const l=document.createElement('p');l.textContent=t(chave)+': '+n;corpo.append(l);}
      const cancelar=document.getElementById('v26-cancelar');cancelar.textContent=t('migrationLater382');
      botaoV26(corpo,t('migrationAll382'),()=>fechar(true));
    });
    document.getElementById('v26-cancelar').textContent=t('cancelBtn');
    if(!aceitou||currentUser?.uid!==uid)return perfil;
    const executar=async()=>{
      if (auth.currentUser?.uid !== uid || currentUser?.uid !== uid) throw new Error('Session changed');
      const atual=await lerVisitante();
      if(JSON.stringify(atual)!==JSON.stringify(local))throw new Error('Guest data changed');
      if (local.migracaoUid !== uid) {
        const destino = { ...local, migracaoUid: uid };
        await salvarMigracaoVisitante(destino);
        local = destino;
      }
      const ref=getUserProfileRef(uid);
      const progresso=document.createElement('dialog');progresso.className='aviso-v364';
      const corpo=document.createElement('div');corpo.className='aviso-v364-corpo';const texto=document.createElement('p');corpo.append(texto);progresso.append(corpo);document.body.append(progresso);progresso.addEventListener('cancel',e=>e.preventDefault());progresso.showModal();
      try{
        let feitos=0;
        const destinos = new Map();
        for(const [origem,raw] of grupos){
          texto.textContent=t('migrationProgress382')+' '+feitos+'/'+grupos.length;
          if(currentUser?.uid!==uid||auth.currentUser?.uid!==uid)throw new Error('Session changed');
          // Não inferir vínculo pelo nome de outra conta. Preservar o participante local.
          // Envia a mesma origem em cada tentativa, sem gerar IDs ou datas ao ler históricos antigos.
          const g = { ...raw, pessoas: [...(raw.pessoas || [])] };
          let nome = raw.meuParticipante;
          if (!g.pessoas.includes(nome)) {
            nome = local.nome;
            if (!nome || g.pessoas.includes(nome)) throw new Error('Ambiguous guest participant');
            g.pessoas.push(nome);
          }
          const resultado = await groupCommand('create', {
            guestOrigin: origem, group: g, participant: nome,
            useDefault: nome === local.nome && !raw.guestNomePersonalizado381,
            preferences: {
              language: local.prefs?.language, theme: local.prefs?.theme, defaultCurrency: local.prefs?.defaultCurrency,
              autoArchive: local.prefs?.autoArchive, archive: local.prefs?.archivedGroups?.[origem]
            }
          });
          if (!resultado.group?.id) throw new Error('Migration not confirmed');
          destinos.set(origem, resultado.group.id);
          feitos++;
        }
        const aprendizado=new Aprendizado(['visitante','v38']);await aprendizado.carregar();
        await runTransaction(db,async tx=>{const snap=await tx.get(ref);const remoto=snap.data().categoryLearning||{};const itens=aprendizado.dados.itens||[];if(itens.length){const merged=mesclarAprendizado(remoto,{itens,prefTs:-1});tx.update(ref,{categoryLearning:{...merged,ultimo:remoto.ultimo||0}});}});
        const confirmado=(await getDocFromServer(ref)).data();
        if(auth.currentUser?.uid!==uid||!grupos.every(([id])=>confirmado.guestMigration382?.[id] === destinos.get(id)))throw new Error('Migration not confirmed');
        const finalLocal=await lerVisitante();
        if(JSON.stringify(finalLocal)!==JSON.stringify(local))throw new Error('Guest data changed');
        await salvarCache(['categorias-v34',['visitante','v38']],{dados:{itens:[]},pendente:false,ultimo:0});
        await salvarMigracaoVisitante({estado:{grupoAtivoId:DEFAULT_GROUP_ID,grupos:{}},nome:'',prefs:{},nomeConfirmado:false});
        progresso.close();await janelaV364(t('migrationDone382'),{sucesso:true});return confirmado;
      }finally{progresso.remove();}
    };
    while (currentUser?.uid === uid && auth.currentUser?.uid === uid) {
      try {
        return await (navigator.locks ? navigator.locks.request('splitrao-guest-migration382', executar) : executar());
      } catch (error) {
        console.error('Migração visitante:', error);
        if (auth.currentUser?.uid !== uid) return perfil;
        if (error.reason === 'email-verification-required') {
          avisoV364(t('verifyPending'));
          return perfil;
        }
        const mensagem = error.code === 'unavailable' ? t('groupBackendUnavailable3910') + ' ' : '';
        const tentar = await janelaV364(mensagem + t('migrationError382'), {
          confirmar: true, acao: t('migrationRetry3910'), cancelarTexto: t('migrationLater382')
        });
        if (!tentar) break;
      }
    }
    if (auth.currentUser?.uid === uid) {
      try { return (await getDocFromServer(getUserProfileRef(uid))).data() || perfil; }
      catch (error) { console.warn('Perfil indisponível após a transferência:', error); }
    }
    return perfil;
  } finally {
    transferenciaEmCurso = false;
  }
}
