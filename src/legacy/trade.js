(()=>{
const host=$('goldchart'),bottom=document.querySelector('.kz-bottom'),page=window.kzIndicatorsPanel.parentElement.children[1];
const el=(tag,css,parent,text)=>{const n=document.createElement(tag);n.style.cssText=css;if(text!=null)n.textContent=text;parent?.append(n);return n};
const btn=(text,parent,fn,css='')=>{const b=el('button',css,parent,text);b.type='button';b.onclick=fn;return b};
let acct={start:100000,risk:1};const loadAcct=()=>{try{acct={...acct,...JSON.parse(localStorage.getItem('kaizoku-account'))}}catch{}};loadAcct();
const price=()=>minuteBars.at(-1)?.close,money=n=>(n<0?'-$':'+$')+Math.abs(n).toFixed(2);
const toast=el('div','position:absolute;left:10px;bottom:70px;z-index:9;padding:8px 12px;background:#111722;border:1px solid #262b36;border-radius:6px;font-size:12px',host);toast.hidden=true;
let toastTimer;const say=m=>{toast.textContent=m;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,4000)};
// order panel
for(const n of page.children)n.hidden=true;
const panel=el('div','display:grid;gap:8px;font-size:13px',page);
const row=()=>el('div','display:flex;gap:4px',panel);
let side='Long',type='Market',edited=false;
const tabs=(names,pick)=>{const r=row(),all=names.map(([label,v])=>btn(label,r,()=>{pick(v);mark()},'flex:1'));return ()=>all.forEach((b,i)=>b.style.background=names[i][1]===side?(side==='Short'?'#7a1f2b':'#1d4ed8'):names[i][1]===type?'#2a3242':'#0d0d0d')};
const sides=tabs([['Sell','Short'],['Buy','Long']],v=>{side=v;suggest()});
const types=tabs([['Market','Market'],['Limit','Limit'],['Stop','Stop']],v=>{type=v});
const mark=()=>{sides();types();entry.disabled=type==='Market';update()};
const field=label=>{const w=el('label','display:flex;justify-content:space-between;align-items:center',panel,label),i=el('input','width:130px;margin:0',w);i.type='number';i.step='any';i.oninput=()=>update();return i};
const riskPct=field('Risk %'),entry=field('Entry price'),stop=field('Stop loss'),target=field('Take profit'),units=field('Units (lots)');
const est=el('div','padding:8px;background:#0d0d0d;border-radius:6px',panel);
units.oninput=()=>{edited=true;update()};riskPct.oninput=()=>{edited=false;update()};
const at=()=>type==='Market'?price()+(side==='Long'?spread():0):Number(entry.value);
function update(){
  const open=!!position;for(const i of [riskPct,stop,target,units])i.disabled=open;entry.disabled=open||type==='Market';if(typeof submit!=='undefined')submit.disabled=open;
  if(open){est.textContent='Trade open. Move SL or TP on the chart, or close it with ✕.';return}
  if(price()===undefined)return;const e=at(),dist=Math.abs(e-stop.value);
  if(type==='Market'&&document.activeElement!==entry)entry.value=e.toFixed(3);
  if(!edited&&stop.value&&dist)units.value=(acct.start*riskPct.value/100/(dist*100)).toFixed(2);
  const lots=Number(units.value),loss=dist*lots*100,profit=Math.abs(target.value-e)*lots*100;
  est.textContent=stop.value&&target.value?`Est. loss $${loss.toFixed(2)}  ·  Est. profit $${profit.toFixed(2)}  ·  R:R ${(profit/loss||0).toFixed(2)}`:'Set a stop loss and take profit.'}
function suggest(){const p=price();if(p===undefined)return;const d=side==='Long'?1:-1;edited=false;stop.value=(p-d*4).toFixed(3);target.value=(p+d*8).toFixed(3)}
const auto=el('input','width:auto;margin:0 6px 0 0',null);auto.type='checkbox';auto.checked=localStorage.getItem('kaizoku-journal-auto')!=='0';auto.onchange=()=>localStorage.setItem('kaizoku-journal-auto',auto.checked?'1':'0');el('label','display:flex;align-items:center',panel,'Open journal after placing').prepend(auto);
const journal=key=>{if(auto.checked)window.kzJournalOpen?.(key)};
var submit=btn('Place order',panel,()=>{
  if(cursor===null)return say('Load a replay start first.');
  if(position)return say('Close the open trade before placing another order.');
  if((window.kaizokuDrawings||[]).some(d=>d.pending))return say('Cancel the existing pending order first.');
  const e=at(),s=Number(stop.value),t=Number(target.value),lots=Number(units.value),d=side==='Long'?1:-1;
  if(!(s&&t&&lots>0&&(e-s)*d>0&&(t-e)*d>0))return say('Check stop, target and units for this side.');
  if(type==='Market'){
    if(position)return say('Close the open position first.');
    $('simstop').value=s;$('simtarget').value=t;window.kzNextLots=lots;enter(side);
    if(position){position.lots=lots;say(`Market order executed: ${side==='Long'?'Buy':'Sell'} ${lots} at ${position.entry.toFixed(3)}`);journal(position.id)}
    else say($('simstatus').textContent);return}
  const above=price()>e,limit=side==='Long'?above:!above;
  if(limit!==(type==='Limit'))return say(`At this price it would be a ${limit?'Limit':'Stop'} order.`);
  const why=window.kzRiskBlock?.(lots,Math.abs(e-s),cursor);if(why)return say(why);
  const jid=crypto.randomUUID();(window.kaizokuDrawings||=[]).push({jid,kind:'position',side:side==='Long'?'Long':'Short',entry:e,stop:s,target:t,lots,from:cursor,to:cursor+7500,pending:true,armed:cursor,above});
  try{localStorage.setItem('kaizoku-chart-drawings',JSON.stringify(window.kaizokuDrawings))}catch{return say('Order is active for this replay, but browser storage is full; it may not survive refresh.')}say(type+' order placed at '+e.toFixed(3));journal(jid)},'background:#1d4ed8;color:#fff');
riskPct.value=acct.risk;mark();
const openPanel=()=>{if(page.hidden)[...document.querySelectorAll('.kz-top button')].find(b=>b.textContent==='Order')?.click()};
window.kzOrderFrom=d=>{loadAcct();side=d.side;const p=price(),near=Math.abs(p-d.entry)<.3;type=near?'Market':(d.side==='Long')===(p>d.entry)?'Limit':'Stop';
  entry.value=d.entry.toFixed(3);stop.value=d.stop.toFixed(3);target.value=d.target.toFixed(3);edited=false;openPanel();mark()};
// lines on the chart, with draggable TP and SL
const layer=el('div','position:absolute;inset:0;z-index:6;pointer-events:none',host);
const tagCss='position:absolute;right:80px;display:none;gap:3px;transform:translateY(-50%);pointer-events:auto;font-size:11px';
const tag=()=>{const n=el('div',tagCss,layer);n.onpointerdown=e=>e.stopPropagation();return n};
const small='min-height:0;padding:1px 7px;font-size:11px';
const main=tag(),slTag=tag(),tpTag=tag();
const name=el('button',small,main),info=el('button',small,main);btn('✕',main,()=>$('simclose').click(),small);
let dragging=null;
const grip=(box,label,key,color,i)=>{const b=btn(label,box,null,small+';cursor:ns-resize;color:'+color);
  b.onpointerdown=e=>{e.stopPropagation();e.preventDefault();dragging={key,i};b.setPointerCapture(e.pointerId)};
  b.onpointermove=e=>{if(!dragging||!position)return;const v=candles.coordinateToPrice(e.clientY-host.getBoundingClientRect().top),d=position.side==='Long'?1:-1;
    if(v===null||(dragging.key==='stop'?(price()-v)*d:(v-price())*d)<=0)return;position[dragging.key]=v;positionLines[dragging.i]?.applyOptions({price:v,...(dragging.key==='stop'?{title:Math.abs(v-position.entry)<1e-8?'STOP · BE':'STOP'}:{})})};
  b.onpointerup=()=>{dragging=null;queueSnapshot()}};
grip(slTag,'SL ↕','stop','#ef8495',1);grip(tpTag,'TP ↕','target','#58d4b8',2);
const pend=tag(),pendName=el('button',small,pend);let waiting=null;
btn('✕',pend,()=>{if(waiting){waiting.pending=false;localStorage.setItem('kaizoku-chart-drawings',JSON.stringify(window.kaizokuDrawings));say('Order cancelled.')}},small);
const place=(n,p)=>{const y=p===undefined?null:candles.priceToCoordinate(p);n.style.display=y===null?'none':'flex';if(y!==null)n.style.top=y+'px'};
const pnl=()=>(price()+(position.side==='Short'?position.spread:0)-position.entry)*(position.side==='Long'?1:-1)*(position.lots??0)*100;
(function paint(){requestAnimationFrame(paint);
  const axis=chart.priceScale('right').width();main.style.right=pend.style.right=(axis+95)+'px';slTag.style.right=tpTag.style.right=(axis+260)+'px';
  const p=position;place(main,p?.entry);place(slTag,p?.stop);place(tpTag,p?.target);
  if(p){if(p.lots===undefined)p.lots=Number((acct.start*acct.risk/100/(p.risk*100)).toFixed(2));name.textContent=p.side==='Long'?'Buy':'Sell';name.style.background=p.side==='Long'?'#1d4ed8':'#b3263e';info.textContent=p.lots+' · '+money(pnl())}
  waiting=(window.kaizokuDrawings||[]).find(d=>d.pending);place(pend,waiting?.entry);if(waiting)pendName.textContent=(waiting.side==='Long'?'Buy':'Sell')+' pending'})();
setInterval(update,500);
const base=finish;
finish=async(exit,time,reason)=>{const p=position;let cash={};try{cash=JSON.parse(localStorage.getItem('kaizoku-pnl'))||{}}catch{}
  if(p?.lots){cash[p.id]=(exit-p.entry)*(p.side==='Long'?1:-1)*p.lots*100;try{localStorage.setItem('kaizoku-pnl',JSON.stringify(cash))}catch{say('Trade closed; estimated cash P&L could not be saved in browser storage.')}}
  await base(exit,time,reason);if(p&&!position)say('Position closed ('+reason+'): '+money(cash[p.id]??0))};
// replay speed and candle interval
const speed=$('speed');speed.hidden=true;speed.closest('label')?.setAttribute('hidden','');
const slider=el('input','width:110px;margin:0',null);slider.type='range';slider.min=1;slider.max=10;slider.value=1;
const rate=el('span','font-size:12px',null,'1x per sec');
slider.oninput=()=>{const v=String(Math.round(1000/slider.value));if(![...speed.options].some(o=>o.value===v))speed.add(new Option(v,v));speed.value=v;rate.textContent=slider.value+'x per sec'};
const step=el('select','',null);step.title='Candle interval per step';
for(const [l,v] of [['Chart',0],['1m',60],['5m',300],['15m',900],['30m',1800],['1h',3600]])step.add(new Option(l,v));
step.onchange=()=>{window.kzStep=Number(step.value)};
$('stepreplay').after(slider,rate,step);
})();
