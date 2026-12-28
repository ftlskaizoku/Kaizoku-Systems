import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import lzma from 'lzma';

export function s3Configured(){
  return Boolean(process.env.DUKASCOPY_AWS_ACCESS_KEY_ID&&process.env.DUKASCOPY_AWS_SECRET_ACCESS_KEY);
}

type Candle={time:number,open:number,high:number,low:number,close:number,volume:number};
// Dukascopy daily tick files use milliseconds since UTC midnight and integer XAUUSD prices / 1000.
export function aggregateTicks(raw:Buffer,day:string,frame:number):Candle[]{
  if(raw.length%20||![1,5].includes(frame))throw Error('Invalid Dukascopy tick data');
  const start=Date.parse(day+'T00:00:00Z')/1000,bars:Candle[]=[];
  let previous=-1;
  for(let i=0;i<raw.length;i+=20){
    const ms=raw.readUInt32BE(i),ask=raw.readUInt32BE(i+4)/1000,bid=raw.readUInt32BE(i+8)/1000;
    const volume=raw.readFloatBE(i+16);
    if(ms>=86400000||ms<previous||bid<=0||ask<bid||!Number.isFinite(volume)||volume<0)
      throw Error('Invalid XAUUSD tick values');
    previous=ms;
    const time=start+Math.floor(ms/(frame*60000))*frame*60,last=bars.at(-1);
    if(last&&last.time===time){last.high=Math.max(last.high,bid);last.low=Math.min(last.low,bid);last.close=bid;last.volume+=volume}
    else bars.push({time,open:bid,high:bid,low:bid,close:bid,volume});
  }
  return bars;
}

export async function downloadS3Day(day:string,frame:number):Promise<Candle[]>{
  if(!s3Configured())throw Error('Dukascopy S3 credentials are not configured');
  const d=new Date(day+'T00:00:00Z');
  const key=`XAUUSD/${d.getUTCFullYear()}/${String(d.getUTCMonth()).padStart(2,'0')}/${String(d.getUTCDate()).padStart(2,'0')}_ticks.bi5`;
  const client=new S3Client({region:'eu-west-1',maxAttempts:2,credentials:{
    accessKeyId:process.env.DUKASCOPY_AWS_ACCESS_KEY_ID!,secretAccessKey:process.env.DUKASCOPY_AWS_SECRET_ACCESS_KEY!,
    sessionToken:process.env.DUKASCOPY_AWS_SESSION_TOKEN||undefined
  }});
  try{
    const object=await client.send(new GetObjectCommand({Bucket:'cfg-public-proper-wallaby',Key:key,RequestPayer:'requester'}),
      {abortSignal:AbortSignal.timeout(45000)});
    if(!object.Body)throw Error('Empty S3 response');
    if((object.ContentLength||0)>16000000)throw Error('Dukascopy tick file exceeds size limit');
    const chunks:Buffer[]=[];let size=0;
    for await(const chunk of object.Body as AsyncIterable<Uint8Array>){
      size+=chunk.length;if(size>16000000)throw Error('Dukascopy tick file exceeds size limit');chunks.push(Buffer.from(chunk));
    }
    const packed=Buffer.concat(chunks);
    if(packed.length<13||packed.readUInt32LE(1)>64*1024*1024)throw Error('Invalid Dukascopy compressed file');
    const length=packed.readBigUInt64LE(5);
    if(length!==0xffffffffffffffffn&&length>128n*1024n*1024n)throw Error('Dukascopy tick file exceeds size limit');
    const unpacked=lzma.decompress([...packed]);
    if(typeof unpacked==='string'||unpacked.length>128*1024*1024)throw Error('Invalid Dukascopy tick file');
    return aggregateTicks(Buffer.from(unpacked),day,frame);
  }catch(e){
    const err=e as {name?:string,$metadata?:{httpStatusCode?:number}};
    if(err.$metadata?.httpStatusCode===404)return [];
    if(err.$metadata?.httpStatusCode===403)throw Error('Dukascopy S3 denied access. Check AWS permissions and Requester Pays billing.');
    if(err.$metadata)throw Error('Dukascopy S3 request failed (HTTP '+(err.$metadata.httpStatusCode||'unknown')+').');
    throw Error(e instanceof Error&&['Empty S3 response','Dukascopy tick file exceeds size limit','Invalid Dukascopy compressed file','Invalid Dukascopy tick file','Invalid Dukascopy tick data','Invalid XAUUSD tick values'].includes(e.message)?e.message:'Dukascopy S3 download failed.');
  }finally{client.destroy()}
}
