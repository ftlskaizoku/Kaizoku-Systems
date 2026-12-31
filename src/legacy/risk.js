// Optional risk limit per trading window, e.g. two risks per New York session
(()=>{
const KEY='kaizoku-risk',SLACK=0.05;
const defaults={on:false,max:2,from:'09:30',to:'16:00',zone:'America/New_York',mode:'taken'};
const settings=()=>{try{return {...defaults,...JSON.parse(localStorage.getItem(KEY))}}catch{return {...defaults}}};
const account=()=>{try{return {start:100000,risk:1,...JSON.parse(localStorage.getItem('kaizoku-account'))}}catch{return {start:100000,risk:1}}};
const zones={'America/New_York':'New York','Europe/London':'London','UTC':'UTC'};
const formats={};
function parts(time,zone){
  formats[zone]??=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const p=Object.fromEntries(formats[zone].formatToParts(new Date(time*1000)).map(x=>[x.type,x.value]));
  return {day:`${p.year}-${p.month}-${p.day}`,minute:Number(p.hour)*60+Number(p.minute)};
}
const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
// Which trading window a time belongs to (null = outside). Windows may cross midnight.
function windowOf(time,s){
  const {day,minute}=parts(time,s.zone),from=minutes(s.from),to=minutes(s.to);
  if(from===to)return day;
  if(from<to)return minute>=from&&minute<to?day:null;
  if(minute>=from)return day;
  if(minute<to){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10)}
  return null;
}
// One risk = the account's risk % of its starting balance. Lot rounding does not count as extra risk.
function unitsFor(lots,distance){
  const a=account(),one=a.start*a.risk/100;
  if(!(lots>0)||!(distance>0)||!(one>0)||lots===Number((one/(distance*100)).toFixed(2)))return 1;
  return Math.round(lots*distance*100/one*100)/100;
}
function used(time,s){
  const key=windowOf(time,s);if(key===null)return null;
  const open=localStorage.getItem('kaizoku-backtest')||'';
  let taken=0,lost=0,count=0;
  for(const t of trades){
    if((t.backtest||'')!==open)continue;
    const at=Date.parse(String(t.date).slice(0,16)+'Z')/1000;
    if(!Number.isFinite(at)||windowOf(at,s)!==key)continue;
    const units=Number(t.riskUnits)||1,r=Number(t.result)||0;
    count++;taken+=units;if(r<0)lost+=-r*units;
  }
  return {taken,lost,count};
}
const show=n=>String(Math.round(n*100)/100);
// Returns why a new trade is not allowed, or '' when it is
function block(lots,distance,time){
  const s=settings();if(!s.on)return '';
  const u=used(time,s);if(!u)return '';
  const next=unitsFor(lots,distance);
  if(s.mode==='losses')return u.lost>=s.max-SLACK?`Risk limit reached: ${show(u.lost)} of ${s.max} risk(s) already lost in this session.`:'';
  const spent=s.mode==='both'?u.lost:u.taken;
  if(spent+next<=s.max+SLACK)return '';
  return `Risk limit: ${show(spent)} of ${s.max} risk(s) ${s.mode==='both'?'lost':'used'} in this session, and this order adds ${show(next)}.`;
}
window.kzRiskBlock=block;
window.kzRiskUnits=unitsFor;
function refuse(message){pause();simMessage(message);$('replaystatus').textContent=message}
window.kzRiskRefuse=refuse;
const baseEnter=enter;
enter=side=>{
  const lots=window.kzNextLots;window.kzNextLots=undefined;
  if(position||cursor===null)return baseEnter(side);
  const bid=minuteBars.at(-1).close,entry=bid+(side==='Long'?spread():0),distance=Math.abs(entry-Number($('simstop').value));
  const why=block(lots,distance,cursor);
  if(why)return refuse(why);
  baseEnter(side);
  if(position)position.riskUnits=unitsFor(lots,distance);
};
// Settings card on the Backtest sessions page
const root=$('backtests');
const el=(tag,cls,parent,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;parent?.append(n);return n};
const card=el('article','',null);card.id='risklimit';root.insertBefore(card,root.lastElementChild);
el('h2','',card,'Risk limit per session');
el('p','mut',card,'Refuses new trades once the limit is reached. Counts the trades of the open backtest session. Times outside the window are not limited.');
const on=el('input','',null);on.type='checkbox';on.style.cssText='width:auto;margin-right:8px';el('label','',card,'Turn the limit on').prepend(on);
const fields=el('div','fields',card);
const input=(label,type)=>{const i=el('input','',el('label','',fields,label));i.type=type;return i};
const pick=(label,options)=>{const i=el('select','',el('label','',fields,label));for(const [v,t] of options)i.add(new Option(t,v));return i};
const max=input('Risks allowed','number');max.min='0.5';max.step='0.5';
const mode=pick('What counts',[['taken','Every trade taken'],['losses','Losses only'],['both','Losses plus the new order']]);
const from=input('Window start','time'),to=input('Window end','time');
const zone=pick('Time zone',Object.entries(zones));
const note=el('p','mut',card);note.setAttribute('role','status');
const s=settings();on.checked=s.on;max.value=s.max;mode.value=s.mode;from.value=s.from;to.value=s.to;zone.value=s.zone;
function save(){
  const next={on:on.checked,max:Number(max.value),mode:mode.value,from:from.value,to:to.value,zone:zone.value};
  if(!(next.max>0)||!next.from||!next.to){note.textContent='Enter a number of risks, a start time and an end time.';return}
  localStorage.setItem(KEY,JSON.stringify(next));
  note.textContent=next.on?`Saved: ${next.max} risk(s), ${next.from} to ${next.to} ${zones[next.zone]} time.`:'Saved: the limit is off.';
  paint();
}
for(const i of [on,max,mode,from,to,zone])i.addEventListener('change',save);
// Counter next to the replay controls
const badge=el('span','',document.querySelector('.kz-bottom'));badge.id='riskbadge';badge.style.cssText='font-size:12px;color:#e8b96b';
function paint(){
  const s=settings();badge.hidden=!s.on||cursor===null;if(badge.hidden)return;
  const u=used(cursor,s);
  badge.textContent=!u?'Risk limit: outside window':`Risk ${s.mode==='taken'?'used':'lost'}: ${show(s.mode==='taken'?u.taken:u.lost)} / ${s.max}`;
}
setInterval(paint,500);
})();
