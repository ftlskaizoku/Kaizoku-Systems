// Backtest sessions (own balance, date range and data) and "reset my data"
(()=>{
const ID='kaizoku-backtest',DEF='kaizoku-backtest-def',STASH='kaizoku-stash-',DRAW='kaizoku-chart-drawings';
const root=$('backtests'),openId=()=>localStorage.getItem(ID)||'';
const el=(tag,cls,parent,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;parent?.append(n);return n};
const btn=(text,parent,fn,cls)=>{const b=el('button',cls,parent,text);b.type='button';b.onclick=fn;return b};
const cash=n=>(n<0?'-$':'$')+Math.abs(n).toLocaleString('en-US',{maximumFractionDigits:2});
document.head.insertAdjacentHTML('beforeend','<style>#backtests .kz-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}#backtests .kz-open{border-color:#e8bd69}</style>');
window.kzSessions=[];
const head=el('div','page-heading',root),title=el('div','',head);el('h1','',title,'Backtest sessions');el('p','mut',title,'Each session has its own balance, date range, trades, drawings and replay position.');
const message=el('p','mut',root);message.setAttribute('role','status');
const say=m=>{message.textContent=m};
const form=el('article','',root);const formTitle=el('h2','',form,'New session');const fields=el('div','fields',form);
const input=(label,type,value)=>{const w=el('label','',fields,label),i=el('input','',w);i.type=type;if(type==='number'){i.step='any';i.min='0'}i.value=value;return i};
const name=input('Name','text',''),balance=input('Starting balance ($)','number','10000'),risk=input('Risk per trade (%)','number','1'),
  start=input('Start date','date',''),end=input('End date','date',''),spreadField=input('Broker spread (0 = off)','number','0');
el('p','mut',form,'Spread is the gap between the buy and sell price that a broker charges. Leave it at 0 to ignore it.');
let editing='';
const actions=el('div','actions',form),save=btn('Create and open',actions,submit,'primary'),cancel=btn('Cancel',actions,()=>fill());cancel.hidden=true;
const cards=el('div','kz-cards',root);
function fill(s){
  editing=s?.id||'';formTitle.textContent=s?'Edit session':'New session';save.textContent=s?'Save changes':'Create and open';cancel.hidden=!s;
  const d=s?.data||{name:'',balance:10000,risk:1,start:'',end:'',spread:0};
  name.value=d.name;balance.value=d.balance;risk.value=d.risk;start.value=d.start;end.value=d.end;spreadField.value=d.spread;
}
function remember(id,data){
  localStorage.setItem(ID,id);localStorage.setItem(DEF,JSON.stringify(data));
  localStorage.setItem('kaizoku-account',JSON.stringify({start:data.balance,risk:data.risk}));
}
// Switching saves the current replay, swaps the drawings, and reloads so nothing carries over
async function activate(id,data){
  try{
    pause();clearTimeout(saveTimer);
    if(cursor!==null){await saveChain;await systemSave('sessions',activeSnapshot,snapshot())}
    restoring=true;
    const before=openId();
    if(before!==id){
      localStorage.setItem(STASH+(before||'free'),localStorage.getItem(DRAW)||'[]');
      localStorage.setItem(DRAW,localStorage.getItem(STASH+(id||'free'))||'[]');
    }
    if(id)remember(id,data);else{localStorage.removeItem(ID);localStorage.removeItem(DEF)}
    await window.kzFlushStorage?.();
    sessionStorage.setItem('kz-open','replay');location.reload();
  }catch(e){restoring=false;say('Could not switch session: '+e.message)}
}
async function submit(){
  const data={name:name.value.trim().slice(0,60),balance:Number(balance.value),risk:Number(risk.value),start:start.value,end:end.value,spread:Number(spreadField.value)||0};
  if(!data.name||!(data.balance>0)||!(data.risk>0&&data.risk<=100)||!data.start||!data.end||data.start>data.end||data.spread<0)return say('Enter a name, a balance, a risk percentage, and a start date before the end date.');
  const id=editing||crypto.randomUUID(),isNew=!editing;
  try{
    await systemSave('backtests',id,data);
    if(isNew)return activate(id,data);
    if(id===openId()){remember(id,data);await window.kzFlushStorage?.();sessionStorage.setItem('kz-open','backtests');return location.reload()}
    fill();await load();say('Session saved.');
  }catch(e){say('Not saved: '+e.message)}
}
async function destroy(s){
  const own=trades.filter(t=>t.backtest===s.id);
  if(!confirm(`Delete “${s.data.name}” and its ${own.length} trade(s)? This cannot be undone.`))return;
  try{
    for(const t of own)await post('/api/delete',{id:t.id});
    await post('/api/system/delete',{kind:'sessions',id:'active.'+s.id});
    await post('/api/system/delete',{kind:'backtests',id:s.id});
    localStorage.removeItem(STASH+s.id);
    if(openId()===s.id){restoring=true;localStorage.removeItem(ID);localStorage.removeItem(DEF);localStorage.setItem(DRAW,localStorage.getItem(STASH+'free')||'[]');await window.kzFlushStorage?.();sessionStorage.setItem('kz-open','backtests');return location.reload()}
    await refresh();await load();say('Session deleted.');
  }catch(e){say('Could not delete: '+e.message)}
}
function show(){
  cards.replaceChildren();
  for(const s of window.kzSessions){
    const d=s.data,own=trades.filter(t=>t.backtest===s.id),r=own.reduce((n,t)=>n+(Number(t.result)||0),0),pnl=own.reduce((n,t)=>n+(Number(t.pnl)||0),0),open=s.id===openId();
    const c=el('article',open?'kz-open':'',cards);el('h3','',c,d.name+(open?' · open now':''));
    el('p','mut',c,`${d.start} to ${d.end} · risk ${d.risk}%${d.spread?' · spread '+d.spread:''}`);
    el('p','',c,`Balance ${cash(d.balance+pnl)} (started at ${cash(d.balance)})`);
    el('p','',c,`${own.length} trade${own.length===1?'':'s'} · ${r>=0?'+':''}${r.toFixed(2)} R`);
    const a=el('div','actions',c);btn(open?'Go to replay':'Open',a,()=>open?document.querySelector('[data-tab="replay"]').click():activate(s.id,d),'primary');
    btn('Edit',a,()=>{fill(s);form.scrollIntoView({behavior:'smooth'})});btn('Delete',a,()=>destroy(s));
  }
  if(!window.kzSessions.length)el('p','mut',cards,'No sessions yet. Create one above.');
  if(openId())btn('Leave session (free replay)',cards,()=>activate(''));
  label.textContent=window.kzSessions.find(s=>s.id===openId())?.data.name||'Sessions';
}
const base=render;render=(...args)=>{base(...args);show()};
async function load(){window.kzSessions=await get('/api/system?kind=backtests');show();render()}
const label=btn('Sessions',null,()=>document.querySelector('[data-tab="backtests"]').click());label.title='Backtest sessions';
document.querySelector('.kz-top strong')?.after(label);
// Danger zone: remove my own trades. Other people's data is stored separately and is not touched
const danger=el('article','',root);el('h2','',danger,'Reset my data');
el('p','mut',danger,'Deletes all your trades, their notes, screenshots and reviews, test runs, open and pending orders and saved replay positions. Drawings, indicators and chart settings stay. Other users are not affected. This cannot be undone.');
const backup=el('a','',el('p','',danger),'Download a backup first');backup.href='/api/backup';
const all=el('input','',null);all.type='checkbox';all.style.cssText='width:auto;margin-right:8px';el('label','',danger,'Also delete my backtest sessions').prepend(all);
const word=el('input','',el('label','',danger,'Type DELETE to confirm'));word.autocomplete='off';
const wipe=btn('Delete my trades',danger,async()=>{
  if(word.value!=='DELETE')return say('Type DELETE in the box first.');
  wipe.disabled=true;pause();clearTimeout(saveTimer);restoring=true;
  try{
    await saveChain;await post('/api/reset',{confirm:'DELETE',sessions:all.checked});
    for(const k of ['kaizoku-pnl','kaizoku-study','kaizoku-journal'])localStorage.removeItem(k);
    for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k===DRAW||k.startsWith(STASH)){
      let list=[];try{list=JSON.parse(localStorage.getItem(k))||[]}catch{}
      localStorage.setItem(k,JSON.stringify(list.filter(d=>!d.pending)))}}
    if(all.checked){localStorage.removeItem(ID);localStorage.removeItem(DEF)}
    await window.kzFlushStorage?.();sessionStorage.setItem('kz-open','backtests');location.reload();
  }catch(e){restoring=false;wipe.disabled=false;say('Reset failed: '+e.message)}
});
wipe.style.cssText='background:#7a1f2b;color:#fff';
get('/api/me').then(u=>{$('whoami').textContent=u.email||'Owner (password login)'}).catch(()=>{});
let free=localStorage.getItem('kaizoku-spread');
$('spread').addEventListener('change',()=>{if(!openId())localStorage.setItem('kaizoku-spread',$('spread').value)});
(async()=>{
  try{
    await load();
    await window.kzSystemReady;
    const s=window.kzSessions.find(x=>x.id===openId());
    $('spread').value=s?s.data.spread:free||'0';
    if(s){
      remember(s.id,s.data);$('replaydate').min=s.data.start+'T00:00';
      if(cursor===null)$('replaydate').value=s.data.start+'T00:00';
    }
    // show the candles leading up to the start instead of an empty chart
    if(cursor===null&&!position){await historyStatus();if(!$('loadreplay').disabled)await $('loadreplay').onclick?.()}
    const tab=sessionStorage.getItem('kz-open');sessionStorage.removeItem('kz-open');
    if(tab)document.querySelector(`[data-tab="${tab}"]`)?.click();
  }catch(e){say('Sessions could not be loaded: '+e.message)}
})();
})();
