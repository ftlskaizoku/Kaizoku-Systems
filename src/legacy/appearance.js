const appearanceDefaults=()=>({version:5,
  candles:{up:'#58d4b8',down:'#ef8495',background:'#0b141d',grid:'#1b2d3a'},
  ranges:Object.fromEntries(['RDR','ADR','ODR','Asia','IDR'].map(name=>[name,{
    enabled:name==='RDR'||name==='ODR'||name==='Asia'||name==='IDR',labels:true,box:true,opacity:name==='Asia'?30:12,color:name==='IDR'?'#f23645':name==='Asia'?'#00bcd4':'#787b86',
    width:1,style:name==='IDR'?2:0
  }])),boxType:'IDR',boxColor:'#787b86',boxOpacity:25,plugins:{}
});
let appearance=appearanceDefaults(),customSeries=[],customLevels=[],rangeBoxes=[],rangeLevels=[],customZones=[];
const boxLayer=document.createElement('div');boxLayer.className='chart-box-layer';boxLayer.style.cssText='position:absolute;left:0;top:0;z-index:2;pointer-events:none;overflow:hidden';$('goldchart').append(boxLayer);
let boxFrame=0;
function scheduleBoxes(){
  if(boxFrame)return;
  boxFrame=requestAnimationFrame(()=>{boxFrame=0;renderChartBoxes()});
}
window.renderChartBoxes=scheduleBoxes;
function setRangeBoxes(boxes){rangeBoxes=boxes;scheduleBoxes()}
function setRangeLevels(levels){rangeLevels=levels;scheduleBoxes()}
function renderChartBoxes(){
  boxLayer.replaceChildren();
  if(cursor===null||!minuteBars.length)return;
  const scale=chart.timeScale(),span=Number($('interval').value)*60;
  const paneWidth=scale.width(),paneHeight=$('goldchart').clientHeight-scale.height();
  boxLayer.style.width=paneWidth+'px';boxLayer.style.height=paneHeight+'px';
  const boxes=[];
  for(const b of rangeBoxes){
    if(b.name!=='Asia'&&b.kind!==appearance.boxType)continue;
    const a=rangeAppearance(b.name,b.kind);
    if(a.enabled&&a.box)boxes.push({...b,color:a.color,opacity:a.opacity,title:b.name+(b.kind==='IDR'?' IDR':''),width:a.width});
  }
  boxes.push(...customZones);
  for(const b of boxes){
    const from=Math.floor(b.from/span)*span,to=Math.floor(b.to/span)*span;
    const x1=scale.timeToCoordinate(from);let x2=scale.timeToCoordinate(to);
    if((x2===null||!Number.isFinite(x2))&&to>=minuteBars.at(-1).time)x2=paneWidth;
    const y1=candles.priceToCoordinate(b.high),y2=candles.priceToCoordinate(b.low);
    if([x1,x2,y1,y2].some(v=>v===null||!Number.isFinite(v)))continue;
    const color=b.name==='Asia'?a.color:(/^#[0-9a-f]{6}$/i.test(appearance.boxColor)?appearance.boxColor:'#787b86');
    const el=document.createElement('div');el.className='chart-range-box';
    const left=Math.min(x1,x2),top=Math.min(y1,y2);
    Object.assign(el.style,{position:'absolute',boxSizing:'border-box',left:left+'px',top:top+'px',width:Math.max(2,Math.abs(x2-x1))+'px',
      height:Math.max(2,Math.abs(y2-y1))+'px',borderStyle:'solid',borderColor:b.name==='Asia'?color:'transparent',borderWidth:b.name==='Asia'?Math.max(1,Math.min(4,Number(b.width)||1))+'px':'0'});
    const fill=document.createElement('div');fill.className='chart-range-fill';fill.style.cssText='position:absolute;inset:0;pointer-events:none';fill.style.background=color;
    fill.style.opacity=String(Math.max(0,Math.min(100,Number(b.name==='Asia'?a.opacity:appearance.boxOpacity)||0))/100);el.append(fill);
    if(b.title){const title=document.createElement('span');title.textContent=b.title;title.style.cssText='position:absolute;left:3px;top:2px;color:'+color+';font:10px system-ui;white-space:nowrap';el.append(title)}
    boxLayer.append(el);
  }
  for(const l of rangeLevels){
    const a=rangeAppearance(l.name,l.kind);if(!a?.enabled||!Number.isFinite(l.price))continue;
    const from=Math.floor(l.from/span)*span,to=Math.floor(l.to/span)*span;
    const x1=scale.timeToCoordinate(from);let x2=scale.timeToCoordinate(to);
    if((x2===null||!Number.isFinite(x2))&&to>=minuteBars.at(-1).time)x2=paneWidth;
    const y=candles.priceToCoordinate(l.price);if([x1,x2,y].some(v=>v===null||!Number.isFinite(v)))continue;
    const color=/^#[0-9a-f]{6}$/i.test(l.color||'')?l.color:/^#[0-9a-f]{6}$/i.test(a.color)?a.color:'#a6bac7';
    const line=document.createElement('div');line.className='chart-range-line';
    Object.assign(line.style,{position:'absolute',height:'0',pointerEvents:'none',left:Math.min(x1,x2)+'px',top:y+'px',width:Math.max(1,Math.abs(x2-x1))+'px',borderTopColor:color,
      borderTopWidth:Math.max(1,Math.min(4,Number(l.width??a.width)||1))+'px',borderTopStyle:Number(l.style??a.style)===1?'dotted':Number(l.style??a.style)===2?'dashed':'solid'});
    if(a.labels){const label=document.createElement('span');label.textContent=l.title+' · '+l.price.toFixed(2);label.style.cssText='position:absolute;right:2px;top:-15px;padding:1px 4px;background:#0b141dcc;color:'+color+';font:10px system-ui;white-space:nowrap';line.append(label)}
    boxLayer.append(line);
  }
  if(!window.kzDrawInstalled)for(const d of window.kaizokuDrawings||[]){
    const x1=scale.timeToCoordinate(d.from),x2=scale.timeToCoordinate(d.to),y1=candles.priceToCoordinate(d.p1),y2=candles.priceToCoordinate(d.p2);
    if(d.kind==='vertical'){
      if(x1===null||!Number.isFinite(x1))continue;
      const el=document.createElement('div');el.className='manual-chart-drawing manual-vertical';el.style.left=x1+'px';el.style.height=paneHeight+'px';el.style.borderColor=d.color||'#d6a5ef';boxLayer.append(el);continue;
    }
    if([x1,x2,y1,y2].some(v=>v===null||!Number.isFinite(v)))continue;
    if(d.kind==='fib'){
      const high=Math.max(d.p1,d.p2),low=Math.min(d.p1,d.p2),left=Math.min(x1,x2),width=Math.max(2,Math.abs(x2-x1));
      for(const level of [0,.236,.382,.5,.618,.786,1]){
        const y=candles.priceToCoordinate(high-(high-low)*level);if(!Number.isFinite(y))continue;
        const el=document.createElement('div');el.className='manual-chart-drawing manual-fib';
        Object.assign(el.style,{left:left+'px',top:y+'px',width:width+'px',borderColor:d.color||'#e8b96b'});
        el.textContent=`${(level*100).toFixed(1)}% · ${(high-(high-low)*level).toFixed(3)}`;boxLayer.append(el);
      }
      continue;
    }
    if(d.kind==='position'){
      const entry=candles.priceToCoordinate(d.entry),stop=candles.priceToCoordinate(d.stop),target=candles.priceToCoordinate(d.target),left=Math.min(x1,x2),width=Math.max(3,Math.abs(x2-x1));
      if([entry,stop,target].some(v=>v===null||!Number.isFinite(v)))continue;
      const area=(top,bottom,color)=>{const el=document.createElement('div');el.className='manual-chart-drawing manual-position';
        Object.assign(el.style,{left:left+'px',top:Math.min(top,bottom)+'px',width:width+'px',height:Math.max(2,Math.abs(bottom-top))+'px',borderColor:color,background:color+'24'});boxLayer.append(el)};
      area(entry,stop,'#ef8495');area(entry,target,'#58d4b8');
      const label=document.createElement('span');label.className='manual-position-label';label.textContent=`${d.side} · Entry ${d.entry.toFixed(3)} · SL ${d.stop.toFixed(3)} · TP ${d.target.toFixed(3)} · 2R`;label.style.left=left+'px';label.style.top=Math.min(entry,stop,target)+'px';boxLayer.append(label);continue;
    }
    const el=document.createElement('div');el.className='manual-chart-drawing '+(d.kind==='zone'?'manual-zone':'manual-trend');el.style.borderColor=d.color||'#e8b96b';
    if(d.kind==='zone'){
      Object.assign(el.style,{left:Math.min(x1,x2)+'px',top:Math.min(y1,y2)+'px',width:Math.max(3,Math.abs(x2-x1))+'px',height:Math.max(3,Math.abs(y2-y1))+'px',background:(d.color||'#e8b96b')+'20'});
    }else{
      const dx=x2-x1,dy=y2-y1;Object.assign(el.style,{left:x1+'px',top:y1+'px',width:Math.hypot(dx,dy)+'px',transform:`rotate(${Math.atan2(dy,dx)}rad)`});
    }
    boxLayer.append(el);
  }
}
window.kaizokuDrawings=JSON.parse(localStorage.getItem('kaizoku-chart-drawings')||'[]');
chart.timeScale().subscribeVisibleLogicalRangeChange(scheduleBoxes);
$('goldchart').addEventListener('wheel',scheduleBoxes,{passive:true});
$('goldchart').addEventListener('pointermove',e=>{if(e.buttons)scheduleBoxes()});
new ResizeObserver(scheduleBoxes).observe($('goldchart'));
let indicatorDefinitions=(window.ReplayIndicators||[]).filter(x=>x&&typeof x.id==='string'&&typeof x.calculate==='function');
function rangeAppearance(name,kind){return appearance.ranges[kind==='IDR'?'IDR':name]}
function renderChartLegend(){
  const legend=$('chartlegend');legend.replaceChildren();
  for(const name of ['RDR','ADR','ODR','Asia','IDR']){
    const a=appearance.ranges[name],button=document.createElement('button'),dot=document.createElement('span');
    button.type='button';button.className='legend-item';button.setAttribute('aria-pressed',String(a.enabled));
    button.title='Toggle '+name+' lines. Save appearance in Chart indicators to keep the change.';
    dot.style.background=a.color;button.append(dot,name);legend.append(button);
    button.onclick=()=>{a.enabled=!a.enabled;buildAppearanceControls();previewAppearance()};
  }
}
function pluginConfig(def){
  if(!appearance.plugins[def.id])appearance.plugins[def.id]={enabled:false,inputs:{}};
  const p=appearance.plugins[def.id];p.inputs=p.inputs||{};
  for(const input of def.inputs||[])if(p.inputs[input.key]===undefined)p.inputs[input.key]=input.default;
  return p;
}
function appearanceField(parent,label,type,value,change,options={}){
  const wrap=document.createElement('label');wrap.textContent=label;
  const input=document.createElement(type==='select'?'select':'input');
  if(type==='select'){
    for(const [v,t] of options.choices)input.add(new Option(t,String(v)));
  }else{
    input.type=type;
    for(const k of ['min','max','step'])if(options[k]!==undefined)input[k]=options[k];
  }
  if(type==='checkbox')input.checked=Boolean(value);else input.value=String(value??'');
  input.addEventListener('input',()=>{
    const v=type==='checkbox'?input.checked:type==='number'?Number(input.value):input.value;
    if(type==='number'&&(!input.value||!input.checkValidity()))return;
    change(v);previewAppearance();$('appearancestatus').textContent='Preview updated. Save appearance to keep it.';
  });
  wrap.append(input);parent.append(wrap);
}
const styleChoices=[[0,'Solid'],[1,'Dotted'],[2,'Dashed'],[3,'Long dashed'],[4,'Sparse dotted']];
function buildAppearanceControls(){
  const candle=$('candleappearance'),ranges=$('rangeappearance'),custom=$('customappearance');
  candle.replaceChildren();ranges.replaceChildren();custom.replaceChildren();
  for(const [key,label] of [['up','Bull candle'],['down','Bear candle'],['background','Background'],['grid','Grid']]){
    appearanceField(candle,label,'color',appearance.candles[key],v=>appearance.candles[key]=v);
  }
  const boxMode=document.createElement('div');boxMode.className='trade';const modeFields=document.createElement('div');modeFields.className='fields';boxMode.append(Object.assign(document.createElement('h4'),{textContent:'DR / IDR box'}),modeFields);ranges.append(boxMode);
  appearanceField(modeFields,'Box price range','select',appearance.boxType,v=>appearance.boxType=v,{choices:[['DR','DR high / low'],['IDR','IDR candle bodies']]});
  appearanceField(modeFields,'DR / IDR box color','color',appearance.boxColor,v=>appearance.boxColor=v);
  appearanceField(modeFields,'DR / IDR box opacity (%)','number',appearance.boxOpacity,v=>appearance.boxOpacity=v,{min:0,max:100,step:1});
  for(const name of ['RDR','ADR','ODR','Asia','IDR']){
    const a=appearance.ranges[name],box=document.createElement('div');box.className='trade';
    const title=document.createElement('h4');title.textContent=name==='IDR'?'IDR lines for RDR, ADR and ODR':name+' high and low';
    box.append(title);const fields=document.createElement('div');fields.className='fields';box.append(fields);ranges.append(box);
    appearanceField(fields,'Show lines','checkbox',a.enabled,v=>a.enabled=v);
    appearanceField(fields,'Show price labels','checkbox',a.labels,v=>a.labels=v);
    appearanceField(fields,'Show range box','checkbox',a.box,v=>a.box=v);
    if(name==='Asia')appearanceField(fields,'Box fill opacity (%)','number',a.opacity,v=>a.opacity=v,{min:0,max:100,step:1});
    appearanceField(fields,'Color','color',a.color,v=>a.color=v);
    appearanceField(fields,'Width','number',a.width,v=>a.width=v,{min:1,max:4,step:1});
    appearanceField(fields,'Line style','select',a.style,v=>a.style=Number(v),{choices:styleChoices});
  }
  if(!indicatorDefinitions.length)custom.textContent='No local indicators registered.';
  for(const def of indicatorDefinitions){
    const p=pluginConfig(def),box=document.createElement('div');box.className='trade';
    const title=document.createElement('h4');title.textContent=def.name||def.id;box.append(title);
    const fields=document.createElement('div');fields.className='fields';box.append(fields);custom.append(box);
    appearanceField(fields,'Enable','checkbox',p.enabled,v=>p.enabled=v);
    for(const input of def.inputs||[]){
      if(!['number','color','checkbox','text'].includes(input.type))continue;
      appearanceField(fields,input.label||input.key,input.type,p.inputs[input.key],v=>p.inputs[input.key]=v,input);
    }
  }
}
function previewAppearance(){
  renderChartLegend();
  const c=appearance.candles;
  chart.applyOptions({layout:{background:{type:'solid',color:c.background}},
    grid:{vertLines:{color:c.grid},horzLines:{color:c.grid}}});
  candles.applyOptions({upColor:c.up,wickUpColor:c.up,downColor:c.down,wickDownColor:c.down});
  levelLines();renderCustomIndicators();
}
function renderCustomIndicators(){
  for(const s of customSeries)chart.removeSeries(s);customSeries=[];
  for(const l of customLevels)candles.removePriceLine(l);customLevels=[];
  customZones=[];scheduleBoxes();
  if(cursor===null||!minuteBars.length)return;
  const bars=aggregate().slice(-1500),times=new Set(bars.map(b=>b.time));
  const validColor=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)?c:'#a6bac7';
  const width=n=>Math.max(1,Math.min(4,Math.round(Number(n)||1)));
  const style=n=>Math.max(0,Math.min(4,Math.round(Number(n)||0)));
  for(const def of indicatorDefinitions){
    const p=pluginConfig(def);if(!p.enabled)continue;
    try{
      const output=def.calculate(bars.map(b=>({...b})),{...p.inputs})||{};
      for(const plot of (output.plots||[]).slice(0,12)){
        const values=new Map();
        for(const v of plot.values||[])if(times.has(v.time)&&Number.isFinite(v.value))values.set(v.time,v.value);
        const series=chart.addSeries(LightweightCharts.LineSeries,{color:validColor(plot.color),
          lineWidth:width(plot.width),lineStyle:style(plot.style),title:String(plot.title||def.name||def.id),
          priceLineVisible:false,lastValueVisible:false});
        customSeries.push(series);
        series.setData([...values].sort((a,b)=>a[0]-b[0]).map(([time,value])=>({time,value})));
      }
      for(const level of (output.levels||[]).slice(0,50)){
        if(!Number.isFinite(level.price))continue;
        customLevels.push(candles.createPriceLine({price:level.price,color:validColor(level.color),
          lineWidth:width(level.width),lineStyle:style(level.style),title:String(level.title||''),axisLabelVisible:true}));
      }
      for(const zone of (output.zones||[]).slice(0,50)){
        if(!Number.isFinite(zone.high)||!Number.isFinite(zone.low)||!times.has(Math.floor(zone.from/(Number($('interval').value)*60))*Number($('interval').value)*60)||
          !times.has(Math.floor(zone.to/(Number($('interval').value)*60))*Number($('interval').value)*60))continue;
        customZones.push({...zone});
      }
    }catch(e){$('appearancestatus').textContent=(def.name||def.id)+': '+e.message}
  }
  scheduleBoxes();
}
function loadUploadedIndicator(code){
  new Function('window',code)(window);
  const defs=(window.ReplayIndicators||[]).filter(x=>x&&typeof x.id==='string'&&typeof x.calculate==='function');
  if(!defs.length)throw Error('File did not register any ReplayIndicators with a calculate() function.');
  indicatorDefinitions=defs;appearance.plugins=appearance.plugins||{};buildAppearanceControls();previewAppearance();
}
get('/api/system?kind=settings').then(rows=>{
  const uploaded=rows.find(r=>r.id==='uploadedIndicator');
  if(uploaded?.data?.code){try{loadUploadedIndicator(uploaded.data.code);$('indicatoruploadstatus').textContent='Loaded '+uploaded.data.name+'. Enable the plots below and save your appearance.'}
    catch(e){$('indicatoruploadstatus').textContent='Saved file could not load: '+e.message}}
}).catch(()=>{});
$('indicatorfile').onchange=async()=>{
  const file=$('indicatorfile').files[0];if(!file)return;
  if(file.size>250000){$('indicatoruploadstatus').textContent='Choose a JavaScript file under 250 KB.';return}
  try{
    const code=await file.text(),before=indicatorDefinitions;
    try{loadUploadedIndicator(code)}catch(e){indicatorDefinitions=before;throw e}
    await systemSave('settings','uploadedIndicator',{name:file.name,code});
    $('indicatoruploadstatus').textContent='Uploaded '+file.name+'. Enable the plots below and save your appearance.';
  }catch(e){$('indicatoruploadstatus').textContent='Upload failed: '+e.message}
};
function mergeAppearance(saved){
  const defaults=appearanceDefaults();if(!saved||typeof saved!=='object')return defaults;
  const ranges=Object.fromEntries(Object.keys(defaults.ranges).map(k=>[k,{...defaults.ranges[k],...saved.ranges?.[k]}]));
  if(saved.version!==4&&saved.version!==5){ranges.ODR.enabled=true;ranges.ADR.enabled=false;ranges.IDR.enabled=true;for(const k of Object.keys(ranges)){ranges[k].box=true;ranges[k].labels=true;ranges[k].color=defaults.ranges[k].color}}
  if(saved.version===4){for(const [k,oldColor] of Object.entries({RDR:'#aab5c1',ADR:'#aab5c1',ODR:'#aab5c1',Asia:'#63c8d9',IDR:'#ef8495'}))if(saved.ranges?.[k]?.color===oldColor)ranges[k].color=defaults.ranges[k].color;if(saved.ranges?.Asia?.opacity===18)ranges.Asia.opacity=30;for(const k of ['RDR','ADR','ODR','Asia'])if(saved.ranges?.[k]?.style===2)ranges[k].style=0}
  return {version:5,candles:{...defaults.candles,...saved.candles},ranges,boxType:saved.boxType==='DR'?'DR':'IDR',boxColor:saved.boxColor||defaults.boxColor,boxOpacity:Number.isFinite(Number(saved.boxOpacity))?Number(saved.boxOpacity):defaults.boxOpacity,plugins:saved.plugins||{}};
}
$('saveappearance').onclick=async()=>{
  try{await systemSave('settings','chartAppearance',appearance);$('appearancestatus').textContent='Appearance saved.'}
  catch(e){$('appearancestatus').textContent='Could not save: '+e.message}
};
$('resetappearance').onclick=()=>{
  appearance=appearanceDefaults();buildAppearanceControls();previewAppearance();
  $('appearancestatus').textContent='Defaults previewed. Save appearance to keep them.';
};
buildAppearanceControls();
renderChartLegend();
get('/api/system?kind=settings').then(rows=>{
  const saved=rows.find(r=>r.id==='chartAppearance');
  if(saved){appearance=mergeAppearance(saved.data);buildAppearanceControls();previewAppearance()}
}).catch(e=>{$('appearancestatus').textContent='Could not load appearance: '+e.message});
