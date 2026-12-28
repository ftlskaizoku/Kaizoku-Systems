let downloadRunning=false,downloadStop=false;
async function historyStatus(){
  try{
    const s=await get('/api/history/status');
    const range=s.bars?' · '+s.bars.toLocaleString()+' minutes · '+utcInput(s.first*1000).slice(0,10)+' to '+utcInput(s.last*1000).slice(0,10)+' UTC':' · no cached bars';
    if(!downloadRunning){
      $('histprogress').max=1;$('histprogress').value=s.bars?1:0;
      $('histstatus').textContent='Database ready'+range+' · '+s.failed_days+' failed days';
    }
    $('histstart').disabled=downloadRunning;$('histstop').disabled=!downloadRunning;
  }catch(e){$('histstatus').textContent=e.message}
}
$('histstart').onclick=async()=>{
  if(downloadRunning)return;
  const first=Date.parse($('histfirst').value+'T00:00:00Z'),last=Date.parse($('histlast').value+'T00:00:00Z');
  if(!Number.isFinite(first)||!Number.isFinite(last)||first>last||last>=Date.parse(new Date().toISOString().slice(0,10)+'T00:00:00Z')||last-first>11000*86400000){
    $('histstatus').textContent='Choose a valid past range of up to 30 years.';return;
  }
  const days=[];
  for(let t=first;t<=last;t+=86400000)if(new Date(t).getUTCDay()!==6)days.push(new Date(t).toISOString().slice(0,10));
  downloadRunning=true;downloadStop=false;$('histstart').disabled=true;$('histstop').disabled=false;
  $('histprogress').max=days.length||1;$('histprogress').value=0;
  let failures=0,consecutive=0;
  try{
    for(let i=0;i<days.length&&!downloadStop;i++){
      $('histstatus').textContent='Downloading '+days[i]+' · '+i+'/'+days.length+' days';
      try{await post('/api/history/import-day',{day:days[i]});consecutive=0}
      catch(e){failures++;consecutive++;$('histstatus').textContent=days[i]+' · '+e.message;if(consecutive>=3)break}
      $('histprogress').value=i+1;
      await new Promise(r=>setTimeout(r,1500));
    }
  }finally{
    downloadRunning=false;$('histstart').disabled=false;$('histstop').disabled=true;
    $('histstatus').textContent=(downloadStop?'Stopped':consecutive>=3?'Provider unavailable. Retry later.':'Download finished')+' · '+failures+' failed days';
  }
};
$('histstop').onclick=()=>{downloadStop=true;$('histstatus').textContent='Stopping after the current day.'};
historyStatus();
