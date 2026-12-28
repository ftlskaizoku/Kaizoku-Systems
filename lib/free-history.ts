export async function freeGoldYear(year:number):Promise<Buffer>{
  const current=new Date().getUTCFullYear();
  if(!Number.isInteger(year)||year<2003||year>=current)throw Error('Choose a closed calendar year from 2003 onward.');
  const response=await fetch(`https://evtradelabs.com/api/simulator/data/XAUUSD/M5/${year}.json.gz`,{
    cache:'no-store',signal:AbortSignal.timeout(45000)
  });
  if(!response.ok||!response.body)throw Error('Free data provider returned HTTP '+response.status+'.');
  if(Number(response.headers.get('content-length')||0)>4_000_000)throw Error('Year file exceeds the download limit.');
  const reader=response.body.getReader(),chunks:Buffer[]=[];let size=0;
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      size+=value.length;if(size>4_000_000){await reader.cancel();throw Error('Year file exceeds the download limit.')}
      chunks.push(Buffer.from(value));
    }
  }finally{reader.releaseLock()}
  const data=Buffer.concat(chunks);
  if(data.length<2||data[0]!==0x1f||data[1]!==0x8b)throw Error('Free data provider returned an unexpected file.');
  return data;
}
