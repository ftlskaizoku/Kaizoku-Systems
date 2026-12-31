// Journal page: every trade taken in backtesting, with all its details
(()=>{
const root=$('journal-view'),old=root.nextElementSibling,[formCard,listCard]=old.children;
const el=(tag,css,parent,text)=>{const n=document.createElement(tag);if(css)n.style.cssText=css;if(text!=null)n.textContent=text;parent?.append(n);return n};
const btn=(text,parent,fn)=>{const b=el('button','width:auto;margin:0',parent,text);b.type='button';b.onclick=fn;return b};
document.head.insertAdjacentHTML('beforeend','<style>#journal-view table{width:100%;border-collapse:collapse;font-size:13px}#journal-view th,#journal-view td{text-align:left;padding:8px;border-bottom:1px solid #27334a;white-space:nowrap}#journal-view tbody tr{cursor:pointer}#journal-view tbody tr.on{background:#1b2740}#journal-view .kz-facts{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}</style>');
// The hand-entry form only appears while editing a trade
const layout=()=>{const on=!!editing;formCard.hidden=!on;old.style.display=on?'block':'none'};
listCard.hidden=true;$('openmanualjournal').closest('.trade').hidden=true;
const top=el('div','',root);top.className='page-heading';el('h1','',el('div','',top),'Trade journal');
const card=el('article','',root),filters=el('div','display:flex;flex-wrap:wrap;gap:10px;align-items:end',card);
const select=(label,options)=>{const w=el('label','margin:0;min-width:150px',filters,label),s=el('select','',w);for(const [t,v] of options)s.add(new Option(t,v));s.onchange=draw;return s};
const session=select('Backtest session',[['All','']]),side=select('Direction',[['All',''],['Long','Long'],['Short','Short']]),outcome=select('Outcome',[['All',''],['Wins','win'],['Losses','loss']]);
const search=el('input','margin:0',el('label','margin:0;flex:1;min-width:160px',filters,'Search notes, tags, pattern'));search.oninput=draw;
for(const [text,id] of [['Export CSV','csv'],['Export backup','backup'],['Import backup','restore']])btn(text,filters,()=>$(id).click());
const summary=el('p','',card),wrap=el('div','overflow:auto',card),detail=el('article','',root);detail.hidden=true;
let picked=null,first=true;
const parse=(s,d)=>{try{return JSON.parse(s)||d}catch{return d}};
const tags=t=>Object.values(parse(t.tags,{})).flat();
const num=v=>v===''||v==null?'—':String(Math.round(Number(v)*1000)/1000);
const r=t=>t.result===''?'open':(Number(t.result)>0?'+':'')+Number(t.result).toFixed(2)+' R';
const money=t=>t.pnl===undefined||t.pnl===''?'—':(Number(t.pnl)<0?'-$':'+$')+Math.abs(Number(t.pnl)).toFixed(2);
const nameOf=id=>!id?'No session':(window.kzSessions||[]).find(s=>s.id===id)?.data.name||'Deleted session';
const when=s=>s?String(s).replace('T',' '):'—';
function draw(){
  const known=(window.kzSessions||[]).map(s=>[s.data.name,s.id]),current=first?localStorage.getItem('kaizoku-backtest')||'':session.value;
  if((window.kzSessions||[]).length||!current)first=false;
  session.replaceChildren(new Option('All',''),...known.map(([n,i])=>new Option(n,i)),new Option('No session','none'));session.value=current;
  const q=search.value.trim().toLowerCase();
  const rows=[...trades].reverse().filter(t=>(!session.value||(t.backtest||'none')===session.value)&&(!side.value||t.side===side.value)&&
    (!outcome.value||(outcome.value==='win'?Number(t.result)>0:Number(t.result)<0))&&(!q||[t.notes,t.pattern,t.setup,...tags(t)].join(' ').toLowerCase().includes(q)));
  const done=rows.filter(t=>t.result!==''),net=done.reduce((s,t)=>s+Number(t.result),0),wins=done.filter(t=>Number(t.result)>0).length,pnl=rows.reduce((s,t)=>s+(Number(t.pnl)||0),0);
  summary.textContent=`${rows.length} trade${rows.length===1?'':'s'} · ${done.length?(100*wins/done.length).toFixed(1)+'% won':'no results'} · ${net>=0?'+':''}${net.toFixed(2)} R · ${pnl<0?'-$':'+$'}${Math.abs(pnl).toFixed(2)}`;
  wrap.replaceChildren();
  if(!rows.length){el('p','color:#91a3bb',wrap,'No trades here yet. Trades you close in replay appear automatically.');detail.hidden=true;layout();return}
  const table=el('table','',wrap),hr=el('tr','',el('thead','',table));
  for(const h of ['Entry time (UTC)','Session','Side','Entry','Exit','Result','P&L','Closed by','Tags'])el('th','',hr,h);
  const body=el('tbody','',table);
  for(const t of rows){const tr=el('tr','',body);if(t.id===picked)tr.className='on';tr.tabIndex=0;
    const cells=[when(t.date),nameOf(t.backtest),t.side,num(t.entryPrice),num(t.exitPrice),r(t),money(t),t.exitReason||'—',tags(t).join(', ')||'—'];
    cells.forEach((v,i)=>el('td',i===5||i===6?'color:'+(Number(t.result)>0?'#48cfae':Number(t.result)<0?'#f27a93':'inherit'):'',tr,v));
    tr.onclick=()=>{picked=t.id;draw()};tr.onkeydown=e=>{if(e.key==='Enter')tr.onclick()}}
  show(rows.find(t=>t.id===picked));layout();
}
function show(t){
  detail.replaceChildren();detail.hidden=!t;if(!t)return;
  el('h2','',detail,`XAUUSD ${t.side} · ${r(t)}`);
  const facts=el('div','',detail);facts.className='kz-facts';
  const entry=Number(t.entryPrice),stop=Number(t.stopPrice),target=Number(t.targetPrice);
  for(const [k,v] of [['Backtest session',nameOf(t.backtest)],['Entry time (UTC)',when(t.date)],['Exit time (UTC)',when(t.exitDate)],['Market session',t.session],
    ['Entry',num(t.entryPrice)],['Stop',num(t.stopPrice)],['Target',num(t.targetPrice)],['Exit',num(t.exitPrice)],['Planned R:R',entry&&stop&&target&&entry!==stop?Math.abs((target-entry)/(entry-stop)).toFixed(2):'—'],
    ['Lots',num(t.lots)],['P&L',money(t)],['Closed by',t.exitReason],['Setup',t.setup],['Pattern',t.pattern],['Asia break',t.asia],['DR / IDR break',t.dr],['Retest',t.retest],['ZMB',t.zmb],['Structure',t.structure],['Zone',t.zone],['Confluence',t.confluence],['10:00 open',t.open10]]){
    const f=el('div','',facts);el('div','color:#91a3bb;font-size:11px',f,k);el('div','',f,v||'—')}
  if(tags(t).length)el('p','',detail,'Tags: '+tags(t).join(', '));
  el('h3','',detail,'Notes');el('p','white-space:pre-wrap',detail,t.notes||'No notes.');
  const shots=[t.image,...parse(t.shots,[])].filter(s=>/^data:image\/(png|jpeg|webp);base64,/.test(s||''));
  const pics=el('div','display:flex;flex-wrap:wrap;gap:8px',detail);
  for(const src of shots){const i=el('img','width:240px;max-width:100%;border-radius:6px;cursor:zoom-in',pics);i.src=src;i.alt='Trade screenshot';
    i.onclick=()=>{const v=el('div','position:fixed;inset:0;z-index:200;background:#000e;display:grid;place-items:center;cursor:zoom-out',document.body);el('img','max-width:96vw;max-height:94vh',v).src=src;v.onclick=()=>v.remove()}}
  const a=el('div','display:flex;gap:8px;margin-top:12px;flex-wrap:wrap',detail);
  btn('Notes, tags and screenshots',a,()=>window.kzJournalOpen(t.id));
  btn('Edit details',a,()=>{edit(t.id);layout();formCard.scrollIntoView({behavior:'smooth'})});
  btn('Delete',a,()=>remove(t.id));
}
$('cancel').addEventListener('click',layout);
const base=render;render=(...args)=>{base(...args);draw()};
draw();
})();
