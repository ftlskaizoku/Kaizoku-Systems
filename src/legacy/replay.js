const chart=LightweightCharts.createChart($('goldchart'),{
  autoSize:true,height:520,layout:{background:{type:'solid',color:'#0b141d'},textColor:'#a6bac7',attributionLogo:true},
  grid:{vertLines:{color:'#1b2d3a'},horzLines:{color:'#1b2d3a'}},
  timeScale:{timeVisible:true,secondsVisible:false},
  handleScroll:{mouseWheel:true,pressedMouseMove:true,horzTouchDrag:true,vertTouchDrag:true},
  handleScale:{mouseWheel:true,pinch:true,axisPressedMouseMove:true,axisDoubleClickReset:true}
});
const candles=chart.addSeries(LightweightCharts.CandlestickSeries,{
  upColor:'#58d4b8',downColor:'#ef8495',borderVisible:false,wickUpColor:'#58d4b8',wickDownColor:'#ef8495'
});
let minuteBars=[],futureBars=[],prefetchPromise=null,prefetchGeneration=0,cursor=null,playing=false,busy=false,timer=null,position=null,lines=[],positionLines=[],lastOverlayBucket=null,followReplay=true;
let drawings=[],drawingLines=[];
const dataFrame=()=>Number($('dataframe').value)===5?5:1;
function setDataFrame(frame){
  if(position){$('replaystatus').textContent='Close the position before changing data resolution.';$('dataframe').value=String(activeDataFrame);return false}
  if(typeof flushCoach==='function')flushCoach().catch(()=>{});
  pause();activeDataFrame=Number(frame)===5?5:1;$('dataframe').value=String(activeDataFrame);
  const one=$('interval').querySelector('[value="1"]');one.disabled=activeDataFrame===5;
  if(activeDataFrame===5&&$('interval').value==='1')$('interval').value='5';
  minuteBars=[];futureBars=[];prefetchGeneration++;prefetchPromise=null;cursor=null;lastOverlayBucket=null;candles.setData([]);levelLines();
  if(typeof restoreCoach==='function')restoreCoach(null);
  $('replaystatus').textContent='Select a UTC start and click Load start.';
  historyStatus();return true;
}
let activeDataFrame=5;
// The open backtest session (if any) limits the replay to its own date range
function backtest(){try{return JSON.parse(localStorage.getItem('kaizoku-backtest-def'))}catch{return null}}
const backtestEnd=()=>{const b=backtest();return b?Date.parse(b.end+'T00:00:00Z')/1000+86400:Infinity};
$('interval').querySelector('[value="1"]').disabled=true;
$('dataframe').onchange=()=>setDataFrame(dataFrame());
let rangeSettings={rdrstart:'09:30',rdrend:'10:30',adrstart:'19:30',adrend:'20:30',odrstart:'03:00',odrend:'04:00',asiastart:'19:00',asiaend:'00:01',asiadeviations:'false',asiadeviationmult:'2',showdrmid:'true',showidrmid:'true',showrangeopen:'true'};
const utcInput=d=>new Date(d).toISOString().slice(0,16);
const yesterday=new Date(Date.now()-86400000);
$('histlast').value=String(new Date().getUTCFullYear()-1)+'-12-31';
$('histlast').max=$('histlast').value;
$('replaydate').value='2021-01-04T12:00';
async function get(path){const r=await fetch(path);const v=await r.json();if(!r.ok)throw Error(v.error);return v}
let downloadRunning=false,downloadStop=false;
$('openmanualjournal').onclick=()=>document.querySelector('[data-tab="journal"]').click();
let awsReady=false;
function showSourceConsent(){
  const source=$('histsource').value,paid=source==='s3',free=source==='free';$('s3consentrow').hidden=!paid;
  if(!paid)$('s3consent').checked=false;
  $('histframe').querySelector('[value="1"]').disabled=free;
  if(free)$('histframe').value='5';
  const last=free?String(new Date().getUTCFullYear()-1)+'-12-31':yesterday.toISOString().slice(0,10);
  $('histlast').max=last;if($('histlast').value>last)$('histlast').value=last;
  $('s3status').textContent=free?'Free closed-year M5 bid candles from EV Trading Labs, aggregated from Dukascopy ticks.':
    paid?'AWS Requester Pays may incur charges.':awsReady?'S3 is configured. AWS charges may apply.':'Public Dukascopy feed may rate-limit downloads.';
}
$('histsource').onchange=showSourceConsent;
get('/api/history/source-status').then(s=>{
  awsReady=s.s3Configured;
  $('histsource').querySelector('[value="s3"]').disabled=!s.s3Configured;
  showSourceConsent();
}).catch(()=>{showSourceConsent()});
showSourceConsent();
async function downloadFreeYears(first,last){
  let added=0,skipped=0;
  const firstYear=new Date(first).getUTCFullYear(),lastYear=new Date(last).getUTCFullYear();
  for(let year=firstYear;year<=lastYear&&!downloadStop;year++){
    $('histstatus').textContent='Downloading free XAUUSD M5 data for '+year+'…';
    const response=await fetch('/api/history/free-year?year='+year);
    if(!response.ok){const err=await response.json();throw Error(err.error||'Free download failed')}
    if(!response.body||typeof DecompressionStream==='undefined')throw Error('This browser cannot decompress the data file. Use a recent Edge or Chrome.');
    const rows=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
    if(!Array.isArray(rows))throw Error('Unexpected free data format.');
    const bars=rows.filter(r=>r.ts>=first/1000&&r.ts<(last+86400000)/1000).map(r=>({
      time:r.ts,open:r.o,high:r.h,low:r.l,close:r.c,volume:r.v??0
    }));
    if(!bars.length)throw Error('No candles in the requested dates for '+year+'.');
    $('histprogress').max=bars.length;$('histprogress').value=0;
    for(let i=0;i<bars.length&&!downloadStop;i+=2000){
      const result=await post('/api/history/import-csv',{frame:5,bars:bars.slice(i,i+2000)});
      added+=result.inserted;skipped+=result.skipped;$('histprogress').value=Math.min(i+2000,bars.length);
      $('histstatus').textContent='Saving '+year+' · '+Math.min(i+2000,bars.length).toLocaleString()+' / '+bars.length.toLocaleString()+' candles';
    }
  }
  return ' · '+added.toLocaleString()+' added, '+skipped.toLocaleString()+' already stored';
}
async function historyStatus(){
  try{
    const s=await get('/api/history/status?frame='+dataFrame());
    const range=s.bars?' · '+s.bars.toLocaleString()+' candles · '+utcInput(s.first*1000).slice(0,10)+' to '+utcInput(s.last*1000).slice(0,10)+' UTC':' · no cached bars';
    const coverage=$('replaycoverage'),date=$('replaydate'),start=s.bars?utcInput(s.first*1000):'',end=s.bars?utcInput(s.last*1000):'';
    if(s.bars){date.min=start;date.max=end;if(!date.value||date.value<start||date.value>end)date.value=start;
      coverage.textContent=`Saved ${dataFrame()===5?'M5':'M1'} data: ${start.replace('T',' ')} to ${end.replace('T',' ')} UTC · ${s.bars.toLocaleString()} candles.`;
    }else{date.removeAttribute('min');date.removeAttribute('max');coverage.textContent=`No ${dataFrame()===5?'M5':'M1'} candles are saved yet. Go to Workspace storage to download or import data.`}
    $('loadreplay').disabled=!s.bars;
    if(!downloadRunning){
      $('histprogress').max=1;$('histprogress').value=s.bars?1:0;
      $('histstatus').textContent='Database ready'+range+' · '+s.failed_days+' failed days';
    }
    $('histstart').disabled=downloadRunning;$('histstop').disabled=!downloadRunning;
  }catch(e){$('histstatus').textContent=e.message}
}
$('histstart').onclick=async()=>{
  if(downloadRunning)return;
  const frame=Number($('histframe').value);
  const source=$('histsource').value,confirmRequesterPays=$('s3consent').checked;
  if(source==='s3'&&!confirmRequesterPays){$('histstatus').textContent='Confirm AWS charges before downloading.';return}
  const first=Date.parse($('histfirst').value+'T00:00:00Z'),last=Date.parse($('histlast').value+'T00:00:00Z');
  if(!Number.isFinite(first)||!Number.isFinite(last)||first>last||last>=Date.parse(new Date().toISOString().slice(0,10)+'T00:00:00Z')||last-first>11000*86400000||
    (source==='free'&&(frame!==5||first<Date.UTC(2003,0,1)||last>=Date.UTC(new Date().getUTCFullYear(),0,1)))){
    $('histstatus').textContent=source==='free'?'Choose M5 and closed years from 2003 onward.':'Choose a valid past range of up to 30 years.';return;
  }
  if(frame!==activeDataFrame&&!setDataFrame(frame))return;
  const days=[];
  for(let t=first;t<=last;t+=86400000)if(new Date(t).getUTCDay()!==6)days.push(new Date(t).toISOString().slice(0,10));
  downloadRunning=true;downloadStop=false;$('histstart').disabled=true;$('histstop').disabled=false;$('histframe').disabled=true;$('histsource').disabled=true;$('s3consent').disabled=true;
  $('histprogress').max=days.length||1;$('histprogress').value=0;
  let failures=0,consecutive=0,lastError='',resultNote='';
  try{
    if(source==='free'){
      try{resultNote=await downloadFreeYears(first,last)}catch(e){failures++;consecutive++;lastError=e.message}
      return;
    }
    for(let i=0;i<days.length&&!downloadStop;i++){
      $('histstatus').textContent='Downloading '+days[i]+' · '+i+'/'+days.length+' days';
      try{await post('/api/history/import-day',{day:days[i],frame,source,confirmRequesterPays});consecutive=0}
      catch(e){failures++;consecutive++;lastError=e.message;$('histstatus').textContent=days[i]+' · '+e.message;if(/429|rate.limit/i.test(e.message)||consecutive>=3)break}
      $('histprogress').value=i+1;
      await new Promise(r=>setTimeout(r,1500));
    }
  }finally{
    downloadRunning=false;$('histstart').disabled=false;$('histstop').disabled=true;$('histframe').disabled=false;$('histsource').disabled=false;$('s3consent').disabled=false;$('s3consent').checked=false;
    $('histstatus').textContent=(downloadStop?'Stopped':consecutive?'Download stopped. '+lastError:'Download finished')+(source==='free'?resultNote:' · '+failures+' failed days');
    await historyStatus();
  }
};
$('histstop').onclick=()=>{downloadStop=true;$('histstatus').textContent='Stopping after the current day.'};
historyStatus();

function csvCells(line){
  const cells=[];let value='',quoted=false;
  for(let i=0;i<line.length;i++){
    const c=line[i];
    if(c==='"'){if(quoted&&line[i+1]==='"'){value+='"';i++}else quoted=!quoted}
    else if(c===','&&!quoted){cells.push(value.trim());value=''}else value+=c;
  }
  if(quoted)throw Error('Unclosed CSV quote.');
  cells.push(value.trim());return cells;
}
function csvMinuteTime(text){
  let s=text.trim(),ms;
  if(/^\d{13}$/.test(s))ms=Number(s);
  else if(/^\d{10}$/.test(s))ms=Number(s)*1000;
  else{
    let m=s.match(/^(\d{4})(\d{2})(\d{2})[ T](\d{2})(\d{2})(\d{2})(\d{3})?$/);
    if(m)s=`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.${m[7]||'000'}Z`;
    else if((m=s.match(/^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}:\d{2}:\d{2})(\.\d{3})? GMT([+-]\d{2})(\d{2})$/)))
      s=`${m[3]}-${m[2]}-${m[1]}T${m[4]}${m[5]||''}${m[6]}:${m[7]}`;
    else if(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/.test(s))s=s.replace(' ','T')+'Z';
    ms=Date.parse(s);
  }
  if(!Number.isFinite(ms)||ms%60000!==0)throw Error('Invalid minute timestamp: '+text.slice(0,40));
  return ms/1000;
}
$('importcandles').onclick=async()=>{
  const file=$('candlecsv').files[0],status=$('csvstatus');
  if(!file||!$('csvbidconfirm').checked){status.textContent='Choose a file and confirm its XAUUSD bid UTC resolution first.';return}
  if(file.size>50_000_000){status.textContent='Use CSV files under 50 MB, such as monthly exports.';return}
  $('importcandles').disabled=true;let added=0,skipped=0;
  try{
    const rows=(await file.text()).replace(/^\uFEFF/,'').split(/\r?\n/).filter(s=>s.trim());
    if(rows.length<2)throw Error('CSV contains no candles.');
    const header=csvCells(rows.shift()).map(s=>s.toLowerCase());
    const ti=header.findIndex(s=>['etc/utc','utc','timestamp','time','local time'].includes(s));
    const indices=['open','high','low','close'].map(s=>header.indexOf(s)),vi=header.indexOf('volume');
    if(ti<0||indices.some(i=>i<0))throw Error('Expected UTC timestamp, Open, High, Low, Close columns.');
    const bars=rows.map((line,i)=>{
      try{
        const cells=csvCells(line),[open,high,low,close]=indices.map(j=>Number(cells[j]||NaN));
        const volume=vi<0?0:Number(cells[vi]);
        if(![open,high,low,close,volume].every(Number.isFinite)||low<=0||high<Math.max(open,close)||low>Math.min(open,close)||volume<0)throw Error('Invalid prices or volume');
        return {time:csvMinuteTime(cells[ti]||''),open,high,low,close,volume};
      }catch(e){throw Error('Row '+(i+2)+': '+e.message)}
    });
    const frame=Number($('csvframe').value);
    if(bars.some(b=>b.time%(frame*60)!==0))throw Error('Candle timestamps do not align with the selected resolution.');
    for(let i=0;i<bars.length;i+=500){
      const result=await post('/api/history/import-csv',{frame,bars:bars.slice(i,i+500)});
      added+=result.inserted;skipped+=result.skipped;
      status.textContent='Processed '+Math.min(i+500,bars.length)+' / '+bars.length+' candles';
    }
    status.textContent='Imported '+added+' candles; kept '+skipped+' existing candles.';
    if(!position&&activeDataFrame!==frame)setDataFrame(frame);else await historyStatus();
  }catch(e){status.textContent=e.message+' · '+added+' candles imported before stopping.'}
  finally{$('importcandles').disabled=false}
};

function aggregate(){
  const span=Number($('interval').value)*60,out=[];
  for(const b of minuteBars){
    const time=Math.floor(b.time/span)*span,last=out[out.length-1];
    if(last&&last.time===time){last.high=Math.max(last.high,b.high);last.low=Math.min(last.low,b.low);last.close=b.close}
    else out.push({time,open:b.open,high:b.high,low:b.low,close:b.close});
  }
  return out;
}
function rangeBodies(bars){
  const span=Number($('interval').value)*60,groups=new Map();
  for(const b of bars){
    const key=Math.floor(b.time/span)*span,g=groups.get(key);
    if(g){g.close=b.close}else groups.set(key,{open:b.open,close:b.close});
  }
  let bodyHigh=-Infinity,bodyLow=Infinity;
  for(const g of groups.values()){
    bodyHigh=Math.max(bodyHigh,g.open,g.close);bodyLow=Math.min(bodyLow,g.open,g.close);
  }
  return {bodyHigh,bodyLow};
}
const ny=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const nyCache=new Map();
function nyParts(time){
  if(nyCache.has(time))return nyCache.get(time);
  const p=Object.fromEntries(ny.formatToParts(new Date(time*1000)).map(x=>[x.type,x.value]));
  const result={day:`${p.year}-${p.month}-${p.day}`,minute:Number(p.hour)*60+Number(p.minute)};
  if(nyCache.size>25000)nyCache.clear();nyCache.set(time,result);return result;
}
function levelLines(){
  lines.forEach(l=>candles.removePriceLine(l));lines=[];
  const boxes=[],rangeLevels=[];
  if(typeof setRangeBoxes==='function')setRangeBoxes(boxes);
  if(typeof setRangeLevels==='function')setRangeLevels(rangeLevels);
  if(!minuteBars.length)return;
  const now=nyParts(cursor),groups={RDR:{},ADR:{},ODR:{},Asia:{}};
  const mins=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
  const windows=[['RDR',mins(rangeSettings.rdrstart),mins(rangeSettings.rdrend)],
    ['ADR',mins(rangeSettings.adrstart),mins(rangeSettings.adrend)],
    ['ODR',mins(rangeSettings.odrstart),mins(rangeSettings.odrend)],['Asia',mins(rangeSettings.asiastart),mins(rangeSettings.asiaend)]];
  for(const b of minuteBars){
    const p=nyParts(b.time);
    for(const [name,start,end] of windows){
    const inside=start<end?p.minute>=start&&p.minute<end:p.minute>=start||p.minute<end;
    if(!inside)continue;
    let day=p.day;
    if(start>end&&p.minute>=start){
      const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);day=d.toISOString().slice(0,10);
    }
    let g=groups[name][day];
    if(!g)g=groups[name][day]={high:b.high,low:b.low,bars:[],first:p.minute};
    g.high=Math.max(g.high,b.high);g.low=Math.min(g.low,b.low);
    g.bars.push(b);
    }
  }
  const add=(price,name,kind,title,from,to,style,color)=>rangeLevels.push({price,name,kind,title,from,to,style,color});
  for(const [name,days] of Object.entries(groups)){
    const [,start,end]=windows.find(w=>w[0]===name);
    const nextDay=(()=>{const d=new Date(now.day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10)})();
    const activeDay=start>end&&now.minute>=start?nextDay:now.day;
    const valid=Object.entries(days).filter(([day,g])=>{
      const complete=day<now.day||(day===now.day&&now.minute>=end);
      const active=day===activeDay&&(start<end?now.minute>=start&&now.minute<end:now.minute>=start||now.minute<end);
      return (complete||active)&&g.first>=start&&g.first<start+15;
    }).sort(([a],[b])=>b.localeCompare(a));
    if(!valid.length)continue;
    const [rangeDay,g]=valid[0],from=g.bars[0].time,to=g.bars.at(-1).time+Number($('interval').value)*60;
    if(name!=='Asia'){add(g.high,name,'DR',name+' H',from,to);add(g.low,name,'DR',name+' L',from,to)}
    if(name==='Asia'){
      let risingHigh=-Infinity,risingLow=Infinity;const span=Number($('interval').value)*60;
      g.bars.forEach((bar,i)=>{risingHigh=Math.max(risingHigh,bar.high);risingLow=Math.min(risingLow,bar.low);
        const next=i+1<g.bars.length?g.bars[i+1].time:to;
        boxes.push({name,kind:'DR',high:risingHigh,low:risingLow,from:bar.time,to:Math.max(bar.time+span,next)});
      });
      const completed=rangeDay<now.day||(rangeDay===now.day&&now.minute>=end);
      if(completed&&rangeSettings.asiadeviations==='true'){
        const deviation=g.high-g.low,steps=Math.max(1,Math.min(10,Number(rangeSettings.asiadeviationmult)||2));
        for(let n=1;n<=steps;n++){add(g.high+deviation*n,'Asia','DR','Asia +'+n+' deviation',from,to);add(g.low-deviation*n,'Asia','DR','Asia -'+n+' deviation',from,to)}
      }
    }else boxes.push({name,kind:'DR',high:g.high,low:g.low,from,to});
    if(name!=='Asia'){
      const body=rangeBodies(g.bars);add(body.bodyHigh,name,'IDR',name+' IDR H',from,to);add(body.bodyLow,name,'IDR',name+' IDR L',from,to);
      if(rangeSettings.showdrmid==='true')add((g.high+g.low)/2,name,'DR',name+' DR mid',from,to,1,'#787b86');
      if(rangeSettings.showidrmid==='true')add((body.bodyHigh+body.bodyLow)/2,name,'IDR',name+' IDR mid',from,to,1,'#787b86');
      if(rangeSettings.showrangeopen==='true')add(g.bars[0].open,name,'Open',name+' open',from,to,1,'#089981');
      boxes.push({name,kind:'IDR',high:body.bodyHigh,low:body.bodyLow,from,to})}
  }
  if(typeof setRangeBoxes==='function')setRangeBoxes(boxes);
  if(typeof setRangeLevels==='function')setRangeLevels(rangeLevels);
}
function draw(fit=false){
  const chartBars=aggregate().slice(-1500);
  if(fit||!chartBars.length)candles.setData(chartBars);
  else{const prev=candles.data().at(-1)?.time;for(const b of chartBars)if(prev===undefined||b.time>=prev)candles.update(b)}
  if(fit){followReplay=true;$('followreplay').setAttribute('aria-pressed','true');$('followreplay').textContent='Following latest'}
  const overlayBucket=cursor===null?null:Math.floor(cursor/300);
  if(fit||overlayBucket!==lastOverlayBucket){levelLines();lastOverlayBucket=overlayBucket;
    if(typeof renderCustomIndicators==='function')renderCustomIndicators();}
  if($('chartquote'))$('chartquote').textContent=minuteBars.length?minuteBars.at(-1).close.toFixed(3):'—';
  if(fit&&chartBars.length)chart.timeScale().setVisibleLogicalRange({
    from:Math.max(0,chartBars.length-120),to:chartBars.length+6
  });
  else if(followReplay)chart.timeScale().scrollToRealTime();
  if(cursor!==null)$('replaystatus').textContent='Bar closed '+utcInput((cursor+activeDataFrame*60)*1000).replace('T',' ')+' UTC · '+minuteBars.at(-1).close.toFixed(3);
  window.kzTimelineUpdate?.(cursor,minuteBars,futureBars,Boolean(position));
  if(typeof renderCoach==='function')renderCoach();
  if(typeof queueSnapshot==='function')queueSnapshot();
}
window.kzSeekReplay=target=>{
  if(position)return {ok:false,message:'Close the open position before seeking the replay timeline.'};
  if(cursor===null||!minuteBars.length)return {ok:false,message:'Start a replay before using the timeline.'};
  pause();
  const all=[...minuteBars,...futureBars];let i=0;
  while(i+1<all.length&&all[i+1].time<=target)i++;
  minuteBars=all.slice(0,i+1);futureBars=all.slice(i+1);cursor=minuteBars.at(-1).time;
  lastOverlayBucket=null;setFollowReplay(false);draw(true);
  return {ok:true,time:cursor};
};
function setFollowReplay(value){followReplay=value;$('followreplay').setAttribute('aria-pressed',String(value));$('followreplay').textContent=value?'Following latest':'Resume follow'}
document.getElementById('followreplay').onclick=()=>setFollowReplay(!followReplay);
const chartPanel=document.querySelector('.chart-card');
document.getElementById('fullscreenchart').onclick=async()=>{
  try{if(document.fullscreenElement===chartPanel)await document.exitFullscreen();else await chartPanel.requestFullscreen()}
  catch(e){$('replaystatus').textContent='Fullscreen is unavailable in this browser.'}
};
document.addEventListener('fullscreenchange',()=>{document.getElementById('fullscreenchart').textContent=document.fullscreenElement===chartPanel?'Exit fullscreen':'Fullscreen chart';chart.applyOptions({width:$('goldchart').clientWidth,height:$('goldchart').clientHeight});window.renderChartBoxes?.()});
$('goldchart').addEventListener('wheel',()=>setFollowReplay(false),{passive:true});
$('goldchart').addEventListener('pointerdown',e=>{if(e.button===0&&activeTool==='select')setFollowReplay(false)});
function pause(){playing=false;clearTimeout(timer);$('playreplay').textContent='Play'}
function replenishBars(){
  if(cursor===null||futureBars.length>=240||prefetchPromise)return prefetchPromise||Promise.resolve();
  const generation=prefetchGeneration,after=futureBars.at(-1)?.time??cursor;
  prefetchPromise=get('/api/history/bars?after='+after+'&limit=1000&frame='+activeDataFrame).then(rows=>{
    if(generation===prefetchGeneration)futureBars.push(...rows.filter(b=>b.time<backtestEnd()));
  }).finally(()=>{if(generation===prefetchGeneration)prefetchPromise=null});
  return prefetchPromise;
}
$('loadreplay').onclick=async()=>{
  if(position){$('replaystatus').textContent='Close the open position before changing the replay start.';return}
  pause();
  try{
    const target=Date.parse($('replaydate').value+'Z')/1000;
    if(!Number.isFinite(target))throw Error('Choose a UTC start time.');
    const b=backtest();if(b&&(target<Date.parse(b.start+'T00:00:00Z')/1000||target>=backtestEnd()))throw Error('Choose a date between '+b.start+' and '+b.end+' for this session.');
    const data=await get('/api/history/bars?before='+target+'&limit=5000&frame='+activeDataFrame);
    if(!data.length||target-data.at(-1).time>7*86400)throw Error('No cached candles near this date. Choose a date inside saved data, or fill the data gap in Workspace storage.');
    minuteBars=data;cursor=data.at(-1).time;futureBars=[];prefetchGeneration++;prefetchPromise=null;lastOverlayBucket=null;draw(true);replenishBars();
  }catch(e){$('replaystatus').textContent=e.message}
};
function spread(){const n=Number($('spread').value);return Number.isFinite(n)&&n>=0?n:0}
function simMessage(s){$('simstatus').textContent=s}
async function finish(exit,time,reason){
  const p=position;if(!p)return;
  const r=(exit-p.entry)*(p.side==='Long'?1:-1)/p.risk;
  const row={id:p.id,date:utcInput(p.time*1000),symbol:'XAUUSD',session:p.session,side:p.side,setup:'Unclear',entryPrice:p.entry,stopPrice:p.stop,targetPrice:p.target,exitPrice:exit,
    asia:'Unknown',dr:'Unknown',retest:'Unknown',zmb:'Unknown',result:String(Math.round(r*10000)/10000),backtest:localStorage.getItem('kaizoku-backtest')||'',exitDate:utcInput(time*1000),exitReason:reason,
    lots:p.lots??'',riskUnits:p.riskUnits??'',pnl:p.lots?((exit-p.entry)*(p.side==='Long'?1:-1)*p.lots*100).toFixed(2):'',
    notes:`Dukascopy replay · ${reason} · entry ${p.entry.toFixed(3)} · exit ${exit.toFixed(3)} · stop ${p.stop.toFixed(3)} · target ${p.target.toFixed(3)} · assumed spread ${p.spread}`,image:''};
  if(p.coach&&typeof coachJournalFields==='function'){
    const fields=coachJournalFields(p.coach,p.side);row.asia=fields.asia;row.dr=fields.dr;
    row.retest=fields.retest;row.zmb=fields.zmb;row.notes+='\n'+fields.notes;
  }
  try{await post('/api/save',row);position=null;positionLines.forEach(x=>candles.removePriceLine(x));positionLines=[];queueSnapshot();await refresh();simMessage(`Closed: ${r.toFixed(2)} R · ${reason}. Entry, stop, target and exit saved to journal.`)}
  catch(e){pause();simMessage('Could not save position: '+e.message)}
}
async function checkBar(b){
  if(!position)return;
  const p=position,askHigh=b.high+p.spread,askLow=b.low+p.spread;
  const stop=p.side==='Long'?b.low<=p.stop:askHigh>=p.stop;
  const target=p.side==='Long'?b.high>=p.target:askLow<=p.target;
  if(stop||target){
    let price=stop?p.stop:p.target;
    if(stop)price=p.side==='Long'?Math.min(price,b.open):Math.max(price,b.open+p.spread);
    await finish(price,b.time,stop?'Stop':'Target');
  }
}
async function step(){
  if(busy)return false;
  if(cursor===null){$('replaystatus').textContent='Load a replay start first.';pause();return false}
  busy=true;
  try{
    const span=window.kzStep||Number($('interval').value)*60;
    if(!futureBars.length)await replenishBars();
    else if(futureBars.length<240)replenishBars().catch(()=>{});
    if(!futureBars.length){pause();$('replaystatus').textContent=cursor+activeDataFrame*60*2>=backtestEnd()?'End date of this backtest session reached.':'No more candles for this replay.';return false}
    const first=futureBars[0];
    if(first.time-cursor>86400){
      const missing=[];
      for(let t=(Math.floor(cursor/86400)+1)*86400;t<Math.floor(first.time/86400)*86400;t+=86400){
        const d=new Date(t*1000),day=d.getUTCDay();
        if(day>=1&&day<=5)missing.push(d.toISOString().slice(0,10));
      }
      if(missing.length){pause();$('replaystatus').textContent='Replay paused at a possible data gap: '+missing.join(', ')+'. Retry the download or load a start after the gap.';return false}
    }
    const bucket=Math.floor(first.time/span);
    while(futureBars.length&&Math.floor(futureBars[0].time/span)===bucket){const b=futureBars.shift();minuteBars.push(b);cursor=b.time;await checkBar(b)}
    if(minuteBars.length>15000)minuteBars=minuteBars.slice(-10000);
    draw();return true;
  }catch(e){pause();$('replaystatus').textContent=e.message;return false}
  finally{busy=false}
}
async function tick(){if(playing&&await step()&&playing)timer=setTimeout(tick,Number($('speed').value))}
$('playreplay').onclick=()=>{if(playing){pause();return}if(cursor===null){$('replaystatus').textContent='Load a replay start first.';return}playing=true;$('playreplay').textContent='Pause';tick()};
$('stepreplay').onclick=()=>{pause();step()};
$('interval').onchange=()=>{pause();if(cursor!==null)draw(true)};
function enter(side){
  pause();
  if(position){simMessage('Close the current position first.');return}
  if(cursor===null){simMessage('Load a replay start first.');return}
  const s=Number($('simstop').value),t=Number($('simtarget').value),sp=spread();
  const bid=minuteBars.at(-1).close,entry=bid+(side==='Long'?sp:0),dir=side==='Long'?1:-1;
  const risk=(entry-s)*dir;
  if(!s||!t||risk<=0||(t-entry)*dir<=0){simMessage('Enter a valid stop and target for this direction.');return}
  const m=nyParts(cursor).minute,session=m>=570&&m<960?'New York':m>=180&&m<570?'London':'Asia';
  position={id:crypto.randomUUID(),side,entry,stop:s,target:t,risk,spread:sp,session};
  position.time=cursor;
  positionLines=[
    candles.createPriceLine({price:entry,color:'#e8b96b',lineWidth:2,lineStyle:0,axisLabelVisible:true,title:'ENTRY'}),
    candles.createPriceLine({price:s,color:'#ef8495',lineWidth:2,lineStyle:2,axisLabelVisible:true,title:'STOP'}),
    candles.createPriceLine({price:t,color:'#58d4b8',lineWidth:2,lineStyle:2,axisLabelVisible:true,title:'TARGET'})
  ];
  if(typeof captureCoach==='function'){
    position.coach=captureCoach();
    if(position.coach&&typeof saveTradeCoach==='function')saveTradeCoach(position).catch(e=>simMessage('Review save failed: '+e.message));
  }
  queueSnapshot();
  simMessage(`${side} at ${entry.toFixed(3)} · stop ${s} · target ${t}`);
}
$('simlong').onclick=()=>enter('Long');$('simshort').onclick=()=>enter('Short');
$('simclose').onclick=()=>{pause();if(position){const bid=minuteBars.at(-1).close;finish(bid+(position.side==='Short'?position.spread:0),cursor,'Manual close')}};
let activeTool='select',pendingDrawing=null;
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{
  const mode=b.dataset.tool;document.querySelectorAll('[data-tool]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  if(mode==='erase'){window.kaizokuDrawings=[];localStorage.removeItem('kaizoku-chart-drawings');pendingDrawing=null;activeTool='select';$('toolstatus').textContent='Drawings cleared on this browser.';window.renderChartBoxes?.();document.querySelector('[data-tool="select"]').setAttribute('aria-pressed','true');return}
  activeTool=mode;pendingDrawing=null;$('toolstatus').textContent=mode==='select'?'Chart pointer active.':mode==='hline'?'Click a candle price to add a horizontal level.':'Click two points to finish the '+(mode==='zone'?'zone':'trend line')+'.';
});
chart.subscribeClick(param=>{
  if(activeTool==='select'||!param.time||!param.point)return;
  const price=candles.coordinateToPrice(param.point.y);if(!Number.isFinite(price))return;
  if(activeTool==='hline'){
    $('drawprice').value=price.toFixed(3);$('drawname').value='Chart level';$('addlevel').click();$('toolstatus').textContent='Horizontal level added. Click again to add another.';return;
  }
  const point={time:Number(param.time),price};
  if(activeTool==='vline'){
    window.kaizokuDrawings.push({kind:'vertical',from:point.time,to:point.time,p1:point.price,p2:point.price,color:'#d6a5ef'});
    localStorage.setItem('kaizoku-chart-drawings',JSON.stringify(window.kaizokuDrawings));$('toolstatus').textContent='Vertical line saved in this browser.';window.renderChartBoxes?.();return;
  }
  if(!pendingDrawing){pendingDrawing=point;$('toolstatus').textContent='First point set. Click the second point.';return}
  let drawing;
  if(activeTool==='long'||activeTool==='short'){
    const side=activeTool==='long'?'Long':'Short',risk=Math.abs(pendingDrawing.price-point.price);
    if(!risk){pendingDrawing=null;$('toolstatus').textContent='Choose distinct entry and stop prices.';return}
    drawing={kind:'position',side,entry:pendingDrawing.price,stop:point.price,target:pendingDrawing.price+(side==='Long'?1:-1)*2*risk,from:pendingDrawing.time,to:point.time,color:side==='Long'?'#58d4b8':'#ef8495'};
  }else drawing={kind:activeTool==='zone'?'zone':activeTool==='fib'?'fib':'trend',from:pendingDrawing.time,to:point.time,p1:pendingDrawing.price,p2:point.price,color:activeTool==='zone'?'#e8b96b':activeTool==='fib'?'#e8b96b':'#d6a5ef'};
  window.kaizokuDrawings.push(drawing);
  localStorage.setItem('kaizoku-chart-drawings',JSON.stringify(window.kaizokuDrawings));pendingDrawing=null;$('toolstatus').textContent='Drawing saved in this browser. Select Pointer or draw another.';window.renderChartBoxes?.();
});
new ResizeObserver(()=>chart.applyOptions({width:$('goldchart').clientWidth})).observe($('goldchart'));
