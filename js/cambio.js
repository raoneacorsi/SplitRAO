// 01. Uma tabela USD por dispositivo, sem Firestore.
const KEY='splitrao-fx-table-v1';
let memoria=null, pendente=null;
function valida(t){return t && Number.isFinite(t.updated) && Number.isFinite(t.next) && t.rates?.USD===1 && Object.values(t.rates).every(v=>Number.isFinite(v)&&v>0);}
function cache(){if(valida(memoria))return memoria;try{const t=JSON.parse(localStorage.getItem(KEY));if(valida(t))return memoria=t;}catch{}return null;}
export async function tabelaCambio(force=false){
  const anterior=cache();
  if(!force&&anterior&&Date.now()<anterior.next*1000)return {...anterior,cached:true};
  if(pendente)return pendente;
  pendente=(async()=>{try{
    const res=await fetch('https://open.er-api.com/v6/latest/USD',{signal:AbortSignal.timeout(12000)});
    if(!res.ok)throw Error('FX unavailable');const d=await res.json();
    const t={rates:d.rates,updated:d.time_last_update_unix,next:d.time_next_update_unix};
    if(d.result!=='success'||!valida(t))throw Error('Invalid FX table');memoria=t;try{localStorage.setItem(KEY,JSON.stringify(t));}catch{}return {...t,cached:false};
  }catch(e){if(anterior)return {...anterior,cached:true};throw e;}})();
  try{return await pendente;}finally{pendente=null;}
}
// 02. Taxas cruzadas; nunca modifica cotações históricas.
export async function taxaCambioAtual(origem,destino){if(origem===destino)return 1;const t=await tabelaCambio();const taxa=t.rates[destino]/t.rates[origem];if(!Number.isFinite(taxa)||taxa<=0)throw Error('Invalid FX rate');return taxa;}
