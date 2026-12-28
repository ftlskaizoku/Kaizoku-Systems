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
function line(values,color,h,id){
  const lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1;
  const y=v=>10+(hi-v)*(h-20)/span,x=i=>44+i*548/Math.max(1,values.length-1);
  const pts=values.map((v,i)=>x(i)+','+y(v)).join(' ');
  return `<svg viewBox="0 0 600 ${h}" role="img"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity=".03"/></linearGradient></defs>${[...new Set([hi,0,lo])].map(v=>`<line x1="44" x2="592" y1="${y(v)}" y2="${y(v)}" stroke="#27334a"/><text x="0" y="${y(v)+4}">${v.toFixed(1)}R</text>`).join('')}<polygon points="44,${y(0)} ${pts} 592,${y(0)}" fill="url(#${id})"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
}
function breakdown(closed,key){
  const groups={};
  closed.forEach(t=>(groups[key(t)||'Unknown']??=[]).push(t));
  const rows=Object.entries(groups).sort((a,b)=>sum(b[1])-sum(a[1])),max=Math.max(...rows.map(([,a])=>Math.abs(sum(a))))||1;
  return rows.map(([name,a])=>{const n=sum(a),win=100*a.filter(t=>t.r>0).length/a.length;return `<div class="row"><span>${esc(name)}</span><div class="track"><i style="width:${100*Math.abs(n)/max}%;background:${n>=0?G:R}"></i></div><small>${fmt(n,1)}R, ${win.toFixed(0)}% of ${a.length}</small></div>`}).join('');
}
analytics=function(){
  const closed=trades.filter(t=>t.result!==''&&Number.isFinite(Number(t.result))).map(t=>({...t,r:Number(t.result)}));
  const root=document.querySelector('#analytics');
  if(!closed.length){root.innerHTML='<article><h2>No results yet</h2><p class="mut">Record a trade with a net result in R in the trade journal to see your charts.</p></article><div id="reviewanalytics" hidden></div>';return}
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
  ${card('Equity curve, by trade',line(curve,'#e9bd68',220,'eqfill'),true)}
  ${card('Drawdown from peak',line(under,R,150,'ddfill'))}
  ${card(`Last ${recent.length} trades`,columns(recent.map(t=>({v:t.r,c:t.r>=0?G:R,title:esc(t.date.replace('T',' '))+' '+fmt(t.r)+'R'})),600,150))}
  ${card('Distribution of results',columns(bins.map(([label,test])=>{const n=closed.filter(t=>test(t.r)).length;return {v:n,label,title:n+' trades',c:label[0]==='<'||label[0]==='-'?R:label==='0'?'#93a0b8':G}})))}
  ${card('Session',breakdown(closed,t=>t.session))}
  ${card('Weekday',breakdown(closed,t=>['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date(t.date).getDay()]))}
  ${card('Direction',breakdown(closed,t=>t.side))}
  ${card('Setup',breakdown(closed,t=>t.setup))}
  ${card('Retest and rejection',breakdown(closed,t=>t.retest))}
  ${card('ZMB alignment',breakdown(closed,t=>t.zmb))}
  ${card('Strategy review','<div id="reviewanalytics"></div>')}
  </div>`;
  if(typeof renderReviewAnalytics==='function')renderReviewAnalytics(closed);
};
analytics();
})();
