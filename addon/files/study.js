// Trade study, from the DR/IDR playbook. ZM levels are read from your labelled Level drawings (the formula is unknown).
const kzTime=(t,timeZone)=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t*1000)).map(x=>[x.type,x.value]));return {day:p.year+'-'+p.month+'-'+p.day,min:p.hour*60+ +p.minute}};
function kzStudy(trade,bars,levels=[],exitTime,initialRisk){
  const at=Date.parse(trade.date.slice(0,16)+'Z')/1000,now=kzTime(at,'America/New_York'),long=trade.side==='Long';
  const entry=Number(trade.entryPrice),savedRisk=Number(initialRisk),risk=savedRisk>0?savedRisk:Math.abs(entry-Number(trade.stopPrice)),tol=Math.max(.5,risk*.25);
  const day=bars.map(b=>({...b,ny:kzTime(b.time,'America/New_York')})).filter(b=>b.ny.day===now.day);
  const session=now.min>=630?'RDR':now.min>=240?'ODR':null,[from,to]=session==='RDR'?[570,630]:[180,240];
  const before=day.filter(b=>b.time<at),range=session?before.filter(b=>b.ny.min>=from&&b.ny.min<to):[];
  const out={session:session||'Outside ODR and RDR',facts:[],flags:{}},fact=(key,value,text)=>{out.flags[key]=value;out.facts.push((value===null?'?  ':value?'Yes  ':'No  ')+text)};
  const near=[];
  if(range.length===12&&range[0].ny.min===from&&range.at(-1).ny.min===to-5){
    const hi=Math.max(...range.map(b=>b.high)),lo=Math.min(...range.map(b=>b.low)),mid=(hi+lo)/2;
    // five-minute closes decide the break
    const five=new Map();for(const b of before)if(b.ny.min>=to)five.set(Math.floor(b.time/300),b.close);
    const broke=[...five.values()].find(c=>c>hi||c<lo);
    fact('break',broke===undefined?false:(broke>hi)===long,'First candle close outside the DR agrees with your direction');
    fact('side',long?entry<=mid:entry>=mid,'Entry on the correct side of 50% ('+mid.toFixed(2)+')');
    near.push(['DR high',hi],['DR low',lo],['DR 50%',mid],['IDR high',Math.max(...range.map(b=>Math.max(b.open,b.close)))],['IDR low',Math.min(...range.map(b=>Math.min(b.open,b.close)))]);
  }else{fact('break',null,'DR direction (first hour candles not saved)');fact('side',null,'Side of 50%')}
  const ten=now.min>=600&&before.find(b=>b.ny.min>=600&&b.ny.min<605);
  if(ten)near.push(['10 a.m. open',ten.open]);
  const utcDay=Math.floor(at/86400)*86400,asiaFrom=at-utcDay>=8*3600?utcDay:utcDay-86400;
  const asia=bars.filter(b=>b.time>=asiaFrom&&b.time<asiaFrom+8*3600);
  if(asia.length&&at>=asiaFrom+8*3600)near.push(['Asia high',Math.max(...asia.map(b=>b.high))],['Asia low',Math.min(...asia.map(b=>b.low))]);
  for(const l of levels)near.push([l.name,l.price]);
  const hit=near.filter(([,p])=>Math.abs(entry-p)<=tol).map(([n])=>n);
  const zm=hit.filter(n=>/^zm/i.test(n));
  fact('level',hit.length>0,'Entry at a level'+(hit.length?': '+hit.join(', '):''));
  fact('confluence',hit.length>1,'More than one confluence');
  fact('zm',levels.length?zm.length>0:null,'At a ZM line you marked');
  fact('zmAlone',levels.length?zm.length>0&&hit.length===zm.length:null,'ZM line traded alone (the videos say never)');
  fact('late',kzTime(at,'Europe/London').min>=1080,'After the 6 p.m. UK cut-off');
  if(exitTime){const held=bars.filter(b=>b.time>at&&b.time<=exitTime);
    if(held.length&&risk){const hi=Math.max(...held.map(b=>b.high)),lo=Math.min(...held.map(b=>b.low));
      out.best=Math.max(0,(long?hi-entry:entry-lo)/risk);out.worst=Math.max(0,(long?entry-lo:hi-entry)/risk)}}
  return out;
}
if(typeof window!=='undefined')(()=>{
const KEY='kaizoku-study';let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
const zmLines=()=>(window.kaizokuDrawings||[]).filter(d=>d.kind==='hline'&&/^zm[abt]/i.test(d.text||'')).map(d=>({name:d.text.toUpperCase(),price:d.p1}));
const capture=(at,end)=>{const groups=new Map();for(const b of minuteBars){if(b.time<at-86400||b.time>end)continue;const time=Math.floor(b.time/300)*300,old=groups.get(time);if(old){old.high=Math.max(old.high,b.high);old.low=Math.min(old.low,b.low);old.close=b.close;old.count++}else groups.set(time,{time,open:b.open,high:b.high,low:b.low,close:b.close,count:1})}return [...groups.values()].filter(g=>activeDataFrame!==1||g.count===5).map(({count,...b})=>b)};
const keep=(id,v)=>{saved[id]=v;const ids=Object.keys(saved);while(ids.length>100)delete saved[ids.shift()];try{localStorage.setItem(KEY,JSON.stringify(saved))}catch{$('replaystatus').textContent='Browser storage is full; trade candles were not saved.'}};
const base=finish;
finish=async(exit,time,reason)=>{const p=position;if(p)keep(p.id,{bars:capture(p.time,time),levels:zmLines(),exitTime:time,risk:p.risk});await base(exit,time,reason)};
const panel=document.createElement('div');panel.hidden=true;panel.style.cssText='position:fixed;inset:56px 8px 56px auto;width:min(440px,92vw);z-index:70;overflow:auto;background:#0b0d12;border:1px solid #262b36;border-radius:8px;padding:12px;font-size:13px;white-space:pre-wrap;color:#e6e9f0';
document.querySelector('.kz-ws').append(panel);
function show(){
  const rows=trades.map(t=>{let s=saved[t.id];
    if(!s){const at=Date.parse(t.date.slice(0,16)+'Z')/1000;if(minuteBars.length&&minuteBars[0].time<=at&&cursor>=at)s={bars:capture(at,at),levels:zmLines()}}
    return s?{t,s:kzStudy(t,s.bars,s.levels,s.exitTime,s.risk)}:null}).filter(Boolean);
  const close=document.createElement('button');close.textContent='Close';close.onclick=()=>{panel.hidden=true};
  const lines=['Trade study · '+rows.length+' of '+trades.length+' journal trades have candles','Uses saved candle data and your labelled ZM lines. Level tolerance is the larger of .50 or one quarter of initial risk. This is a review aid, not a verified strategy result. It does not detect rejection patterns, liquidity sweeps, supply/demand, FVGs or fib zones, and does not enforce the two-risk-per-session rule.'];
  const losses=rows.filter(r=>Number(r.t.result)<0),wins=rows.filter(r=>Number(r.t.result)>0);
  if(losses.length){lines.push('\nLosses against wins (share answering Yes)');
    for(const [k,label] of [['break','With the DR break'],['side','Correct side of 50%'],['confluence','More than one confluence'],['zm','At a ZM line'],['late','After cut-off']]){
      const share=list=>{const a=list.filter(r=>r.s.flags[k]!==null&&r.s.flags[k]!==undefined);return a.length?Math.round(a.filter(r=>r.s.flags[k]).length/a.length*100)+'% of '+a.length:'no data'};
      lines.push(label+': losses '+share(losses)+' · wins '+share(wins))}}
  for(const {t,s} of rows.slice(-20).reverse()){
    const same=rows.filter(r=>r.t.id!==t.id&&r.t.side===t.side&&['break','side','confluence'].every(k=>r.s.flags[k]===s.flags[k])&&r.s.session===s.session);
    const result=t.result==null||t.result===''?'open':Number.isFinite(Number(t.result))?Number(t.result).toFixed(2):t.result;
    lines.push('\n'+t.date.replace('T',' ')+' UTC · '+t.side+' · '+result+' R · '+s.session,...s.facts);
    if(s.best!==undefined)lines.push('Went '+s.best.toFixed(2)+' R for you and '+s.worst.toFixed(2)+' R against you (candle extremes)');
    lines.push(same.length?'Similar trades: '+same.length+', '+same.filter(r=>Number(r.t.result)>0).length+' won':'Similar trades: none yet')}
  panel.replaceChildren(close,document.createTextNode('\n'+lines.join('\n')));panel.hidden=false}
const b=document.createElement('button');b.type='button';b.textContent='Study trades';b.onclick=show;document.querySelector('.kz-bottom').append(b);
})();
