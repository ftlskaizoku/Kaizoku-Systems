// AI trade review: facts are computed from your candles by fixed rules; a free local model (Ollama) only explains them.
const KZ_PLAYBOOK=`DR/IDR strategy on M5 XAUUSD, New York time. The first hour of London (03:00) or New York (09:30) sets the DR (wicks) and IDR (bodies). A candle body close outside the range gives direction. Do not trade the breakout: wait for a pullback to a level (range edge, 50%, supply or demand, fair value gap, ZM lines, 10:00 open), on the correct side of 50%. ZM lines are never traded alone. Liquidity (Asia high/low, equal highs/lows) is often swept first. Enter on an engulfing or two rejection candles, stop beyond the rejection. Two risks per session.`;
function kzSignals(bars,at,entry,long){
  const before=bars.filter(b=>b.time+300<=at),out=[],d=long?1:-1;
  for(let i=before.length-1;i>1&&i>before.length-60;i--){const a=before[i-2],c=before[i],lo=long?a.high:c.high,hi=long?c.low:a.low;
    if(hi>lo&&entry>=lo-.3&&entry<=hi+.3){out.push('Entry inside a fair value gap '+lo.toFixed(2)+'-'+hi.toFixed(2));break}}
  const utc=Math.floor(at/86400)*86400,asia=before.filter(b=>b.time>=utc&&b.time<utc+28800);
  if(asia.length&&at>utc+28800){const edge=long?Math.min(...asia.map(b=>b.low)):Math.max(...asia.map(b=>b.high));
    if(before.some(b=>b.time>=utc+28800&&((long?b.low:b.high)-edge)*d<0&&(b.close-edge)*d>0))out.push('Asia '+(long?'low':'high')+' was swept (wick through, close back) before entry')}
  const [p,c]=before.slice(-2);
  if(c&&p){if((c.close-c.open)*d>0&&(p.close-p.open)*d<0&&Math.abs(c.close-c.open)>Math.abs(p.close-p.open))out.push('Last closed candle engulfed the one before it in your direction');
    const wick=long?Math.min(c.open,c.close)-c.low:c.high-Math.max(c.open,c.close);if(wick>Math.abs(c.close-c.open))out.push('Last closed candle had a rejection wick')}
  return out;
}
if(typeof module!=='undefined')module.exports={kzSignals};
if(typeof document!=='undefined')(()=>{
const el=(tag,css,parent,text)=>{const n=document.createElement(tag);n.style.cssText=css;if(text!=null)n.textContent=text;parent?.append(n);return n};
const btn=(text,parent,fn)=>{const b=el('button','width:auto;margin:0;min-height:28px;padding:3px 10px;font-size:12px',parent,text);b.type='button';b.onclick=fn;return b};
const json=(k)=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}};
const panel=el('aside','position:fixed;top:52px;bottom:8px;right:8px;width:min(520px,96vw);z-index:95;display:flex;flex-direction:column;gap:8px;background:#0b0d12;border:1px solid #262b36;border-radius:10px;padding:12px;font-size:13px;color:#e6e9f0',document.body);panel.hidden=true;panel.style.display='none';
const show=v=>{panel.hidden=!v;panel.style.display=v?'flex':'none'};
const top=el('div','display:flex;gap:6px;align-items:center',panel);el('strong','margin-right:auto',top,'AI trade review');
const pick=el('select','width:100%;margin:0',panel),bar=el('div','display:flex;gap:6px;flex-wrap:wrap',panel),log=el('div','flex:1;overflow:auto;white-space:pre-wrap;line-height:1.5',panel),model=el('select','width:100%;margin:0',panel),ask=el('input','width:100%;margin:0',panel);
ask.placeholder='Ask about this trade, or “why did I lose this week?”';btn('✕',top,()=>show(false));
let chat=[],facts=null,busy=false;
// coaching memory: rule results of reviewed trades, your corrections and written reviews
const memory=()=>({reviews:{},corrections:[],...json('kaizoku-coach')});
const store=m=>{const ids=Object.keys(m.reviews).sort((a,b)=>m.reviews[a].closedAt-m.reviews[b].closedAt);while(ids.length>200)delete m.reviews[ids.shift()];
  ids.slice(0,-30).forEach(k=>delete m.reviews[k].text);try{localStorage.setItem('kaizoku-coach',JSON.stringify(m))}catch{say('Browser storage is full; the coach memory was not saved.')}};
const remember=(t,f,closed)=>{const m=memory(),old=m.reviews[t.id]||{};m.reviews[t.id]={...old,date:t.date,result:Number(t.result),closedAt:closed||old.closedAt||0,fails:f.ruleChecks.filter(c=>c.verdict==='fail').map(c=>c.rule)};store(m)};
const repeated=()=>{const m=memory(),count={},list=Object.values(m.reviews).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30);for(const r of list)for(const x of r.fails)count[x]=(count[x]||0)+1;
  return Object.entries(count).filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([x,n])=>x+': broken in '+n+' of the last '+list.length+' reviewed trades')};
const system=()=>'You are a trading review coach. Strategy: '+KZ_PLAYBOOK+' Use only the facts given. Never invent levels, candles or statistics. Say unknown when a fact is missing. Judge the decision from what was known at entry; hindsight fields are only for exit lessons. Do not give buy or sell signals.'+
  ' Repeated mistakes: '+(repeated().join('; ')||'none recorded yet')+'. The trader\'s corrections, which override your reading: '+(memory().corrections.join('; ')||'none')+'.';
// questions about a period pull the matching trades
async function gather(question){
  const q=question.toLowerCase(),now=new Date(),day=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime(),week=day-((now.getDay()+6)%7)*86400000;
  const month=q.match(/20\d\d-\d\d(-\d\d)?/)?.[0],range=q.includes('last week')?[week-7*86400000,week]:q.includes('this week')?[week,Infinity]:q.includes('today')?[day,Infinity]:q.includes('this month')?[new Date(now.getFullYear(),now.getMonth(),1).getTime(),Infinity]:null;
  if(!month&&!range&&!/losses|lose|losing|mistakes/.test(q))return null;
  const m=memory();let list=trades.filter(t=>t.result!=='');
  if(month)list=list.filter(t=>t.date.startsWith(month));
  else if(range)list=list.filter(t=>{const c=m.reviews[t.id]?.closedAt;return c>=range[0]&&c<range[1]});
  if(/loss|lose|losing/.test(q))list=list.filter(t=>Number(t.result)<0);
  list=list.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,12);
  const rows=[];for(const t of list){try{const f=await build(t);remember(t,f);rows.push({date:t.date,side:t.side,resultR:t.result,broken:f.ruleChecks.filter(c=>c.verdict==='fail').map(c=>c.rule+' ('+c.evidence+')'),signals:f.signals,notes:String(t.notes||'').slice(0,120)})}catch{}}
  return {question,tradesMatched:rows.length,totalR:+rows.reduce((a,r)=>a+Number(r.resultR),0).toFixed(2),trades:rows};
}
const say=(text,css='')=>{const n=el('div','margin-bottom:10px;'+css,log,text);log.scrollTop=log.scrollHeight;return n};
const candles=async t=>{const at=Date.parse(t.date.slice(0,16)+'Z')/1000;const r=await fetch('/api/history/bars?frame=5&limit=600&before='+(at+43200));if(!r.ok)throw Error('Candle history could not be read.');const bars=await r.json();if(!bars.some(b=>Math.abs(b.time-at)<900))throw Error('No saved M5 candles around this trade.');return {at,bars}};
async function build(t){
  const {at,bars}=await candles(t),ny=kzTime(at,'America/New_York'),long=t.side==='Long',entry=Number(t.entryPrice),stop=Number(t.stopPrice),saved=json('kaizoku-study')[t.id]||{};
  const known=bars.filter(b=>b.time+300<=at),day=known.filter(b=>kzTime(b.time,'America/New_York').day===ny.day);
  const study=kzStudy(t,bars.filter(b=>b.time<=at),saved.levels||[],undefined,saved.initialRisk);
  const rules={...(typeof RULE_DEFAULTS!=='undefined'?RULE_DEFAULTS:{}),...json('kaizoku-rules')},range=ny.min>=630?'RDR':'ODR',from=range==='RDR'?570:180;
  const first=day.filter(b=>{const m=kzTime(b.time,'America/New_York').min;return m>=from&&m<from+60});
  const dr=first.length===12?{high:Math.max(...first.map(b=>b.high)),low:Math.min(...first.map(b=>b.low)),bodyHigh:Math.max(...first.map(b=>Math.max(b.open,b.close))),bodyLow:Math.min(...first.map(b=>Math.min(b.open,b.close)))}:null;
  let drBreak=null;if(dr){const c=day.find(b=>kzTime(b.time,'America/New_York').min>=from+60&&(b.close>dr.high||b.close<dr.low));if(c)drBreak={side:c.close>dr.high?'Above':'Below',time:c.time+300,close:c.close}}
  const utc=Math.floor(at/86400)*86400,asiaBars=known.filter(b=>b.time>=utc&&b.time<utc+28800),after8=known.filter(b=>b.time>=utc+28800);
  let asiaBreak=null;if(asiaBars.length&&after8.length){const h=Math.max(...asiaBars.map(b=>b.high)),l=Math.min(...asiaBars.map(b=>b.low)),c=after8.find(b=>b.high>h||b.low<l);if(c)asiaBreak={side:c.high>h?'High':'Low',time:c.time}}
  const earlier=trades.filter(x=>x.id!==t.id&&x.date<t.date&&kzTime(Date.parse(x.date.slice(0,16)+'Z')/1000,'America/New_York').day===ny.day).length;
  const checks=typeof evaluateRules==='function'?evaluateRules({rules,range,type:'DR',minute:ny.min,side:t.side,evidence:{asiaBreak,drBreak,dr},candles:day,entry,stop:stop===entry?0:stop,target:Number(t.targetPrice),riskPct:Number(json('kaizoku-account').risk)||1,tradesToday:earlier}).filter(c=>!/your answer/.test(c.name)):[];
  // the live checker says "waiting"; after an entry, a condition that had not happened counts as broken
  const known_={'Asia range broken':asiaBars.length&&after8.length,'Candle body closed outside DR':dr,'Pullback to the level':drBreak,'Entry trigger':dr};
  for(const c of checks)if(c.state===null&&known_[c.name]){c.state=false;if(c.name==='Entry trigger'&&!drBreak)c.why='Entered without a close outside the range'}
  const held=bars.filter(b=>b.time>=at),risk=Number(saved.initialRisk)||Math.abs(entry-stop),after={};
  if(risk&&held.length){const path=held.slice(0,48);after.bestRIn4Hours=+((long?Math.max(...path.map(b=>b.high))-entry:entry-Math.min(...path.map(b=>b.low)))/risk).toFixed(2);after.worstRIn4Hours=+((long?entry-Math.min(...path.map(b=>b.low)):Math.max(...path.map(b=>b.high))-entry)/risk).toFixed(2)}
  return {trade:{dateUTC:t.date,side:t.side,entry,stop,target:t.targetPrice,resultR:t.result,notes:t.notes,tags:t.tags,session:range},
    ruleChecks:checks.map(c=>({rule:c.name,verdict:c.state===true?'pass':c.state===false?'fail':'unknown',evidence:c.why})),
    levels:study.facts,signals:kzSignals(bars,at,entry,long),afterEntry_hindsightOnly:after};
}
const describe=f=>['Rule checks',...f.ruleChecks.map(c=>(c.verdict==='pass'?'✅ ':c.verdict==='fail'?'❌ ':'❔ ')+c.rule+': '+c.evidence),'','Levels and signals at entry',...f.levels,...f.signals,'',
  f.afterEntry_hindsightOnly.bestRIn4Hours===undefined?'':'Next 4 hours: '+f.afterEntry_hindsightOnly.bestRIn4Hours+' R for you, '+f.afterEntry_hindsightOnly.worstRIn4Hours+' R against'].join('\n');
async function run(){const t=trades.find(x=>x.id===pick.value);if(!t)return;log.replaceChildren();chat=[];facts=null;say('Reading your candles…');
  try{facts=await build(t);if(t.result!=='')remember(t,facts);log.replaceChildren();say(describe(facts));const old=memory().reviews[t.id]?.text;if(old)say(old,'color:#b9d7c9')}catch(e){log.replaceChildren();say(e.message)}}
async function patterns(){if(busy)return;busy=true;log.replaceChildren();const note=say('Checking your closed trades…'),tally={};let done=0;
  for(const t of trades.filter(x=>x.result!==''&&x.entryPrice).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30)){
    try{const f=await build(t);done++;for(const c of f.ruleChecks)if(c.verdict!=='unknown'){const s=(tally[c.rule]||={pass:[],fail:[]});s[c.verdict].push(Number(t.result))}}catch{}}
  const avg=a=>a.reduce((x,y)=>x+y,0)/a.length,rows=Object.entries(tally).filter(([,s])=>s.pass.length>=3&&s.fail.length>=3).sort((a,b)=>(avg(b[1].pass)-avg(b[1].fail))-(avg(a[1].pass)-avg(a[1].fail)));
  const lines=rows.map(([name,s])=>name+': followed '+avg(s.pass).toFixed(2)+' R over '+s.pass.length+', broken '+avg(s.fail).toFixed(2)+' R over '+s.fail.length);
  const broken=Object.entries(tally).filter(([,s])=>s.fail.length).sort((a,b)=>b[1].fail.length-a[1].fail.length).slice(0,5).map(([n,s])=>n+': broken '+s.fail.length+' of '+(s.fail.length+s.pass.length));
  facts={tradesChecked:done,averageResultByRule:lines,mostBrokenRules:broken};chat=[];
  note.textContent=[done+' trades checked','',"Most broken",...broken,'','Average result, followed vs broken (needs 3 of each)',...(lines.length?lines:['Not enough trades yet.'])].join('\n');busy=false}
const local='http://localhost:11434';
async function models(){model.replaceChildren();try{const list=(await(await fetch(local+'/api/tags')).json()).models;for(const m of list)model.add(new Option('Local model: '+m.name,m.name));if(!list.length)throw 0}catch{model.add(new Option('No local model found (see the guide)',''))}}
async function talk(question){if(busy)return;
  const period=await gather(question);if(period){if(!period.tradesMatched)return say('No closed trades match that. “This week” counts trades closed in replay since this update; or ask with a date such as 2021-01.');facts=period;chat=[];say(period.tradesMatched+' trades, '+period.totalR+' R')}
  if(!facts)return say('Pick a trade first.');if(!model.value){await models();if(!model.value)return say('Ollama is not reachable. Start it, or use “Copy for another AI”.')}
  busy=true;say(question,'color:#8db9ff');const out=say('Thinking…');
  if(!chat.length)chat=[{role:'system',content:system()},{role:'user',content:'Facts: '+JSON.stringify(facts)}];
  chat.push({role:'user',content:question});let text='';
  try{const r=await fetch(local+'/api/chat',{method:'POST',body:JSON.stringify({model:model.value,messages:chat,stream:true,options:{num_ctx:8192,temperature:.2}})});if(!r.ok)throw Error('Model error '+r.status);
    const reader=r.body.getReader(),dec=new TextDecoder();let rest='';
    for(;;){const {value,done}=await reader.read();if(done)break;const parts=(rest+dec.decode(value,{stream:true})).split('\n');rest=parts.pop();for(const line of parts)if(line){text+=JSON.parse(line).message?.content||'';out.textContent=text}log.scrollTop=log.scrollHeight}
    chat.push({role:'assistant',content:text});const m=memory(),key=facts.trade&&pick.value;if(key&&m.reviews[key]&&!m.reviews[key].text){m.reviews[key].text=text.slice(0,1500);store(m)}}catch(e){chat.pop();out.textContent='Could not reach the model: '+e.message}
  busy=false}
btn('Explain with AI',bar,()=>talk('Review this: what was done well, what broke the strategy, and one thing to do differently next time.'));
btn('Find my patterns',bar,patterns);
btn('Copy for another AI',bar,async()=>{if(!facts)return say('Pick a trade first.');try{await navigator.clipboard.writeText('Strategy: '+KZ_PLAYBOOK+'\nReview using only these facts:\n'+JSON.stringify(facts,null,1));say('Copied. Paste it into your AI chat.')}catch{say('The browser blocked copying.')}});
btn('Remember correction',bar,()=>{const v=ask.value.trim();if(!v)return say('Type your correction in the box below, then click Remember correction.');const m=memory();m.corrections=[...m.corrections,v.slice(0,200)].slice(-15);store(m);ask.value='';chat=[];say('Remembered: '+v)});
btn('Coach memory',bar,()=>{log.replaceChildren();chat=[];const m=memory();say(['Repeated mistakes',...(repeated().length?repeated():['None yet.']),'','Your corrections'].join('\n'));m.corrections.forEach((c,i)=>{const row=say(c+' ');btn('Forget',row,()=>{const x=memory();x.corrections.splice(i,1);store(x);row.remove();chat=[]})})});
// review every trade as it closes
const notice=el('div','position:fixed;left:56px;bottom:140px;z-index:94;display:none;gap:8px;align-items:center;background:#111722;border:1px solid #2a3242;border-radius:8px;padding:8px 10px;font-size:12px;color:#e6e9f0',document.body),line=el('span','',notice);
let latest=null;btn('Open review',notice,async()=>{notice.style.display='none';await open(latest);await models();if(model.value&&!memory().reviews[latest]?.text)talk('Review this: what was done well, what broke the strategy, and one thing to do differently next time.')});btn('✕',notice,()=>{notice.style.display='none'});
const base=finish;
finish=async(exit,time,reason)=>{const p=position;await base(exit,time,reason);if(!p||position)return;const t=trades.find(x=>x.id===p.id);if(!t)return;
  try{const f=await build(t);remember(t,f,Date.now());const fails=f.ruleChecks.filter(c=>c.verdict==='fail');latest=t.id;line.textContent='Reviewed: '+(fails.length?fails.length+' rule'+(fails.length>1?'s':'')+' broken ('+fails[0].rule+(fails.length>1?', …':'')+')':'no rule broken');notice.style.display='flex'}
  catch(e){latest=t.id;line.textContent='Trade closed; review not ready: '+e.message;notice.style.display='flex'}};
ask.onkeydown=e=>{if(e.key==='Enter'&&ask.value.trim()){talk(ask.value.trim());ask.value=''}};pick.onchange=run;
function open(id){pick.replaceChildren(...[...trades].sort((a,b)=>b.date.localeCompare(a.date)).map(t=>new Option(t.date.replace('T',' ')+' · '+t.side+' · '+(t.result===''?'open':t.result+' R'),t.id)));if(typeof id==='string')pick.value=id;show(true);models();if(pick.value)return run();else{log.replaceChildren();say('No journal trades yet.')}}
const a=btn('AI review',null,open);document.querySelector('.kz-bottom').append(a);
const c=btn('💬 AI coach',null,open);c.style.cssText+=';background:#1d4ed8;color:#fff;font-size:13px';{const head=document.querySelector('.kz-top'),after=[...head?.querySelectorAll('button')||[]].find(x=>x.textContent==='Review');after?after.after(c):head?.append(c)}
const b=btn('AI review of my trades',null,open);b.style.marginBottom='8px';$('journal-view')?.before(b);
})();
