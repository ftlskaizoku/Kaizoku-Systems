importScripts('pinets.min.browser.js');
onmessage=async({data:{scripts,bars,tf}})=>{
  const out=[],errors=[];
  for(const s of scripts){
    try{const r=await new PineTSLib.PineTS(bars,'XAUUSD',tf).run(s.src);out.push(JSON.parse(JSON.stringify(r.plots)))}
    catch(e){errors.push(s.name+': '+e.message)}
  }
  postMessage({out,errors});
};
