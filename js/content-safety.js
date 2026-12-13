const rasterData = /^data:image\/(?:jpeg|png|webp|gif|avif|bmp);base64,[a-z0-9+/]+={0,2}$/i;

function lerURL(value, base) {
  try { return new URL(value, base); } catch { return null; }
}

export function imagemSegura(value) {
  if (typeof value !== 'string' || !value || /[\u0000-\u0020\u007f]/.test(value)) return '';
  if (rasterData.test(value)) return value;
  if (!/^https:\/\//i.test(value) || value.includes('\\')) return '';
  const url = lerURL(value);
  return url?.protocol === 'https:' && !url.username && !url.password ? url.href : '';
}

export function fonteFotoDiretorio(value) {
  const fonte = imagemSegura(value);
  if (!fonte || !/^(https:\/\/([a-z0-9-]+\.)?googleusercontent\.com\/|data:image\/(jpeg|png|webp);base64,)/i.test(fonte)) return '';
  return fonte;
}

export function adicionarFotoDiretorio(container, value) {
  const fonte = fonteFotoDiretorio(value);
  if (fonte) adicionarImagemAvatar(container, fonte);
}

export function adicionarImagemAvatar(container, fonte) {
  const img = document.createElement('img');
  img.alt = '';
  img.referrerPolicy = 'no-referrer';
  img.addEventListener('error', () => img.remove(), { once: true });
  img.src = fonte;
  container.append(img);
}

export function parametrosConvite(value, current) {
  if (/^[a-z0-9-]+$/i.test(value)) return new URLSearchParams({ convite: value });
  if (/[\u0000-\u0020\u007f]/.test(value)) return null;
  const url = lerURL(value, current);
  if (!url || url.username || url.password ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.origin === new URL(current).origin))) return null;
  return url.searchParams;
}

export const LIMITE_ARQUIVO = 32 * 1024 * 1024;

export function verificarArquivo(file) {
  if (file.size > LIMITE_ARQUIVO) throw new Error('sec10FileTooLarge');
}

const chavesReservadas = new Set(['__proto__', 'constructor', 'prototype']);
export const chaveImportavel = key => typeof key === 'string' && !!key.trim() && !chavesReservadas.has(key);
export const objetoImportavel = x => x !== null && typeof x === 'object' && !Array.isArray(x);

export function arquivoInvalido() { throw new Error('sec10InvalidFile'); }

export function validarEstruturaImportada(root) {
  let quantidade = 0;
  function visitar(value, depth) {
    if (++quantidade > 1_000_000 || depth > 64) arquivoInvalido();
    if (typeof value === 'number' && !Number.isFinite(value)) arquivoInvalido();
    if (!value || typeof value !== 'object') return;
    for (const key of Object.keys(value)) {
      if (chavesReservadas.has(key)) arquivoInvalido();
      visitar(value[key], depth + 1);
    }
  }
  visitar(root, 0);
  return root;
}

export function numeroImportado(value, opcional = false) {
  if (opcional && (value == null || value === '')) return 0;
  if (typeof value === 'string') {
    const s = value.trim();
    if (/^[+-]?\d{1,3}(?:\.\d{3})+,\d+$/.test(s)) value = Number(s.replaceAll('.', '').replace(',', '.'));
    else if (/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s)) value = Number(s.replace(',', '.'));
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER / 100) arquivoInvalido();
  return value;
}

export function lerLinhasCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  let aspas = false, virgulas = 0, pontos = 0;
  for (const char of text) {
    if (char === '"') aspas = !aspas;
    if (aspas) continue;
    if (char === '\n' || char === '\r') break;
    if (char === ',') virgulas++;
    if (char === ';') pontos++;
  }
  const separador = pontos > virgulas ? ';' : ',';
  const linhas = [];
  let linha = [], campo = '', fechou = false, total = 0;
  aspas = false;
  const adicionarCampo = () => {
    if (++total > 1_000_000) arquivoInvalido();
    linha.push(campo.trim());
    campo = '';
    fechou = false;
  };
  const adicionarLinha = () => {
    adicionarCampo();
    if (linha.some(Boolean)) linhas.push(linha);
    linha = [];
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (aspas) {
      if (char !== '"') campo += char;
      else if (text[i + 1] === '"') { campo += '"'; i++; }
      else { aspas = false; fechou = true; }
    } else if (char === separador) adicionarCampo();
    else if (char === '\r' || char === '\n') {
      adicionarLinha();
      if (char === '\r' && text[i + 1] === '\n') i++;
    } else if (char === '"') {
      if (fechou || campo.trim()) arquivoInvalido();
      campo = '';
      aspas = true;
    } else if (!fechou) campo += char;
    else if (char !== ' ' && char !== '\t') arquivoInvalido();
  }
  if (aspas) arquivoInvalido();
  if (campo || linha.length) adicionarLinha();
  const largura = linhas[0]?.length;
  if (linhas.some(row => row.length !== largura)) arquivoInvalido();
  return linhas;
}

export function celulaCSV(value, decimal) {
  const numerico = typeof value === 'number';
  let text = numerico ? (Number.isFinite(value) ? String(value).replace('.', decimal) : '') : String(value ?? '');
  if (!numerico && (/^[\s\p{Cc}\p{Cf}]*[=+@\-＝＋＠－]/u.test(text) || /^[\p{Cc}\p{Cf}]/u.test(text))) {
    text = "'" + text;
  }
  return '"' + text.replaceAll('"', '""') + '"';
}
