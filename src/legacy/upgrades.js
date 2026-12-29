(()=>{
const bar=document.querySelector('.chart-tools');
const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;bar.append(b);return b};
const say=m=>{$('toolstatus').textContent=m};
const save=()=>{localStorage.setItem('kaizoku-chart-drawings',JSON.stringify(window.kaizokuDrawings||[]));window.renderChartBoxes?.()};
const last=()=>[...(window.kaizokuDrawings||[])].reverse().find(d=>d.kind==='position');
const need=()=>{const p=last();if(!p)say('Draw a Long or Short position first.');return p};

button('Undo drawing',()=>{
  if(!window.kaizokuDrawings?.length){say('There is no drawing to undo.');return}
  window.kaizokuDrawings.pop();save();say('Last chart drawing removed.');
});
button('Journal this position',()=>{
  const p=need();if(!p)return;
  reset();
  const m=nyParts(p.from).minute,c=typeof captureCoach==='function'?captureCoach():null;
  const fields={...(c?coachJournalFields(c,p.side):{}),date:new Date(p.from*1000).toISOString().slice(0,16),side:p.side,
    session:m>=570&&m<960?'New York':m>=180&&m<570?'London':'Asia',
    entryPrice:p.entry.toFixed(3),stopPrice:p.stop.toFixed(3),targetPrice:p.target.toFixed(3)};
  for(const [k,v] of Object.entries(fields)){const el=form.elements.namedItem(k);if(el)el.value=v}
  document.querySelector('[data-tab="journal"]').click();
});
button('Enter at market with its stop and target',()=>{
  const p=need();if(!p)return;
  $('simstop').value=p.stop.toFixed(3);$('simtarget').value=p.target.toFixed(3);enter(p.side);
});

if(typeof rangeAppearance==='function'){
  const original=rangeAppearance;let show=false;
  rangeAppearance=(name,kind)=>{const a=original(name,kind);return {...a,enabled:show&&a.enabled,box:show&&a.box}};
  const toggle=button('Show Asia and DR ranges',()=>{
    show=!show;toggle.textContent=(show?'Hide':'Show')+' Asia and DR ranges';
    levelLines();window.renderChartBoxes?.();
  });
  levelLines();window.renderChartBoxes?.();
}
})();
