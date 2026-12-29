(()=>{
const host=$('goldchart'),ts=chart.timeScale(),KEY='kaizoku-chart-drawings';
const list=()=>window.kaizokuDrawings||(window.kaizokuDrawings=[]);
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(list()))}catch{}};
if(typeof renderChartBoxes==='function'){const old=renderChartBoxes;renderChartBoxes=()=>{const all=window.kaizokuDrawings;window.kaizokuDrawings=[];try{old()}finally{window.kaizokuDrawings=all}};renderChartBoxes()}
let tool='select',sel=null,draft=null,drag=null;
const data=()=>candles.data(),step=()=>{const d=data();return d.length>1?d[d.length-1].time-d[d.length-2].time:300};
// Times and bar positions convert both ways, including the empty space beside the candles
const toL=t=>{const d=data(),n=d.length;if(t<d[0].time)return (t-d[0].time)/step();if(t>d[n-1].time)return n-1+(t-d[n-1].time)/step();let a=0,b=n-1;while(a<b){const m=a+b>>1;d[m].time<t?a=m+1:b=m}return a};
const toT=l=>{const d=data(),n=d.length,i=Math.round(l);return i<0?d[0].time+i*step():i>=n?d[n-1].time+(i-n+1)*step():d[i].time};
const X=t=>ts.logicalToCoordinate(Math.round(toL(t))),Y=p=>candles.priceToCoordinate(p);
const cv=document.createElement('canvas');cv.style.cssText='position:absolute;left:0;top:0;z-index:4;pointer-events:none';host.append(cv);
const menu=document.createElement('div');menu.style.cssText='position:absolute;z-index:6;display:none;gap:4px';host.append(menu);
menu.onpointerdown=e=>e.stopPropagation();
const action=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;menu.append(b)};
const toEnd=()=>{const a=list();a.splice(a.indexOf(sel),1);a.push(sel)};
const press=re=>[...document.querySelectorAll('button')].find(b=>re.test(b.textContent))?.click();
const remove=()=>{if(!sel)return;list().splice(list().indexOf(sel),1);sel=null;save()};
action('Place at market',()=>{toEnd();press(/^Enter at market/)});action('Journal',()=>{toEnd();press(/^Journal this/)});action('Delete',remove);
const handles=d=>d.kind==='position'?[['entry',X(d.from),Y(d.entry)],['stop',X(d.from),Y(d.stop)],['target',X(d.from),Y(d.target)],['end',X(d.to),Y(d.entry)]]:d.kind==='hline'||d.kind==='vertical'?[]:[['a',X(d.from),Y(d.p1)],['b',X(d.to),Y(d.p2)]];
const hit=(d,x,y)=>{
  if(d.kind==='hline')return Math.abs(y-Y(d.p1))<6;
  if(d.kind==='vertical')return Math.abs(x-X(d.from))<6;
  if(d.kind==='trend'){const ax=X(d.from),ay=Y(d.p1),dx=X(d.to)-ax,dy=Y(d.p2)-ay,k=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-ax-k*dx,y-ay-k*dy)<6}
  const ys=d.kind==='position'?[Y(d.stop),Y(d.target)]:[Y(d.p1),Y(d.p2)],x1=X(d.from),x2=X(d.to);
  return x>=Math.min(x1,x2)-4&&x<=Math.max(x1,x2)+4&&y>=Math.min(...ys)-4&&y<=Math.max(...ys)+4};
const at=(x,y)=>{if(sel){const h=handles(sel).find(([,hx,hy])=>Math.hypot(x-hx,y-hy)<8);if(h)return {d:sel,part:h[0]}}const d=[...list()].reverse().find(d=>hit(d,x,y));return d&&{d,part:'body'}};
const point=e=>{const r=host.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;return {x,y,l:ts.coordinateToLogical(x),p:candles.coordinateToPrice(y)}};
const setTool=t=>{tool=t;draft=null;cv.style.pointerEvents=t==='select'?'none':'auto';cv.style.cursor=t==='select'?'':'crosshair';
  document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===t)))};
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{if(b.dataset.tool==='erase'){window.kaizokuDrawings=[];sel=null;save();setTool('select')}else setTool(b.dataset.tool)});
host.addEventListener('pointermove',e=>{if(tool!=='select'||drag)return;const q=point(e),h=data().length&&at(q.x,q.y);cv.style.pointerEvents=h?'auto':'none';cv.style.cursor=h?'move':''},true);
host.addEventListener('pointerdown',e=>{
  if(e.button!==0||menu.contains(e.target)||!data().length)return;const q=point(e);if(q.l===null||q.p===null)return;
  if(tool==='select'){const h=at(q.x,q.y);sel=h?h.d:null;if(h){e.preventDefault();e.stopPropagation();drag={...h,q,orig:{...h.d}}}return}
  e.preventDefault();e.stopPropagation();const t=toT(q.l),color={zone:'#e8b96b',fib:'#e8b96b',hline:'#7ea6f4'}[tool]||'#d6a5ef';
  if(tool==='long'||tool==='short'){const dir=tool==='long'?1:-1,risk=Math.abs(candles.coordinateToPrice(q.y+45)-q.p);
    sel={kind:'position',side:dir>0?'Long':'Short',entry:q.p,stop:q.p-dir*risk,target:q.p+dir*2*risk,from:t,to:toT(q.l+25)};list().push(sel)}
  else if(tool==='hline'||tool==='vline'){sel={kind:tool==='vline'?'vertical':'hline',from:t,to:t,p1:q.p,p2:q.p,color};list().push(sel)}
  else if(!draft){draft={kind:tool,from:t,to:t,p1:q.p,p2:q.p,color};return}
  else{sel={...draft,to:t,p2:q.p};list().push(sel)}
  save();setTool('select')},true);
addEventListener('pointermove',e=>{
  const q=point(e);if(q.l===null||q.p===null)return;
  if(draft){draft.to=toT(q.l);draft.p2=q.p}
  if(!drag)return;const {d,part,orig:o}=drag,dl=q.l-drag.q.l,dp=q.p-drag.q.p;
  if(part==='a'){d.from=toT(q.l);d.p1=q.p}else if(part==='b'){d.to=toT(q.l);d.p2=q.p}
  else if(part==='end')d.to=toT(q.l);else if(part!=='body')d[part]=q.p;
  else{d.from=toT(toL(o.from)+dl);d.to=toT(toL(o.to)+dl);for(const k of ['p1','p2','entry','stop','target'])if(k in o)d[k]=o[k]+dp}});
addEventListener('pointerup',()=>{if(drag){drag=null;save()}});
addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='Escape')setTool('select');if(e.key==='Delete'||e.key==='Backspace')remove()});
function paint(){
  requestAnimationFrame(paint);
  const w=ts.width(),h=host.clientHeight-ts.height(),r=devicePixelRatio||1;
  if(cv.width!==Math.round(w*r)||cv.height!==Math.round(h*r)){cv.width=Math.round(w*r);cv.height=Math.round(h*r);cv.style.width=w+'px';cv.style.height=h+'px'}
  const g=cv.getContext('2d');g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);g.font='11px sans-serif';
  if(sel&&!list().includes(sel))sel=null;
  menu.style.display=sel?.kind==='position'?'flex':'none';
  if(!data().length)return;
  const line=(a,b,c,d,color)=>{g.strokeStyle=color;g.lineWidth=1.5;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()};
  const box=(x1,y1,x2,y2,color)=>{g.fillStyle=color+'2e';g.fillRect(x1,y1,x2-x1,y2-y1);g.strokeStyle=color;g.strokeRect(x1,y1,x2-x1,y2-y1)};
  for(const d of [...list(),...(draft?[draft]:[])]){
    const x1=X(d.from),x2=X(d.to),c=d.color||'#e8b96b';
    if(d.kind==='vertical')line(x1,0,x1,h,c);
    else if(d.kind==='hline'){line(0,Y(d.p1),w,Y(d.p1),c);g.fillStyle=c;g.fillText(d.p1.toFixed(2),w-52,Y(d.p1)-4)}
    else if(d.kind==='trend')line(x1,Y(d.p1),x2,Y(d.p2),c);
    else if(d.kind==='zone')box(x1,Y(d.p1),x2,Y(d.p2),c);
    else if(d.kind==='fib')for(const k of [0,.236,.382,.5,.618,.786,1]){const v=d.p2+(d.p1-d.p2)*k;line(x1,Y(v),x2,Y(v),c);g.fillStyle=c;g.fillText(k+'  '+v.toFixed(2),Math.min(x1,x2),Y(v)-3)}
    else if(d.kind==='position'){box(x1,Y(d.entry),x2,Y(d.stop),'#ef8495');box(x1,Y(d.entry),x2,Y(d.target),'#58d4b8');g.fillStyle='#edf1f8';
      const rr=Math.abs((d.target-d.entry)/(d.entry-d.stop)).toFixed(2);
      g.fillText(`${d.side}  Entry ${d.entry.toFixed(2)}  SL ${d.stop.toFixed(2)}  TP ${d.target.toFixed(2)}  R:R ${rr}`,Math.min(x1,x2)+4,Y(d.entry)-5)}
  }
  if(sel){for(const [,x,y] of handles(sel)){g.fillStyle='#fff';g.beginPath();g.arc(x,y,4,0,7);g.fill()}
    if(sel.kind==='position'){menu.style.left=Math.max(0,Math.min(w-260,X(sel.from)))+'px';menu.style.top=Math.max(0,Math.max(Y(sel.stop),Y(sel.target))+8)+'px'}}
}
paint();
})();
