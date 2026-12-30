(()=>{
const dashboard=$('dashboard-summary'),details=$('analytics-details');
window.kzAllTrades=()=>trades;
const stats=list=>{
  const done=list.filter(t=>t.result!==''&&Number.isFinite(Number(t.result)));
  const net=done.reduce((s,t)=>s+Number(t.result),0),wins=done.filter(t=>Number(t.result)>0).length;
  return {count:done.length,net,rate:done.length?100*wins/done.length:0};
};
const fmt=n=>(n>0?'+':'')+n.toFixed(2)+' R';
const day=t=>['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date(t.date.slice(0,10)+'T12:00Z').getUTCDay()];
const groups=(list,key)=>{
  const m={};
  for(const t of list){const k=key(t);if(k&&k!=='Unknown'&&k!=='Unclear')(m[k]||=[]).push(t)}
  return Object.entries(m).map(([k,v])=>[k,stats(v)]).filter(([,s])=>s.count);
};
const summaryCard=(label,value,note)=>{
  const card=document.createElement('div');card.className='metric';
  const title=document.createElement('span');title.className='mut';title.textContent=label;
  const strong=document.createElement('strong');strong.textContent=value;
  const detail=document.createElement('span');detail.className='mut';detail.textContent=note;
  card.append(title,strong,detail);dashboard.append(card);
};
const card=(title,lines,empty)=>{
  const c=document.createElement('article'),h=document.createElement('h3');h.textContent=title;c.append(h);
  for(const line of (lines.length?lines:[empty])){const p=document.createElement('p');p.textContent=line;c.append(p)}
  details.append(c);
};
const statsText=s=>`${s.count} trade${s.count===1?'':'s'} · ${s.rate.toFixed(0)}% won · ${fmt(s.net)}`;
function dashboardSummary(){
  dashboard.replaceChildren();
  const done=stats(trades),open=trades.filter(t=>t.result===''||!Number.isFinite(Number(t.result))).length;
  summaryCard('Closed trades',String(done.count),'Saved journal outcomes');
  summaryCard('Net result',fmt(done.net),`${done.count} closed trade${done.count===1?'':'s'}`);
  summaryCard('Win rate',done.count?done.rate.toFixed(1)+'%':'—',done.count?`${done.count} closed trades`:'Record results in your journal');
  if(open){const p=document.createElement('p');p.className='dashboard-note mut';p.textContent=`${open} trade${open===1?'':'s'} still need a result. Full journal completeness details are in Analytics.`;dashboard.after(p)}
}
function analyticsDetails(){
  details.replaceChildren();
  const trades=window.kzFiltered?window.kzFiltered():window.kzAllTrades();
  const recent=[...trades].sort((a,b)=>b.date.localeCompare(a.date));
  const all=[['Side',t=>t.side],['Session',t=>t.session],['Weekday',day],['Pattern',t=>t.pattern]]
    .flatMap(([label,key])=>groups(trades,key).map(([k,s])=>({name:label+': '+k,s})))
    .filter(x=>x.s.count>=5).sort((a,b)=>b.s.net/b.s.count-a.s.net/a.s.count);
  const half=all.length===1?1:Math.min(3,Math.floor(all.length/2)),line=x=>`${x.name} · ${statsText(x.s)}`;
  card('Best conditions (at least 5 trades)',all.slice(0,half).map(line),'Not enough trades to compare yet.');
  card('Worst conditions (at least 5 trades)',half?all.slice(-half).reverse().map(line):[],'Not enough trades to compare yet.');
  card('Results by pattern',groups(trades,t=>t.pattern).map(([k,s])=>`${k} · ${statsText(s)}`),'Add a pattern to a journal trade to see this.');
  const tagged={};for(const t of trades){let g={};try{g=JSON.parse(t.tags)||{}}catch{}for(const [name,list] of Object.entries(g))for(const v of list)(tagged[name+': '+v]||=[]).push(t)}
  card('Results by tag',Object.entries(tagged).map(([k,v])=>[k,stats(v)]).filter(([,s])=>s.count).map(([k,s])=>k+' · '+statsText(s)),'Tag a trade in its journal to see this.');
  card('Recent trades',recent.slice(0,5).map(t=>`${t.date.replace('T',' ')} · ${t.side} · ${t.result===''?'open':Number(t.result).toFixed(2)+' R'}${t.pattern?' · '+t.pattern:''}`),'No trades yet.');
  const gaps=recent.map(t=>{
    const missing=[!t.pattern&&'pattern',(!t.setup||t.setup==='Unclear')&&'setup',(!t.confluence||t.confluence==='Unknown')&&'confluence',t.result===''&&'result'].filter(Boolean);
    return missing.length?t.date.replace('T',' ')+' · missing '+missing.join(', '):null;
  }).filter(Boolean);
  card(`Journal fields to complete (${gaps.length})`,gaps.slice(0,8),'Nothing missing.');
}
function home(){dashboardSummary();analyticsDetails()}
document.querySelector('#dashboard')?.addEventListener('click',e=>{
  const button=e.target.closest('[data-open-tab]');
  if(button)document.querySelector(`[data-tab="${button.dataset.openTab}"]`)?.click();
});
const base=render;render=(...args)=>{base(...args);home()};
home();
})();
