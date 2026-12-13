// 38.3 — diretório opt-in, convites internos e notificações. Nenhum dado Pix é publicado.
import {doc, collection, query, where, getDocsFromServer, getDocFromServer} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { adicionarFotoDiretorio } from './content-safety.js';
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e;};
export const chavePrivacidadeInicial = uid => "splitrao-privacy-review:" + uid;
export function criarConvites({db,auth,t,diag,onSnapshot,online,solicitarIdentidadesConvite,groupCommand,alertasOrcamento,alertasFinanceiros,revisarConflito,abrirGrupo,aposAceitar,aviso,avisarFalhaConvite}){
 let noticeState="loading",uid=null,stop=null,timer=null,recebidos=[],generation=0;
 const ref=(c,id)=>doc(db,c,id), col=c=>collection(db,c);
 const bell=()=>document.getElementById('invite-bell383');
 const valid=d=>d.status==='pending'&&d.expiresAt?.toMillis()>Date.now();
 const signedIn=()=>!!uid&&auth.currentUser?.uid===uid;
 const guard=()=>{if(!signedIn()||!online())throw Error('unavailable');};
 function button(label, fn) {
   const b = el('button', t(label), 'btn-secondary');
   b.type = 'button';
   b.onclick = async () => {
     const session = generation;
     b.disabled = true;
     try {
       await fn();
     } catch (error) {
       if (generation !== session) return;
       if (error.reason === 'invite-revoked') return avisarFalhaConvite(error);
       console.warn('Internal invitation:', error.code || error.message);
       diag.contar('inviteErrors');
       aviso(t(error.reason === 'invite-participant-unavailable' ? 'ivParticipantUnavailable3911' : 'ivError'));
     } finally {
       b.disabled = false;
     }
   };
   return b;
 }
 function financeAlerts(){return signedIn() ? alertasFinanceiros(uid) : [];}
 function count(){const b=bell();if(!b)return;const n=recebidos.filter(valid).length+budgetAlerts().length+financeAlerts().length;b.querySelector('span').textContent=n?String(n):'';b.classList.toggle('hidden',!uid);if(!panel()?.classList.contains('hidden'))renderNotices();}
 function reset(){closePanel();generation++;stop?.();stop=null;clearInterval(timer);uid=null;noticeState="loading";recebidos=[];document.getElementById('modal-convite')?.classList.add('hidden');document.getElementById('invite-body383')?.replaceChildren();count();}
 function start(user){reset();if(!user)return;uid=user.uid;bell().onclick=notifications;count();const g=generation;stop=onSnapshot(query(col('internalInvites'),where('recipient','==',uid),where('status','==','pending')),s=>{if(g!==generation)return;noticeState="ready";recebidos=s.docs.map(x=>({id:x.id,...x.data()}));count();},()=>{noticeState='error';diag.contar('inviteErrors');});timer=setInterval(count,30000);count();bell().onclick=notifications;}
 async function publish(preferences){guard();await groupCommand('saveDirectory',{preferences});}
 let privacyDirty=()=>false, privacyBusy=false;
 async function privacy(body){
  privacyDirty=()=>false;
  body.replaceChildren(); const session=generation, profileUid=uid;
  if(!signedIn()||!navigator.onLine){body.append(el('p',t('ivUnavailable')));return;}
  try{const snap=await getDocFromServer(ref('publicProfiles',uid));if(session!==generation)return;const d=snap.data()||{};const fields={};
  let inicial = false;
  try { inicial = !snap.exists() && localStorage.getItem(chavePrivacidadeInicial(profileUid)) === '1'; } catch { /* Mantém o padrão privado. */ }
  const intro = el('p', t('oceanPrivacyExplanation'), 'ocean-privacy-intro');
  intro.insertAdjacentHTML('afterbegin', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/></svg>');
  body.append(intro);
  if (inicial) body.append(el('p', t('oceanPrivacyIntro')));
  for(const [k,label,v] of [['name','ivName',d.nameOptIn ?? !!d.nameKey],['email','ivEmail',d.emailOptIn ?? !!d.emailKey],['photo','ivPhoto',!!d.showPhoto],['allow','ivAllow',!!d.allow]]){const l=el('label',null,'iv-check');const c=el('input');c.type='checkbox';c.setAttribute('role','switch');c.checked=inicial||v;fields[k]=c;const copy=el('span',null,'ocean-privacy-copy');copy.append(el('strong',t(label)),el('small',t(label+'Description')));l.append(c,copy);body.append(l);}
  let baseline=JSON.stringify(Object.values(fields).map(c=>c.checked));privacyDirty=()=>baseline!==JSON.stringify(Object.values(fields).map(c=>c.checked));body.append(el('small',t('ivPrivacyNote')));const status=el('small');status.setAttribute('role','status');const save=button('accountSave',async()=>{if(session!==generation)return;privacyBusy=true;const values=Object.fromEntries(Object.entries(fields).map(([k,c])=>[k,c.checked]));try{await publish(values);if(session!==generation)return;try { localStorage.removeItem(chavePrivacidadeInicial(profileUid)); } catch { /* O perfil publicado prevalece. */ }baseline=JSON.stringify(Object.values(values));status.textContent=t('ivSaved381');}finally{privacyBusy=false;}});save.className='btn-primary';body.append(save,status);
  }catch(e){if(session===generation)body.replaceChildren(el('small',t('ivError')));}
 }
 async function refreshProfile(){if(signedIn()&&navigator.onLine)await groupCommand('refreshDirectory');}
 async function send(g, target) {
   guard();
   await groupCommand('inviteInternal', { groupId: g.id, recipient: target });
   diag.contar('inviteSent');
 }
 async function change(invite, status) {
   guard();
   const session = generation;
   const details = { inviteId: invite.id, revision: invite.revision ?? null };
   if (status !== 'accepted') {
     await groupCommand(status === 'revoked' ? 'revokeInternal' : 'declineInternal', details);
     diag.contar('inviteActions');
     return;
   }
   const preview = await groupCommand('inspectInternal', details);
   if (generation !== session) return;
   const result = await solicitarIdentidadesConvite([preview], ([{ name, participantId }]) =>
     groupCommand('redeemInternal', { ...details, name, participantId }), () => generation === session);
   if (!result || generation !== session) return;
   diag.contar('inviteActions');
   if (generation === session) await aposAceitar(result.groupId);
 }
 function row(body,p,action){const r=el('div',null,'iv-row');const a=el('span',(p.name||'?').split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase(),'iv-avatar');adicionarFotoDiretorio(a,p.photo);const text=el('div',null,'iv-text');text.append(el('strong',p.name),el('small',p.note||''));r.append(a,text,action);body.append(r);}
 async function pending(group, body) {
   const { invitations } = await groupCommand('pendingDirectory', { groupId: group.id });
   if (invitations.length) body.append(el('small', t('ivPending')));
   for (const invite of invitations) {
     const profile = invite.profile || { name: t('ivUser') };
     row(body, { ...profile, note: new Date(invite.expiresAt).toLocaleDateString() }, button('ivRevoke', async () => {
       const snapshot = await getDocFromServer(ref('internalInvites', invite.id));
       await change({ id: invite.id, ...snapshot.data() }, 'revoked');
       body.replaceChildren();
       await pending(group, body);
     }));
   }
 }
 function mount(body, group) {
   body.replaceChildren();
   const input = el('input');
   input.type = 'text';
   input.autocomplete = 'off';
   input.maxLength = 254;
   input.placeholder = t('ivSearch');
   input.setAttribute('aria-label', t('ivSearch'));
   const results = el('div');
   body.append(input, results);
   let sequence = 0, debounce;
   const session = generation;
   const live = number => session === generation && number === sequence && input.isConnected;
   async function load(number, cursor) {
     if (!live(number)) return;
     if (!signedIn() || !navigator.onLine) {
       results.replaceChildren(el('small', t('ivUnavailable')));
       return;
     }
     const term = input.value.trim();
     if (!cursor) results.replaceChildren();
     try {
       if (!term) {
         results.append(el('small', t('ivHint')));
         const container = el('div');
         await pending(group, container);
         if (live(number)) results.append(container);
         return;
       }
       if (!term.includes('@') && Array.from(norm(term)).length < 3) {
         results.append(el('small', t('ivHint')));
         return;
       }
       if (!cursor) results.append(el('small', t('ivLoading')));
       const end = diag.tempo('inviteSearch');
       const page = await groupCommand('searchDirectory', { term, cursor }).finally(end);
       diag.contar('inviteSearches');
       if (!live(number)) return;
       const sent = await getDocsFromServer(query(col('internalInvites'), where('sender', '==', uid),
         where('groupId', '==', group.id), where('status', '==', 'pending')));
       if (!live(number)) return;
       if (!cursor) results.replaceChildren();
       const invitations = new Map(sent.docs.map(doc => [doc.data().recipient, { id: doc.id, ...doc.data() }]));
       for (const profile of page.results) {
         const id = profile.id;
         const member = group.members?.[id] === true && !!group.vinculos?.[id];
         const existing = invitations.get(id);
         const action = member ? el('small', t('ivMember')) : existing && valid(existing)
           ? button('ivRevoke', async () => { await change(existing, 'revoked'); await load(++sequence); })
           : button('ivSend', async () => {
             await send(group, id);
             if (!live(number)) return;
             input.value = '';
             await load(++sequence);
           });
         row(results, profile, action);
       }
       if (page.cursor) {
         const more = button('ivMore', async () => { more.remove(); await load(number, page.cursor); });
         results.append(more);
       } else if (!results.children.length) results.append(el('small', t('ivNone')));
     } catch (error) {
       if (live(number)) results.replaceChildren(el('small', t(error.code === 'resource-exhausted' ? 'ivSearchRate3911' : 'ivError')));
     }
   }
   input.oninput = () => {
     clearTimeout(debounce);
     const number = ++sequence;
     results.replaceChildren();
     debounce = setTimeout(() => load(number), 500);
   };
   void load(++sequence);
 }
 const panel=()=>document.getElementById('iv-dropdown384');
 let ack={}, ackUid=null;
 function budgetAlerts(){
   if(!signedIn())return [];
   if(ackUid!==uid){ackUid=uid;try{ack=JSON.parse(localStorage.getItem('splitrao-budget-ack384:'+uid)||'{}')||{};}catch{ack={};}}
   const all=alertasOrcamento();let changed=false;
   for(const g of all)if(Object.hasOwn(ack,g.id)&&(!g.excedido||ack[g.id]!==g.periodo)){delete ack[g.id];changed=true;}
   if(changed)saveAck();
   return all.filter(g=>g.excedido&&ack[g.id]!==g.periodo);
 }
 function saveAck(){try{localStorage.setItem('splitrao-budget-ack384:'+uid,JSON.stringify(ack));}catch{}}
 function closePanel(){panel()?.classList.add('hidden');bell()?.setAttribute('aria-expanded','false');}
 function renderNotices(){
   const body=panel();if(!body||!signedIn())return;
   const ds=recebidos.filter(valid), budgets=budgetAlerts(), conflicts=financeAlerts();
   body.replaceChildren();body.setAttribute('aria-label',t('ivNotifications'));
   const heading=el('div',null,'iv-dropdown-heading');heading.append(el('strong',t('ivNotifications')));body.append(heading);
   if(!ds.length&&!budgets.length&&!conflicts.length){const empty=el('div',null,'iv-empty');const symbol=el('div',null,'iv-empty-icon');symbol.append(bell().querySelector('svg').cloneNode(true));empty.append(symbol,el('strong',t(noticeState==='error'?'ivError':noticeState==='loading'?'ivLoading':'ivNoNotifications')));body.append(empty);}
   for(const d of ds){
     const r=el('article',null,'iv-notice');
     const titulo=el('strong',t('oceanGroupInvite'),'iv-notice-title');
     const icone=bell().querySelector('svg').cloneNode(true);
     icone.setAttribute('aria-hidden','true');
     titulo.prepend(icone);
     const mensagem=el('p');
     const template=t(d.senderName?'oceanInviteWithSender':'oceanInviteWithoutSender');
     for(const parte of template.split(/(\{sender\}|\{group\})/)){
       if(parte==='{sender}'||parte==='{group}')mensagem.append(el('strong',parte==='{sender}'?d.senderName:d.groupName));
       else mensagem.append(parte);
     }
     r.append(titulo,mensagem,el('small',t('oceanInviteExpires',{date:new Date(d.expiresAt.toMillis()).toLocaleString(document.documentElement.lang)})));
     const actions=el('div',null,'iv-actions');
     actions.append(button('ivAccept',async()=>{closePanel();await change(d,'accepted');}),button('ivDecline',async()=>{await change(d,'declined');recebidos=recebidos.filter(x=>x.id!==d.id);count();}));
     r.append(actions);body.append(r);
   }
   for(const g of budgets){
     const r=el('article',null,'iv-notice iv-budget384');
     r.append(el('strong',t('ivBudget384'),'iv-budget-title384'),el('p',t('oceanBudgetExceededGroup',{group:g.nome})));
     const valores=el('dl',null,'iv-budget-values');
     for(const [label,value] of [['budgetLimit',g.limite],['budgetSpent',g.gasto],['budgetExceeded',g.valor]]){
       valores.append(el('dt',t(label)),el('dd',value));
     }
     const barra=el('progress',null,'iv-budget-progress');
     barra.max=100;barra.value=100;barra.setAttribute('aria-label',t('oceanBudgetUsed',{percent:g.pct}));
     r.append(valores,barra,el('small',t('oceanBudgetUsed',{percent:g.pct})));
     const actions=el('div',null,'iv-actions');
     actions.append(button('ivBudgetGroup384',async()=>{closePanel();await abrirGrupo(g.id);}),button('ivOK384',async()=>{ack[g.id]=g.periodo;saveAck();count();}));r.append(actions);body.append(r);
   }
   for (const { id, group, entry, waiting } of conflicts) {
     const notice = el('div', null, 'iv-notice');
     const actions = el('div', null, 'iv-actions');
     const review = el('button', t('financeReviewConflict'), 'btn-secondary');
     review.type = 'button';
     review.onclick = () => { closePanel(); void revisarConflito(id); };
     actions.append(review);
     notice.append(el('strong', group), el('p', entry));
     if (waiting) notice.append(el('small', t('financeResolutionPending')));
     notice.append(actions);
     body.append(notice);
   }
 }
 function notifications(){if(!signedIn())return;if(!panel().classList.contains('hidden')){closePanel();return;}renderNotices();panel().classList.remove('hidden');bell().setAttribute('aria-expanded','true');}
 document.addEventListener('click',e=>{if(!panel()?.contains(e.target)&&!bell()?.contains(e.target))closePanel();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel()?.classList.contains('hidden')){e.stopImmediatePropagation();closePanel();bell()?.focus();}},true);

 return {start,reset,mount,privacy,fecharPainel:closePanel,refreshProfile,atualizar:count,privacidadeSuja:()=>privacyDirty(),privacidadeOcupada:()=>privacyBusy};
}
