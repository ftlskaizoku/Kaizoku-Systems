(()=>{
const host=$('goldchart'),KEY='kaizoku-pine';
let scripts=[];try{scripts=JSON.parse(localStorage.getItem(KEY))||[]}catch{}
let results=[],busy=false,stamp='',first=0;
const worker=new Worker('/legacy/pine-worker.js');
const cv=document.createElement('canvas');cv.style.cssText='position:absolute;left:0;top:0;z-index:3;pointer-events:none';host.append(cv);
const panel=document.createElement('div');panel.hidden=true;panel.style.cssText='margin:8px 0';
panel.innerHTML='<input placeholder="Indicator name" aria-label="Indicator name"><input type="file" accept=".pine,.txt,.js" aria-label="Indicator script file"><textarea rows="6" placeholder="Paste FX Replay (JavaScript) or Pine Script here" style="width:100%"></textarea><button type="button">Add to chart</button><div></div><p class="mut" role="status"></p><p class="mut">FX Replay JavaScript support covers the indicator, input defaults, OHLC/time series, trendLine and rectangle APIs used by the adapter. It is not the full FX Replay runtime. Open Settings on an indicator to edit its inputs. PineTS is an independent LuxAlgo project, not affiliated with TradingView. <a href="/licenses/PINETS-LICENSE.txt" target="_blank" rel="noopener">AGPL-3.0 license</a> · <a href="https://github.com/LuxAlgo/PineTS" target="_blank" rel="noopener">source and documentation</a>.</p>';
(window.kzIndicatorsPanel||host.parentElement).append(panel);
const [title,file,text,add,list,msg]=panel.children;
const legend=document.createElement('div');legend.style.cssText='position:absolute;left:8px;top:6px;z-index:6;font-size:12px';host.append(legend);
legend.onpointerdown=e=>e.stopPropagation();
let editing=-1;
const isFxr=src=>/\bindicator\s*\(\s*\{|\b(trendLine|rectangle)\./.test(src);
function fields(src){const f=isFxr(src),lit=`true|false|-?\\d+(?:\\.\\d+)?|'[^'\\n]*'|"[^"\\n]*"`;
  const re=new RegExp(f?`input(?:\\.\\w+|Int|Float|Bool|Color|String)?\\(\\s*(['"])(.*?)\\1\\s*,\\s*(${lit})`:`input(?:\\.\\w+)?\\(\\s*(${lit})\\s*,\\s*(?:title\\s*=\\s*)?"([^"\\n]*)"`,'g');
  const seen={};return [...src.matchAll(re)].map(m=>{const raw=f?m[3]:m[1],start=m.index+(f?m[0].length-raw.length:m[0].indexOf(raw));const title=m[2],n=seen[title]=(seen[title]||0)+1;return {title,key:title+'#'+n,raw,start}})}
function setValues(src,values){for(const x of fields(src).reverse()){const k=x.key in values?x.key:x.title;if(!(k in values))continue;const v=values[k],q=x.raw[0];
  const out=/^['"]/.test(x.raw)?q+String(v).replace(/['"\\\n]/g,'')+q:/^(true|false)$/.test(x.raw)?String(!!v):String(Number.isFinite(Number(v))&&v!==''?Number(v):x.raw);
  src=src.slice(0,x.start)+out+src.slice(x.start+x.raw.length)}return src}
const form=document.createElement('div');form.hidden=true;form.style.cssText='position:absolute;left:8px;top:8px;z-index:8;max-height:85%;overflow:auto;padding:10px;background:#111a2b;border:1px solid #2b3954;border-radius:8px;font-size:12px';host.append(form);
form.onpointerdown=e=>e.stopPropagation();form.onwheel=e=>e.stopPropagation();
function settings(x){const all=fields(x.src),inputs={};form.replaceChildren(Object.assign(document.createElement('strong'),{textContent:x.name}));
  for(const f of all){const row=document.createElement('label');row.style.cssText='display:flex;gap:8px;justify-content:space-between;margin:4px 0';
    const i=document.createElement('input'),bool=/^(true|false)$/.test(f.raw);i.type=bool?'checkbox':'text';i.style.cssText='width:'+(bool?'auto':'150px')+';margin:0';
    if(bool)i.checked=f.raw==='true';else i.value=f.raw.replace(/^['"]|['"]$/g,'');inputs[f.key]=i;row.append(f.title,i);form.append(row)}
  if(!all.length)form.append(' has no editable settings.');
  form.append(small('Apply',()=>{x.src=setValues(x.src,Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.type==='checkbox'?i.checked:i.value])));x.tuned=true;form.hidden=true;results=[];store()}),small('Cancel',()=>{form.hidden=true}));form.hidden=false}
const small=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='min-height:0;padding:1px 6px;margin-left:4px;font-size:11px';b.onclick=fn;return b};
window.kzIndicatorObjects=()=>scripts.map((x,index)=>({index,name:x.name,hidden:Boolean(x.off)}));
window.kzManageIndicator=(index,action,value)=>{const x=scripts[index];if(!x)return false;
  if(action==='visible')x.off=!x.off;
  else if(action==='rename')x.name=value;
  else if(action==='edit'){editing=index;title.value=x.name;text.value=x.src;add.textContent='Save changes';panel.hidden=false}
  else if(action==='delete'){scripts.splice(index,1);editing=-1;results=[]}
  else return false;
  if(action!=='edit')store();return true};
const open=document.createElement('button');open.type='button';open.textContent='Pine scripts';open.onclick=()=>{panel.hidden=!panel.hidden};
document.querySelector('.chart-tools').append(open);kzIcon(open);
let name='';
file.onchange=async()=>{const f=file.files[0];if(f){name=f.name;text.value=await f.text()}};
function store(){try{localStorage.setItem(KEY,JSON.stringify(scripts))}catch{}stamp='';
  legend.replaceChildren(...scripts.map((x,n)=>{const row=document.createElement('div');row.append(x.name,
    small(x.off?'Show':'Hide',()=>{x.off=!x.off;results=[];store()}),
    small('Settings',()=>settings(x)),
    small('Edit',()=>{editing=n;title.value=x.name;text.value=x.src;add.textContent='Save changes';if(!panel.offsetParent)[...document.querySelectorAll('.kz-top button')].find(b=>b.textContent==='Indicators')?.click()}),
    small('Remove',()=>{scripts.splice(n,1);editing=-1;results=[];store()}));return row}));
  try{levelLines();renderChartBoxes()}catch{}
}
add.onclick=()=>{const src=text.value.trim();if(!src)return;
  const entry={src,name:title.value.trim()||name.replace(/\.\w+$/,'')||'Indicator '+(scripts.length+1)};
  if(editing>=0)scripts[editing]=entry;else scripts.push(entry);
  editing=-1;name='';title.value=text.value=file.value='';add.textContent='Add to chart';msg.textContent='Running…';store()};
worker.onmessage=({data})=>{busy=false;results=data.out;msg.textContent=data.errors.join(' · ')||(scripts.length?'Scripts are on the chart.':'')};
worker.onerror=e=>{busy=false;msg.textContent='Pine engine failed: '+e.message};
setInterval(()=>{
  const d=candles.data();if(!d.length)return;
  if(d[0].time!==first){first=d[0].time;kzReset()}
  const last=d.at(-1),y=candles.priceToCoordinate(last.close);
  if(typeof playing!=='undefined'&&playing&&(y===null||y<0||y>host.clientHeight-30))chart.priceScale('right').applyOptions({autoScale:true});
  const now=d.length+':'+last.time+':'+last.close;
  const on=scripts.filter(x=>!x.off);
  if(busy||now===stamp||!on.length)return;
  stamp=now;busy=true;
  const step=Math.min(...d.slice(-20).map((b,i,a)=>i?b.time-a[i-1].time:Infinity))||300,tf=Number.isFinite(step)?step/60:5;
  worker.postMessage({scripts:on,tf:String(tf),bars:d.map(b=>({openTime:b.time*1000,closeTime:(b.time+tf*60)*1000-1,open:b.open,high:b.high,low:b.low,close:b.close,volume:0}))});
},700);
function paint(){
  requestAnimationFrame(paint);
  const ts=chart.timeScale(),w=ts.width(),h=host.clientHeight-ts.height(),r=devicePixelRatio||1;
  if(cv.width!==Math.round(w*r)||cv.height!==Math.round(h*r)){cv.width=Math.round(w*r);cv.height=Math.round(h*r);cv.style.width=w+'px';cv.style.height=h+'px'}
  const g=cv.getContext('2d');g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);
  const d=candles.data();if(!d.length||!results.length)return;
  const index=ms=>{let lo=0,hi=d.length-1;while(lo<hi){const m=lo+hi>>1;d[m].time*1000<ms?lo=m+1:hi=m}return lo};
  const X=(v,o)=>ts.logicalToCoordinate(o.xloc==='bt'||o.xloc==='bar_time'?index(v):Math.round(v)),Y=v=>candles.priceToCoordinate(v);
  const line=(pts,color,width,style)=>{if(!color)return;g.strokeStyle=color;g.lineWidth=width||1;g.setLineDash(/dash/.test(style)?[6,4]:/dot/.test(style)?[2,3]:[]);g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()};
  for(const plots of results){
    const all=k=>(plots[k]?.data||[]).flatMap(p=>p.value||[]).filter(o=>!o._deleted);
    for(const b of all('__boxes__')){const x=X(b.left,b),x2=/^(r|right|b|both)$/.test(b.extend)?w:X(b.right,b),y=Y(b.top),y2=Y(b.bottom);if([x,x2,y,y2].includes(null))continue;
      if(b.bgcolor){g.fillStyle=b.bgcolor;g.fillRect(x,y,x2-x,y2-y)}
      line([[x,y],[x2,y],[x2,y2],[x,y2],[x,y]],b.border_color,b.border_width,b.border_style);
      if(b.text){g.fillStyle=b.text_color||'#fff';g.font='11px sans-serif';g.fillText(b.text,x+4,y+13)}}
    for(const l of all('__lines__')){let x=X(l.x1,l),x2=X(l.x2,l),y=Y(l.y1),y2=Y(l.y2);if([x,x2,y,y2].includes(null))continue;
      const slope=(y2-y)/((x2-x)||1);
      if(/^(r|right|b|both)$/.test(l.extend)){y2+=slope*(w-x2);x2=w}
      if(/^(l|left|b|both)$/.test(l.extend)){y-=slope*x;x=0}
      line([[x,y],[x2,y2]],l.color||'#7ea6f4',l.width,l.style)}
    for(const t of all('__labels__')){const x=X(t.x,t),y=Y(t.y);if(x===null||y===null)continue;g.fillStyle=t.textcolor||t.color||'#edf1f8';g.font='11px sans-serif';g.textAlign='center';String(t.text).split('\n').forEach((s,i)=>g.fillText(s,x,y-4+i*12));g.textAlign='left'}
    for(const [k,p] of Object.entries(plots)){if(k.startsWith('__'))continue;let prev=null;
      for(const q of p.data){if(typeof q.value!=='number'){prev=null;continue}const pt=[ts.logicalToCoordinate(index(q.time)),Y(q.value)];if(prev&&pt[0]!==null&&pt[1]!==null)line([prev,pt],q.options?.color||'#e9bd68',q.options?.linewidth);prev=pt[0]===null||pt[1]===null?null:pt}}
  }
}
store();paint();
})();
