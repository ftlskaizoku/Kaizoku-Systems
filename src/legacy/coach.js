// Manual strategy review. Only candles already revealed in replay are inspected.
const coachIds=['coachstrategy','coachrange','coachbreaktype','coachside','checkasia','checkdr','checkstructure','checkzone','checkzmb','checkreject',
  'coachzone','coachzprice','coachstop','coachtarget','coachdecision','coachnotes'];
let coachDraft=null,coachTimer=null,coachWrites=Promise.resolve(),coachEvidence=null;
let coachStrategies=new Map();
const coachDefaults=()=>Object.fromEntries(coachIds.map(id=>[id,$(id).value]));
const copyCoach=x=>x?JSON.parse(JSON.stringify(x)):null;
function coachMessage(s){$('coachstatus').textContent=s}
function getCoachSnapshot(){return copyCoach(coachDraft)}
function restoreCoach(draft){
  clearTimeout(coachTimer);coachDraft=copyCoach(draft);
  resetCoachFields();
  if(coachDraft?.values)for(const id of coachIds)if(id in coachDraft.values)$(id).value=coachDraft.values[id];
}
function resetCoachFields(){
  const defaults=['builtin','RDR','DR','Undecided','Unreviewed','Unreviewed','Unreviewed','Unreviewed','Unreviewed','Unreviewed',
    'Unspecified','','','','Reviewing',''];
  coachIds.forEach((id,i)=>$(id).value=defaults[i]);
}
function ensureCoach(){
  if(cursor===null)return;
  const day=nyParts(cursor).day;
  if(coachDraft&&coachDraft.day!==day){
    flushCoach();coachDraft=null;resetCoachFields();
  }
  if(!coachDraft)coachDraft={id:crypto.randomUUID(),day,values:coachDefaults(),edited:false};
}
function flushCoach(){
  clearTimeout(coachTimer);
  if(!coachDraft?.edited)return coachWrites;
  const data=copyCoach(coachDraft);
  coachWrites=coachWrites.catch(()=>{}).then(()=>systemSave('reviews',data.id,{
    ...data,name:'Strategy review · '+data.day+' · '+data.values.coachrange
  })).catch(e=>{coachMessage('Review save failed: '+e.message);throw e});
  // Attach a handler even when an autosave has no awaiting caller.
  coachWrites.catch(()=>{});
  return coachWrites;
}
function coachChanged(){
  if(cursor===null){coachMessage('Load a replay start first.');return}
  ensureCoach();coachDraft.values=Object.fromEntries(coachIds.map(id=>[id,$(id).value]));
  coachDraft.edited=true;clearTimeout(coachTimer);
  coachTimer=setTimeout(flushCoach,700);
  renderCoach();
  queueSnapshot();coachMessage('Review autosaving.');
}
function shiftDay(day,n){
  const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);
}
const toMinute=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
const priceText=n=>Number(n).toFixed(3);
const nyDisplay=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function visibleRange(day,start,end,overnight){
  const a=toMinute(start),z=toMinute(end),prev=shiftDay(day,-1);
  if(a===z)return null;
  const list=[];
  for(const b of minuteBars){
    const p=nyParts(b.time);
    const inside=overnight&&a>z
      ? (p.day===prev&&p.minute>=a)||(p.day===day&&p.minute<z)
      : p.day===day&&p.minute>=a&&p.minute<z;
    if(inside)list.push({b,p});
  }
  const now=nyParts(cursor);
  const expected=a>z?1440-a+z:z-a;
  if(now.day!==day||now.minute<z||list.length<(expected/activeDataFrame)*.9||!list.length)return null;
  const first=list[0].p,last=list.at(-1).p;
  if(first.minute<a||first.minute>a+Math.max(3,activeDataFrame-1)||last.minute<z-activeDataFrame||last.minute>=z)return null;
  let high=-Infinity,low=Infinity;
  for(const {b} of list){
    high=Math.max(high,b.high);low=Math.min(low,b.low);
  }
  return {high,low,...rangeBodies(list.map(x=>x.b)),count:list.length};
}
function evidenceFor(day,range,type){
  const asia=visibleRange(day,rangeSettings.asiastart,rangeSettings.asiaend,true);
  const key=range==='RDR'?'rdr':'odr';
  const dr=visibleRange(day,rangeSettings[key+'start'],rangeSettings[key+'end'],false);
  let asiaBreak=null,drBreak=null;
  const asiaEnd=toMinute(rangeSettings.asiaend),drEnd=toMinute(rangeSettings[key+'end']);
  for(const b of minuteBars){
    const p=nyParts(b.time);if(p.day!==day)continue;
    if(asia&&!asiaBreak&&p.minute>=asiaEnd){
      const high=b.high>asia.high,low=b.low<asia.low;
      if(high||low)asiaBreak={side:high&&low?'Both':high?'High':'Low',time:b.time};
    }
  }
  if(dr&&asiaBreak){
    const span=Number($('interval').value)*60,groups=new Map();
    for(const b of minuteBars){
      const p=nyParts(b.time),t=Math.floor(b.time/span)*span;
      if(p.day!==day||p.minute<drEnd||t+span<=asiaBreak.time||t+span>cursor+activeDataFrame*60)continue;
      let g=groups.get(t);if(!g)g={count:0,close:b.close};
      g.count++;g.close=b.close;groups.set(t,g);
    }
    for(const [time,g] of groups){
      if(g.count!==span/(activeDataFrame*60))continue;
      const high=type==='IDR'?dr.bodyHigh:dr.high,low=type==='IDR'?dr.bodyLow:dr.low;
      if(g.close>high||g.close<low){drBreak={side:g.close>high?'Above':'Below',time:time+span,close:g.close};break}
    }
  }
  return {range,type,asia,dr,asiaBreak,drBreak};
}
function renderCoach(){
  if(cursor===null)return;
  ensureCoach();
  const e=coachEvidence=evidenceFor(coachDraft.day,$('coachrange').value,$('coachbreaktype').value);
  const time=t=>nyDisplay.format(new Date(t*1000))+' NY';
  const rows=[
    e.asia?'Asia H '+priceText(e.asia.high)+' / L '+priceText(e.asia.low):'Asia range unavailable or incomplete.',
    e.asiaBreak?'First Asia wick break · '+e.asiaBreak.side+' at '+time(e.asiaBreak.time):'No observed Asia break after the range.',
    e.dr?e.range+' DR '+priceText(e.dr.high)+' / '+priceText(e.dr.low)+' · IDR '+priceText(e.dr.bodyHigh)+' / '+priceText(e.dr.bodyLow):e.range+' range unavailable or incomplete.',
    e.drBreak?'First '+e.type+' close after Asia break · '+e.drBreak.side+' at '+time(e.drBreak.time):'No observed '+e.type+' close after the Asia break.'
  ];
  $('coachevidence').textContent=rows.join('\n');
  const v=coachDraft.values;
  $('coachrules').textContent=coachStrategies.get(v.coachstrategy)?.rules||
    'Asia break, DR or IDR close, structure, zone, optional ZMB confluence and rejection.';
  let next='Review your stop, target and position size before deciding.';
  if(v.checkasia!=='Yes')next='Review the Asia high or low break first.';
  else if(v.checkdr!=='Yes')next='Review the selected range and its candle close.';
  else if(v.checkstructure!=='Yes')next='Check direction and market structure.';
  else if(v.checkzone!=='Yes')next='Look for a pullback to a relevant zone or range edge.';
  else if(v.checkzmb!=='Yes'&&v.checkzmb!=='Not used')next='Review ZMB alignment if you are using it.';
  else if(v.checkreject!=='Yes')next='Wait for your rejection or confirming close.';
  const mismatch=e.drBreak&&((v.coachside==='Long'&&e.drBreak.side==='Below')||(v.coachside==='Short'&&e.drBreak.side==='Above'));
  $('coachnext').textContent=(mismatch?'The observed break differs from your selected direction. ':'')+'Next review · '+next;
}
function captureCoach(){
  if(cursor===null)return null;
  renderCoach();
  const strategy=coachStrategies.get(coachDraft.values.coachstrategy);
  return {...copyCoach(coachDraft),strategy:strategy?{name:strategy.name,rules:strategy.rules}:
    {name:'Asia → DR/IDR → ZMB',rules:'Built-in manual review'},evidence:copyCoach(coachEvidence),cursor};
}
async function saveTradeCoach(p){
  return systemSave('reviews','trade-review-'+p.id,{...p.coach,tradeId:p.id,
    name:'Entry review · '+p.coach.day+' · '+p.side});
}
function coachJournalFields(c,side){
  const v=c.values,e=c.evidence;
  const yes=v.checkdr==='Yes';
  return {
    asia:v.checkasia==='Yes'?(e?.asiaBreak?.side||'Unknown'):v.checkasia==='No'?'None':'Unknown',
    dr:yes&&e?.drBreak?(e.drBreak.side+' '+v.coachbreaktype):v.checkdr==='No'?'None':'Unknown',
    retest:v.checkreject==='Yes'?'Confirmed':v.checkreject==='No'?'Failed':'Unknown',
    zmb:v.checkzmb==='Yes'?'Aligned':v.checkzmb==='No'?'Not aligned':v.checkzmb==='Not used'?'Not used':'Unknown',
    notes:'Strategy review · '+(c.strategy?.name||'Asia → DR/IDR → ZMB')+' · '+v.coachrange+' '+v.coachbreaktype+' · '+side+' · '+v.coachdecision+
      '\nAsia: '+v.checkasia+' · DR: '+v.checkdr+' · Structure: '+v.checkstructure+
      ' · Zone: '+v.checkzone+' ('+v.coachzone+') · ZMB: '+v.checkzmb+' · Rejection: '+v.checkreject+
      '\nZMB price: '+(v.coachzprice||'—')+' · Review '+c.id+'\n'+v.coachnotes
  };
}
async function refreshCoachList(){
  const rows=await get('/api/system?kind=reviews'),select=$('coachsaved');
  select.replaceChildren(new Option('Choose a saved review',''));
  for(const r of rows){
    if(r.data.tradeId)continue;
    select.add(new Option(r.data.name||r.id,r.id));
  }
}
async function refreshCoachStrategies(){
  const rows=await get('/api/system?kind=strategies'),select=$('coachstrategy');
  const selected=coachDraft?.values?.coachstrategy||select.value||'builtin';
  coachStrategies=new Map(rows.map(r=>[r.id,r.data]));
  select.replaceChildren(new Option('Asia → DR/IDR → ZMB','builtin'));
  for(const r of rows)select.add(new Option(r.data.name||r.id,r.id));
  select.value=coachStrategies.has(selected)?selected:'builtin';
  if(cursor!==null)renderCoach();
}
for(const id of coachIds)$(id).addEventListener(id==='coachnotes'||['coachzprice','coachstop','coachtarget'].includes(id)?'input':'change',coachChanged);
$('coachsave').onclick=async()=>{
  if(cursor===null){coachMessage('Load a replay start first.');return}
  ensureCoach();coachDraft.values=Object.fromEntries(coachIds.map(id=>[id,$(id).value]));coachDraft.edited=true;
  try{await flushCoach();await refreshCoachList();queueSnapshot();coachMessage('Strategy review saved.')}catch(e){coachMessage(e.message)}
};
$('coachnew').onclick=async()=>{
  if(cursor===null){coachMessage('Load a replay start first.');return}
  try{await flushCoach();coachDraft=null;resetCoachFields();ensureCoach();renderCoach();queueSnapshot();
    await refreshCoachList();coachMessage('New setup ready.')}catch(e){coachMessage(e.message)}
};
$('coachrestore').onclick=async()=>{
  const id=$('coachsaved').value;if(!id||cursor===null){coachMessage('Load a replay and select a review.');return}
  try{
    const rows=await get('/api/system?kind=reviews'),r=rows.find(x=>x.id===id);
    if(!r||r.data.day!==nyParts(cursor).day)throw Error('Load the replay for the review’s New York date first.');
    await flushCoach();restoreCoach(r.data);renderCoach();queueSnapshot();coachMessage('Review opened.');
  }catch(e){coachMessage(e.message)}
};
$('coachplan').onclick=()=>{
  if(!$('coachstop').value||!$('coachtarget').value){coachMessage('Enter a planned stop and target first.');return}
  $('simstop').value=$('coachstop').value;$('simtarget').value=$('coachtarget').value;
  coachMessage('Stop and target copied to the position controls.');
};
$('coachmark').onclick=()=>{
  const price=Number($('coachzprice').value);
  if(cursor===null||!Number.isFinite(price)||price<=0){coachMessage('Load a replay and enter a valid ZMB price.');return}
  drawings.push({price,name:'ZMB'});showDrawings();queueSnapshot();coachMessage('ZMB level added.');
};
let reviewAnalyticsRequest=0;
async function renderReviewAnalytics(closed){
  const request=++reviewAnalyticsRequest,box=$('reviewanalytics');
  try{
    const rows=await get('/api/system?kind=reviews');
    if(request!==reviewAnalyticsRequest)return;
    const byTrade=new Map(rows.filter(r=>r.data.tradeId).map(r=>[r.data.tradeId,r.data.values]));
    const groups={'All checkpoints confirmed':[],'At least one checkpoint marked No':[],'Incomplete review':[],'No linked review':[]};
    for(const t of closed){
      const linked=byTrade.get(t.id);
      const answer=(value,yes,no)=>value===yes?'Yes':no.includes(value)?'No':'Unreviewed';
      const manual=t.structure||t.zone?{
        checkasia:['High','Low','Both'].includes(t.asia)?'Yes':t.asia==='None'?'No':'Unreviewed',
        checkdr:['Above DR','Below DR','Above IDR','Below IDR'].includes(t.dr)?'Yes':t.dr==='None'?'No':'Unreviewed',
        checkstructure:answer(t.structure,'Yes',['No']),checkzone:answer(t.zone,'Yes',['No']),
        checkzmb:t.zmb==='Aligned'?'Yes':t.zmb==='Not aligned'?'No':t.zmb==='Not used'?'Not used':'Unreviewed',
        checkreject:t.retest==='Confirmed'?'Yes':['Touch only','Failed'].includes(t.retest)?'No':'Unreviewed'
      }:null;
      const v=linked||manual;
      if(!v){groups['No linked review'].push(t);continue}
      const checks=[v.checkasia,v.checkdr,v.checkstructure,v.checkzone,v.checkzmb,v.checkreject];
      const key=checks.includes('No')?'At least one checkpoint marked No':
        checks.every((c,i)=>c==='Yes'||(i===4&&c==='Not used'))?'All checkpoints confirmed':'Incomplete review';
      groups[key].push(t);
    }
    box.replaceChildren();
    for(const [name,items] of Object.entries(groups)){
      const net=items.reduce((s,t)=>s+t.r,0),wins=items.filter(t=>t.r>0).length;
      const p=document.createElement('p');
      p.textContent=name+' · '+items.length+' trades · '+net.toFixed(2)+' R'+
        (items.length?' · '+(100*wins/items.length).toFixed(1)+'% wins':'');
      box.append(p);
    }
    const note=document.createElement('p');note.className='mut';
    note.textContent='Based on your entry-time answers. ZMB marked Not used is accepted for the checkpoint count.';
    box.append(note);
  }catch(e){if(request===reviewAnalyticsRequest)box.textContent='Could not load review statistics: '+e.message}
}
refreshCoachList().catch(e=>coachMessage('Review list: '+e.message));
refreshCoachStrategies().catch(e=>coachMessage('Strategy versions: '+e.message));
