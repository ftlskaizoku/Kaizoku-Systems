const $=id=>document.getElementById(id);
const token=document.querySelector('meta[name="local-token"]').content;
const form=$('tradeform');
let trades=[],editing=null,image='',pine='';
const status=t=>{$('status').textContent=t};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function post(path,data){
  const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-Local-Token':token},body:JSON.stringify(data)});
  const out=await r.json();if(!r.ok)throw Error(out.error||'Request failed');return out;
}
async function refresh(){
  const r=await fetch('/api/trades');if(!r.ok)throw Error('Could not load journal');
  trades=(await r.json()).sort((a,b)=>a.date.localeCompare(b.date));render();
}
function localDate(){const d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function reset(){
  form.reset();editing=null;image='';form.elements.date.value=localDate();
  $('formtitle').textContent='Record a trade';$('cancel').hidden=true;preview();
}
function preview(){
  $('preview').hidden=!image;$('removeimage').hidden=!image;
  if(image)$('preview').src=image;else $('preview').removeAttribute('src');
}
$('imagefile').onchange=()=>{
  const f=$('imagefile').files[0];if(!f)return;
  if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>2_000_000){status('Choose a PNG, JPEG or WebP under 4 MB.');$('imagefile').value='';return}
  const reader=new FileReader();reader.onload=()=>{image=reader.result;preview()};reader.readAsDataURL(f);
};
$('removeimage').onclick=()=>{image='';$('imagefile').value='';preview()};
$('cancel').onclick=reset;
form.onsubmit=async e=>{
  e.preventDefault();
  const row=Object.fromEntries(new FormData(form));row.image=image;if(editing){row.id=editing;const old=trades.find(x=>x.id===editing);for(const k of ['tags','shots','backtest','exitDate','exitReason','exitPrice','lots','riskUnits'])row[k]=old?.[k];if(old&&Number(old.result)===Number(row.result))row.pnl=old.pnl}
  try{await post('/api/save',row);reset();await refresh();status('Trade saved.')}catch(err){status(err.message)}
};
function edit(id){
  const t=trades.find(x=>x.id===id);if(!t)return;
  reset();editing=id;image=t.image||'';
  for(const [k,v] of Object.entries(t))if(form.elements.namedItem(k)&&k!=='id')form.elements.namedItem(k).value=v;
  preview();$('formtitle').textContent='Edit trade';$('cancel').hidden=false;form.scrollIntoView({behavior:'smooth'});
}
async function remove(id){
  if(!confirm('Delete this trade and its screenshot?'))return;
  try{await post('/api/delete',{id});if(editing===id)reset();await refresh();status('Trade deleted.')}catch(e){status(e.message)}
}
function render(){
  const filter=$('filter').value;
  const rows=[...trades].reverse().filter(t=>filter==='All'||t.side===filter);
  $('history').innerHTML=rows.length?rows.map(t=>`<div class="trade"><b>${esc(t.symbol)} · ${esc(t.side)}</b>
    <div class="mut">${esc(t.date.replace('T',' '))} · ${esc(t.session)} · ${esc(t.setup)}</div>
    <div class="${Number(t.result)>=0?'positive':'negative'}">${t.result===''?'Open / unrecorded':esc(t.result)+' R'}</div>
    <details><summary>Review details</summary><p>Asia ${esc(t.asia)} · DR ${esc(t.dr)} · Retest ${esc(t.retest)} · ZMB ${esc(t.zmb)} · Confluence ${esc(t.confluence||'Unknown')} · 10:00 open ${esc(t.open10||'Unknown')}</p>
    <p>Entry ${esc(t.entryPrice||'—')} · Stop ${esc(t.stopPrice||'—')} · Target ${esc(t.targetPrice||'—')} · Exit ${esc(t.exitPrice||'—')}</p>
    <p>${esc(t.notes)}</p>${/^data:image\/(png|jpeg|webp);base64,/.test(t.image)?`<img src="${esc(t.image)}" alt="Trade screenshot">`:''}</details>
    <div class="actions"><button data-edit="${esc(t.id)}">Edit</button><button data-delete="${esc(t.id)}">Delete</button></div></div>`).join(''):'<p class="mut">No trades recorded yet.</p>';
  analytics();
}
$('history').onclick=e=>{const a=e.target.closest('[data-edit]'),b=e.target.closest('[data-delete]');if(a)edit(a.dataset.edit);if(b)remove(b.dataset.delete)};
$('filter').onchange=render;
function analytics(){
  const closed=trades.filter(t=>t.result!=='').map(t=>({...t,r:Number(t.result)}));
  const wins=closed.filter(t=>t.r>0),loss=closed.filter(t=>t.r<0);
  const sum=a=>a.reduce((s,t)=>s+t.r,0),net=sum(closed),gross=sum(wins),lost=-sum(loss);
  let equity=0,peak=0,dd=0;const values=[0];
  closed.forEach(t=>{equity+=t.r;peak=Math.max(peak,equity);dd=Math.max(dd,peak-equity);values.push(equity)});
  const metrics=[['Closed trades',closed.length],['Win rate',closed.length?(100*wins.length/closed.length).toFixed(1)+'%':'—'],['Net R',net.toFixed(2)],['Expectancy',closed.length?(net/closed.length).toFixed(2)+' R':'—'],['Profit factor',lost?(gross/lost).toFixed(2):'—'],['Max drawdown',dd.toFixed(2)+' R']];
  $('metrics').innerHTML=metrics.map(([k,v])=>`<div class="metric"><span class="mut">${k}</span><strong>${v}</strong></div>`).join('');
  if(!closed.length)$('equity').innerHTML='<p class="mut">Record a net result to see the equity curve.</p>';
  else{
    const lo=Math.min(...values),hi=Math.max(...values),range=hi-lo||1;
    const points=values.map((v,i)=>`${30+ i*540/(values.length-1)},${165-(v-lo)*140/range}`).join(' ');
    $('equity').innerHTML=`<svg viewBox="0 0 600 195" role="img" aria-label="Cumulative net R"><path d="M30 15 V165 H570" stroke="#526979" fill="none"/><polyline points="${points}" stroke="#58d4b8" stroke-width="3" fill="none"/><text x="30" y="187" fill="#a6bac7" font-size="12">Trade sequence · ${lo.toFixed(2)} to ${hi.toFixed(2)} R</text></svg>`;
  }
  $('sessions').innerHTML=['Asia','London','New York','Other'].map(s=>{const a=closed.filter(t=>t.session===s);return `<p><b>${s}</b> · ${a.length} trades · ${sum(a).toFixed(2)} R</p>`}).join('');
  if(typeof renderReviewAnalytics==='function')renderReviewAnalytics(closed);
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('.tab').forEach(s=>s.hidden=s.id!==b.dataset.tab);
  document.querySelectorAll('[data-tab]').forEach(x=>{
    x.classList.toggle('active',x===b);
    if(x===b)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');
  });
  $('currentpage').textContent=b.querySelector('span').textContent;
  window.scrollTo({top:0,behavior:'instant'});
});
function download(name,content,type){
  const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('backup').onclick=()=>download('replay-journal.json',JSON.stringify(trades,null,2),'application/json');
$('restore').onchange=async()=>{
  const f=$('restore').files[0];if(!f)return;
  try{const rows=JSON.parse(await f.text());if(!Array.isArray(rows))throw Error('Expected a journal backup');
    if(confirm('Import records? Matching IDs will be updated.')){let count=0;for(const row of rows){await post('/api/import',[row]);count++}await refresh();status(count+' records imported.')}
  }catch(e){status(e.message)}finally{$('restore').value=''}
};
$('csv').onclick=()=>{
  const keys=['date','symbol','session','side','setup','asia','dr','retest','zmb','structure','zone','confluence','open10','entryPrice','stopPrice','targetPrice','exitPrice','result','notes','backtest','exitDate','exitReason','lots','pnl','riskUnits'];
  const quote=v=>{let s=String(v??'');if(/^[=+@\t\r]/.test(s)||/^-(?!\d)/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
  download('replay-journal.csv',[keys.join(','),...trades.map(t=>keys.map(k=>quote(t[k])).join(','))].join('\r\n'),'text/csv');
};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(pine);status('Pine script copied.')}catch{status('Select the source text and copy it manually.')}};
reset();
refresh().catch(e=>status(e.message));
fetch('/api/indicator').then(r=>r.text()).then(t=>{pine=t;$('pine').textContent=t}).catch(()=>status('Indicator could not be loaded.'));
