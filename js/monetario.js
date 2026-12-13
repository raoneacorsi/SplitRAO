// Os valores da interface usam duas casas decimais.
export function unidadesMonetarias(valor) {
  const absoluto = Math.abs(valor);
  return Math.sign(valor) * Math.round((absoluto + absoluto * Number.EPSILON) * 100);
}

function pesoDecimal(valor) {
  const [mantissa, expoente = '0'] = String(valor).split('e');
  const [inteiro, fracao = ''] = mantissa.split('.');
  return { digitos: BigInt(inteiro + fracao), escala: Number(expoente) - fracao.length };
}

function inicioDoDesempate(id, quantidade) {
  let hash = 2166136261;
  for (const caractere of String(id)) hash = Math.imul(hash ^ caractere.codePointAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  return ((hash ^ (hash >>> 13)) >>> 0) % quantidade;
}

export function distribuirUnidades(total, pesos, id) {
  const nomes = Object.keys(pesos).sort();
  const elegiveis = nomes.filter(nome => Number.isFinite(pesos[nome]) && pesos[nome] > 0);
  if (!elegiveis.length || !Number.isSafeInteger(total) || total < 0) return {};

  const decimais = elegiveis.map(nome => pesoDecimal(pesos[nome]));
  const escala = Math.min(...decimais.map(peso => peso.escala));
  const pesosInteiros = decimais.map(peso => peso.digitos * 10n ** BigInt(peso.escala - escala));
  const somaPesos = pesosInteiros.reduce((soma, peso) => soma + peso, 0n);
  const inicio = inicioDoDesempate(id, elegiveis.length);
  const cotas = elegiveis.map((nome, i) => {
    const numerador = BigInt(total) * pesosInteiros[i];
    return {
      nome,
      unidades: Number(numerador / somaPesos),
      resto: numerador % somaPesos,
      ordem: (i - inicio + elegiveis.length) % elegiveis.length
    };
  });
  const saldo = total - cotas.reduce((soma, cota) => soma + cota.unidades, 0);
  cotas.sort((a, b) => a.resto === b.resto ? a.ordem - b.ordem : a.resto > b.resto ? -1 : 1);
  for (let i = 0; i < saldo; i++) cotas[i].unidades++;
  const unidades = new Map(cotas.map(cota => [cota.nome, cota.unidades]));
  return Object.fromEntries(nomes.map(nome => [nome, unidades.get(nome) ?? 0]));
}

export function simplificarTransferencias(saldos) {
  const credores = [];
  const devedores = [];
  for (const { pessoa, saldo } of saldos) {
    if (saldo > 0) credores.push({ pessoa, saldo });
    if (saldo < 0) devedores.push({ pessoa, saldo: -saldo });
  }
  credores.sort((a, b) => b.saldo - a.saldo);
  devedores.sort((a, b) => b.saldo - a.saldo);
  const transferencias = [];
  let i = 0;
  let j = 0;
  while (i < devedores.length && j < credores.length) {
    const devedor = devedores[i];
    const credor = credores[j];
    const unidades = Math.min(devedor.saldo, credor.saldo);
    transferencias.push({ de: devedor.pessoa, para: credor.pessoa, valor: unidades / 100 });
    devedor.saldo -= unidades;
    credor.saldo -= unidades;
    if (devedor.saldo === 0) i++;
    if (credor.saldo === 0) j++;
  }
  return transferencias;
}
