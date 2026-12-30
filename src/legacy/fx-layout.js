(()=>{
const host=$('goldchart'),bottom=document.querySelector('.kz-bottom'),ws=document.querySelector('.kz-ws');
document.head.insertAdjacentHTML('beforeend',`<style>.kz-ws,.kz-top,.kz-bottom,.kz-side,.kz-ws .chart-tools{background:#000!important;border-color:#262626!important}.kz-ws button,.kz-ws select{background:#0d0d0d;border-color:#262626;color:#d1d4dc}</style>`);
chart.applyOptions({layout:{background:{type:'solid',color:'#000000'}},grid:{vertLines:{color:'#141414'},horzLines:{color:'#141414'}}});
candles.applyOptions({upColor:'#80dede',wickUpColor:'#80dede',downColor:'#ffffff',wickDownColor:'#ffffff',borderVisible:false});
const add=(tag,text,fn)=>{const n=document.createElement(tag);n.textContent=text;if(tag==='button'){n.type='button';n.onclick=fn}bottom.append(n);return n};
const back=add('button','Step back',async()=>{
  pause();if(busy||cursor===null)return;
  if(position){$('replaystatus').textContent='Close the position before stepping back.';return}
  const span=Number($('interval').value)*60,bucket=Math.floor(cursor/span);
  if(minuteBars.length<2)return;
  while(minuteBars.length>1&&Math.floor(minuteBars.at(-1).time/span)===bucket)futureBars.unshift(minuteBars.pop());
  cursor=minuteBars.at(-1).time;lastOverlayBucket=null;draw(true)});
bottom.insertBefore(back,$('playreplay'));
for(const [label,days] of [['1D',1],['5D',5],['All',0]])add('button',label,()=>{
  const d=candles.data();if(!d.length)return;setFollowReplay(false);
  if(!days)return chart.timeScale().fitContent();
  const to=d.at(-1).time,first=d.find(b=>b.time>to-days*86400);
  chart.timeScale().setVisibleRange({from:first?.time??d[0].time,to})});
let mode=0;
const scale=[['%',2],['log',1]].map(([label,m])=>add('button',label,()=>{mode=mode===m?0:m;chart.priceScale('right').applyOptions({mode,autoScale:true});scale.forEach(([b,v])=>b.classList.toggle('on',v===mode))})).map((b,i)=>[b,[2,1][i]]);
add('button','auto',()=>chart.priceScale('right').applyOptions({autoScale:true}));
const date=add('input','');date.type='datetime-local';date.title='Go to date (UTC)';date.style.cssText='width:auto;margin:0;background:#0d0d0d;color:#d1d4dc';
add('button','Go',async()=>{if(!date.value)return;$('replaydate').value=date.value;await $('loadreplay').onclick()});
add('button','Copy last trade for AI',async()=>{
  const t=trades.at(-1),say=m=>{$('replaystatus').textContent=m};if(!t)return say('No journal trade yet.');
  const at=Date.parse(t.date.slice(0,16)+'Z')/1000,near=candles.data().filter(b=>Math.abs(b.time-at)<=7200);
  const {image,...trade}=t;
  const text='Review this XAUUSD backtest trade. Times are UTC.\n'+JSON.stringify(trade,null,1)+'\n'+(near.length?'Candles within 2 hours (time,open,high,low,close):\n'+near.map(b=>[new Date(b.time*1000).toISOString().slice(0,16),b.open,b.high,b.low,b.close].join(',')).join('\n'):'Candles for this time are not loaded on the chart.');
  try{await navigator.clipboard.writeText(text);say('Trade copied. Paste it into your AI chat.')}catch{say('The browser blocked copying.')}});
host.addEventListener('pointerdown',e=>{if(e.target?.closest&&!e.target.closest('button,input,select,textarea'))host.focus({preventScroll:true})},true);
addEventListener('keydown',e=>{
  if(document.activeElement!==host||e.repeat||e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)||!ws.offsetParent&&!ws.getClientRects().length)return;
  const press=re=>[...bottom.querySelectorAll('button')].find(x=>re.test(x.textContent))?.click();
  const run={' ':()=>$('playreplay').click(),'.':()=>$('stepreplay').click(),',':()=>back.click(),b:()=>press(/^Buy/),s:()=>press(/^Sell/),x:()=>press(/^Close pos/)}[e.key.toLowerCase()];
  if(run){e.preventDefault();run()}});
let acct={start:100000,risk:1};try{acct={...acct,...JSON.parse(localStorage.getItem('kaizoku-account'))}}catch{}
const balance=()=>{let c={};try{c=JSON.parse(localStorage.getItem('kaizoku-pnl'))||{}}catch{}const open=localStorage.getItem('kaizoku-backtest')||'';return trades.filter(t=>(t.backtest||'')===open).reduce((s,t)=>s+(t.pnl?Number(t.pnl):c[t.id]??(Number(t.result)||0)*acct.start*acct.risk/100),acct.start)};
const riskCash=()=>balance()*acct.risk/100,cash=n=>(n<0?'-$':'$')+Math.abs(n).toLocaleString('en-US',{maximumFractionDigits:2});
window.kzMoney=d=>{const r=riskCash(),dist=Math.abs(d.entry-d.stop);return dist?`  Risk ${cash(r)}  Target ${cash(r*Math.abs(d.target-d.entry)/dist)}  Qty ${(r/(dist*100)).toFixed(2)} lots`:''};
const money=add('button','',()=>{
  if(box.hidden){a.value=acct.start;b.value=acct.risk}box.hidden=!box.hidden});
const box=add('span','');box.hidden=true;
const num=label=>{const i=document.createElement('input');i.type='number';i.min=0;i.step='any';i.title=label;i.style.cssText='width:90px;margin:0 4px';box.append(label,i);return i};
const a=num('Start $'),b=num('Risk %');
for(const i of [a,b])i.onchange=()=>{if(a.value>0&&b.value>0){acct={start:Number(a.value),risk:Number(b.value)};try{localStorage.setItem('kaizoku-account',JSON.stringify(acct))}catch{}}};
const read=document.createElement('div');read.style.cssText='position:absolute;right:58px;top:6px;z-index:5;font-size:11px;pointer-events:none;color:#d1d4dc;max-width:calc(100% - 110px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right';host.append(read);
let hover=null;chart.subscribeCrosshairMove(p=>{hover=p.time??null});
setInterval(()=>{
  const d=candles.data();let text=balance?cash(balance()):'';
  if(position&&minuteBars.length){const px=minuteBars.at(-1).close+(position.side==='Short'?position.spread:0);
    text+='  ·  Open P&L '+cash((px-position.entry)*(position.side==='Long'?1:-1)*(position.lots??0)*100)}
  money.textContent=text;
  let i=hover===null?d.length-1:d.findIndex(x=>x.time===hover);if(i<0)i=d.length-1;
  const c=d[i];if(!c){read.textContent='';return}
  const prev=d[i-1]?.close??c.open,ch=c.close-prev;
  read.textContent=`XAUUSD · ${$('interval').selectedOptions[0].textContent}  O ${c.open.toFixed(3)}  H ${c.high.toFixed(3)}  L ${c.low.toFixed(3)}  C ${c.close.toFixed(3)}  ${ch>=0?'+':''}${ch.toFixed(3)} (${(ch/prev*100).toFixed(2)}%)`;
},300);
})();
