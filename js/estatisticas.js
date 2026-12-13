// 01. Pesquisa e agregação local, sem dependências de rede.
export const normalizarPesquisa = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function pesquisarGastos(lista, termo) {
  const q=normalizarPesquisa(termo); return q ? lista.filter(g=>normalizarPesquisa(g.descricao).includes(q)) : lista;
}
export function calcularEstatisticas(lista, {inicio='',fim='',categoria='',participante='',granularidade='month'}={}) {
  const linhas=[], categorias=new Map(), evolucao=new Map(), pessoas=new Map();
  const soma=(map,k,v)=>map.set(k,(map.get(k)||0)+v);
  for(const g of lista){
    if(g.tipo==='pagamento'||(categoria&&g.categoria!==categoria))continue;
    if((inicio||fim)&&(!g.data||(inicio&&g.data<inicio)||(fim&&g.data>fim)))continue;
    const partes=g.partes||{};
    if(participante&&g.pagador!==participante&&!Object.hasOwn(partes,participante))continue;
    const valor=participante?(Number(partes[participante])||0):g.valor;
    linhas.push({...g,valor}); soma(categorias,g.categoria,valor);
    {let chave=g.data||'sem-data';if(g.data){if(granularidade==='year')chave=chave.slice(0,4);else if(granularidade==='month')chave=chave.slice(0,7);else if(granularidade==='week'){const d=new Date(chave+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);chave=d.toISOString().slice(0,10);}}soma(evolucao,chave,valor);}
    const add=(n,k,v)=>{if(!n||(participante&&n!==participante))return;const p=pessoas.get(n)||{pago:0,consumido:0};p[k]+=v;pessoas.set(n,p);};
    add(g.pagador,'pago',g.valor);for(const [n,v] of Object.entries(partes))add(n,'consumido',Number(v)||0);
  }
  const total=linhas.reduce((s,g)=>s+g.valor,0), datas=linhas.map(g=>g.data).filter(Boolean).sort();
  const a=inicio||datas[0], b=fim||datas.at(-1);const dias=a&&b?Math.max(1,Math.round((Date.parse(b)-Date.parse(a))/86400000)+1):0;
  return {total,quantidade:linhas.length,media:linhas.length?total/linhas.length:0,diaria:dias?total/dias:0,maior:linhas.reduce((m,g)=>Math.max(m,g.valor),0),categorias:[...categorias].sort((a,b)=>b[1]-a[1]),evolucao:[...evolucao].sort((a,b)=>a[0].localeCompare(b[0])),pessoas:[...pessoas]};
}
