(()=>{
const box=document.createElement('div');box.style.cssText='display:grid;gap:12px;margin-bottom:20px';$('analytics').prepend(box);
const el=(tag,text,parent=box)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;parent.append(n);return n};
const card=(title,lines,empty)=>{const c=el('article');c.style.cssText='border:1px solid var(--line);border-radius:10px;padding:12px';el('h3',title,c);(lines.length?lines:[empty]).forEach(l=>el('p',l,c))};
const stats=list=>{const done=list.filter(t=>t.result!==''&&Number.isFinite(Number(t.result))),net=done.reduce((s,t)=>s+Number(t.result),0),won=done.filter(t=>Number(t.result)>0).length;
  return {n:done.length,net,rate:done.length?Math.round(won/done.length*100):0}};
const text=s=>`${s.n} trade${s.n===1?'':'s'} · ${s.rate}% won · ${s.net>=0?'+':''}${s.net.toFixed(2)} R`;
const groups=(list,key)=>{const m={};for(const t of list){const k=key(t);if(k&&k!=='Unknown'&&k!=='Unclear')(m[k]||=[]).push(t)}return Object.entries(m).map(([k,v])=>[k,stats(v)]).filter(([,s])=>s.n)};
const day=t=>['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date(t.date.slice(0,10)+'T12:00Z').getUTCDay()];
function home(){
  box.replaceChildren();el('h2','Home');
  const month=new Date().toISOString().slice(0,7),recent=[...trades].sort((a,b)=>b.date.localeCompare(a.date));
  card('This month (by trade date)',trades.some(t=>t.date.startsWith(month))?[text(stats(trades.filter(t=>t.date.startsWith(month))))]:[],'No trades dated this month.');
  const all=[['Side',t=>t.side],['Session',t=>t.session],['Weekday',day],['Pattern',t=>t.pattern]].flatMap(([label,key])=>groups(trades,key).map(([k,s])=>({name:label+': '+k,s}))).filter(x=>x.s.n>=5).sort((a,b)=>b.s.net/b.s.n-a.s.net/a.s.n);
  const line=x=>x.name+' · '+text(x.s),half=all.length===1?1:Math.min(3,Math.floor(all.length/2));
  card('Best conditions (at least 5 trades)',all.slice(0,half).map(line),'Not enough trades to compare yet.');
  card('Worst conditions (at least 5 trades)',half?all.slice(-half).reverse().map(line):[],'Not enough trades to compare yet.');
  card('Results by pattern',groups(trades,t=>t.pattern).map(([k,s])=>k+' · '+text(s)),'Add a pattern to a journal trade to see this.');
  card('Recent trades',recent.slice(0,5).map(t=>`${t.date.replace('T',' ')} · ${t.side} · ${t.result===''?'open':t.result+' R'}${t.pattern?' · '+t.pattern:''}`),'No trades yet.');
  const gaps=recent.map(t=>{const m=[!t.pattern&&'pattern',(!t.setup||t.setup==='Unclear')&&'setup',(!t.confluence||t.confluence==='Unknown')&&'confluence',t.result===''&&'result'].filter(Boolean);return m.length?t.date.replace('T',' ')+' · missing '+m.join(', '):null}).filter(Boolean);
  card(`To fill in (${gaps.length})`,gaps.slice(0,8),'Nothing missing.');
}
const base=render;render=(...a)=>{base(...a);home()};home();
})();
