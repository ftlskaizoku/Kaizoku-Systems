importScripts('pinets.min.browser.js');
// Runs FX Replay (FXR) JavaScript indicators: the script executes once per candle
function runFxr(src,bars){
  let n=0,uid=0;const lines=new Map(),boxes=new Map();
  const cur=k=>(back=0)=>bars[n-back]?.[k]??NaN;
  const pal={gray:'#787b86',red:'#f23645',green:'#089981',blue:'#2962ff',white:'#ffffff',black:'#000000',orange:'#ff9800',yellow:'#fdd835',purple:'#9c27b0',aqua:'#00bcd4',teal:'#089981'};
  const input=new Proxy({},{get:()=>(title,def)=>def});
  const lineStyle={solid:'solid',dashed:'dashed',dotted:'dotted'};
  const lineProps=o=>({...('color' in o&&{color:o.color}),...('style' in o&&{style:o.style}),...('width' in o&&{width:o.width})});
  const boxProps=o=>({...('fillColor' in o&&{bgcolor:o.fillColor}),...('color' in o&&{border_color:o.borderWidth===0?'':o.color,text_color:o.color}),...('borderWidth' in o&&{border_width:o.borderWidth}),...('text' in o&&{text:o.text})});
  const trendLine={create(x1,y1,x2,y2,o={}){lines.set(++uid,{x1,y1,x2,y2,xloc:'bt',...lineProps(o)});return uid},update(id,p){Object.assign(lines.get(id)||{},p,lineProps(p))}};
  const rectangle={create(x1,y1,x2,y2,o={}){boxes.set(++uid,{left:x1,top:y1,right:x2,bottom:y2,xloc:'bt',...boxProps(o)});return uid},
    update(id,p){const b=boxes.get(id);if(!b)return;const map={x1:'left',y1:'top',x2:'right',y2:'bottom'};for(const k in map)if(k in p)b[map[k]]=p[k];Object.assign(b,boxProps(p))}};
  // Top-level `var` keeps its value from candle to candle, as it does in FX Replay
  const names=[...src.matchAll(/^var\s+(\w+)/gm)].map(m=>m[1]);
  const body=src.replace(/^var\s+(\w+)\s*=/gm,'if(__first) $1 =');
  const make=new Function('indicator','input','color','lineStyle','trendLine','rectangle','time','open','high','low','close',
    (names.length?'let '+names.join(',')+';':'')+'return function(__first){'+body+'\n}');
  const bar=make(()=>{},input,pal,lineStyle,trendLine,rectangle,cur('openTime'),cur('open'),cur('high'),cur('low'),cur('close'));
  for(n=0;n<bars.length;n++)bar(n===0);
  const wrap=m=>({data:[{value:[...m.values()].slice(-500)}]});
  return {__lines__:wrap(lines),__boxes__:wrap(boxes)};
}
onmessage=async({data:{scripts,bars,tf}})=>{
  const out=[],errors=[];
  for(const s of scripts){
    try{if(/\bindicator\s*\(\s*\{|\b(trendLine|rectangle)\./.test(s.src)){out.push(runFxr(s.src,bars));continue}const r=await new PineTSLib.PineTS(bars,'XAUUSD',tf).run(s.src);out.push(JSON.parse(JSON.stringify(r.plots)))}
    catch(e){errors.push(s.name+': '+e.message)}
  }
  postMessage({out,errors});
};
