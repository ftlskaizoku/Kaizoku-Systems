(()=>{
const G='#48cfae',R='#f27a93';
const sum=a=>a.reduce((s,t)=>s+t.r,0);
const fmt=(v,d=2)=>(v>0?'+':'')+v.toFixed(d);
const card=(title,body,wide)=>`<article class="${wide?'wide':''}"><h3>${title}</h3>${body}</article>`;
// Columns around a zero line: used for trade-by-trade and distribution charts
function columns(items,w=600,h=170){
  const max=Math.max(0,...items.map(i=>i.v)),min=Math.min(0,...items.map(i=>i.v)),span=max-min||1,H=h-30,zero=8+H*max/span,step=w/items.length,bw=Math.min(44,step*.7);
  return `<svg viewBox="0 0 ${w} ${h}" role="img"><line x1="0" x2="${w}" y1="${zero}" y2="${zero}" stroke="#33415c"/>${items.map((i,n)=>{const size=Math.abs(i.v)*H/span,x=n*step+(step-bw)/2;return `<rect x="${x}" y="${i.v>=0?zero-size:zero}" width="${bw}" height="${size}" rx="2" fill="${i.c}"><title>${i.title}</title></rect>${i.label?`<text x="${x+bw/2}" y="${h-4}" text-anchor="middle">${i.label}</text>`:''}`}).join('')}</svg>`;
}
function line(values,color,h,id,w=600){
  const lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1;
  const y=v=>10+(hi-v)*(h-20)/span,x=i=>44+i*(w-52)/Math.max(1,values.length-1);
  const pts=values.map((v,i)=>x(i)+','+y(v)).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" role="img"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity=".03"/></linearGradient></defs>${[...new Set([hi,0,lo])].map(v=>`<line x1="44" x2="${w-8}" y1="${y(v)}" y2="${y(v)}" stroke="#27334a"/><text x="0" y="${y(v)+4}">${v.toFixed(1)}R</text>`).join('')}<polygon points="44,${y(0)} ${pts} ${w-8},${y(0)}" fill="url(#${id})"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
}
function breakdown(closed,key){
  const groups={};
  closed.forEach(t=>(groups[key(t)||'Unknown']??=[]).push(t));
  const rows=Object.entries(groups).sort((a,b)=>sum(b[1])-sum(a[1])),max=Math.max(...rows.map(([,a])=>Math.abs(sum(a))))||1;
  return rows.map(([name,a])=>{const n=sum(a),win=100*a.filter(t=>t.r>0).length/a.length;return `<details><summary class="row" style="cursor:pointer" title="Show these trades"><span>${esc(name)}</span><div class="track"><i style="width:${100*Math.abs(n)/max}%;background:${n>=0?G:R}"></i></div><small>${fmt(n,1)}R, ${win.toFixed(0)}% of ${a.length}</small></summary>${a.map(t=>`<div class="mut">${esc(String(t.date).replace('T',' '))} · ${esc(t.side)} · ${fmt(t.r)}R${t.notes?' · '+esc(t.notes.slice(0,60)):''}</div>`).join('')}</details>`}).join('');
}
function tradeUTC(t){const s=String(t.date||'');return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(s)?s:s+'Z')}
function hourGroup(t){const h=tradeUTC(t).getUTCHours();return `${String(Math.floor(h/4)*4).padStart(2,'0')}:00–${String(Math.floor(h/4)*4+3).padStart(2,'0')}:59 UTC`}
const nyFormat=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'long',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function nyPartsForTrade(t){return Object.fromEntries(nyFormat.formatToParts(tradeUTC(t)).map(p=>[p.type,p.value]))}
function halfHourNY(t){const p=nyPartsForTrade(t),h=Number(p.hour),m=Number(p.minute);return `${String(h).padStart(2,'0')}:${m<30?'00':'30'} NY`}
function observations(closed){
  const candidates=[];
  for(const [label,key] of [['Confluence','confluence'],['10:00 NY open','open10'],['Weekday',t=>['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][tradeUTC(t).getUTCDay()]],['Entry time (UTC)',hourGroup]]){
    const groups={};closed.forEach(t=>{const name=typeof key==='function'?key(t):t[key];if(name&&name!=='Unknown') (groups[name]??=[]).push(t)});
    for(const [name,rows] of Object.entries(groups))if(rows.length>=3)candidates.push({label,name,rows,avg:sum(rows)/rows.length,win:rows.filter(t=>t.r>0).length/rows.length});
  }
  if(!candidates.length)return '<p class="mut">Log at least three closed trades in a confluence, time window or weekday group to surface a pattern. This review runs locally from your journal and does not call a paid AI service.</p>';
  candidates.sort((a,b)=>b.avg-a.avg);const best=candidates[0],worst=candidates.at(-1);
  return `<p><b>Best observed group:</b> ${esc(best.label)} · ${esc(best.name)} — ${fmt(best.avg)}R expectancy, ${(best.win*100).toFixed(0)}% wins across ${best.rows.length} trades.</p><p><b>Weakest observed group:</b> ${esc(worst.label)} · ${esc(worst.name)} — ${fmt(worst.avg)}R expectancy across ${worst.rows.length} trades.</p><p class="mut">Descriptive journal statistics only; small samples can mislead. Check the actual charts before changing a rule.</p>`;
}
const dimensions=[
  ['Session',t=>t.session],['Weekday',t=>nyPartsForTrade(t).weekday],['Entry time (NY)',halfHourNY],
  ['Direction',t=>t.side],['Setup',t=>t.setup],['Retest',t=>t.retest],['ZMB',t=>t.zmb],
  ['Confluence',t=>t.confluence],['10:00 open',t=>t.open10],['Structure',t=>t.structure],['Zone',t=>t.zone]
];
function edges(closed){
  const found=[];
  dimensions.forEach(([label,key])=>{
    const groups={};closed.forEach(t=>{const k=key(t);if(k&&k!=='Unknown')(groups[k]??=[]).push(t)});
    Object.entries(groups).forEach(([name,rows])=>{if(rows.length>=5)found.push({label,name,avg:sum(rows)/rows.length,n:rows.length})});
  });
  found.sort((a,b)=>b.avg-a.avg);
  const rows=(title,items)=>`<h4>${title}</h4>`+(items.map(x=>`<p>${esc(x.label)} · ${esc(x.name)} <span class="mut">${fmt(x.avg)}R per trade · ${x.n} trades</span></p>`).join('')||'<p class="mut">Needs at least 5 trades in a group.</p>');
  return rows('Strengths',found.filter(x=>x.avg>0).slice(0,4))+rows('Weaknesses',found.filter(x=>x.avg<0).slice(-4).reverse());
}
function lossReview(losses){
  return losses.slice(-10).reverse().map(t=>{
    const flags=[t.retest==='Failed'&&'retest not confirmed',t.zmb==='Not aligned'&&'ZMB not aligned',t.structure==='No'&&'structure disagreed',t.zone==='No'&&'no relevant zone',t.dr==='None'&&'no DR break'].filter(Boolean);
    const missing=[t.retest,t.zmb,t.structure,t.zone,t.dr].filter(v=>!v||v==='Unknown').length;
    const date=tradeUTC(t).toLocaleString('en-US',{timeZone:'America/New_York',dateStyle:'medium',timeStyle:'short'});
    return `<p>${esc(date)} NY <span class="mut">${flags.length?esc(flags.join(', ')):missing?missing+' checklist fields not filled in':'no recorded checklist rule break'}</span></p>`;
  }).join('')||'<p class="mut">No losing trades recorded.</p>';
}
const coachChecks=[
  ['asia','Asia range break',v=>v!=='None'],
  ['dr','DR / IDR break',v=>v!=='None'],
  ['retest','Retest confirmed',v=>v==='Confirmed'],
  ['structure','Structure agrees',v=>v==='Yes'],
  ['zone','Pullback to a zone',v=>v==='Yes'],
  ['zmb','ZMB alignment',v=>v==='Aligned'||v==='Not used']
];
const known=v=>!!v&&!['Unknown','Unclear','Unreviewed','N/A'].includes(String(v).trim());
function tradeFlags(t){
  return coachChecks.filter(([key,,passes])=>{
    const value=t[key];return known(value)&&!passes(value);
  }).map(([,label])=>label);
}
function coachReview(closed,focus,id){
  const wins=closed.filter(t=>t.r>0),losses=closed.filter(t=>t.r<0);
  if(focus==='trade'){
    const t=closed.find(x=>String(x.id)===id);
    if(!t)return '<p class="mut">Choose a closed journal trade to review.</p>';
    const gaps=coachChecks.filter(([key])=>!known(t[key])).map(([,label])=>label);
    const flags=tradeFlags(t);
    const passed=coachChecks.filter(([key,,passes])=>known(t[key])&&passes(t[key])).map(([,label])=>label);
    const date=tradeUTC(t).toLocaleString('en-US',{timeZone:'America/New_York',dateStyle:'medium',timeStyle:'short'});
    return `<p><strong>${esc(date)} NY · ${esc(t.side||'Direction unknown')} · ${fmt(t.r)}R</strong></p><p><b>Recorded strengths:</b> ${passed.length?esc(passed.join(' · ')):'No checklist strengths recorded.'}</p><p><b>Possible mismatches:</b> ${flags.length?esc(flags.join(' · ')):'No mismatch is recorded in the checklist.'}</p><p><b>Missing evidence:</b> ${gaps.length?esc(gaps.join(' · ')):'The strategy checklist is filled in.'}</p><p class="mut">This review reads only the fields you recorded. It cannot verify chart structure, rejection candles or your ZM calculations.</p>`;
  }
  if(focus==='losses'){
    if(!losses.length)return '<p class="mut">There are no losing closed trades in the journal yet.</p>';
    const flags=coachChecks.map(([key,label,passes])=>{
      const has=losses.filter(t=>known(t[key]));
      const failed=has.filter(t=>!passes(t[key])).length;
      const winHas=wins.filter(t=>known(t[key]));
      const winFailed=winHas.filter(t=>!passes(t[key])).length;
      return {label,failed,total:has.length,winFailed,winTotal:winHas.length};
    }).filter(x=>x.failed>0).sort((a,b)=>b.failed/a.total-a.failed/b.total);
    return `<p><strong>${losses.length} losing trades</strong> · ${wins.length} winning trades in this review.</p>${flags.length?flags.slice(0,4).map(x=>`<p><b>${esc(x.label)}:</b> recorded on ${x.failed}/${x.total} losses and ${x.winFailed}/${x.winTotal} wins.</p>`).join(''):'<p>No checklist mismatches are recorded on the losing trades.</p>'}<p class="mut">These are associations in your journal, not proof that a checklist item caused a loss. Trades with unknown fields are excluded from each comparison.</p>`;
  }
  if(focus==='edges'){
    const groups=[];
    for(const [label,key] of [['Confluence','confluence'],['Pattern','pattern'],['Session','session'],['ZMB','zmb'],['Retest','retest']]){
      const map=new Map();for(const t of closed){const name=String(t[key]||'').trim();if(name&&name!=='Unknown')(map.get(name)||map.set(name,[]).get(name)).push(t)}
      for(const [name,rows] of map)if(rows.length>=3)groups.push({label,name,rows,avg:sum(rows)/rows.length});
    }
    groups.sort((a,b)=>b.avg-a.avg);
    if(!groups.length)return '<p class="mut">Record at least 3 closed trades in the same pattern, session, confluence, ZMB or retest group to compare results.</p>';
    const best=groups[0],worst=groups.at(-1);
    return `<p><strong>Highest average recorded group:</strong> ${esc(best.label)} · ${esc(best.name)} — ${fmt(best.avg)}R across ${best.rows.length} trades.</p><p><strong>Lowest average recorded group:</strong> ${esc(worst.label)} · ${esc(worst.name)} — ${fmt(worst.avg)}R across ${worst.rows.length} trades.</p><p class="mut">Groups need at least 3 trades. Treat these as leads to inspect, not reliable forecasts.</p>`;
  }
  const lines=coachChecks.map(([key,label,passes])=>{
    const rows=closed.filter(t=>known(t[key]));
    const good=rows.filter(t=>passes(t[key])).length;
    return `<p><b>${esc(label)}:</b> ${good}/${rows.length} recorded trades match this check${rows.length<closed.length?` · ${closed.length-rows.length} missing or unclear`:''}.</p>`;
  });
  const missing=closed.filter(t=>coachChecks.some(([key])=>!known(t[key]))).length;
  if(!closed.length)return '<p class="mut">Close and record a trade result in R before reviewing strategy adherence.</p>';
  return `<p><strong>${closed.length} closed trades reviewed</strong> · ${wins.length} wins · ${losses.length} losses · ${fmt(sum(closed)/closed.length)}R average.</p>${lines.join('')}<p><b>Journal coverage:</b> ${closed.length-missing}/${closed.length} trades have every strategy check recorded.</p><p class="mut">The coach applies transparent checklist rules to journal fields; it does not predict price or inspect unseen candles.</p>`;
}
function coachCard(closed){
  const choices=closed.slice().reverse().map(t=>`<option value="${esc(String(t.id))}">${esc(String(t.date||'Undated').replace('T',' '))} · ${esc(t.side||'?')} · ${fmt(t.r)}R${t.pattern?' · '+esc(t.pattern):''}</option>`).join('');
  return `<article class="wide local-coach"><div class="eyebrow">Private · runs in this browser</div><h3>Kaizoku Trade Coach</h3><p class="mut">A free, strategy-aware review of your saved journal data. No API key, external AI service or chart prediction.</p><div class="fields"><label>Review focus<select id="localcoach-focus"><option value="adherence">Strategy adherence</option><option value="losses">Repeated loss mismatches</option><option value="edges">Patterns with better and worse results</option><option value="trade">One closed trade</option></select></label><label>Closed trade<select id="localcoach-trade" disabled><option value="">Choose trade</option>${choices}</select></label></div><div class="actions"><button id="localcoach-run" class="primary" type="button">Generate review</button></div><div id="localcoach-output" class="trade" aria-live="polite">Choose a focus and generate a review from ${closed.length} closed trades.</div></article>`;
}
// Filters apply to every chart and table on this page
const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const tagList=t=>{try{return Object.values(JSON.parse(t.tags)||{}).flat()}catch{return []}};
const filterFields=[
  ['backtest','Backtest session',t=>t.backtest||'none'],['side','Direction',t=>t.side],['session','Market session',t=>t.session],
  ['weekday','Weekday',t=>nyPartsForTrade(t).weekday],['hour','Entry hour (NY)',t=>String(nyPartsForTrade(t).hour).padStart(2,'0')+':00'],
  ['outcome','Outcome',t=>Number(t.result)>0?'Win':Number(t.result)<0?'Loss':'Breakeven'],['exitReason','Exit',t=>t.exitReason],
  ['setup','Setup',t=>t.setup],['pattern','Pattern',t=>t.pattern],['confluence','Confluence',t=>t.confluence],['zmb','ZMB',t=>t.zmb],['tag','Tag',tagList]
];
const chosen={backtest:localStorage.getItem('kaizoku-backtest')||''};
const matches=t=>filterFields.every(([key,,get])=>!chosen[key]||[].concat(get(t)).includes(chosen[key]))&&
  (!chosen.from||t.date.slice(0,10)>=chosen.from)&&(!chosen.to||t.date.slice(0,10)<=chosen.to);
window.kzFiltered=()=>trades.filter(matches);
const bar=document.createElement('article');bar.className='kz-filters';
document.querySelector('#analytics-content').before(bar);
document.head.insertAdjacentHTML('beforeend','<style>.kz-filters{display:flex;flex-wrap:wrap;gap:10px;align-items:end}.kz-filters label{margin:0;font-size:12px;min-width:130px;flex:1}.kz-filters button{margin:0}.kz-heat{border-collapse:collapse;width:100%;font-size:11px}.kz-heat td,.kz-heat th{padding:5px;text-align:center;border:1px solid #27334a}</style>');
const sessionName=id=>id==='none'?'No session':(window.kzSessions||[]).find(s=>s.id===id)?.data.name||'Deleted session';
function filterBar(){
  bar.replaceChildren();
  const add=(label,node)=>{const w=document.createElement('label');w.append(label,node);bar.append(w)};
  for(const [key,label,get] of filterFields){
    const values=[...new Set(trades.flatMap(t=>[].concat(get(t))).filter(Boolean))];
    if(chosen[key]&&!values.includes(chosen[key]))values.push(chosen[key]);
    const select=document.createElement('select');select.add(new Option('All',''));
    for(const v of values.sort())select.add(new Option(key==='backtest'?sessionName(v):v,v));
    select.value=chosen[key]||'';select.onchange=()=>{chosen[key]=select.value;render()};add(label,select);
  }
  for(const [key,label] of [['from','From date'],['to','To date']]){const i=document.createElement('input');i.type='date';i.value=chosen[key]||'';i.onchange=()=>{chosen[key]=i.value;render()};add(label,i)}
  const clear=document.createElement('button');clear.type='button';clear.textContent='Clear filters';clear.onclick=()=>{for(const k in chosen)delete chosen[k];render()};bar.append(clear);
}
const shade=(v,max)=>v===undefined?'transparent':`rgba(${v>=0?'72,207,174':'242,122,147'},${.15+.6*Math.abs(v)/(max||1)})`;
function heat(closed){
  const cell={};for(const t of closed){const p=nyPartsForTrade(t),k=p.weekday+'|'+Number(p.hour);(cell[k]||=[]).push(t)}
  const keys=Object.keys(cell),hours=[...new Set(keys.map(k=>Number(k.split('|')[1])))].sort((a,b)=>a-b),days=DAYS.filter(d=>keys.some(k=>k.startsWith(d+'|')));
  const max=Math.max(...keys.map(k=>Math.abs(sum(cell[k]))));
  return `<div style="overflow:auto"><table class="kz-heat"><tr><th>NY hour</th>${hours.map(h=>`<th>${String(h).padStart(2,'0')}</th>`).join('')}</tr>${days.map(d=>`<tr><th>${d.slice(0,3)}</th>${hours.map(h=>{const a=cell[d+'|'+h],v=a&&sum(a);return `<td style="background:${shade(v,max)}" title="${a?a.length+' trades':''}">${a?fmt(v,1):''}</td>`}).join('')}</tr>`).join('')}</table></div>`;
}
function calendar(closed){
  const days={};for(const t of closed)(days[t.date.slice(0,10)]||=[]).push(t);
  const months=[...new Set(Object.keys(days).map(d=>d.slice(0,7)))].sort().slice(-3),max=Math.max(...Object.values(days).map(a=>Math.abs(sum(a))));
  return months.map(month=>{const [y,m]=month.split('-').map(Number),first=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7,count=new Date(Date.UTC(y,m,0)).getUTCDate();
    const cells=[...Array(first).fill('<td></td>'),...Array.from({length:count},(_,i)=>{const a=days[month+'-'+String(i+1).padStart(2,'0')],v=a&&sum(a);return `<td style="background:${shade(v,max)}">${i+1}${a?`<br><b>${fmt(v,1)}R</b>`:''}</td>`})];
    return `<h4>${month}</h4><table class="kz-heat"><tr>${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<th>${d}</th>`).join('')}</tr>${Array.from({length:Math.ceil(cells.length/7)},(_,w)=>`<tr>${cells.slice(w*7,w*7+7).join('')}</tr>`).join('')}</table>`}).join('');
}
function heldFor(closed){
  const mins=closed.map(t=>(Date.parse((t.exitDate||'')+'Z')-tradeUTC(t))/60000).filter(m=>m>=0);
  if(!mins.length)return '—';const a=mins.reduce((s,m)=>s+m,0)/mins.length;return a<60?Math.round(a)+' min':(a/60).toFixed(1)+' h';
}
function money(closed){
  const rows=closed.filter(t=>t.pnl!==undefined&&t.pnl!=='');if(!rows.length)return '—';
  const v=rows.reduce((s,t)=>s+Number(t.pnl),0);return (v<0?'-$':'+$')+Math.abs(v).toLocaleString('en-US',{maximumFractionDigits:0});
}
analytics=function(){
  filterBar();
  const closed=trades.filter(t=>matches(t)&&t.result!==''&&Number.isFinite(Number(t.result))).map(t=>({...t,r:Number(t.result)})).sort((a,b)=>a.date.localeCompare(b.date));
  const root=document.querySelector('#analytics-content');
  if(!closed.length){root.innerHTML='<article><h2>No trades to show</h2><p class="mut">Take a trade in replay, or clear the filters above.</p></article><div id="reviewanalytics" hidden></div>';return}
  const wins=closed.filter(t=>t.r>0),losses=closed.filter(t=>t.r<0),net=sum(closed),lost=-sum(losses);
  let eq=0,peak=0,w=0,l=0,maxW=0,maxL=0;const curve=[0],under=[0];
  closed.forEach(t=>{eq+=t.r;peak=Math.max(peak,eq);curve.push(eq);under.push(eq-peak);w=t.r>0?w+1:0;l=t.r<0?l+1:0;maxW=Math.max(maxW,w);maxL=Math.max(maxL,l)});
  const avg=a=>a.length?sum(a)/a.length:0;
  const kpi=(k,v)=>`<div class="kpi"><span>${k}</span><strong>${v}</strong></div>`;
  const bins=[['<-1',r=>r<-1],['-1 to 0',r=>r>=-1&&r<0],['0',r=>r===0],['0 to 1',r=>r>0&&r<=1],['1 to 2',r=>r>1&&r<=2],['2 to 3',r=>r>2&&r<=3],['>3',r=>r>3]];
  const recent=closed.slice(-60);
  root.innerHTML=`<div class="an">
  <div class="wide kpis"><div class="kpi hero"><span>Net result</span><strong class="${net>=0?'positive':'negative'}">${fmt(net)}R</strong><span>${closed.length} closed trades</span></div>
  ${kpi('Win rate',(100*wins.length/closed.length).toFixed(1)+'%')}${kpi('Expectancy',fmt(net/closed.length)+'R')}${kpi('Profit factor',lost?(sum(wins)/lost).toFixed(2):'—')}
  ${kpi('Average win / loss',fmt(avg(wins),1)+' / '+avg(losses).toFixed(1)+'R')}${kpi('Max drawdown',Math.abs(Math.min(...under)).toFixed(2)+'R')}${kpi('Longest streak',maxW+' wins / '+maxL+' losses')}</div>
  <div class="wide kpis">${kpi('Net money',money(closed))}${kpi('Average time in trade',heldFor(closed))}</div>
  ${card('Calendar (last 3 months with trades)',calendar(closed))}
  ${card('Weekday and hour',heat(closed))}
  ${card('Exit reason',breakdown(closed,t=>t.exitReason))}
  ${card('Pattern',breakdown(closed,t=>t.pattern))}
  ${card('Backtest session',breakdown(closed,t=>sessionName(t.backtest||'none')),true)}
  ${card('Equity curve, by trade',line(curve,'#e9bd68',220,'eqfill',1200),true)}
  ${card('Drawdown from peak',line(under,R,150,'ddfill'))}
  ${card(`Last ${recent.length} trades`,columns(recent.map(t=>({v:t.r,c:t.r>=0?G:R,title:esc(t.date.replace('T',' '))+' '+fmt(t.r)+'R'})),600,150))}
  ${card('Distribution of results',columns(bins.map(([label,test])=>{const n=closed.filter(t=>test(t.r)).length;return {v:n,label,title:n+' trades',c:label[0]==='<'||label[0]==='-'?R:label==='0'?'#93a0b8':G}})))}
  ${card('Session',breakdown(closed,t=>t.session))}
  ${card('Weekday (NY)',breakdown(closed,t=>nyPartsForTrade(t).weekday))}
  ${card('Month',breakdown(closed,t=>tradeUTC(t).toISOString().slice(0,7)))}
  ${card('Entry time (UTC)',breakdown(closed,hourGroup))}
  ${card('Direction',breakdown(closed,t=>t.side))}
  ${card('Setup',breakdown(closed,t=>t.setup))}
  ${card('Retest and rejection',breakdown(closed,t=>t.retest))}
  ${card('ZMB alignment',breakdown(closed,t=>t.zmb))}
  ${card('Confluence',breakdown(closed,t=>t.confluence))}
  ${card('10:00 NY candle open',breakdown(closed,t=>t.open10))}
  ${card('Local pattern assistant',observations(closed),true)}
  ${coachCard(closed)}
  ${card('What works and what costs you',edges(closed))}
  ${card('Losing trades, checked against your rules',lossReview(losses))}
  ${card('Entry time (New York, 30-minute groups)',breakdown(closed,halfHourNY))}
  ${card('Strategy review','<div id="reviewanalytics"></div>')}
  </div>`;
  const runCoach=root.querySelector('#localcoach-run');
  const focusSelect=root.querySelector('#localcoach-focus');
  const tradeSelect=root.querySelector('#localcoach-trade');
  focusSelect?.addEventListener('change',()=>{if(tradeSelect)tradeSelect.disabled=focusSelect.value!=='trade'});
  runCoach?.addEventListener('click',()=>{
    const focus=root.querySelector('#localcoach-focus')?.value||'adherence';
    const id=root.querySelector('#localcoach-trade')?.value||'';
    const output=root.querySelector('#localcoach-output');
    if(output)output.innerHTML=coachReview(closed,focus,id);
  });
  if(typeof renderReviewAnalytics==='function')renderReviewAnalytics(closed);
};
analytics();
})();
