(()=>{
const host=$('goldchart'),tools=document.querySelector('.chart-tools'),sec=host.closest('section'),card=document.querySelector('.chart-card'),status=$('toolstatus');
document.head.insertAdjacentHTML('beforeend',`<style>
.kz-ws{position:fixed;inset:0;z-index:60;display:grid;grid-template:48px 1fr auto/44px 1fr auto;background:#0b111d}
.kz-top,.kz-bottom{grid-column:1/-1;display:flex;gap:4px;align-items:center;padding:4px 8px;border-block:1px solid var(--line)}
.kz-top{overflow-x:auto;white-space:nowrap}
.kz-bottom{flex-wrap:wrap;overflow-x:hidden;overflow-y:auto;min-height:40px;align-content:center}.kz-ws .kz-bottom button,.kz-ws .kz-bottom select,.kz-ws .kz-bottom input[type=datetime-local]{min-height:27px;padding:2px 8px;font-size:12px}.kz-ws .kz-bottom #toolstatus{font-size:11px;margin:0}.kz-ws .kz-bottom #toolstatus:empty{display:none}body:has(#replay:not([hidden]) .kz-ws),html:has(#replay:not([hidden]) .kz-ws){overflow:hidden}
.kz-bottom #replaystatus{flex:1 1 240px;min-width:180px;margin:0;white-space:normal}
.kz-timeline{display:flex;align-items:center;gap:6px;flex:1 1 220px;min-width:180px;padding:0 5px;color:#a6bac7;font-size:10px;font-variant-numeric:tabular-nums}
.kz-timeline input{width:100%;min-width:80px;margin:0;padding:0;accent-color:#e8b96b}.kz-timeline time{min-width:94px;text-align:right}
.kz-ws button,.kz-ws select{min-height:32px;width:auto;margin:0;padding:4px 10px;font-size:13px}.kz-top .on{border-color:var(--accent);color:var(--accent)}.kz-end{margin-left:auto}
.kz-ws .chart-tools{display:flex;flex-direction:column;flex-wrap:nowrap;gap:2px;margin:0;padding:4px;overflow-y:auto;border:0;min-height:0}.kz-ws .chart-tools>span{display:none}
.kz-ws .chart-tools button{flex:none;width:34px;height:28px;min-height:28px;padding:0;font-size:0;display:grid;place-items:center}
.kz-ws .chart-tools button::before{content:'';width:19px;height:19px;background:currentColor;mask:var(--i) center/contain no-repeat}
.kz-ws #goldchart{height:100%;min-height:0;min-width:0;border:0;border-radius:0;position:relative}
.kz-side{box-sizing:border-box;width:clamp(300px,28vw,380px);max-width:calc(100vw - 56px);min-width:0;overflow:auto;padding:10px;border-left:1px solid var(--line);min-height:0}
.kz-side[hidden]{display:none!important}.kz-side>div{min-width:0}.kz-side .fields{grid-template-columns:minmax(0,1fr)}.kz-side label{min-width:0}
.kz-object-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:4px;align-items:center;padding:8px 0;border-bottom:1px solid #263247}.kz-object-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}.kz-object-type{display:block;color:#91a3bb;font-size:10px}.kz-object-actions{display:flex;gap:3px}.kz-object-actions button{min-height:26px;padding:2px 6px;font-size:10px}
.kz-nav{position:absolute;bottom:34px;left:50%;transform:translateX(-50%);z-index:5;display:flex;gap:2px;opacity:.7}</style>`);
const el=(tag,cls,parent)=>{const n=document.createElement(tag);n.className=cls||'';parent?.append(n);return n};
const btn=(label,parent,fn)=>{const b=el('button','',parent);b.type='button';b.textContent=label;b.onclick=fn;return b};
const ws=el('div','kz-ws'),top=el('div','kz-top',ws);ws.append(tools,host);
const side=el('div','kz-side',ws),bottom=el('div','kz-bottom',ws);
const quiet=()=>{if(status.textContent.startsWith('Choose a tool'))status.textContent=''};new MutationObserver(quiet).observe(status,{childList:true,characterData:true,subtree:true});quiet();
let range=null,away=false;chart.timeScale().subscribeVisibleLogicalRangeChange(r=>{if(r&&!away&&host.clientWidth)range=r});
new ResizeObserver(()=>{if(!host.clientWidth){away=true;return}if(!away)return;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(range)chart.timeScale().setVisibleLogicalRange(range);away=false}))}).observe(host);
const pages={};for(const n of ['Setup','Order','Review','Indicators','Objects'])pages[n]=el('div','',side);window.kzIndicatorsPanel=pages.Indicators;
let current;const open=n=>{current=current===n?null:n;side.hidden=!current;for(const k in pages)pages[k].hidden=k!==current;if(current==='Objects')renderObjects()};
btn('☰ Menu',top,()=>document.querySelector('[data-tab="dashboard"]').click());el('strong','',top).textContent='XAUUSD';
const tf=$('interval'),frames=[...tf.options].map(o=>btn(o.textContent,top,()=>{tf.value=o.value;tf.dispatchEvent(new Event('change'));mark()}));
const mark=()=>frames.forEach((b,i)=>b.classList.toggle('on',i===tf.selectedIndex));mark();
const indicators=btn('Indicators',top,()=>open('Indicators'));
btn('Objects',top,()=>open('Objects'));
for(const n of ['Setup','Order','Review']){const b=btn(n,top,()=>open(n));if(n==='Setup')b.classList.add('kz-end')}
btn('⛶',top,()=>document.fullscreenElement?document.exitFullscreen():ws.requestFullscreen());
const find=re=>[...sec.querySelectorAll('button')].find(b=>re.test(b.textContent.trim()));
const controls=[$('loadreplay'),$('playreplay'),find(/^Step/),$('speed'),$('followreplay'),find(/^Buy/),find(/^Sell/),find(/^Close pos/),$('replaystatus'),status];
$('speed').closest('label')?.setAttribute('hidden','');
controls.forEach(n=>n&&bottom.append(n));
function renderObjects(){
  if(!pages.Objects)return;
  pages.Objects.replaceChildren();
  const heading=el('h3','',pages.Objects);heading.textContent='Chart objects';
  const hint=el('p','mut',pages.Objects);hint.textContent='Select an item to focus it on the chart. Hide, rename or remove drawings and indicators here.';
  const section=(label)=>{const h=el('h4','',pages.Objects);h.textContent=label;h.style.cssText='margin:14px 0 4px;color:#e8b96b';return h};
  const row=(title,type,actions)=>{const box=el('div','kz-object-row',pages.Objects),name=el('div','kz-object-name',box);name.textContent=title;const kind=el('span','kz-object-type',name);kind.textContent=type;const tools=el('div','kz-object-actions',box);for(const [label,fn] of actions){const b=btn(label,tools,fn);b.title=label+' '+title}};
  section('Drawings');const drawings=window.kzDrawingObjects?.()||[];
  if(!drawings.length){const p=el('p','mut',pages.Objects);p.textContent='No drawings on this chart.'}
  drawings.forEach((d,i)=>{const title=d.text||({hline:'Price level',vertical:'Vertical line',trend:'Trend line',ray:'Ray',parallel:'Parallel channel',zone:'Rectangle',fib:'Fibonacci',position:(d.side||'')+' position',text:'Text',ruler:'Ruler'}[d.kind]||'Drawing');
    row(title,d.hidden?'Hidden · ':'Visible · '+d.kind,[['Select',()=>{window.kzManageDrawing?.(i,'select')}],['Settings',()=>window.kzDrawingSettings?.(i)],[d.hidden?'Show':'Hide',()=>{window.kzManageDrawing?.(i,'visible');renderObjects()}],['Rename',()=>{const value=prompt('Drawing name',d.text||title);if(value!==null){d.text=value;localStorage.setItem('kaizoku-chart-drawings',JSON.stringify(drawings));window.renderChartBoxes?.();renderObjects()}}],['Delete',()=>{if(confirm('Delete this drawing?')){window.kzManageDrawing?.(i,'delete');renderObjects()}}]])});
  section('Indicators');const indicators=window.kzIndicatorObjects?.()||[];
  if(!indicators.length){const p=el('p','mut',pages.Objects);p.textContent='No uploaded indicators on this chart.'}
  indicators.forEach(x=>row(x.name,'Indicator',[ [x.hidden?'Show':'Hide',()=>{window.kzManageIndicator?.(x.index,'visible');renderObjects()}],['Edit',()=>{open('Indicators');window.kzManageIndicator?.(x.index,'edit')}],['Rename',()=>{const value=prompt('Indicator name',x.name);if(value?.trim()){window.kzManageIndicator?.(x.index,'rename',value.trim());renderObjects()}}],['Remove',()=>{if(confirm('Remove this indicator from the chart?')){window.kzManageIndicator?.(x.index,'delete');renderObjects()}}] ]));
}
const timeline=el('div','kz-timeline',bottom),timelineRange=el('input','',timeline),timelineTime=el('time','',timeline);
timelineRange.type='range';timelineRange.min='0';timelineRange.max='0';timelineRange.value='0';timelineRange.disabled=true;timelineRange.title='Seek within candles currently loaded for this replay';
let replayTimeline=[],draggingTimeline=false;
const fmtTime=t=>t?new Date(t*1000).toISOString().slice(0,16).replace('T',' ')+' UTC':'No replay loaded';
timelineRange.onpointerdown=()=>{draggingTimeline=true};timelineRange.oninput=()=>{const i=Number(timelineRange.value);timelineTime.textContent=fmtTime(replayTimeline[i]?.time)};
timelineRange.onchange=()=>{draggingTimeline=false;const bar=replayTimeline[Number(timelineRange.value)];if(!bar)return;const result=window.kzSeekReplay?.(bar.time);if(result&&!result.ok)$('replaystatus').textContent=result.message};
window.kzTimelineUpdate=(at,past,future,hasPosition)=>{
  if(draggingTimeline)return;
  replayTimeline=[...past,...future];timelineRange.disabled=!at||!replayTimeline.length||hasPosition;
  timelineRange.max=String(Math.max(0,replayTimeline.length-1));
  let i=0;while(i+1<replayTimeline.length&&replayTimeline[i+1].time<=at)i++;
  timelineRange.value=String(i);timelineTime.textContent=fmtTime(at);
  timelineRange.title=hasPosition?'Close the open position before seeking.':'Seek within candles currently loaded for this replay.';
};
const coach=$('coachstrategy')?.closest('.coachpanel,aside,article'),sim=$('simstop')?.closest('article');
if(coach&&coach!==card)pages.Review.append(coach);
if(sim&&sim!==card&&sim!==coach)pages.Order.append(sim);
const setupTitle=el('h3','',pages.Setup);setupTitle.textContent='Replay setup';
const setupNote=el('p','mut',pages.Setup);setupNote.textContent='Choose the saved candle resolution and UTC start time, then press Start backtesting below.';
for(const n of [$('dataframe')?.closest('label'),sec.querySelector('.replay-fields'),$('replaycoverage')])if(n)pages.Setup.append(n);
for(const n of [...sec.children])if(n!==ws)n.remove();sec.append(ws);
open(candles.data().length?null:'Setup');if(!candles.data().length){side.hidden=false}
window.kzIcon=b=>{const icons={Ray:'M4 19L20 5M14 5h6v6',Ruler:'M3 15L15 3l6 6L9 21zM7 11l3 3m1-7l3 3',Text:'M5 6h14M12 6v13',Pointer:'M5 3l14 8-6 2-3 6z',Level:'M3 12h18',Vertical:'M12 3v18','Trend line':'M4 19L20 5','Parallel channel':'M3 17L17 3M7 21L21 7M3 17h5M17 3v5',Rectangle:'M4 6h16v12H4z','Fib retracement':'M3 5h18M3 10h18M3 14h18M3 19h18','Long position':'M4 4h16v16H4zM4 14h16M12 11V7m-3 2l3-3 3 3','Short position':'M4 4h16v16H4zM4 10h16M12 13v4m-3-2l3 3 3-3','Clear drawings':'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13','Undo drawing':'M9 7L4 12l5 5M4 12h10a6 6 0 016 6'};
b.style.setProperty('--i',`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2'><path d='${icons[b.textContent]||''}'/></svg>`)}")`);b.title=b.textContent};
// Actions leave the drawing bar: ranges go to the top, position actions appear on the selected position
const sort=()=>{for(const b of [...tools.querySelectorAll('button')]){const t=b.textContent;
  if(/^(Show|Hide) /.test(t))top.insertBefore(b,indicators.nextSibling);
  else if(/^(Journal|Enter)/.test(t))b.hidden=true;
  else if(t==='Pine scripts'){b.hidden=true;indicators.onclick=()=>{open('Indicators');const p=pages.Indicators.firstElementChild;if(p)p.hidden=false}}
  else kzIcon(b)}
  const pine=ws.querySelector('input[accept=".pine,.txt,.js"]')?.parentElement;if(pine&&pine.parentElement!==pages.Indicators)pages.Indicators.append(pine)};
sort();new MutationObserver(sort).observe(ws,{childList:true});new MutationObserver(sort).observe(tools,{childList:true});
const time=chart.timeScale(),price=()=>chart.priceScale('right');
chart.applyOptions({kineticScroll:{mouse:true,touch:true},crosshair:{mode:0}});
// Draw inside the chart's own paint pass, so overlays never trail the candles while panning or zooming
window.kzLayer=(z,draw)=>{let update=()=>{};candles.attachPrimitive({attached:p=>{update=p.requestUpdate},paneViews:()=>[{zOrder:()=>z,renderer:()=>({draw:t=>t.useMediaCoordinateSpace(({context,mediaSize})=>{context.save();draw(context,mediaSize.width,mediaSize.height);context.restore()})})}]});return ()=>update()};
window.kzReset=()=>{price().applyOptions({autoScale:true});const n=candles.data().length;time.setVisibleLogicalRange({from:n-150,to:n+15});setFollowReplay(true)};
const zoom=k=>{const r=time.getVisibleLogicalRange();if(!r)return;setFollowReplay(false);const m=(r.from+r.to)/2,h=(r.to-r.from)*k/2;time.setVisibleLogicalRange({from:m-h,to:m+h})};
const panX=k=>{const r=time.getVisibleLogicalRange();if(!r)return;setFollowReplay(false);const dx=(r.to-r.from)*k;time.setVisibleLogicalRange({from:r.from+dx,to:r.to+dx})};
const panY=k=>{const r=price().getVisibleRange();if(!r)return;setFollowReplay(false);price().setAutoScale(false);const dy=(r.to-r.from)*k;price().setVisibleRange({from:r.from+dy,to:r.to+dy})};
const nav=el('div','kz-nav',host);btn('←',nav,()=>panX(-.15));btn('→',nav,()=>panX(.15));btn('↑',nav,()=>panY(.15));btn('↓',nav,()=>panY(-.15));btn('−',nav,()=>zoom(1.25));btn('+',nav,()=>zoom(.8));btn('Reset',nav,kzReset);
nav.onpointerdown=e=>e.stopPropagation();
// A normal drag only moves left and right; hold Shift (or turn "auto" off) to move up and down too
host.addEventListener('pointerdown',e=>{if(nav.contains(e.target))return;
  if(!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){host.tabIndex=0;host.focus({preventScroll:true})}
  if(e.shiftKey)price().applyOptions({autoScale:false})},true);
host.addEventListener('dblclick',kzReset);
// Arrow keys work whenever the chart is on screen. Tap for a small step, hold to glide; Ctrl moves faster
let glide=0,speed=0,frame=0;
const shift=bars=>{const r=time.getVisibleLogicalRange();if(!r)return;setFollowReplay(false);time.setVisibleLogicalRange({from:r.from+bars,to:r.to+bars})};
const run=()=>{if(!glide)return;const r=time.getVisibleLogicalRange();if(r&&++frame>12)shift(glide*speed*(r.to-r.from));requestAnimationFrame(run)};
const stop=()=>{glide=0};
addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||!host.getClientRects().length||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  const dir={ArrowLeft:-1,ArrowRight:1}[e.key];
  if(dir){e.preventDefault();if(e.repeat)return;speed=e.ctrlKey?.04:.012;shift(dir*(e.ctrlKey?20:3));const idle=!glide;glide=dir;frame=0;if(idle)requestAnimationFrame(run);return}
  const action={ArrowUp:()=>zoom(.8),ArrowDown:()=>zoom(1.25),'+':()=>zoom(.8),'=':()=>zoom(.8),'-':()=>zoom(1.25),Home:kzReset}[e.key];
  if(action){e.preventDefault();action()}});
addEventListener('keyup',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')stop()});addEventListener('blur',stop);
})();
