// Rule check: pass/fail on the M5 rules using only candles already revealed in replay. Advisory, never blocks an order.
const RULE_DEFAULTS={rdrFrom:'10:30',rdrTo:'16:00',odrFrom:'04:00',odrTo:'08:30',level:'edge',tolerance:0.5,trigger:'either',minRR:2,maxRisk:1,maxTrades:2};
// Pure evaluation. candles are closed chart candles. state: true pass, false fail, null waiting or not set.
function evaluateRules(x){
  const r=x.rules,out=[],add=(name,state,why)=>out.push({name,state,why});
  const clock=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
  const key=x.range==='ODR'?'odr':'rdr',from=r[key+'From'],to=r[key+'To'];
  add('Session window',x.minute>=clock(from)&&x.minute<clock(to),x.range+' entries '+from+'–'+to+' New York');
  const e=x.evidence||{},brk=e.drBreak,dr=e.dr;
  add('Asia range broken',e.asiaBreak?true:null,e.asiaBreak?'Wick took the Asia '+e.asiaBreak.side.toLowerCase():'No Asia break yet');
  add('Candle body closed outside '+x.type,brk?true:null,brk?'Closed '+brk.side.toLowerCase()+' at '+brk.close.toFixed(2):'No qualifying close yet');
  const side=x.side==='Long'||x.side==='Short'?x.side:brk?(brk.side==='Above'?'Long':'Short'):null;
  add('Direction matches the break',brk&&side?(side==='Long')===(brk.side==='Above'):null,side?side+(x.side===side?' (your choice)':' (from the break)'):'No direction yet');
  let level=null,after=[];
  const d=side==='Short'?-1:1;
  if(dr&&brk&&side){
    const idr=x.type==='IDR';
    level=r.level==='mid'?(dr.high+dr.low)/2:d>0?(idr?dr.bodyHigh:dr.high):(idr?dr.bodyLow:dr.low);
    after=x.candles.filter(c=>c.time>=brk.time);
  }
  const touches=c=>d>0?c.low<=level+r.tolerance:c.high>=level-r.tolerance;
  const holds=c=>(c.close-level)*d>0;
  const pulled=level!==null&&after.some(touches);
  add('Pullback to the level',pulled?true:null,level===null?'Waits for the break':(r.level==='mid'?'DR midpoint ':'Broken range edge ')+level.toFixed(2)+' ± '+r.tolerance);
  const failed=dr&&after.some(c=>d>0?c.close<dr.low:c.close>dr.high);
  add('Setup not invalidated',level===null?null:!failed,failed?'A candle closed beyond the opposite side of the range':'No close beyond the opposite side');
  const c=after.at(-1),p=after.at(-2);
  let engulf=false,reject=false;
  if(c&&p){
    engulf=(c.close-c.open)*d>0&&(p.close-p.open)*d<0&&(c.close-p.open)*d>=0&&(p.close-c.open)*d>=0&&(touches(c)||touches(p))&&holds(c);
    reject=touches(c)&&touches(p)&&holds(c)&&holds(p);
  }
  const hit=r.trigger==='engulfing'?engulf:r.trigger==='rejections'?reject:engulf||reject;
  const label={engulfing:'Engulfing candle at the level',rejections:'Two rejection candles at the level',either:'Engulfing or two rejection candles'}[r.trigger];
  add('Entry trigger',hit?true:null,hit?(engulf?'Engulfing':'Two rejections')+' on the last closed candle':label+' not on the last closed candles');
  for(const [name,value] of [['Structure (your answer)',x.structure],['Zone (your answer)',x.zone]])
    add(name,value==='Yes'?true:value==='No'?false:null,value==='Yes'||value==='No'?'Marked '+value:'Answer it in the checklist');
  const {entry,stop,target}=x;
  if(!(stop>0&&target>0&&entry>0&&side)){add('Stop beyond the pullback',null,'Enter a stop and target');add('Reward to risk',null,'Enter a stop and target')}
  else{
    const pull=after.filter(touches),extreme=pull.length?(d>0?Math.min(...pull.map(k=>k.low)):Math.max(...pull.map(k=>k.high))):null;
    add('Stop beyond the pullback',extreme===null?null:(extreme-stop)*d>0,extreme===null?'Waits for the pullback':'Pullback extreme '+extreme.toFixed(2)+', stop '+stop.toFixed(2));
    const risk=(entry-stop)*d,rr=risk>0?(target-entry)*d/risk:0;
    add('Reward to risk',rr>=r.minRR-1e-9,rr.toFixed(2)+' R, minimum '+r.minRR);
  }
  add('Risk per trade',x.riskPct<=r.maxRisk,x.riskPct+'% set, maximum '+r.maxRisk+'%');
  add('Trades today',x.tradesToday<r.maxTrades,x.tradesToday+' taken, maximum '+r.maxTrades);
  return out;
}
if(typeof module!=='undefined')module.exports={evaluateRules,RULE_DEFAULTS};
if(typeof document!=='undefined')(()=>{
const KEY='kaizoku-rules';
const load=()=>{try{return {...RULE_DEFAULTS,...JSON.parse(localStorage.getItem(KEY))}}catch{return {...RULE_DEFAULTS}}};
let rules=load();
const el=(tag,parent,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;parent?.append(n);return n};
const panel=$('coachpanel'),card=el('div',null,null,'trade');panel.insertBefore(card,$('coachchecks'));
el('h4',card,'Rule check');
const verdict=el('p',card,'Load a replay to run the checks.');verdict.setAttribute('aria-live','polite');
const list=el('div',card);
const edit=el('details',card);el('summary',edit,'Edit rules');const fields=el('div',edit,null,'fields');
const field=(label,key,type,choices)=>{
  const input=el(choices?'select':'input',el('label',fields,label));
  if(choices)for(const [v,t] of choices)input.add(new Option(t,v));else input.type=type;
  if(type==='number'){input.step='any';input.min='0'}
  input.value=rules[key];
  input.onchange=()=>{
    if(input.value===''){input.value=rules[key];return}
    rules[key]=type==='number'?Number(input.value):input.value;
    try{localStorage.setItem(KEY,JSON.stringify(rules))}catch{verdict.textContent='Browser storage is full; the rule was not saved.'}
    paint();
  };
};
field('RDR entries from','rdrFrom','time');field('RDR entries to','rdrTo','time');
field('ODR entries from','odrFrom','time');field('ODR entries to','odrTo','time');
field('Pullback level','level',null,[['edge','Broken range edge'],['mid','DR midpoint']]);
field('Touch tolerance (price)','tolerance','number');
field('Entry trigger','trigger',null,[['either','Engulfing or two rejections'],['engulfing','Engulfing only'],['rejections','Two rejections only']]);
field('Minimum reward to risk','minRR','number');field('Maximum risk per trade (%)','maxRisk','number');
field('Maximum trades per New York day','maxTrades','number');
function tradesToday(day){
  const open=localStorage.getItem('kaizoku-backtest')||'';
  const ids=new Set(trades.filter(t=>(t.backtest||'')===open).filter(t=>{
    const at=Date.parse(String(t.date).slice(0,16)+'Z')/1000;return Number.isFinite(at)&&nyParts(at).day===day}).map(t=>t.id));
  if(position&&nyParts(position.time).day===day)ids.add(position.id);
  return ids.size;
}
function paint(){
  if(cursor===null||!minuteBars.length||!card.offsetParent)return;
  const now=nyParts(cursor),span=Number($('interval').value)*60;
  let riskPct=1;try{riskPct=Number(JSON.parse(localStorage.getItem('kaizoku-account'))?.risk)||1}catch{}
  const num=(a,b)=>Number($(a).value||$(b).value);
  const rows=evaluateRules({rules,minute:now.minute,range:$('coachrange').value,type:$('coachbreaktype').value,side:$('coachside').value,
    evidence:coachEvidence,candles:aggregate().filter(c=>c.time+span<=cursor+activeDataFrame*60),
    structure:$('checkstructure').value,zone:$('checkzone').value,entry:minuteBars.at(-1).close,
    stop:num('coachstop','simstop'),target:num('coachtarget','simtarget'),riskPct,tradesToday:tradesToday(now.day)});
  const fails=rows.filter(x=>x.state===false).length,waits=rows.filter(x=>x.state===null).length;
  verdict.textContent=fails?fails+' rule(s) failing'+(waits?', '+waits+' waiting':''):waits?waits+' rule(s) still waiting':'All rules pass. This is a checklist, not a signal.';
  list.replaceChildren(...rows.map(x=>{
    const p=el('p',null,(x.state===true?'✓ Pass':x.state===false?'✕ Fail':'… Wait')+' · '+x.name+' · '+x.why);
    p.style.cssText='margin:3px 0;font-size:12px;color:'+(x.state===true?'#58d4b8':x.state===false?'#ef8495':'#a6bac7');return p}));
}
setInterval(paint,700);
})();
