// ===== 01. NORMALIZAÇÃO E LIMITE DO APRENDIZADO =====
import {lerCache, salvarCache} from './offline.js?rev=2';
export const LIMITE = 500;
const DIA = 86400000;
const categorias = new Set(['Mercado','Comer fora','Entretenimento','Transporte','Saúde','Casa','Educação','Presentes','Lazer','Vestuário','Seguros / Impostos','Animais de estimação','Geral']);
export const normalizar = s => String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function mesclar(a={},b={}) {
  const limpar = Math.max(a.limpar||0,b.limpar||0);
  const mapa = new Map();
  for(const e of [...(a.itens||[]),...(b.itens||[])]) {
    if(!e || typeof e.chave!=='string' || e.chave.length>120 || !categorias.has(e.cat) || !Number.isFinite(e.ts) || e.ts<=limpar) continue;
    const anterior=mapa.get(e.chave);
    if(!anterior || e.ts>=anterior.ts) mapa.set(e.chave,e);
  }
  const pref = (b.prefTs||0)>=(a.prefTs||0) ? b:a;
  return {limpar,itens:[...mapa.values()].sort((x,y)=>y.ts-x.ts).slice(0,LIMITE),ativo:pref.ativo!==false,prefTs:pref.prefTs||0};
}
export function sugerir(dados,descricao,padrao) {
  if(dados.ativo===false) return padrao;
  const chave=normalizar(descricao);
  const exato=dados.itens.find(e=>e.chave===chave);
  if(exato) return exato.cat;
  // Prefixo inteiro, sem sobrepor uma categoria específica do dicionário.
  const prefixo=dados.itens.filter(e=>e.chave.length>=4 && chave.startsWith(e.chave+' ')).sort((a,b)=>b.chave.length-a.chave.length)[0];
  return prefixo && (!padrao || padrao==='Geral' || padrao===prefixo.cat) ? prefixo.cat:padrao;
}
// ===== 02. ESTADO DURÁVEL POR USUÁRIO =====
export class Aprendizado {
  constructor(uid){this.uid=uid;this.dados=mesclar();this.pendente=false;this.ultimo=0;this.rev=0;this.ocupado=false;this.tentativa=0;this.gravacao=Promise.resolve();}
  async carregar(){const c=await lerCache(['categorias-v34',this.uid]);if(c){this.dados=mesclar(c.dados);this.pendente=!!c.pendente;this.ultimo=c.ultimo||0;}}
  salvar(){const c=structuredClone({dados:this.dados,pendente:this.pendente,ultimo:this.ultimo});this.gravacao=this.gravacao.catch(()=>{}).then(()=>salvarCache(['categorias-v34',this.uid],c));return this.gravacao;}
  receber(remoto){if(!remoto)return;this.dados=mesclar(remoto,this.dados);this.ultimo=Math.max(this.ultimo,remoto.ultimo||0);return this.salvar();}
  mudar(){this.pendente=true;this.rev++;return this.salvar();}
  aprender(desc,cat){const chave=normalizar(desc);if(!this.dados.ativo||chave.length<2||chave.length>120||!categorias.has(cat)||this.dados.itens.some(e=>e.chave===chave&&e.cat===cat))return;this.dados=mesclar(this.dados,{itens:[{chave,cat,ts:Math.max(Date.now(),this.dados.limpar+1)}],prefTs:-1});return this.mudar();}
  ativar(ativo){if(this.dados.ativo===ativo)return;this.dados.ativo=ativo;this.dados.prefTs=Math.max(Date.now(),this.dados.prefTs+1);return this.mudar();}
  limpar(){this.dados.limpar=Math.max(Date.now(),this.dados.limpar+1,...this.dados.itens.map(e=>e.ts));this.dados.itens=[];return this.mudar();}
  async sincronizar(enviar){if(!this.pendente||this.ocupado||Date.now()-this.ultimo<DIA||Date.now()-this.tentativa<3600000)return;this.tentativa=Date.now();this.ocupado=true;const rev=this.rev;try{await this.gravacao;const resultado=await enviar(structuredClone(this.dados));if(!resultado){this.ultimo=Date.now();await this.salvar();return;}this.dados=mesclar(resultado,this.dados);this.ultimo=resultado.ultimo;if(this.rev===rev)this.pendente=false;await this.salvar();}finally{this.ocupado=false;}}
}
