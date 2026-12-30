const settingKeys=['rdrstart','rdrend','adrstart','adrend','odrstart','odrend','asiastart','asiaend','asiadeviations','asiadeviationmult','showdrmid','showidrmid','showrangeopen'];
const boolSettingKeys=new Set(['asiadeviations','showdrmid','showidrmid','showrangeopen']);
// Each backtest session keeps its own saved replay position
const activeSnapshot=localStorage.getItem('kaizoku-backtest')?'active.'+localStorage.getItem('kaizoku-backtest'):'active';
let saveChain=Promise.resolve(),saveTimer=null,records=[],restoring=false;
const systemMessage=t=>{$('systemstatus').textContent=t};
async function systemSave(kind,id,data){return post('/api/system/save',{kind,id,data})}
function snapshot(){
  return {cursor,position:position?{...position}:null,settings:{...rangeSettings},
    drawings:drawings.map(x=>({...x})),interval:$('interval').value,frame:activeDataFrame,spread:$('spread').value,
    coach:typeof getCoachSnapshot==='function'?getCoachSnapshot():null};
}
function queueSnapshot(){
  if(restoring||cursor===null)return;
  clearTimeout(saveTimer);
  saveTimer=setTimeout(()=>{
    const data=snapshot();
    saveChain=saveChain.catch(()=>{}).then(()=>systemSave('sessions',activeSnapshot,data))
      .catch(e=>systemMessage('Autosave failed: '+e.message));
  },1200);
}
function applySettings(settings){
  if(!settings)return;
  if(settings.asiadeviations===undefined&&settings.asiastart==='19:00'&&settings.asiaend==='03:00')settings={...settings,asiaend:'00:01'};
  for(const k of settingKeys){
    if(boolSettingKeys.has(k)&&settings[k]!==undefined){rangeSettings[k]=String(settings[k]);$(k).checked=settings[k]===true||settings[k]==='true'}
    else if(k==='asiadeviationmult'&&Number(settings[k])>=1&&Number(settings[k])<=10){rangeSettings[k]=String(settings[k]);$(k).value=String(settings[k])}
    else if(/^\d\d:\d\d$/.test(settings[k]||'')){rangeSettings[k]=settings[k];$(k).value=settings[k]}
  }
}
function showDrawings(){
  drawingLines.forEach(l=>candles.removePriceLine(l));drawingLines=[];
  $('levelitems').replaceChildren();
  drawings.forEach((d,i)=>{
    drawingLines.push(candles.createPriceLine({price:d.price,color:d.color||'#d6a5ef',lineWidth:1,lineStyle:2,title:d.name,axisLabelVisible:true}));
    const b=document.createElement('button');b.textContent='Remove '+d.name+' · '+d.price;
    b.onclick=()=>{drawings.splice(i,1);showDrawings();queueSnapshot()};
    $('levelitems').append(b,' ');
  });
}
$('addlevel').onclick=()=>{
  const price=Number($('drawprice').value);if(!Number.isFinite(price)||price<=0)return;
  drawings.push({price,name:$('drawname').value.trim()||'Level '+(drawings.length+1),color:$('drawcolor').value});
  $('drawprice').value='';$('drawname').value='';showDrawings();queueSnapshot();
};
async function restoreSnapshot(s){
  pause();restoring=true;
  try{
    if(position&&!confirm('Replace the current replay position with the saved session?'))return;
    let data=[];const frame=Number(s.frame)===5?5:1;
    if(s.cursor!==null&&s.cursor!==undefined){
      data=await get('/api/history/bars?before='+Number(s.cursor)+'&limit=5000&frame='+frame);
      if(!data.length||data.at(-1).time!==Number(s.cursor))throw Error('Saved replay data is unavailable.');
    }
    position=null;setDataFrame(frame);applySettings(s.settings);
    if(['1','5','15','60'].includes(s.interval)&&!(frame===5&&s.interval==='1'))$('interval').value=s.interval;
    drawings=(s.drawings||[]).filter(d=>Number.isFinite(d.price)&&d.price>0);
    position=s.position||null;minuteBars=data;cursor=s.cursor??null;
    if(typeof restoreCoach==='function')restoreCoach(s.coach);
    showDrawings();
    if(cursor!==null){draw(true);$('downloadpanel').open=false}
    else{candles.setData([]);$('replaystatus').textContent='Load a replay start.'}
    simMessage(position?`${position.side} at ${position.entry} · stop ${position.stop} · target ${position.target}`:'No position.');
  }finally{restoring=false}
  queueSnapshot();
}
async function reloadSystem(){
  records=await get('/api/system');
  if(typeof refreshCoachStrategies==='function')refreshCoachStrategies().catch(e=>systemMessage(e.message));
  const container=$('saveditems');container.replaceChildren();
  const strategy=$('strategyitems');strategy.replaceChildren();
  const runs=$('runitems');runs.replaceChildren();
  for(const r of records){
    if(r.kind==='reviews'||r.kind==='backtests')continue;
    if(r.kind==='sessions'&&String(r.id).startsWith('active'))continue;
    const box=document.createElement('div');box.className='trade';
    const title=document.createElement('b');title.textContent=r.data.name||r.kind;box.append(title);
    const meta=document.createElement('p');meta.className='mut';meta.textContent=r.kind+' · '+r.updated;box.append(meta);
    const detail=document.createElement('pre');detail.textContent=JSON.stringify(r.data,null,2);detail.hidden=true;
    const view=document.createElement('button');view.textContent='Details';view.onclick=()=>detail.hidden=!detail.hidden;box.append(view);
    if(r.kind==='sessions'||r.kind==='layouts'){
      const b=document.createElement('button');b.textContent=r.kind==='sessions'?'Restore session':'Apply layout';
      b.onclick=async()=>{try{
        if(r.kind==='layouts'){applySettings(r.data.settings);drawings=r.data.drawings||[];showDrawings();
          if(['1','5','15','60'].includes(r.data.interval)&&!(activeDataFrame===5&&r.data.interval==='1'))$('interval').value=r.data.interval;
          if(cursor!==null)draw(true);queueSnapshot();
        }else await restoreSnapshot(r.data);
        systemMessage('Applied '+title.textContent);
      }catch(e){systemMessage(e.message)}};
      box.append(b);
    }
    const del=document.createElement('button');del.textContent='Delete';del.onclick=async()=>{
      if(!confirm('Delete this saved record?'))return;
      try{await post('/api/system/delete',{kind:r.kind,id:r.id});await reloadSystem()}catch(e){systemMessage(e.message)}
    };box.append(del,detail);
    (r.kind==='strategies'?strategy:r.kind==='runs'?runs:container).append(box);
  }
}
$('savesettings').onclick=async()=>{
  const s=Object.fromEntries(settingKeys.map(k=>[k,boolSettingKeys.has(k)?String($(k).checked):$(k).value]));
  if(settingKeys.some(k=>!s[k])||s.rdrstart===s.rdrend||s.odrstart===s.odrend||s.asiastart===s.asiaend){
    systemMessage('Choose distinct start and end times.');return;
  }
  try{rangeSettings=s;await systemSave('settings','indicators',s);if(cursor!==null)draw(true);queueSnapshot();systemMessage('Indicator settings saved.')}
  catch(e){systemMessage(e.message)}
};
$('savesession').onclick=async()=>{
  if(cursor===null){systemMessage('Load a replay start first.');return}
  try{await systemSave('sessions',null,{...snapshot(),name:$('snapshotname').value||'Replay '+utcInput(cursor*1000)});await reloadSystem();systemMessage('Session saved.')}
  catch(e){systemMessage(e.message)}
};
$('savelayout').onclick=async()=>{
  try{await systemSave('layouts',null,{name:$('snapshotname').value||'Chart layout',settings:{...rangeSettings},
    drawings:drawings.map(x=>({...x})),interval:$('interval').value});await reloadSystem();systemMessage('Layout saved.')}
  catch(e){systemMessage(e.message)}
};
$('savestrategy').onclick=async()=>{
  const name=$('strategyname').value.trim(),rules=$('strategyrules').value.trim();
  if(!name||!rules){systemMessage('Enter a version name and rules.');return}
  try{await systemSave('strategies',null,{name,rules});await reloadSystem();systemMessage('Strategy version saved.')}
  catch(e){systemMessage(e.message)}
};
['interval','spread'].forEach(id=>$(id).addEventListener('change',queueSnapshot));
let runningTest=false;
$('runtest').onclick=async()=>{
  if(runningTest)return;
  const first=Date.parse($('runfirst').value+'T00:00:00Z')/1000;
  const end=Date.parse($('runlast').value+'T00:00:00Z')/1000+86400;
  const minute=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
  const start=minute(rangeSettings.rdrstart),finishTime=minute(rangeSettings.rdrend),sp=spread();
  if(!Number.isFinite(first)||!Number.isFinite(end)||end<=first||end-first>3660*86400||start>=finishTime){
    systemMessage('Choose a valid range up to 10 years and a daytime RDR window.');return;
  }
  runningTest=true;$('runtest').disabled=true;
  let after=first-1,day='',range=null,pending=null,trade=null,lastBar=null,firstBar=null,usedDay='',count=0,gaps=0;
  const results=[];
  function close(price,time,reason){
    const r=(price-trade.entry)*(trade.side==='Long'?1:-1)/trade.risk;
    results.push({...trade,exit:price,exitTime:time,reason,r});trade=null;
  }
  try{
    while(after<end-1){
      const batch=await get('/api/history/bars?after='+after+'&limit=5000');
      if(!batch.length)break;
      let finished=false;
      for(const b of batch){
        if(b.time>=end){finished=true;break}
        if(b.time<=after)throw Error('History cursor did not advance.');
        if(lastBar&&b.time-lastBar.time>86400)gaps++;
        if(!firstBar)firstBar=b;
        const p=nyParts(b.time);
        if(p.day!==day){day=p.day;range=null;pending=null}
        if(pending&&!trade){
          const side=pending.side,entry=b.open+(side==='Long'?sp:0),stop=pending.stop;
          const risk=(entry-stop)*(side==='Long'?1:-1);
          if(risk>0){trade={side,entry,stop,risk,target:entry+(side==='Long'?2:-2)*risk,entryTime:b.time};usedDay=day}
          pending=null;
        }
        if(trade){
          const long=trade.side==='Long';
          const hitStop=long?b.low<=trade.stop:b.high+sp>=trade.stop;
          const hitTarget=long?b.high>=trade.target:b.low+sp<=trade.target;
          if(hitStop||hitTarget){
            let price=hitStop?trade.stop:trade.target;
            if(hitStop)price=long?Math.min(price,b.open):Math.max(price,b.open+sp);
            close(price,b.time,hitStop?'Stop':'Target');
          }
        }
        if(p.minute>=start&&p.minute<finishTime){
          if(!range&&p.minute<start+15)range={high:b.high,low:b.low};
          if(range){range.high=Math.max(range.high,b.high);range.low=Math.min(range.low,b.low)}
        }else if(p.minute>=finishTime&&range&&!trade&&!pending&&usedDay!==day){
          if(b.close>range.high)pending={side:'Long',stop:range.low};
          else if(b.close<range.low)pending={side:'Short',stop:range.high};
          if(pending)usedDay=day;
        }
        after=b.time;lastBar=b;count++;
      }
      if(finished)break;
      systemMessage('Testing '+count.toLocaleString()+' minutes…');
      await new Promise(r=>setTimeout(r,0));
    }
    if(!firstBar)throw Error('No cached candles in this range.');
    if(trade)close(lastBar.close+(trade.side==='Short'?sp:0),lastBar.time,'End of data');
    const net=results.reduce((s,t)=>s+t.r,0),wins=results.filter(t=>t.r>0).length;
    let equity=0,peak=0,drawdown=0;
    for(const t of results){equity+=t.r;peak=Math.max(peak,equity);drawdown=Math.max(drawdown,peak-equity)}
    const report={name:'RDR breakout '+$('runfirst').value+' to '+$('runlast').value,
      rule:'First close outside completed RDR, enter next minute, opposite edge stop, 2R target, one attempt per day',
      requestedFirst:first,requestedEnd:end,actualFirst:firstBar.time,actualLast:lastBar.time,
      minutes:count,gapsOver24h:gaps,settings:{...rangeSettings,spread:sp},
      summary:{trades:results.length,netR:net,winRate:results.length?wins/results.length:null,maxDrawdownR:drawdown},trades:results};
    await systemSave('runs',null,report);await reloadSystem();
    systemMessage('Run saved · '+results.length+' trades · '+net.toFixed(2)+' R. Check actual dates and gaps in Details.');
  }catch(e){systemMessage(e.message)}
  finally{runningTest=false;$('runtest').disabled=false}
};
async function initializeSystem(){
  try{
    await reloadSystem();
    const settings=records.find(r=>r.kind==='settings'&&r.id==='indicators');
    if(settings)applySettings(settings.data);
    const active=records.find(r=>r.kind==='sessions'&&r.id===activeSnapshot);
    if(active)await restoreSnapshot(active.data);
  }catch(e){systemMessage('Storage: '+e.message)}
}
window.kzSystemReady=initializeSystem();
