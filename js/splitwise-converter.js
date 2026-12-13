// Reutiliza o idioma salvo pelo aplicativo principal.
import { converterCategoriaSplitwise } from './category-catalog.js?rev=2';
import { icone, textoComIcone, hidratarIcones } from './icons.js?rev=2';
import { LANG_STORAGE_KEY, createTranslator } from './i18n.js?rev=30';
import { arquivoInvalido, chaveImportavel, lerLinhasCSV, numeroImportado, verificarArquivo } from './content-safety.js';
import { mostrarAmbienteDeTeste } from './environment.js';
import { auth } from './firebase-session.js';
import { escopoImportacao, guardarImportacao } from './offline.js?rev=3';

mostrarAmbienteDeTeste();
const { t, getNomeCategoriaTraduzido } = createTranslator(() => localStorage.getItem(LANG_STORAGE_KEY) || 'pt');
document.documentElement.lang = localStorage.getItem(LANG_STORAGE_KEY) || 'pt';
document.querySelectorAll('[data-i18n]').forEach(el => { textoComIcone(el, t(el.dataset.i18n), el.dataset.i18n); });
hidratarIcones();
document.getElementById('grupo-nome').value = t('converterDefault');

function avisoConversor364(mensagem){
  const d=document.createElement('dialog'); d.className='aviso-conversor364';
  const h=document.createElement('h2'); h.textContent=t('notice364');
  const p=document.createElement('p'); p.textContent=mensagem;
  const b=document.createElement('button'); b.type='button'; b.textContent='OK'; b.onclick=()=>d.close();
  d.append(h,p,b); document.body.append(d); d.addEventListener('close',()=>d.remove(),{once:true}); d.showModal();
}
if (localStorage.getItem('raodev_splitwise_pending_import') !== null) {
  avisoConversor364(t('splitwiseLegacyNotice'));
}
await auth.authStateReady();
let usuarioDaImportacao;

function normalizarTexto(texto) {
  return (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const nomeCategoriaConversor = getNomeCategoriaTraduzido;

const dropzone = document.getElementById('dropzone');
const csvInput = document.getElementById('csv-input');
const painelConfig = document.getElementById('painel-config');
const grupoNomeInput = document.getElementById('grupo-nome');
const mapeamentoNomesDiv = document.getElementById('mapeamento-nomes');
const resumoDiv = document.getElementById('resumo');
const btnEnviarApp = document.getElementById('btn-enviar-app');
const btnBaixar = document.getElementById('btn-baixar');

let dadosExtraidos = null;

function lerCSV(conteudoTexto, nomeArquivo) {
  const linhas = lerLinhasCSV(conteudoTexto);
  if (linhas.length < 2) return avisoConversor364(t('converterEmpty'));

  const cabecalho = linhas[0];
  const formatos = [/^(date|data)$/, /^(description|descricao|descripcion)$/,
    /^(category|categoria)$/, /^(cost|valor|amount|custo|costo)$/, /^(currency|moeda|moneda)$/];
  if (cabecalho.length < 6 || formatos.some((re, i) => !re.test(normalizarTexto(cabecalho[i])))) arquivoInvalido();
  const pessoas = cabecalho.slice(5);
  if (pessoas.some(p => !chaveImportavel(p)) || new Set(pessoas.map(normalizarTexto)).size !== pessoas.length) arquivoInvalido();
  const lancamentos = [];
  const moedas = new Set();
  const contagemCategorias = Object.create(null);
  let lacunasSplitwise = 0;
  const registrarLacuna = () => { lacunasSplitwise++; };

  for (let i = 1; i < linhas.length; i++) {
    const cols = linhas[i];

    const [dataIso, descricao, categoriaRaw, custoStr] = cols;
    if (['saldo total', 'total balance'].includes(normalizarTexto(descricao))) continue;
    const valor = numeroImportado(custoStr);
    if (!descricao || !/^[A-Z]{3}$/i.test(cols[4]) || valor <= 0) arquivoInvalido();
    const moeda = cols[4].toUpperCase();
    moedas.add(moeda);

    const [ano, mes, dia] = dataIso.split('-');
    const dataBr = (ano && mes && dia) ? `${dia}/${mes}/${ano}` : dataIso;

    const saldos = {};
    pessoas.forEach((p, idx) => {
      saldos[p] = Math.round(numeroImportado(cols[5 + idx], true) * 100) / 100;
    });

    const quemRecebe = pessoas.filter(p => saldos[p] > 0.005);
    const quemDeve = pessoas.filter(p => saldos[p] < -0.005);

    const ehPagamento = normalizarTexto(categoriaRaw).includes('pagamento') ||
      normalizarTexto(categoriaRaw).includes('payment');

    if (ehPagamento && quemRecebe.length === 1 && quemDeve.length === 1) {
      lancamentos.push({
        id: `pgt_${Date.now()}_${i}`,
        tipo: 'pagamento',
        data: dataBr,
        descricao,
        valor,
        moeda,
        deOrig: quemRecebe[0],
        paraOrig: quemDeve[0]
      });
      continue;
    }

    const pagador = quemRecebe.length === 0 && quemDeve.length === 0 ? null : (quemRecebe[0] || pessoas[pessoas.length - 1]);
    const divisao = {};
    const participantes = [];

    quemDeve.forEach(p => {
      divisao[p] = Math.abs(saldos[p]);
      participantes.push(p);
    });

    const parteDoPagador = Math.round((valor - (saldos[pagador] || 0)) * 100) / 100;
    if (pagador && parteDoPagador > 0.005) {
      divisao[pagador] = parteDoPagador;
      participantes.unshift(pagador);
    }

    const categoriaFinal = converterCategoriaSplitwise(categoriaRaw, descricao, registrarLacuna);
    contagemCategorias[categoriaFinal] = (contagemCategorias[categoriaFinal] || 0) + 1;

    lancamentos.push({
      id: `gst_${Date.now()}_${i}`,
      tipo: 'despesa',
      data: dataBr,
      descricao,
      categoria: categoriaFinal,
      valor,
      moeda,
      pagadorOrig: pagador,
      modoDivisao: 'exato',
      participantesOrig: participantes,
      divisaoOrig: divisao
    });
  }

  if (moedas.size > 1) return avisoConversor364(t('mixedImport'));
  dadosExtraidos = { pessoas, lancamentos, moedaBase: moedas.values().next().value || 'BRL' };

  grupoNomeInput.value = nomeArquivo
    .replace(/\.csv$/i, '')
    .replace(/Exportação do Splitwise para /i, '')
    .replace(/Splitwise export for /i, '');

  // Cabeçalhos CSV são dados externos, nunca HTML executável.
  mapeamentoNomesDiv.replaceChildren();
  for (const p of pessoas) {
    const campo = document.createElement('div'); campo.className = 'field';
    const label = document.createElement('label');
    const nome = document.createElement('em'); nome.textContent = p;
    label.append(t('converterOriginal') + ' ', nome);
    const input = document.createElement('input'); input.type = 'text';
    input.className = 'apelido-input'; input.dataset.orig = p;
    input.value = p.split(' ')[0]; input.placeholder = t('converterName');
    campo.append(label, input); mapeamentoNomesDiv.append(campo);
  }

  const resumoCats = Object.entries(contagemCategorias)
    .map(([cat, qtd]) => `${nomeCategoriaConversor(cat)}: ${qtd}`)
    .join(' • ');

  resumoDiv.innerHTML = `
    <strong>${icone('check',16)} ${t('converterReady', { n: lancamentos.length }).replace(/^✅\s*/, '')}</strong><br>
    <small></small>
  `;
  resumoDiv.querySelector('small').textContent = resumoCats || t('converterPayments');
  if (lacunasSplitwise) {
    const aviso = document.createElement('p');
    aviso.textContent = t('splitwiseCategoryGaps', { n: lacunasSplitwise });
    resumoDiv.append(aviso);
  }
  painelConfig.classList.remove('hidden');
}

function montarEstruturaSplitRAO() {
  const mapaApelidos = {};
  document.querySelectorAll('.apelido-input').forEach(inp => {
    mapaApelidos[inp.dataset.orig] = inp.value.trim() || inp.dataset.orig;
  });

  const grupoId = 'grp_' + Date.now();
  const nomeGrupo = grupoNomeInput.value.trim() || t('converterImported');
  const pessoasMapeadas = dadosExtraidos.pessoas.map(p => mapaApelidos[p]);
  if (pessoasMapeadas.some(p => !chaveImportavel(p)) ||
      new Set(pessoasMapeadas.map(normalizarTexto)).size !== pessoasMapeadas.length) arquivoInvalido();

  const gastosMapeados = dadosExtraidos.lancamentos.map(item => {
    if (item.tipo === 'pagamento') {
      const deNome = mapaApelidos[item.deOrig] || item.deOrig;
      const paraNome = mapaApelidos[item.paraOrig] || item.paraOrig;
      return {
        id: item.id,
        tipo: 'pagamento',
        data: item.data,
        descricao: item.descricao,
        valor: item.valor,
        moeda: item.moeda,
        taxaCambio: 1,
        valorBRL: item.valor,
        de: deNome,
        para: paraNome
      };
    }

    const novaDivisao = {};
    for (const [pessoa, val] of Object.entries(item.divisaoOrig || {})) {
      const nomePessoa = mapaApelidos[pessoa] || pessoa;
      novaDivisao[nomePessoa] = val;
    }

    return {
      id: item.id,
      tipo: 'despesa',
      data: item.data,
      descricao: item.descricao,
      categoria: item.categoria,
      valor: item.valor,
      moeda: item.moeda,
      taxaCambio: 1,
      valorBRL: item.valor,
      pagador: item.pagadorOrig ? (mapaApelidos[item.pagadorOrig] || item.pagadorOrig) : null,
      pagadorNaoIdentificado: item.pagadorOrig === null,
      modoDivisao: item.modoDivisao || 'exato',
      participantes: (item.participantesOrig || []).map(p => mapaApelidos[p] || p),
      divisao: novaDivisao
    };
  });

  return {
    grupoAtivoId: grupoId,
    grupos: {
      [grupoId]: {
        id: grupoId,
        nome: nomeGrupo,
        moedaBase: dadosExtraidos.moedaBase,
        pessoas: pessoasMapeadas,
        gastos: gastosMapeados
      }
    }
  };
}

dropzone.addEventListener('click', () => csvInput.click());
csvInput.addEventListener('change', (e) => {
  const arquivo = e.target.files[0];
  if (!arquivo) return;
  dadosExtraidos = null;
  painelConfig.classList.add('hidden');
  leituraAtual = null;
  try { verificarArquivo(arquivo); }
  catch (error) { return avisoConversor364(t(error.message)); }
  usuarioDaImportacao = auth.currentUser;
  const usuario = usuarioDaImportacao;
  const leitor = new FileReader();
  leitor.onload = (ev) => {
    if (leitor !== leituraAtual) return;
    try { lerCSV(ev.target.result, arquivo.name); }
    catch { avisoConversor364(t('sec10InvalidFile')); }
    usuarioDaImportacao = usuario;
  };
  leitor.onerror = () => {
    if (leitor === leituraAtual) avisoConversor364(t('sec10InvalidFile'));
  };
  leituraAtual = leitor;
  leitor.readAsText(arquivo, 'UTF-8');
});

let leituraAtual;
btnEnviarApp.addEventListener('click', async () => {
  if (!dadosExtraidos || leituraAtual?.readyState !== FileReader.DONE) return;
  if (usuarioDaImportacao !== auth.currentUser) return avisoConversor364(t('splitwiseSessionChanged'));
  btnEnviarApp.disabled = true;
  try {
    await guardarImportacao(escopoImportacao(usuarioDaImportacao?.uid), montarEstruturaSplitRAO());
    window.location.href = 'index.html';
  } catch (error) {
    avisoConversor364(t(error.message === 'sec10InvalidFile' ? error.message :
      error.name === 'ConstraintError' ? 'splitwisePendingExists' : 'offlineLocalError'));
  } finally {
    btnEnviarApp.disabled = false;
  }
});

btnBaixar.addEventListener('click', () => {
  if (!dadosExtraidos) return;
  let estruturaFinal;
  try { estruturaFinal = montarEstruturaSplitRAO(); }
  catch { return avisoConversor364(t('sec10InvalidFile')); }
  const blob = new Blob([JSON.stringify(estruturaFinal, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${(grupoNomeInput.value.trim() || 'grupo-importado').toLowerCase().replace(/\s+/g, '-')}.json`;
  link.click();
});
