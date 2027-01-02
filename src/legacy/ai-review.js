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
let mode='';
const small='position:fixed;right:16px;bottom:72px;width:min(360px,calc(100vw - 32px));height:min(460px,calc(100vh - 100px));border:1px solid #262b36;border-radius:12px;box-shadow:0 12px 40px #000a',full='position:fixed;inset:0;padding:16px max(16px,calc(50vw - 520px))';
const show=v=>{mode=v===true?(mode||'mini'):v||'';panel.hidden=!mode;panel.style.cssText=(mode==='page'?full:small)+';z-index:95;display:'+(mode?'flex':'none')+';flex-direction:column;gap:8px;background:#0b0d12;padding-top:12px;'+(mode==='page'?'':'padding:12px;')+'font-size:13px;color:#e6e9f0';
  if(typeof tools!=='undefined'){tools.style.display=mode==='page'?'block':'none';grow.textContent=mode==='page'?'Small window':'Full page'}};
const top=el('div','display:flex;gap:6px;align-items:center',panel);el('strong','margin-right:auto',top,'AI trade review');
const pick=el('select','width:100%;margin:0',panel),bar=el('div','display:flex;gap:6px;flex-wrap:wrap',panel),log=el('div','flex:1;overflow:auto;white-space:pre-wrap;line-height:1.5',panel),model=el('select','width:100%;margin:0',panel),ask=el('input','width:100%;margin:0',panel);
ask.placeholder='Ask about this trade, or “why did I lose this week?”';btn('✕',top,()=>show(false));var grow=btn('Full page',top,()=>show(mode==='page'?'mini':'page'));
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
function open(id){pick.replaceChildren(...[...trades].sort((a,b)=>b.date.localeCompare(a.date)).map(t=>new Option(t.date.replace('T',' ')+' · '+t.side+' · '+(t.result===''?'open':t.result+' R'),t.id)));if(typeof id==='string')pick.value=id;show(true);if(mode==='')return;models();if(pick.value)return run();else{log.replaceChildren();say('No journal trades yet.')}}
const icon=btn('💬',document.body,()=>{if(mode)show(false);else open()});icon.title='AI coach';icon.setAttribute('aria-label','AI coach');
icon.style.cssText='position:fixed;right:16px;bottom:16px;z-index:96;width:46px;height:46px;border-radius:50%;background:#1d4ed8;color:#fff;border:0;font-size:20px;padding:0;margin:0;box-shadow:0 6px 18px #0008';
// no icon on the charts page; a small window left open closes when you go there
let onChart=false;const place=()=>{const chartShown=!!document.querySelector('.kz-ws')?.getClientRects?.().length;icon.style.display=chartShown?'none':'block';if(chartShown&&!onChart&&mode==='mini')show(false);onChart=chartShown};place();setInterval(place,300);
const nav=document.querySelector('button[data-tab="journal"]');
if(nav){const item=nav.cloneNode(false);delete item.dataset.tab;item.textContent='💬 AI coach';item.title='AI coach';item.setAttribute('aria-label','AI coach');item.classList.remove('active');item.onclick=()=>{show('page');open()};nav.after(item)}
// reports built from your data, to your specification
const tools=el('details','display:none;max-height:55%;overflow:auto;border:1px solid #262b36;border-radius:8px;padding:8px',null);panel.insertBefore(tools,pick);el('summary','cursor:pointer',tools,'Build a report');
const prefs={from:'',to:'',only:'all',sections:['Summary','Rules','Breakdowns','Trades','Coach notes'],spec:'',...json('kaizoku-report')};
const field=(label,type,value)=>{const w=el('label','display:inline-block;margin:4px 10px 4px 0',tools,label+' '),i=el('input','width:auto;margin:0',w);i.type=type;i.value=value;return i};
const from=field('From','date',prefs.from),to=field('To','date',prefs.to),only=el('select','width:auto;margin:0',tools);for(const [v,t] of [['all','All trades'],['loss','Losses only'],['win','Wins only']])only.add(new Option(t,v));only.value=prefs.only;
const row=el('div','margin:6px 0',tools),boxes=['Summary','Rules','Breakdowns','Trades','Coach notes'].map(name=>{const w=el('label','margin-right:10px;white-space:nowrap',row),i=el('input','width:auto;margin:0 4px 0 0',w);i.type='checkbox';i.checked=prefs.sections.includes(name);w.append(name);return [name,i]});
const spec=el('textarea','width:100%;min-height:52px;box-sizing:border-box',tools);spec.placeholder='What should the coach focus on? e.g. my New York losses and whether I wait for the pullback';spec.value=prefs.spec;
const actions=el('div','display:flex;gap:6px',tools),status=el('div','margin:4px 0',tools),frame=el('iframe','display:none;width:100%;height:320px;background:#fff;border:0;border-radius:6px',tools);frame.setAttribute('sandbox','');
let report='';
const x=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=v=>(v>=0?'+':'')+v.toFixed(2)+' R';
const table=(head,rows)=>rows.length?'<table><tr>'+head.map(h=>'<th>'+x(h)+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+x(c)+'</td>').join('')+'</tr>').join('')+'</table>':'<p>No data.</p>';
const group=(list,key)=>{const m={};for(const t of list)for(const k of [key(t)].flat())if(k)(m[k]||=[]).push(Number(t.result));return Object.entries(m).map(([k,v])=>[k,v.length,Math.round(v.filter(n=>n>0).length/v.length*100)+'%',num(v.reduce((a,b)=>a+b,0))])};
async function make(){
  if(busy)return;busy=true;frame.style.display='none';status.textContent='Reading your trades…';
  const chosen=boxes.filter(b=>b[1].checked).map(b=>b[0]),want=n=>chosen.includes(n);
  try{localStorage.setItem('kaizoku-report',JSON.stringify({from:from.value,to:to.value,only:only.value,sections:chosen,spec:spec.value.slice(0,600)}))}catch{}
  const list=trades.filter(t=>t.result!==''&&(!from.value||t.date.slice(0,10)>=from.value)&&(!to.value||t.date.slice(0,10)<=to.value)&&(only.value==='all'||(only.value==='win'?Number(t.result)>0:Number(t.result)<0))).sort((a,b)=>a.date.localeCompare(b.date));
  if(!list.length){status.textContent='No closed trades match these choices.';busy=false;return}
  const broken={},rows=[];let checked=0;
  for(const t of list.slice(-80)){let fails=[];if(want('Rules')||want('Trades')||want('Coach notes'))try{const f=await build(t);checked++;fails=f.ruleChecks.filter(c=>c.verdict==='fail').map(c=>c.rule);for(const name of fails)(broken[name]||=[]).push(Number(t.result))}catch{fails=['not checked: no candles']}
    rows.push([t.date.replace('T',' '),t.side,t.result,fails.join(', ')||'none',String(t.notes||'').slice(0,160)])}
  const rs=list.map(t=>Number(t.result)),net=rs.reduce((a,b)=>a+b,0),wins=rs.filter(n=>n>0),losses=rs.filter(n=>n<0),lossSum=-losses.reduce((a,b)=>a+b,0);
  const summary=[['Trades',list.length],['Win rate',Math.round(wins.length/rs.length*100)+'%'],['Net result',num(net)],['Average per trade',num(net/rs.length)],['Profit factor',lossSum?(wins.reduce((a,b)=>a+b,0)/lossSum).toFixed(2):'no losses']];
  const ruleRows=Object.entries(broken).sort((a,b)=>b[1].length-a[1].length).map(([k,v])=>[k,v.length+' of '+checked,num(v.reduce((a,b)=>a+b,0))]);
  let notes='';
  if(want('Coach notes')){if(!model.value)await models();
    if(model.value){status.textContent='The coach is writing…';try{const r=await fetch(local+'/api/chat',{method:'POST',body:JSON.stringify({model:model.value,stream:false,options:{num_ctx:8192,temperature:.2},messages:[{role:'system',content:system()},{role:'user',content:'Write short plain-text coaching notes for a report. Focus: '+(spec.value.trim()||'the most costly repeated mistakes')+'. Data: '+JSON.stringify({summary,brokenRules:ruleRows,latestTrades:rows.slice(-12)})}]})});if(!r.ok)throw 0;notes=(await r.json()).message.content}catch{notes='The local model could not be reached, so no written notes were added.'}}
    else notes='No local model was available, so no written notes were added.'}
  let curve='';if(want('Summary')&&rs.length>1){let sum=0;const points=[0,...rs.map(n=>sum+=n)],lo=Math.min(...points),span=Math.max(...points)-lo||1;curve='<svg viewBox="0 0 600 160" width="100%"><polyline fill="none" stroke="#1d4ed8" stroke-width="2" points="'+points.map((p,i)=>(i/(points.length-1)*600).toFixed(1)+','+(150-(p-lo)/span*140).toFixed(1)).join(' ')+'"/></svg>'}
  const part=(name,title,html)=>want(name)?'<h2>'+title+'</h2>'+html:'';
  report='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kaizoku trading report</title><style>body{font:14px/1.6 system-ui,sans-serif;max-width:900px;margin:auto;padding:24px;color:#141a27;background:#fff}table{border-collapse:collapse;width:100%;display:block;overflow-x:auto}td,th{border-bottom:1px solid #dde1ea;padding:6px 8px;text-align:left}.n{white-space:pre-wrap}</style></head><body><h1>Trading report</h1><p>'+x((from.value||'start')+' to '+(to.value||'today')+' · '+only.selectedOptions[0].text+' · made '+new Date().toLocaleDateString('en-GB'))+'</p>'+
    (spec.value.trim()?'<p><b>Focus:</b> '+x(spec.value.trim())+'</p>':'')+part('Summary','Summary',table(['Measure','Value'],summary)+curve)+part('Coach notes','Coach notes','<div class="n">'+x(notes)+'</div>')+
    part('Rules','Rules broken',table(['Rule','Broken','Net result of those trades'],ruleRows))+
    part('Breakdowns','Breakdowns',[['Side',t=>t.side],['Session',t=>t.session],['Pattern',t=>t.pattern],['Tag',t=>{try{return Object.values(JSON.parse(t.tags)).flat()}catch{return ''}}]].map(([n,k])=>'<h3>'+n+'</h3>'+table([n,'Trades','Win rate','Net'],group(list,k))).join(''))+
    part('Trades','Trades',table(['Date (UTC)','Side','R','Rules broken','Notes'],rows))+'<p><small>Rule checks use saved M5 candles and your current rule settings. Coach notes are AI-written and can be wrong. Not financial advice.</small></p></body></html>';
  frame.srcdoc=report;frame.style.display='block';status.textContent='Report ready'+(list.length>80?' (trade list and rules cover the latest 80).':'.');busy=false}
btn('Generate report',actions,()=>make().catch(e=>{busy=false;status.textContent=e.message}));
btn('Download HTML',actions,()=>{if(!report){status.textContent='Generate a report first.';return}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([report],{type:'text/html'}));a.download='kaizoku-report.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});
// asking for a report in the chat opens the builder with the request filled in
const send=ask.onkeydown;ask.onkeydown=e=>{const q=ask.value.trim();if(e.key==='Enter'&&/\breport\b/i.test(q)){const month=q.match(/20\d\d-\d\d/)?.[0];if(month){from.value=month+'-01';to.value=month+'-31'}if(/loss/i.test(q))only.value='loss';spec.value=q;ask.value='';show('page');tools.open=true;make().catch(err=>{busy=false;status.textContent=err.message})}else send(e)};
})();
