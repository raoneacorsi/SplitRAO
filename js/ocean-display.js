export function nomeDentroDoLimite(nome, anterior = '') {
  return nome === anterior || [...nome.normalize('NFC')].length <= 20;
}

export function textoDoAcerto({ obs, descricao }) {
  if (typeof obs === 'string' && obs.trim()) return obs;
  if (typeof descricao !== 'string') return '';
  if (/^(?:Pagamento(?: de acerto)?|Pago(?: de liquidación)?|Payment|Settlement payment)$/iu.test(descricao.trim())) return '';
  return /^(?:Pagamento|Pago|Payment) \(([\s\S]*)\)$/u.exec(descricao)?.[1] ?? descricao;
}
