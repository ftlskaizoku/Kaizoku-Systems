(()=>{
const host=$('goldchart'),tools=document.querySelector('.chart-tools');
document.head.insertAdjacentHTML('beforeend',`<style>.kz-wrap{display:flex;gap:6px;margin:10px 0;background:#0b111d}.kz-wrap #goldchart{flex:1;min-width:0;height:560px;position:relative}
.kz-wrap .chart-tools{display:flex;flex-direction:column;flex-wrap:nowrap;gap:2px;width:40px;margin:0;padding:3px;max-height:560px;overflow-y:auto;border:0}.kz-wrap .chart-tools>span{display:none}
.kz-wrap .chart-tools button{flex:none;width:34px;height:34px;min-height:0;padding:0;font-size:0;display:grid;place-items:center}
.kz-wrap .chart-tools button::before{content:'';width:19px;height:19px;background:currentColor;mask:var(--i) center/contain no-repeat}
.kz-nav{position:absolute;bottom:34px;left:50%;transform:translateX(-50%);z-index:5;display:flex;gap:2px}.kz-nav button{min-height:0;padding:3px 9px;font-size:12px;opacity:.75}
:fullscreen .kz-wrap #goldchart,:fullscreen .kz-wrap .chart-tools{height:82vh;max-height:82vh}</style>`);
const icons={Pointer:'M5 3l14 8-6 2-3 6z',Level:'M3 12h18',Vertical:'M12 3v18','Trend line':'M4 19L20 5',Rectangle:'M4 6h16v12H4z','Fib retracement':'M3 5h18M3 10h18M3 14h18M3 19h18','Long position':'M4 4h16v16H4zM4 14h16M12 11V7m-3 2l3-3 3 3','Short position':'M4 4h16v16H4zM4 10h16M12 13v4m-3-2l3 3 3-3','Clear drawings':'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13','Undo drawing':'M9 7L4 12l5 5M4 12h10a6 6 0 016 6','Journal this position':'M5 4h14v16H5zM9 9h6M9 13h6','Enter at market with its stop and target':'M7 4l12 8-12 8z','Pine scripts':'M4 18l5-7 4 4 7-9'};
const wrap=document.createElement('div');wrap.className='kz-wrap';tools.before(wrap);wrap.append(tools,host);const st=$('toolstatus');if(st&&tools.contains(st))wrap.after(st);
window.kzIcon=b=>{const d=icons[b.textContent]||'M3 12c4-8 14-8 18 0-4 8-14 8-18 0z';b.style.setProperty('--i',`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2'><path d='${d}'/></svg>`)}")`);b.title=b.textContent;b.onmouseenter=()=>{b.title=b.textContent}};
tools.querySelectorAll('button').forEach(kzIcon);
const time=chart.timeScale(),price=()=>chart.priceScale('right');
const free=()=>price().applyOptions({autoScale:false});
window.kzReset=()=>{price().applyOptions({autoScale:true});const n=candles.data().length;time.setVisibleLogicalRange({from:n-120,to:n+8})};
const span=(scale,shift)=>{const r=time.getVisibleLogicalRange();if(!r)return;const w=r.to-r.from,mid=(r.from+r.to)/2+shift*w,half=w*scale/2;setFollowReplay(false);time.setVisibleLogicalRange({from:mid-half,to:mid+half})};
const lift=k=>{const r=price().getVisibleRange?.();if(!r)return;free();const d=(r.to-r.from)*k;price().setVisibleRange({from:r.from+d,to:r.to+d})};
const moves={ArrowLeft:['◀',()=>span(1,-.15)],ArrowRight:['▶',()=>span(1,.15)],ArrowUp:['▲',()=>lift(.15)],ArrowDown:['▼',()=>lift(-.15)],'-':['−',()=>span(1.25,0)],'+':['+',()=>span(.8,0)],Home:['Reset',kzReset]};
const nav=document.createElement('div');nav.className='kz-nav';host.append(nav);
for(const [label,fn] of Object.values(moves)){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;nav.append(b)}
nav.onpointerdown=e=>e.stopPropagation();
host.addEventListener('pointerdown',e=>{if(!nav.contains(e.target))free()},true);
host.addEventListener('dblclick',kzReset);
host.tabIndex=0;host.addEventListener('keydown',e=>{if(moves[e.key]){e.preventDefault();moves[e.key][1]()}});
})();
