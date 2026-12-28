import { query } from './db.mjs';
import lzma from 'lzma';
export function validDay(s:unknown):s is string{
  if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
  const d=new Date(s+'T00:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s&&s>='1990-01-01'&&s<new Date().toISOString().slice(0,10);
}
export async function importDay(day:string,frame=1){
  if(!validDay(day))throw Error('Invalid past date');
  if(![1,5].includes(frame))throw Error('Invalid candle timeframe');
  const dayKey=frame===5?'m5:'+day:day,table=frame===5?'candles_m5':'candles';
  const cached=await query('SELECT status FROM history_days WHERE day=$1',[dayKey]);
  if(cached[0]&&['ok','empty'].includes(cached[0].status))return {day,status:cached[0].status,cached:true};
  const d=new Date(day+'T00:00:00Z');
  const url='https://datafeed.dukascopy.com/datafeed/XAUUSD/'+d.getUTCFullYear()+'/'+String(d.getUTCMonth()).padStart(2,'0')+'/'+String(d.getUTCDate()).padStart(2,'0')+'/BID_candles_min_1.bi5';
  let status='ok',detail='';
  try{
    const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(25000)});
    if(response.status===429)throw Error('Dukascopy rate limit (HTTP 429). Pause downloads and try again later.')
    if(response.status===403)throw Error('Dukascopy denied access (HTTP 403). Check provider access before retrying.')
    if(response.status===404){status='empty';detail='HTTP 404'}
    else if(!response.ok)throw Error('Provider HTTP '+response.status);
    else{
      if(Number(response.headers.get('content-length')||0)>2000000)throw Error('Provider file too large');
      const packed=Buffer.from(await response.arrayBuffer());
      if(!packed.length){status='empty';detail='Empty response'}
      else{
        if(packed.length>2000000||packed.length<13||packed.readUInt32LE(1)>64*1024*1024)throw Error('Invalid compressed file');
        const unpacked=lzma.decompress([...packed]);
        if(typeof unpacked==='string')throw Error('Unexpected candle encoding');
        const raw=Buffer.from(unpacked);
        if(raw.length%24||raw.length>1440*24)throw Error('Invalid candle file');
        const values:number[]=[],counts:number[]=[];let previous=-1;
        for(let i=0;i<raw.length;i+=24){
          const sec=raw.readUInt32BE(i),o=raw.readUInt32BE(i+4),c=raw.readUInt32BE(i+8),
            l=raw.readUInt32BE(i+12),h=raw.readUInt32BE(i+16),v=raw.readFloatBE(i+20);
          if(sec>=86400||sec%60||!l||l>Math.min(o,c)||h<Math.max(o,c)||!Number.isFinite(v))throw Error('Invalid candle values');
          const time=d.getTime()/1000+sec,open=o/1000,high=h/1000,low=l/1000,close=c/1000;
          if(time<=previous)throw Error('Unordered candle data');previous=time;
          const bucket=Math.floor(time/(frame*60))*frame*60;
          if(frame===5&&values.length&&values[values.length-6]===bucket){
            const i=values.length-6;values[i+2]=Math.max(values[i+2],high);values[i+3]=Math.min(values[i+3],low);
            values[i+4]=close;values[i+5]+=v;counts[counts.length-1]++;
          }else {values.push(bucket,open,high,low,close,v);counts.push(1)}
        }
        if(frame===5)for(let i=counts.length-1;i>=0;i--)if(counts[i]!==5)values.splice(i*6,6);
        if(!values.length)status='empty';
        else{
          const groups=Array.from({length:values.length/6},(_,i)=>'('+Array.from({length:6},(_,j)=>'$'+(i*6+j+1)).join(',')+')');
          await query('INSERT INTO '+table+'(time,o,h,l,c,v) VALUES '+groups.join(',')+
            ' ON CONFLICT(time) DO UPDATE SET o=excluded.o,h=excluded.h,l=excluded.l,c=excluded.c,v=excluded.v',values);
        }
      }
    }
  }catch(e){
    detail=e instanceof Error?e.message:'Download failed';
    await query('INSERT INTO history_days(day,status,detail) VALUES($1,$2,$3) ON CONFLICT(day) DO UPDATE SET status=excluded.status,detail=excluded.detail',[dayKey,'error',detail]);
    throw Error(detail);
  }
  await query('INSERT INTO history_days(day,status,detail) VALUES($1,$2,$3) ON CONFLICT(day) DO UPDATE SET status=excluded.status,detail=excluded.detail',[dayKey,status,detail]);
  return {day,status};
}
