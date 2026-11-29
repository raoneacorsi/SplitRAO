// 37.3 — Instrumentação local. UID público: ocultação visual, não autorização de servidor.
const UID = 'Mh68FreiusUW2l48sRifYpz7Hm53';
const PREF = 'splitrao-diagnostico-v373';
let autorizado=false, ativo=false, geracao=0, contadores={}, tempos={};
const listeners=new Set();
const agora=()=>performance.now();
function limpar(){geracao++;contadores={};tempos={};}
function contar(k,n=1){if(ativo)contadores[k]=(contadores[k]||0)+n;}
function marcador(){const g=geracao, ligado=ativo;return(k,n=1)=>{if(ligado&&g===geracao)contar(k,n);};}
function tempo(k){const g=geracao, inicio=ativo?agora():null;let feito=false;return()=>{if(feito||inicio===null||!ativo||g!==geracao)return;feito=true;const ms=agora()-inicio;const a=tempos[k]||{n:0,total:0};tempos[k]={n:a.n+1,total:a.total+ms,ultimo:ms};};}
function sessao(uid){limpar();autorizado=uid===UID;ativo=false;try{ativo=autorizado&&localStorage.getItem(PREF)==='1';}catch(_){} }
function alternar(){if(!autorizado)return;ativo=!ativo;geracao++;try{localStorage.setItem(PREF,ativo?'1':'0');}catch(_){} }
function resumo(ctx){return {versao:'38.3',ativo,online:ctx.online,pendentes:ctx.pendentes,listeners:listeners.size,contadores:{...contadores},tempos:JSON.parse(JSON.stringify(tempos)),grupos:(ctx.grupos.length?ctx.grupos:ctx.locais).map(g=>{try{return new TextEncoder().encode(JSON.stringify(g)).length;}catch(_){return null;}}),origem:ctx.grupos.length?'cache-normalizado':'estado-local'};}
// Não exporta identificadores, nomes, valores financeiros, URLs ou conteúdo dos documentos.
function painel(corpo,t,contexto){
 if(!autorizado)return;
 const el=(tag,txt,classe)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(classe)e.className=classe;return e;};
 const render=()=>{if(!autorizado)return;corpo.replaceChildren();const ctx=typeof contexto==='function'?contexto():contexto;const r=resumo(ctx);
 const botoes=el('div',undefined,'diag-acoes');
 const btn=(label,fn)=>{const b=el('button',t(label),'btn-secondary');b.type='button';b.onclick=()=>{if(autorizado)fn();};botoes.append(b);};
 btn(ativo?'diagStop':'diagStart',()=>{alternar();render();});btn('diagRefresh',render);btn('diagReset',()=>{limpar();render();});btn('diagExport',()=>{const blob=new Blob([JSON.stringify(resumo(typeof contexto==='function'?contexto():contexto),null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download='splitrao-diagnostico.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 corpo.append(el('p',t(ativo?'diagOn':'diagOff')),botoes,el('small',t('diagNote')));
 const sec=(titulo,linhas)=>{corpo.append(el('h3',t(titulo)));const grid=el('div',undefined,'diag-grid');for(const [k,v] of linhas){const item=el('div',undefined,'diag-item');item.append(el('small',t(k)),el('strong',String(v)));grid.append(item);}corpo.append(grid);};
 const ms=k=>r.tempos[k]?`${r.tempos[k].ultimo.toFixed(1)} ms`:'—';const n=k=>r.contadores[k]||0;
 sec('diagTimes',[['diagOpen',ms('abertura')],['diagGroups',ms('grupos')],['diagRender',ms('render')],['diagSync',ms('sync')]]);
 sec('diagFirebase',[['diagReads',n('reads')],['diagWrites',n('writes')],['diagTransactions',n('transactions')],['diagAttempts',n('attempts')],['diagListeners',r.listeners],['diagSnapshots',n('snapshots')],['diagBatches',n('batches')]]);
 sec('diagOffline',[['diagPending',r.pendentes],['diagOps',n('ops')],['diagLots',n('lotes')],['diagFailures',n('falhas')],['diagCacheHit',n('cacheHit')],['diagCacheMiss',n('cacheMiss')]]);
 sec('ivNotifications',[['ivDiagSearch',n('inviteSearches')],['ivDiagCache',n('inviteCache')],['ivDiagTime',ms('inviteSearch')],['ivDiagSent',n('inviteSent')],['ivDiagErrors',n('inviteErrors')]]);
 corpo.append(el('h3',t('diagSizes')),el('small',t('diagSizeNote')));
 r.grupos.forEach((bytes,i)=>{const linha=el('div');linha.append(el('span',`${t('diagGroup')} ${i+1}: ${bytes===null?'—':(bytes/1024).toFixed(1)+' / 1024 KiB'}`));if(bytes!==null){const bar=el('progress');bar.max=1048576;bar.value=Math.min(bytes,bar.max);bar.style.width='100%';linha.append(bar);}corpo.append(linha);});
 };render();
}
export const diagnostico={autorizado:()=>autorizado,sessao,contar,marcador,tempo,painel};
// Encaminha as chamadas originais sem alterar parâmetros, resultados ou política de retry.
export function instrumentarFirestore(sdk){
 const chamada=(nome,k)=>(...args)=>{contar(k);return sdk[nome](...args);};
 function fachada(obj,medir,metodos){const f={};for(const m of metodos)f[m]=(...args)=>{medir(m==='get'?'reads':'writes');const r=obj[m](...args);return r===obj?f:r;};return f;}
 return {getDoc:chamada('getDoc','reads'),getDocFromServer:chamada('getDocFromServer','reads'),setDoc:chamada('setDoc','writes'),deleteDoc:chamada('deleteDoc','writes'),
 runTransaction(db,fn,...rest){if(!ativo)return sdk.runTransaction(db,fn,...rest);const medir=marcador();medir('transactions');return sdk.runTransaction(db,tx=>{medir('attempts');return fn(fachada(tx,medir,['get','set','update','delete']));},...rest);},
 writeBatch(...args){const b=sdk.writeBatch(...args);if(!ativo)return b;const medir=marcador();const f=fachada(b,medir,['set','update','delete']);f.commit=(...a)=>{medir('batches');return b.commit(...a);};return f;},
 onSnapshot(ref,next,error,...rest){const token={};listeners.add(token);let unsub;try{unsub=sdk.onSnapshot(ref,(snap)=>{contar('snapshots');next(snap);},(...args)=>{listeners.delete(token);if(error)error(...args);},...rest);}catch(e){listeners.delete(token);throw e;}return()=>{listeners.delete(token);return unsub();};}
 };
}
