// 01. Ícones vetoriais locais — traço uniforme, sem dependências.
const desenhos = {
  "settings": '<path d="M12 2h1.5l.7 2.5 2 .9 2.3-1.2 2.1 2.1-1.2 2.3.9 2 2.7.7v3l-2.7.7-.9 2 1.2 2.3-2.1 2.1-2.3-1.2-2 .9-.7 2.5h-3l-.7-2.5-2-.9-2.3 1.2-2.1-2.1 1.2-2.3-.9-2-2.7-.7v-3l2.7-.7.9-2-1.2-2.3 2.1-2.1 2.3 1.2 2-.9.7-2.5z" transform="translate(1 0) scale(.92)"/><circle cx="12" cy="12" r="3"/>',
  "sliders": '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="var(--surface)"/><circle cx="15" cy="17" r="2" fill="var(--surface)"/>',
  "shield": '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11zM9 12l2 2 4-4"/>',

  "clock": '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  "user": "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21v-2a8 8 0 0 1 16 0v2\"/>",
  "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-3-12a4 4 0 0 1 0 8\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>",
  "globe": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20\"/>",
  "download": "<path d=\"M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4\"/>",
  "phone": "<rect x=\"6\" y=\"2\" width=\"12\" height=\"20\" rx=\"2\"/><path d=\"M12 18h.01\"/>",
  "key": "<circle cx=\"7.5\" cy=\"15.5\" r=\"5.5\"/><path d=\"m21 2-9.6 9.6M15.5 7.5 19 11l3-3-3.5-3.5\"/>",
  "save": "<path d=\"M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12l4 4v12a2 2 0 0 1-2 2Z\"/><path d=\"M7 3v6h10V3M7 21v-8h10v8\"/>",
  "folder": "<path d=\"M3 7V5h7l2 2h9v13H3z\"/>",
  "currency": "<path d=\"M3 7h18m-4-4 4 4-4 4M21 17H3m4-4-4 4 4 4\"/>",
  "copy": "<rect x=\"8\" y=\"8\" width=\"13\" height=\"13\" rx=\"2\"/><path d=\"M16 8V3H3v13h5\"/>",
  "chart": "<path d=\"M3 21h18M5 17v-5m7 5V7m7 10V3\"/>",
  "logout": "<path d=\"M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7\"/>",
  "link": "<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>",
  "wallet": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"3\"/><path d=\"M21 10h-6a2 2 0 0 0 0 4h6\"/>",
  "file": "<path d=\"M6 3h8l4 4v14H6zM14 3v5h4M9 13h6m-6 4h6\"/>",
  "sparkles": "<path d=\"m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5zM5 2v4M3 4h4\"/>",
  "refresh": "<path d=\"M20 7v5h-5M4 17v-5h5M5 8a8 8 0 0 1 13-3l2 3M4 16l2 3a8 8 0 0 0 13-3\"/>",
  "scale": "<path d=\"M12 3v18M5 21h14M3 7h18M6 7l-4 8h8L6 7Zm12 0-4 8h8l-4-8Z\"/>",
  "dollar": "<path d=\"M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6\"/>",
  "printer": "<path d=\"M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h.01\"/>",
  "camera": "<path d=\"M3 6h5l2-3h4l2 3h5v15H3z\"/><circle cx=\"12\" cy=\"13\" r=\"4\"/>",
  "edit": "<path d=\"m15 5 4 4M4 20l4-1L20 7l-4-4L4 15z\"/>",
  "trash": "<path d=\"M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7\"/>",
  "x": "<path d=\"m6 6 12 12M18 6 6 18\"/>",
  "check": "<path d=\"m5 12 4 4L19 6\"/>",
  "circle": "<circle cx=\"12\" cy=\"12\" r=\"7\"/>",
  "mail": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"m3 6 9 7 9-7\"/>",
  "rocket": "<path d=\"M12 15 9 12c3-6 7-9 12-9 0 5-3 9-9 12ZM9 12l-5 1-1 5 5-2m4-1-1 5-5 1m-1-5-2 5\"/><circle cx=\"16\" cy=\"8\" r=\"1\"/>",
  "categoria-28": "<path d=\"M2 3h2l3 13h12l3-10H5\"/><circle cx=\"9\" cy=\"21\" r=\"1\"/><circle cx=\"18\" cy=\"21\" r=\"1\"/>",
  "categoria-29": "<path d=\"M4 3v7a3 3 0 0 0 6 0V3M7 3v19M20 3c-5 3-5 10 0 10v9\"/>",
  "categoria-30": "<rect x=\"2\" y=\"6\" width=\"20\" height=\"12\" rx=\"4\"/><path d=\"M6 12h6m-3-3v6m7-3h.01m3 2h.01\"/>",
  "categoria-31": "<rect x=\"4\" y=\"3\" width=\"16\" height=\"16\" rx=\"3\"/><path d=\"M4 11h16M8 19v3m8-3v3M8 15h.01m8 0h.01\"/>",
  "categoria-32": "<path d=\"M12 21 3 12a5 5 0 0 1 9-5 5 5 0 0 1 9 5z\"/><path d=\"M4 12h5l2-4 3 8 2-4h4\"/>",
  "categoria-33": "<path d=\"m3 10 9-8 9 8v11H3zM9 21v-8h6v8\"/>",
  "categoria-34": "<path d=\"m2 9 10-5 10 5-10 5zM6 11v6l6 3 6-3v-6m4-2v8\"/>",
  "categoria-35": "<rect x=\"3\" y=\"8\" width=\"18\" height=\"4\" rx=\"1\"/><path d=\"M5 12v9h14v-9M12 8v13M12 8C2 8 6-1 12 8c6-9 10 0 0 0\"/>",
  "categoria-36": "<path d=\"m2 21 10-18 10 18zM8 21l4-8 4 8\"/>",
  "categoria-37": "<path d=\"m8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4a4 4 0 0 1-8 0z\"/>",
  "categoria-38": "<path d=\"m12 2 9 4v6c0 5-5 9-9 10-4-1-9-5-9-10V6zM8 12l3 3 5-6\"/>",
  "categoria-39": "<ellipse cx=\"5\" cy=\"9\" rx=\"2\" ry=\"3\"/><ellipse cx=\"10\" cy=\"5\" rx=\"2\" ry=\"3\"/><ellipse cx=\"15\" cy=\"5\" rx=\"2\" ry=\"3\"/><ellipse cx=\"20\" cy=\"9\" rx=\"2\" ry=\"3\"/><path d=\"M6 18c0-3 4-7 6-7s6 4 6 7c0 5-4 2-6 2s-6 3-6-2z\"/>",
  "categoria-40": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"3\"/><path d=\"M7 12h.01m5 0h.01m5 0h.01\"/>",
  "interface-41": "<path d=\"M10 2h4l.6 2.6 2 .9 2.3-1.4 2.8 2.8-1.4 2.3.9 2L24 12l-2.8 1-.9 2 1.4 2.3-2.8 2.8-2.3-1.4-2 .9L14 22h-4l-.6-2.4-2-.9-2.3 1.4-2.8-2.8 1.4-2.3-.9-2L0 12l2.8-1 .9-2-1.4-2.3 2.8-2.8 2.3 1.4 2-.9z\" transform=\"translate(1 1) scale(.9167)\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
  "interface-42": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"5\" rx=\"1\"/><path d=\"M5 8v13h14V8M10 12h4\"/>",
  "interface-43": "<path d=\"m6 9 6 6 6-6\"/>",
  "interface-44": "<circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path d=\"m16 16 5 5\"/>",
  "interface-45": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"18\" rx=\"2\" ry=\"2\"/><line x1=\"16\" y1=\"2\" x2=\"16\" y2=\"6\"/><line x1=\"8\" y1=\"2\" x2=\"8\" y2=\"6\"/><line x1=\"3\" y1=\"10\" x2=\"21\" y2=\"10\"/>",
  "interface-46": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M16 2v4M8 2v4M3 10h18\"/>",
  "interface-47": "<path d=\"m3 3 18 18M8.5 16.5a5 5 0 0 1 7 0M12 20h.01M2 8a16 16 0 0 1 4-2M10 4a16 16 0 0 1 12 4M15 10a10 10 0 0 1 4 2\"/>",
  "file-down": "<path d=\"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z\"/><path d=\"M14 2v6h6M12 18v-6m-3 3 3 3 3-3\"/>",
  "multi-invite": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M19 8v6m-3-3h6\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>",
  "banknote": "<rect x=\"2\" y=\"6\" width=\"20\" height=\"12\" rx=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/><path d=\"M6 12h.01M18 12h.01\"/>",
  "percent": "<path d=\"m19 5-14 14\"/><circle cx=\"7.5\" cy=\"7.5\" r=\"2.5\"/><circle cx=\"16.5\" cy=\"16.5\" r=\"2.5\"/>",
  "handshake": "<path d=\"m11 17 2 2a2 2 0 0 0 3-3m-2-2 3 3a2 2 0 0 0 3-3l-6-6a2 2 0 0 0-3 0l-2 2a2 2 0 0 1-3-3l3-3a5 5 0 0 1 6 0l2 1 3-1 3 8-3 2M2 12l4 4 3 3a2 2 0 0 0 3-3M2 12l3-8 4 1\"/>",
  "equal": "<path d=\"M5 9h14M5 15h14\"/>",
  "calculator": "<rect x=\"4\" y=\"2\" width=\"16\" height=\"20\" rx=\"2\"/><path d=\"M8 6h8M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14v4M8 18h.01M12 18h.01\"/>",
  "file-up": "<path d=\"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M12 18v-6m-3 3 3-3 3 3\"/>"
};
const porTexto = {
  "loginOpenBtn": "user",
  "authModalTitle": "user",
  "inviteLinkBtn": "link",
  "autoDetectedTag": "sparkles",
  "fetchRateBtn": "refresh",
  "exchangeTitle": "currency",
  "modeEqual": "equal",
  "modeExact": "calculator",
  "modeShares": "percent",
  "updateExpenseBtn": "check",
  "settleBtn": "handshake",
  "settleShort": "handshake",
  "reportBtn": "file",
  "totalsBtn": "chart",
  "globalModalTitle": "globe",
  "copyWhatsAppBtn": "copy",
  "copiedBtn": "check",
  "settleModalTitle": "handshake",
  "printPdfBtn": "printer",
  "quickSettleBtn": "check",
  "converterHeading": "refresh",
  "converterChoose": "folder",
  "converterPeople": "users",
  "converterSend": "rocket",
  "converterDownload": "save",
  "converterReady": "check"
};
const prefixos = ["👤", "👥", "🌐", "📥", "📲", "🔑", "💾", "📂", "💱", "📋", "📊", "🚪", "🔗", "💸", "📄", "✨", "🔄", "⚖️", "💲", "🖨️", "📷", "✎", "🗑", "✓", "✅", "📧", "🚀"];
export function icone(nome, tamanho = 18) {
  return `<svg class="ui-icon" width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${desenhos[nome] || ''}</svg>`;
}
// 02. Preserva traduções como texto, sem interpretar conteúdo do usuário como HTML.
export function textoComIcone(el, texto, chave) {
  if (!el) return;
  const nome = porTexto[chave];
  if (!nome) { el.textContent = texto; return; }
  for (const prefixo of prefixos) if (texto.startsWith(prefixo)) { texto = texto.slice(prefixo.length).trimStart(); break; }
  el.innerHTML = icone(nome);
  el.append(document.createTextNode(texto));
}
export function hidratarIcones() {
  document.querySelectorAll('svg[data-icon]').forEach(el => { el.innerHTML = desenhos[el.dataset.icon] || ''; });
}
