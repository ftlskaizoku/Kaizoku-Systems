(()=>{
const host=$('goldchart'),ts=chart.timeScale(),KEY='kaizoku-chart-drawings';
const list=()=>window.kaizokuDrawings||(window.kaizokuDrawings=[]);
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(list()))}catch{}};
if(typeof renderChartBoxes==='function'){const old=renderChartBoxes;renderChartBoxes=()=>{const all=window.kaizokuDrawings;window.kaizokuDrawings=[];try{old()}finally{window.kaizokuDrawings=all}};renderChartBoxes()}
let tool='select',sel=null,draft=null,drag=null,shown=null;
const bar=document.querySelector('.chart-tools'),tb=document.createElement('button');tb.type='button';tb.dataset.tool='text';tb.textContent='Text';tb.setAttribute('aria-pressed','false');bar.insertBefore(tb,bar.querySelector('[data-tool="erase"]'));
const data=()=>candles.data(),step=()=>{const d=data();return d.length>1?d[d.length-1].time-d[d.length-2].time:300};
// Times and bar positions convert both ways, including the empty space beside the candles
const toL=t=>{const d=data(),n=d.length;if(t<d[0].time)return (t-d[0].time)/step();if(t>d[n-1].time)return n-1+(t-d[n-1].time)/step();let a=0,b=n-1;while(a<b){const m=a+b>>1;d[m].time<t?a=m+1:b=m}return a};
const toT=l=>{const d=data(),n=d.length,i=Math.round(l);return i<0?d[0].time+i*step():i>=n?d[n-1].time+(i-n+1)*step():d[i].time};
const X=t=>ts.logicalToCoordinate(Math.round(toL(t))),Y=p=>candles.priceToCoordinate(p);
document.head.insertAdjacentHTML('beforeend','<style>.kz-cur *{cursor:var(--cur)!important}</style>');
const cv={style:{set cursor(v){host.style.setProperty('--cur',v);host.classList.toggle('kz-cur',!!v)}}};
const menu=document.createElement('div');menu.style.cssText='position:absolute;z-index:7;display:none;gap:4px;flex-wrap:wrap;align-items:center;max-width:calc(100% - 90px);padding:4px 6px;background:#0f131b;border:1px solid #2a3242;border-radius:8px';host.append(menu);
menu.onpointerdown=e=>e.stopPropagation();
const action=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;menu.append(b)};
const toEnd=()=>{const a=list();a.splice(a.indexOf(sel),1);a.push(sel)};
const press=re=>[...document.querySelectorAll('button')].find(b=>re.test(b.textContent))?.click();
const remove=()=>{if(!sel||sel.lock)return;list().splice(list().indexOf(sel),1);sel=null;save()};
window.kzDrawingObjects=()=>list();
window.kzManageDrawing=(index,action,value)=>{const d=list()[index];if(!d)return false;
  if(action==='select'){sel=d;setTool('select');return true}
  if(action==='visible'){d.hidden=!d.hidden;if(d.hidden&&sel===d)sel=null}
  else if(action==='rename')d.text=value;
  else if(action==='delete'){list().splice(index,1);if(sel===d)sel=null}
  else return false;
  save();window.renderChartBoxes?.();return true};
action('Journal',()=>{toEnd();press(/^Journal this/)});action('Pending order',()=>{const d=data(),s=sel,dir=s.side==='Long'?1:-1;
  if(!s.pending&&(position||list().some(x=>x!==s&&x.pending))){simMessage('Close the open trade or cancel the existing pending order first.');return}
  if((s.entry-s.stop)*dir<=0||(s.target-s.entry)*dir<=0){simMessage('Stop and target are on the wrong side of the entry.');status.textContent='Check the stop and target.';return}
  s.pending=!s.pending;if(s.pending){s.armed=cursor;s.above=d.at(-1).close>s.entry}save();status.textContent=s.pending?'Pending order placed. It fills when replay reaches '+s.entry.toFixed(2)+'.':'Pending order cancelled.'});
action('Delete',remove);
const status=$('toolstatus');
const field=(label,type,key,fallback,options)=>{const w=document.createElement('label');w.style.cssText='display:flex;gap:3px;align-items:center;font-size:11px';
  const i=document.createElement(options?'select':'input');if(options)for(const o of options)i.add(new Option(o,o));else i.type=type;
  if(type==='range'){i.min=0;i.max=1;i.step=.05}i.style.cssText='margin:0;padding:0;width:'+(key==='text'?'110px':type==='range'?'60px':'auto');
  i.oninput=()=>{if(!sel)return;sel[key]=type==='checkbox'?i.checked:key==='width'?Number(i.value):type==='range'?Number(i.value):i.value;save()};
  w.append(label,i);menu.prepend(w);return {w,i,key,type,fallback}};
for(const [id,label] of [['ray','Ray'],['ruler','Ruler'],['parallel','Parallel channel']]){const n=document.createElement('button');n.type='button';n.dataset.tool=id;n.textContent=label;n.setAttribute('aria-pressed','false');bar.insertBefore(n,tb)}
const controls=[field('Lock','checkbox','lock',false),field('Text','text','text',''),field('','select','dash','solid',['solid','dashed','dotted']),field('Width','select','width',2,[1,2,3,4]),field('Fill','range','alpha',.18),field('Color','color','color','#d6a5ef')];
const dialog=document.createElement('div');dialog.hidden=true;dialog.style.cssText='position:fixed;inset:0;z-index:120;display:grid;place-items:center;background:#0009;padding:16px';
const settingsBox=document.createElement('section');settingsBox.style.cssText='width:min(360px,100%);padding:18px;background:#111a27;border:1px solid #34445d;border-radius:12px;box-shadow:0 20px 60px #0009';
const settingsTitle=document.createElement('h3');settingsTitle.textContent='Drawing settings';settingsTitle.style.margin='0 0 12px';
const settingsFields=document.createElement('div');settingsFields.style.cssText='display:grid;gap:10px';
const makeSetting=(label,type,value,opts={})=>{const row=document.createElement('label');row.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:12px;color:#dce6f3;font-size:13px';row.append(document.createTextNode(label));const input=document.createElement(type==='select'?'select':'input');if(type==='select')for(const v of opts.choices)input.add(new Option(v,v));else input.type=type;input.style.cssText='max-width:170px;margin:0';if(type==='checkbox')input.checked=!!value;else input.value=String(value??'');if(opts.min!==undefined)input.min=String(opts.min);if(opts.max!==undefined)input.max=String(opts.max);if(opts.step!==undefined)input.step=String(opts.step);row.append(input);settingsFields.append(row);return input};
const settingColor=makeSetting('Line color','color','#e8b96b'),settingWidth=makeSetting('Line width','number',2,{min:1,max:4,step:1}),settingDash=makeSetting('Line style','select','solid',{choices:['solid','dashed','dotted']}),settingFill=makeSetting('Fill opacity','number',18,{min:0,max:100,step:1}),settingLocked=makeSetting('Lock drawing','checkbox',false);
const prices=['entry','stop','target'].map(k=>[k,makeSetting(k[0].toUpperCase()+k.slice(1)+' price','number','',{step:.01})]);
const settingActions=document.createElement('div');settingActions.style.cssText='display:flex;justify-content:flex-end;gap:8px;margin-top:16px';
const cancelSettings=document.createElement('button');cancelSettings.type='button';cancelSettings.textContent='Cancel';
const saveSettings=document.createElement('button');saveSettings.type='button';saveSettings.textContent='Save settings';settingActions.append(cancelSettings,saveSettings);
settingsBox.append(settingsTitle,settingsFields,settingActions);dialog.append(settingsBox);document.body.append(dialog);
const closeSettings=()=>{dialog.hidden=true};cancelSettings.onclick=closeSettings;dialog.onclick=e=>{if(e.target===dialog)closeSettings()};
window.kzDrawingSettings=index=>{const d=list()[index];if(!d)return false;sel=d;settingsTitle.textContent=(d.text||d.kind)+' settings';settingColor.value=/^#[\da-f]{6}$/i.test(d.color||'')?d.color:'#e8b96b';settingWidth.value=String(d.width||2);settingDash.value=d.dash||'solid';settingFill.value=String(Math.round((d.alpha??.18)*100));settingLocked.checked=!!d.lock;for(const [k,i] of prices){i.parentElement.style.display=d.kind==='position'?'flex':'none';i.value=d[k]?.toFixed(2)??''}dialog.hidden=false;return true};
saveSettings.onclick=()=>{if(!sel)return closeSettings();sel.color=settingColor.value;sel.width=Math.max(1,Math.min(4,Number(settingWidth.value)||2));sel.dash=['solid','dashed','dotted'].includes(settingDash.value)?settingDash.value:'solid';sel.alpha=Math.max(0,Math.min(1,Number(settingFill.value)||0));sel.lock=settingLocked.checked;if(sel.kind==='position')for(const [k,i] of prices)if(Number(i.value)>0)sel[k]=Number(i.value);save();closeSettings()};
function sync(){const pos=sel?.kind==='position';
  menu.style.display=sel?'flex':'none';if(!sel){shown=null;return}
  for(const b of menu.querySelectorAll('button'))if(b.textContent!=='Delete'){b.hidden=!pos;if(/^(Pending|Cancel) order$/.test(b.textContent))b.textContent=sel.pending?'Cancel order':'Pending order'}
  if(shown===sel)return;shown=sel;
  for(const c of controls){const v=sel[c.key]??c.fallback;c.w.style.display=(pos&&c.key!=='lock')||(c.key==='alpha'&&!['zone','ruler'].includes(sel.kind))?'none':'flex';if(c.type==='checkbox')c.i.checked=v;else c.i.value=v}}
const baseCheck=checkBar;
checkBar=async b=>{
  if(!position){const s=list().find(d=>d.pending&&b.time>d.armed);
    if(s){const long=s.side==='Long',sp=spread(),add=long?sp:0;
      if(s.above?b.low+add<=s.entry:b.high+add>=s.entry){
        const entry=s.above?Math.min(s.entry,b.open+add):Math.max(s.entry,b.open+add),dir=long?1:-1,risk=(entry-s.stop)*dir;
        s.pending=false;shown=null;save();
        if(risk<=0||(s.target-entry)*dir<=0){simMessage('Pending order cancelled: price gapped past its stop or target.');return}
        const m=nyParts(b.time).minute;
        position={id:crypto.randomUUID(),side:s.side,entry,stop:s.stop,target:s.target,risk,spread:sp,session:m>=570&&m<960?'New York':m>=180&&m<570?'London':'Asia',time:b.time,lots:s.lots,jid:s.jid};
        positionLines=[['ENTRY',entry,'#e8b96b',0],['STOP',s.stop,'#ef8495',2],['TARGET',s.target,'#58d4b8',2]].map(([title,price,color,lineStyle])=>candles.createPriceLine({title,price,color,lineStyle,lineWidth:2,axisLabelVisible:true}));
        if(typeof captureCoach==='function'){position.coach=captureCoach();if(position.coach&&typeof saveTradeCoach==='function')saveTradeCoach(position).catch(e=>simMessage('Review save failed: '+e.message))}
        queueSnapshot();simMessage(s.side+' order filled at '+entry.toFixed(3));
        if(long?b.low<=s.stop:b.high+sp>=s.stop)await finish(s.stop,b.time,'Stop');
        return}}}
  await baseCheck(b)};
const handles=d=>d.kind==='text'?[]:d.kind==='position'?[['entry',X(d.from),Y(d.entry)],['stop',X(d.from),Y(d.stop)],['target',X(d.from),Y(d.target)],['end',X(d.to),Y(d.entry)]]:d.kind==='hline'||d.kind==='vertical'?[]:d.kind==='parallel'?[['a',X(d.from),Y(d.p1)],['b',X(d.to),Y(d.p2)],['offset',X(toT((toL(d.from)+toL(d.to))/2)),Y((d.p1+d.p2)/2+(d.offset||0))]]:[['a',X(d.from),Y(d.p1)],['b',X(d.to),Y(d.p2)]];
const segmentDistance=(x,y,ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay,k=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-ax-k*dx,y-ay-k*dy)};
const hit=(d,x,y)=>{
  if(d.kind==='text')return Math.abs(x-X(d.from)-30)<34&&Math.abs(y-Y(d.p1)+4)<10;
  if(d.kind==='hline')return Math.abs(y-Y(d.p1))<6;
  if(d.kind==='vertical')return Math.abs(x-X(d.from))<6;
  if(d.kind==='trend'||d.kind==='ray'){const ax=X(d.from),ay=Y(d.p1),dx=X(d.to)-ax,dy=Y(d.p2)-ay,k=Math.max(0,Math.min(d.kind==='ray'?1e4:1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-ax-k*dx,y-ay-k*dy)<6}
  if(d.kind==='parallel'){const ax=X(d.from),bx=X(d.to),ay=Y(d.p1),by=Y(d.p2),o=d.offset||0;return segmentDistance(x,y,ax,ay,bx,by)<7||segmentDistance(x,y,ax,Y(d.p1+o),bx,Y(d.p2+o))<7||segmentDistance(x,y,ax,ay,ax,Y(d.p1+o))<7||segmentDistance(x,y,bx,by,bx,Y(d.p2+o))<7}
  const ys=d.kind==='position'?[Y(d.stop),Y(d.target)]:[Y(d.p1),Y(d.p2)],x1=X(d.from),x2=X(d.to);
  return x>=Math.min(x1,x2)-4&&x<=Math.max(x1,x2)+4&&y>=Math.min(...ys)-4&&y<=Math.max(...ys)+4};
const at=(x,y)=>{if(sel&&!sel.hidden){const h=handles(sel).find(([,hx,hy])=>Math.hypot(x-hx,y-hy)<8);if(h)return {d:sel,part:h[0]}}const d=[...list()].reverse().find(d=>!d.hidden&&hit(d,x,y));return d&&{d,part:'body'}};
const point=e=>{const r=host.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;return {x,y,l:ts.coordinateToLogical(x),p:candles.coordinateToPrice(y)}};
const setTool=t=>{tool=t;draft=null;cv.style.pointerEvents=t==='select'?'none':'auto';cv.style.cursor=t==='select'?'':'crosshair';if(t==='parallel')status.textContent='Parallel channel: click the first point, the second point, then the offset.';
  document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===t)))};
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{if(b.dataset.tool==='erase'){window.kaizokuDrawings=[];sel=null;save();setTool('select')}else setTool(b.dataset.tool)});
host.addEventListener('pointerdown',e=>{
  if(e.button!==0||tool!=='select'||!position||!positionLines?.[1])return;
  const r=host.getBoundingClientRect(),y=e.clientY-r.top,stopY=Y(position.stop);
  if(!Number.isFinite(stopY)||Math.abs(y-stopY)>7)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(Math.abs(position.stop-position.entry)<1e-8){simMessage('Stop is already at breakeven.');return}
  const entry=position.entry.toFixed(3);
  if(!confirm(`Move stop loss to breakeven at ${entry}? This sets the stop to your entry price. If price has already crossed entry, it may close on the next replay bar.`))return;
  position.stop=position.entry;positionLines[1].applyOptions({price:position.entry,title:'STOP · BE'});
  simMessage(`Stop moved to breakeven at ${entry}.`);
},true);host.addEventListener('pointermove',e=>{if(tool!=='select'||drag)return;const q=point(e),h=data().length&&at(q.x,q.y);cv.style.pointerEvents=h?'auto':'none';cv.style.cursor=h?'move':''},true);
host.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest('button,input,select,label')||!data().length)return;const q=point(e);if(q.l===null||q.p===null)return;
  if(tool==='select'){const h=at(q.x,q.y);sel=h?h.d:null;if(h){e.preventDefault();e.stopPropagation();if(!h.d.lock)drag={...h,q,orig:{...h.d}}}return}
  e.preventDefault();e.stopPropagation();const t=toT(q.l),color={zone:'#e8b96b',fib:'#e8b96b',hline:'#7ea6f4'}[tool]||'#d6a5ef';
  if(tool==='long'||tool==='short'){const dir=tool==='long'?1:-1,risk=Math.abs(candles.coordinateToPrice(q.y+45)-q.p);
    sel={kind:'position',side:dir>0?'Long':'Short',entry:q.p,stop:q.p-dir*risk,target:q.p+dir*2*risk,from:t,to:toT(q.l+25)};list().push(sel)}
  else if(tool==='text'){sel={kind:'text',from:t,to:t,p1:q.p,p2:q.p,color:'#edf1f8',text:'Text'};list().push(sel)}
  else if(tool==='hline'||tool==='vline'){sel={kind:tool==='vline'?'vertical':'hline',from:t,to:t,p1:q.p,p2:q.p,color};list().push(sel)}
  else if(tool==='parallel'){
    if(!draft){draft={kind:'parallel',from:t,to:t,p1:q.p,p2:q.p,offset:0,phase:1,color};return}
    if(draft.phase===1){draft.to=t;draft.p2=q.p;draft.phase=2;return}
    const ratio=(q.l-toL(draft.from))/(toL(draft.to)-toL(draft.from)||1);draft.offset=q.p-(draft.p1+(draft.p2-draft.p1)*ratio);delete draft.phase;sel={...draft};list().push(sel)
  }
  else if(!draft){draft={kind:tool,from:t,to:t,p1:q.p,p2:q.p,color};return}
  else{sel={...draft,to:t,p2:q.p};list().push(sel)}
  save();setTool('select')},true);
addEventListener('pointermove',e=>{
  const q=point(e);if(q.l===null||q.p===null)return;
  if(draft){if(draft.kind!=='parallel'||draft.phase===1){draft.to=toT(q.l);draft.p2=q.p}else{const ratio=(q.l-toL(draft.from))/(toL(draft.to)-toL(draft.from)||1);draft.offset=q.p-(draft.p1+(draft.p2-draft.p1)*ratio)}}
  if(!drag)return;const {d,part,orig:o}=drag,dl=q.l-drag.q.l,dp=q.p-drag.q.p;
  if(part==='a'){d.from=toT(q.l);d.p1=q.p}else if(part==='b'){d.to=toT(q.l);d.p2=q.p}
  else if(part==='offset'){const ratio=(q.l-toL(d.from))/(toL(d.to)-toL(d.from)||1);d.offset=q.p-(d.p1+(d.p2-d.p1)*ratio)}
  else if(part==='end')d.to=toT(q.l);else if(part!=='body')d[part]=q.p;
  else{d.from=toT(toL(o.from)+dl);d.to=toT(toL(o.to)+dl);for(const k of ['p1','p2','entry','stop','target'])if(k in o)d[k]=o[k]+dp}});
addEventListener('pointerup',()=>{if(drag){drag=null;save()}});
addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='Escape')setTool('select');if(e.key==='Delete'||e.key==='Backspace')remove()});
function render(g,w,h){
  g.font='11px sans-serif';
  if(!data().length)return;
  let width=1.5,dash=[],alpha=.18;
  const line=(a,b,c,d,color)=>{g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()};
  const box=(x1,y1,x2,y2,color)=>{g.save();g.globalAlpha=alpha;g.fillStyle=color;g.fillRect(x1,y1,x2-x1,y2-y1);g.restore();g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.strokeRect(x1,y1,x2-x1,y2-y1)};
  for(const d of [...list().filter(x=>!x.hidden),...(draft?[draft]:[])]){
    const x1=X(d.from),x2=X(d.to),c=d.color||'#e8b96b';
    width=d.width||1.5;dash=d.dash==='dashed'?[6,4]:d.dash==='dotted'?[2,3]:[];alpha=d.alpha??.18;g.setLineDash([]);
    if(d.kind==='vertical')line(x1,0,x1,h,c);
    else if(d.kind==='hline'){line(0,Y(d.p1),w,Y(d.p1),c);g.fillStyle=c;g.fillText(d.p1.toFixed(2),w-52,Y(d.p1)-4)}
    else if(d.kind==='trend')line(x1,Y(d.p1),x2,Y(d.p2),c);
    else if(d.kind==='parallel'){const off=d.offset||0;line(x1,Y(d.p1),x2,Y(d.p2),c);line(x1,Y(d.p1+off),x2,Y(d.p2+off),c);line(x1,Y(d.p1),x1,Y(d.p1+off),c);line(x2,Y(d.p2),x2,Y(d.p2+off),c)}
    else if(d.kind==='ray'){const y1=Y(d.p1),dx=x2-x1,y2=Y(d.p2),k=dx?Math.max(1,(dx>0?w-x1:-x1)/dx):1;line(x1,y1,x1+dx*k,y1+(y2-y1)*k,c)}
    else if(d.kind==='ruler'){const diff=d.p2-d.p1;box(x1,Y(d.p1),x2,Y(d.p2),c);line(x1,Y(d.p1),x2,Y(d.p2),c);g.fillStyle='#edf1f8';g.fillText(`${diff>=0?'+':''}${diff.toFixed(2)} (${(diff/d.p1*100).toFixed(2)}%)  ${Math.round(toL(d.to)-toL(d.from))} bars`,Math.min(x1,x2)+4,Math.min(Y(d.p1),Y(d.p2))-5)}
    else if(d.kind==='zone')box(x1,Y(d.p1),x2,Y(d.p2),c);
    else if(d.kind==='fib')for(const k of [0,.236,.382,.5,.618,.786,1]){const v=d.p2+(d.p1-d.p2)*k;line(x1,Y(v),x2,Y(v),c);g.fillStyle=c;g.fillText(k+'  '+v.toFixed(2),Math.min(x1,x2),Y(v)-3)}
    else if(d.kind==='position'){box(x1,Y(d.entry),x2,Y(d.stop),'#ef8495');box(x1,Y(d.entry),x2,Y(d.target),'#58d4b8');const rr=Math.abs((d.target-d.entry)/(d.entry-d.stop)).toFixed(2),mid=(x1+x2)/2;
      const pill=(text,y,bg)=>{const t=g.measureText(text).width+12;g.fillStyle=bg;g.fillRect(mid-t/2,y-9,t,18);g.fillStyle='#fff';g.textAlign='center';g.fillText(text,mid,y+4);g.textAlign='left'};
      const gap=p=>`${Math.abs(p-d.entry).toFixed(2)} (${(Math.abs(p-d.entry)/d.entry*100).toFixed(2)}%)`,up=d.side==='Long'?-12:12;
      if(d===sel){pill('Target '+d.target.toFixed(2)+'  '+gap(d.target),Y(d.target)+up,'#167d69');pill('Stop '+d.stop.toFixed(2)+'  '+gap(d.stop),Y(d.stop)-up,'#a8364b')}
      pill(`${d.pending?'PENDING  ':''}R:R ${rr}`,Y(d.entry),'#273247');const cash=d===sel?money(d).trim():'';if(cash)pill(cash,Y(d.entry)+19,'#1b2433')}
    if(d.text){g.fillStyle=c;g.font='12px sans-serif';g.fillText(d.text,d.kind==='hline'?8:d.kind==='text'?x1:Math.min(x1,x2)+4,Y(d.p1??d.entry)-(d.kind==='text'?0:6));g.font='11px sans-serif'}
  }
  g.setLineDash([]);
  if(sel){for(const [,x,y] of handles(sel)){g.fillStyle='#fff';g.beginPath();g.arc(x,y,4,0,7);g.fill()}}
}
const order=document.createElement('button');order.type='button';order.textContent='Place order';order.style.cssText='display:none;min-height:0;padding:3px 10px;font-size:12px;background:#2962ff;border-color:#2962ff;color:#fff';
order.onclick=()=>window.kzOrderFrom(sel);menu.prepend(order);
// The toolbar floats above the selected drawing; Place order sits beside the entry price
function place(){order.style.display=sel?.kind==='position'&&!sel.hidden&&data().length?'block':'none';if(!sel||!data().length)return;
  const w=ts.width(),ys=(sel.kind==='position'?[sel.stop,sel.target]:[sel.p1,sel.p2]).map(Y),top=Math.min(...ys),x=X(sel.from);
  menu.style.left=Math.max(0,Math.min(w-menu.offsetWidth,x))+'px';menu.style.top=(top-menu.offsetHeight-26>=30?top-menu.offsetHeight-26:Math.max(...ys)+26<=host.clientHeight-menu.offsetHeight-75?Math.max(...ys)+26:30)+'px';}
const money=d=>{try{return window.kzMoney?.(d)??''}catch{return ''}};
const update=kzLayer('top',render);let sig='';
(function paint(){requestAnimationFrame(paint);if(sel&&!list().includes(sel))sel=null;sync();const now=JSON.stringify([list(),draft,list().indexOf(sel)]);if(now!==sig){sig=now;update()}place()})();
// TradingView keyboard shortcuts
let past=[JSON.stringify(list())],future=[],copied=null,typed='',timer,mouse=null;
host.addEventListener('pointermove',e=>{mouse=point(e)},true);
setInterval(()=>{if(drag)return;const j=JSON.stringify(list());if(j!==past.at(-1)){past.push(j);if(past.length>100)past.shift();future=[]}},250);
const restore=j=>{window.kaizokuDrawings=JSON.parse(j).map(d=>(d.pending&&(d.pending=false),d));sel=null;past[past.length-1]=JSON.stringify(list());save()};
const scale=o=>chart.priceScale('right').applyOptions(o),options=()=>chart.priceScale('right').options();
const top=text=>[...document.querySelectorAll('.kz-top button')].find(b=>b.textContent===text)?.click();
const lineAtCursor=kind=>{if(!mouse||mouse.p===null||mouse.l===null)return;const t=toT(mouse.l);sel={kind,from:t,to:t,p1:mouse.p,p2:mouse.p,color:'#7ea6f4'};list().push(sel);save()};
const snapshot=()=>{const a=document.createElement('a');a.href=chart.takeScreenshot().toDataURL('image/png');a.download='kaizoku-XAUUSD.png';a.click()};
const help=document.createElement('pre');help.hidden=true;help.style.cssText='position:absolute;right:80px;top:10px;z-index:9;padding:12px 16px;background:#111a27;border:1px solid #34445d;border-radius:8px;color:#edf1f8;font-size:12px;line-height:1.7';
help.textContent=`Alt+R  reset chart          Alt+G  go to date
Alt+T  trend line           Alt+F  Fibonacci
Alt+H  horizontal line      Alt+V  vertical line
Alt+Shift+R  rectangle      Alt+S  save chart image
Alt+L  log   Alt+P  percent   Alt+I  invert
Alt+Enter  fullscreen       /  indicators
Ctrl+Z  undo   Ctrl+Y  redo   Ctrl+C / Ctrl+V  copy drawing
Ctrl+Alt+H  hide drawings   Delete  remove   Esc  cancel
Arrows  move chart, or the selected drawing
Shift+Down  play / pause    Shift+Right  step forward
Number then Enter  timeframe (5, 15, 60...)
Click chart first: Space play, . , step, B buy, S sell, X close`;host.append(help);
addEventListener('keydown',e=>{
  if(!host.getClientRects().length||!dialog.hidden||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  const k=e.key.toLowerCase(),done=()=>{e.preventDefault();e.stopImmediatePropagation()};
  const digit=/^(?:Digit|Numpad)(\d)$/.exec(e.code);
  if(digit&&!e.altKey&&!e.ctrlKey&&!e.metaKey){done();typed=(typed+digit[1]).slice(-3);status.textContent='Timeframe: '+typed+' then Enter';clearTimeout(timer);timer=setTimeout(()=>{typed=''},3000);return}
  if(typed&&e.key==='Enter'){done();const n=Number(typed);typed='';status.textContent='';top(n<60?'M'+n:'H'+n/60);return}
  let run;
  if(e.altKey&&e.shiftKey)run={r:()=>setTool('zone')}[k];
  else if(e.ctrlKey&&e.altKey)run={h:()=>{const hide=list().some(d=>!d.hidden);for(const d of list())d.hidden=hide;sel=null;save()}}[k];
  else if(e.altKey)run={r:kzReset,t:()=>setTool('trend'),f:()=>setTool('fib'),h:()=>lineAtCursor('hline'),v:()=>lineAtCursor('vertical'),
    l:()=>scale({mode:options().mode===1?0:1}),p:()=>scale({mode:options().mode===2?0:2}),i:()=>scale({invertScale:!options().invertScale}),
    s:snapshot,g:()=>document.querySelector('.kz-ws input[type="datetime-local"]')?.focus(),
    enter:()=>document.fullscreenElement?document.exitFullscreen():document.querySelector('.kz-ws').requestFullscreen()}[k];
  else if(e.ctrlKey||e.metaKey)run={
    z:e.shiftKey?()=>{if(future.length){past.push(future.pop());restore(past.at(-1))}}:()=>{if(past.length>1){future.push(past.pop());restore(past.at(-1))}},
    y:()=>{if(future.length){past.push(future.pop());restore(past.at(-1))}},
    c:sel&&(()=>{copied=JSON.stringify(sel)}),
    v:copied&&(()=>{const d=JSON.parse(copied);d.from=toT(toL(d.from)+5);d.to=toT(toL(d.to)+5);d.pending=false;list().push(d);sel=d;save()})}[k];
  else if(e.shiftKey&&k==='arrowdown')run=()=>$('playreplay').click();
  else if(e.shiftKey&&k==='arrowright')run=()=>$('stepreplay').click();
  else if(sel&&!sel.lock&&k.startsWith('arrow'))run=()=>{const bars={arrowleft:-1,arrowright:1}[k]||0,up={arrowup:1,arrowdown:-1}[k]||0;
    if(bars){sel.from=toT(toL(sel.from)+bars);sel.to=toT(toL(sel.to)+bars)}
    else{const step=Math.abs(candles.coordinateToPrice(0)-candles.coordinateToPrice(2))*up;for(const key of ['p1','p2','entry','stop','target'])if(key in sel)sel[key]+=step}save()};
  else if(k==='/')run=()=>top('Indicators');
  else if(k==='?')run=()=>{help.hidden=!help.hidden};
  else if(k==='escape'){help.hidden=true}
  if(run){done();run()}
},true);
// Press, drag and release also draws, as well as two clicks
let down=null;
host.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY}},true);
addEventListener('pointerup',e=>{if(draft&&!draft.phase&&down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>8){sel={...draft};list().push(sel);save();setTool('select')}down=null});
host.addEventListener('dblclick',e=>{if(e.target.closest('button'))return;const q=point(e),h=data().length&&at(q.x,q.y);if(h){e.stopPropagation();window.kzDrawingSettings(list().indexOf(h.d))}},true);
})();
