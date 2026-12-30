(()=>{
const META='kaizoku-journal',GROUPS='kaizoku-tag-groups';
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch{return d}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{note('Browser storage is full. Close some open notes or remove screenshots.');return false}};
let groups=read(GROUPS,{'Confidence':['High Confidence','Medium Confidence','Low Confidence','Very Low Confidence'],'Trade Rating':['Excellent','Good','Average','Poor','Bad'],'Confluences':['Liquidity sweep','Supply zone','Demand zone','Imbalance']});
const el=(tag,css,parent,text)=>{const n=document.createElement(tag);n.style.cssText=css;if(text!=null)n.textContent=text;parent?.append(n);return n};
const btn=(text,parent,fn,css='')=>{const b=el('button','min-height:28px;width:auto;margin:0;padding:3px 9px;font-size:12px;'+css,parent,text);b.type='button';b.onclick=fn;return b};
const panel=el('aside','position:fixed;top:52px;bottom:8px;right:8px;width:min(350px,94vw);z-index:90;overflow:auto;background:#0b0d12;border:1px solid #262b36;border-radius:10px;padding:12px;font-size:13px;color:#e6e9f0',document.body);panel.hidden=true;
let id=null,entry=null,tab='Tags',message='',timer,managing=false;
const note=m=>{message=m;const n=panel.querySelector('[data-note]');if(n)n.textContent=m};
const parse=(s,d)=>{try{return JSON.parse(s)||d}catch{return d}};
const closedRow=()=>trades.find(t=>t.id===id);
function load(){const t=closedRow();if(t)return {notes:t.notes||'',tags:parse(t.tags,{}),shots:[t.image,...parse(t.shots,[])].filter(Boolean),pattern:t.pattern||''};
  return {notes:'',tags:{},shots:[],pattern:'',...read(META,{})[id]}}
const toRow=(t,e)=>({...t,notes:e.notes,pattern:e.pattern,tags:JSON.stringify(e.tags),image:e.shots[0]||'',shots:JSON.stringify(e.shots.slice(1))});
// open trades are kept in the browser; closed trades are saved to the database
function save(){const t=closedRow();
  if(!t){const all=read(META,{});all[id]=entry;if(write(META,all))note('Saved until the trade closes.');return}
  const row=toRow(t,entry);clearTimeout(timer);timer=setTimeout(async()=>{try{await post('/api/save',row);await refresh();note('Saved to your journal.')}catch(e){note('Not saved: '+e.message)}},600)}
function shrink(source,w,h){const k=Math.min(1,1100/w),c=document.createElement('canvas');c.width=w*k;c.height=h*k;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);g.drawImage(source,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.75)}
function addShot(data){if(entry.shots.length>=4)return note('A trade holds 4 screenshots.');entry.shots.push(data);tab='Media';save();draw()}
function capture(){const host=$('goldchart'),r=host.getBoundingClientRect();if(!r.width)return note('Open the chart first.');
  const c=document.createElement('canvas');c.width=r.width;c.height=r.height;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);
  for(const layer of host.querySelectorAll('canvas')){const b=layer.getBoundingClientRect();if(layer.width&&b.width)g.drawImage(layer,b.left-r.left,b.top-r.top,b.width,b.height)}
  addShot(shrink(c,c.width,c.height))}
const upload=el('input','display:none',document.body);upload.type='file';upload.accept='image/png,image/jpeg,image/webp';
upload.onchange=()=>{const f=upload.files[0];if(!f)return;const img=new Image();img.onload=()=>{addShot(shrink(img,img.width,img.height));URL.revokeObjectURL(img.src)};img.src=URL.createObjectURL(f);upload.value=''};
async function manage(name,old){
  const answer=prompt('Rename “'+old+'” (empty removes it from the list)',old);if(answer===null)return;const next=answer.trim().slice(0,40);
  if(next===old||(next&&groups[name].includes(next)))return;
  groups[name]=next?groups[name].map(x=>x===old?next:x):groups[name].filter(x=>x!==old);write(GROUPS,groups);
  if(next){const swap=tags=>{if(!tags[name]?.includes(old))return false;tags[name]=tags[name].map(x=>x===old?next:x);return true};
    swap(entry.tags);const all=read(META,{});for(const m of Object.values(all))swap(m.tags||{});write(META,all);
    try{for(const t of trades){const tags=parse(t.tags,{});if(swap(tags))await post('/api/save',{...t,tags:JSON.stringify(tags)})}await refresh()}catch(e){note('Some past trades kept the old name: '+e.message)}}
  draw()}
function draw(){
  panel.replaceChildren();const t=closedRow(),head=el('div','display:flex;justify-content:space-between;align-items:center',panel);
  const live=position&&(position.jid||position.id)===id?position:null,order=(window.kaizokuDrawings||[]).find(d=>d.jid===id);
  const src=t?{side:t.side,entry:t.entryPrice,stop:t.stopPrice,target:t.targetPrice,session:t.session}:live||order||{};
  el('strong','',head,'XAUUSD '+(src.side==='Short'?'sell':'buy')+(t?' · closed '+Number(t.result).toFixed(2)+' R':live?' · open':' · pending'));btn('✕',head,()=>{panel.hidden=true});
  const notes=el('textarea','width:100%;min-height:80px;margin:8px 0;box-sizing:border-box',panel);notes.placeholder='Why this trade?';notes.value=entry.notes;notes.oninput=()=>{entry.notes=notes.value;save()};
  const actions=el('div','display:flex;gap:6px',panel);btn('Screenshot chart',actions,capture,'background:#1d4ed8;color:#fff');btn('Upload',actions,()=>upload.click());
  const tabs=el('div','display:flex;gap:4px;margin:10px 0',panel);for(const n of ['Tags','Details','Media'])btn(n,tabs,()=>{tab=n;draw()},'flex:1;'+(n===tab?'background:#2a3242':''));
  if(tab==='Tags'){
    for(const [name,list] of Object.entries(groups)){const box=el('div','margin-bottom:10px',panel);el('div','color:#91a3bb;margin-bottom:4px',box,name);const chips=el('div','display:flex;flex-wrap:wrap;gap:4px',box);
      for(const tag of list){const on=(entry.tags[name]||[]).includes(tag);btn((on?'✓ ':'')+tag,chips,()=>{if(managing)return manage(name,tag);const set=entry.tags[name]||[];entry.tags[name]=on?set.filter(x=>x!==tag):[...set,tag];save();draw()},on?'background:#14532d;color:#fff':'')}
      const add=el('input','width:110px;margin:0;font-size:12px;padding:3px 6px',chips);add.placeholder='New tag ↵';add.maxLength=40;
      add.onkeydown=e=>{const v=add.value.trim();if(e.key!=='Enter'||!v||list.includes(v))return;list.push(v);write(GROUPS,groups);draw()}}
    btn(managing?'Done editing tags':'Edit tags',panel,()=>{managing=!managing;draw()},'margin-bottom:6px');
    if(managing)el('div','color:#e8b96b;margin-bottom:6px',panel,'Click a tag to rename it. Leave the name empty to remove it from the list.');
    const group=el('input','width:100%;margin:0;box-sizing:border-box',panel);group.placeholder='+ New tag group ↵';group.maxLength=40;
    group.onkeydown=e=>{const v=group.value.trim();if(e.key!=='Enter'||!v||groups[v])return;groups[v]=[];write(GROUPS,groups);draw()}
  }else if(tab==='Details'){
    for(const [k,v] of [['Asset','XAUUSD'],['Side',src.side],['Session',src.session],['Entry',src.entry],['Lots',live?.lots??order?.lots],['Stop loss',src.stop],['Take profit',src.target]]){if(v===undefined||v==='')continue;const row=el('div','display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #1d2330',panel);el('span','color:#91a3bb',row,k);el('span','',row,typeof v==='number'?String(Math.round(v*1000)/1000):String(v))}
    const s=el('label','display:block;margin-top:10px',panel,'Strategy / pattern'),i=el('input','width:100%;margin:4px 0;box-sizing:border-box',s);i.value=entry.pattern;i.maxLength=60;i.oninput=()=>{entry.pattern=i.value;save()}
  }else{
    if(!entry.shots.length)el('p','color:#91a3bb',panel,'No screenshots yet.');
    entry.shots.forEach((data,n)=>{const box=el('div','position:relative;margin-bottom:8px',panel),img=el('img','width:100%;border-radius:6px;cursor:zoom-in',box);img.src=data;
      img.onclick=()=>{const v=el('div','position:fixed;inset:0;z-index:200;background:#000e;display:grid;place-items:center;cursor:zoom-out',document.body);el('img','max-width:96vw;max-height:94vh',v).src=data;v.onclick=()=>v.remove()};
      btn('✕',box,()=>{entry.shots.splice(n,1);save();draw()},'position:absolute;top:4px;right:4px')})}
  el('div','margin-top:8px;font-size:11px;color:#91a3bb',panel,message).dataset.note='';
}
window.kzJournalOpen=key=>{id=key;message='';entry=load();tab='Tags';panel.hidden=false;draw()};
const base=finish;
finish=async(exit,time,reason)=>{const p=position;await base(exit,time,reason);if(!p||position)return;
  const key=p.jid||p.id,all=read(META,{}),m=all[key];if(!m)return;const t=trades.find(x=>x.id===p.id);if(!t)return;
  try{await post('/api/save',toRow(t,{shots:[],tags:{},pattern:'',...m,notes:[m.notes,t.notes].filter(Boolean).join('\n')}));delete all[key];write(META,all);await refresh();if(id===key){id=p.id;entry=load();draw()}}
  catch(e){simMessage('Trade saved, but its notes and tags were not: '+e.message)}};
const open=document.createElement('button');open.type='button';open.textContent='Trade journal';
open.onclick=()=>{const key=position?(position.jid||position.id):(window.kaizokuDrawings||[]).find(d=>d.pending&&d.jid)?.jid||[...trades].sort((a,b)=>b.date.localeCompare(a.date))[0]?.id;if(key)window.kzJournalOpen(key);else simMessage('Place a trade first.')};
document.querySelector('.kz-bottom').append(open);
const history=$('history'),pick=document.createElement('select');pick.setAttribute('aria-label','Filter by tag');history.before(pick);
const tagsOf=t=>Object.values(parse(t?.tags,{})).flat();
function decorate(){
  const chosen=pick.value,all=[...new Set(trades.flatMap(tagsOf))].sort();pick.replaceChildren(new Option('All tags',''),...all.map(x=>new Option(x,x)));pick.value=all.includes(chosen)?chosen:'';
  for(const row of history.querySelectorAll('.trade')){const key=row.querySelector('[data-edit]')?.dataset.edit,t=trades.find(x=>x.id===key);if(!t)continue;
    row.hidden=!!pick.value&&!tagsOf(t).includes(pick.value);if(row.querySelector('[data-extra]'))continue;
    const extra=el('div','display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:6px 0',row);extra.dataset.extra='';
    for(const tag of tagsOf(t))el('span','border:1px solid #2a3242;border-radius:999px;padding:1px 8px;font-size:11px',extra,tag);
    const count=[t.image,...parse(t.shots,[])].filter(Boolean).length;
    btn('Journal'+(count?' · '+count+' picture'+(count>1?'s':''):''),extra,()=>window.kzJournalOpen(t.id))}}
pick.onchange=decorate;new MutationObserver(decorate).observe(history,{childList:true});decorate();
})();
