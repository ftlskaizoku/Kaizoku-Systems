import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { COOKIE, isAuthenticated, sameOrigin, scope } from '@/lib/auth';
import { query } from '@/lib/db.mjs';
import { importDay } from '@/lib/history';
import { s3Configured } from '@/lib/dukascopy-s3';
import { freeGoldYear } from '@/lib/free-history';
import { exportWorkspace } from '@/lib/backup';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const kinds=['backtests','sessions','settings','strategies','layouts','runs','reviews'];
const fields=['date','symbol','session','side','setup','asia','dr','retest','zmb','structure','zone','confluence','open10','pattern','entryPrice','stopPrice','targetPrice','exitPrice','result','notes','image','tags','shots','backtest','exitDate','exitReason','lots','pnl','riskUnits'];
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
function trade(row:Record<string,unknown>){
  if(!row||typeof row!=='object')throw Error('Invalid trade');
  const t=Object.fromEntries(fields.map(k=>[k,String(row[k]??'').trim()]));
  if(!t.date||!['Long','Short'].includes(t.side))throw Error('Date and direction are required');
  if(t.result&&(!Number.isFinite(Number(t.result))||Math.abs(Number(t.result))>10000))throw Error('Invalid result');
  if(t.image&&(!/^data:image\/(png|jpeg|webp);base64,/.test(t.image)||t.image.length>3000000))throw Error('Image must be PNG, JPEG or WebP under 2 MB');
  if(t.tags.length>4000)throw Error('Too many tags');
  if(t.shots){let list;try{list=JSON.parse(t.shots)}catch{throw Error('Invalid screenshots')}
    if(!Array.isArray(list)||list.length>3||t.shots.length>1500000||!list.every(x=>/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(x)))throw Error('Screenshots are too large or invalid')}
  return t;
}
// Friends' rows are stored under their own prefix, so no ID from the browser can reach another person's data
const own=(s:string,n:number)=>({sql:'id '+(s?'LIKE':'NOT LIKE')+' $'+n,value:(s||'u:')+'%'});
function key(s:string,id:string){if(id.startsWith('u:'))throw Error('Invalid ID');return s+id}
async function saveTrade(row:Record<string,unknown>,s:string){
  const t=trade(row),id=typeof row.id==='string'?row.id:randomUUID();
  if(!id||id.length>80)throw Error('Invalid trade ID');
  await query('INSERT INTO trades(id,data) VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET data=excluded.data',[key(s,id),JSON.stringify(t)]);
  return id;
}
export async function GET(req:NextRequest,ctx:{params:Promise<{path:string[]}>}){
  if(!await isAuthenticated())return json({error:'Sign in required'},401);
  const route=(await ctx.params).path.join('/'),p=req.nextUrl.searchParams;
  try{
    const s=await scope();
    if(route==='me'){
      const token=req.cookies.get(COOKIE)?.value||'';let email='';
      if(token.startsWith('v2.'))email=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8')).email;
      return json({email,friend:!!s});
    }
    if(route==='indicator')return new Response(await readFile(path.join(process.cwd(),'src/legacy/dr_idr_fxreplay.pine'),'utf8'),{headers:{'Content-Type':'text/plain; charset=utf-8'}});
    if(route==='system'){
      const kind=p.get('kind');if(kind&&!kinds.includes(kind))return json({error:'Invalid kind'},400);
      const mine=own(s,kind?2:1);
      const rows=await query('SELECT kind,id,updated,data FROM workspace_records WHERE '+(kind?'kind=$1 AND ':'')+mine.sql+' ORDER BY updated DESC',kind?[kind,mine.value]:[mine.value]);
      return json(rows.map(r=>({...r,id:r.id.slice(s.length),data:JSON.parse(r.data)})));
    }
    if(route==='trades')return json((await query('SELECT id,data FROM trades WHERE '+own(s,1).sql,[own(s,1).value])).map(r=>({...JSON.parse(r.data),id:r.id.slice(s.length)})));
    if(route==='history/source-status')return json({s3Configured:s3Configured()});
    if(route==='history/free-year'){
      try{
        const bytes=await freeGoldYear(Number(p.get('year')));
        return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'application/gzip','Cache-Control':'no-store'}});
      }catch(e){return json({error:e instanceof Error?e.message:'Free data download failed'},502)}
    }
    if(route==='history/bars'){
      const frame=p.get('frame')||'1';if(!['1','5'].includes(frame))return json({error:'Invalid candle timeframe'},400);
      const table=frame==='5'?'candles_m5':'candles';
      const limit=Math.max(1,Math.min(5000,Math.floor(Number(p.get('limit')||3000))||3000));
      const before=p.get('before'),after=p.get('after');
      if(before===null&&after===null)return json([]);
      const t=Number(before??after);if(!Number.isFinite(t))return json({error:'Invalid time'},400);
      const rows=await query('SELECT time,o AS open,h AS high,l AS low,c AS close,v AS volume FROM '+table+' WHERE time'+(before!==null?' <= $1 ORDER BY time DESC':' > $1 ORDER BY time ASC')+' LIMIT $2',[t,limit]);
      if(before!==null)rows.reverse();
      return json(rows.map(r=>({...r,time:Number(r.time)})));
    }
    if(route==='history/status'){
      const frame=p.get('frame')||'1';if(!['1','5'].includes(frame))return json({error:'Invalid candle timeframe'},400);
      const table=frame==='5'?'candles_m5':'candles';
      const [stats]=await query('SELECT COUNT(*) AS n,MIN(time) AS first,MAX(time) AS last FROM '+table);
      const allDays=await query('SELECT day,status FROM history_days WHERE status=$1 OR status=$2 OR status=$3 ORDER BY day',['ok','empty','error']);
      const days=allDays.filter(r=>String(r.day).startsWith('m5:')===(frame==='5'));
      const errors=days.filter(r=>r.status==='error');
      return json({running:false,done:0,total:0,message:'Database ready',bars:Number(stats.n),first:stats.first===null?null:Number(stats.first),
        last:stats.last===null?null:Number(stats.last),failed_days:errors.length,empty_days:days.filter(r=>r.status==='empty').length,error_dates:errors.slice(0,20).map(r=>r.day)});
    }
    if(route==='backup'){
      const iterator=exportWorkspace(s),encoder=new TextEncoder();
      const stream=new ReadableStream({async pull(controller){
        try{const next=await iterator.next();if(next.done)controller.close();else controller.enqueue(encoder.encode(JSON.stringify(next.value)+'\n'))}
        catch(e){controller.error(e)}
      },async cancel(){await iterator.return(undefined)}});
      return new Response(stream,{headers:{'Content-Type':'application/x-ndjson','Content-Disposition':'attachment; filename="kaizoku-workspace.ndjson"','Cache-Control':'no-store'}});
    }
    return json({error:'Not found'},404);
  }catch(e){console.error('Workspace GET failed',e);return json({error:'Workspace database unavailable'},503)}
}
export async function POST(req:NextRequest,ctx:{params:Promise<{path:string[]}>}){
  if(!await isAuthenticated()||!sameOrigin(req))return json({error:'Sign in required or invalid origin'},403);
  if(Number(req.headers.get('content-length')||0)>4000000)return json({error:'Request too large'},413);
  const route=(await ctx.params).path.join('/');
  try{
    const data=await req.json(),s=await scope();
    if(s&&route.startsWith('history/import'))return json({error:'Only the owner can add candle data'},403);
    if(route==='system/save'){
      if(!kinds.includes(data.kind)||!data.data||typeof data.data!=='object'||Array.isArray(data.data))throw Error('Invalid record');
      const id=String(data.id||randomUUID()),updated=new Date().toISOString(),payload=JSON.stringify(data.data);
      if(id.length>100||payload.length>3500000)throw Error('Record too large');
      await query('INSERT INTO workspace_records(kind,id,updated,data) VALUES($1,$2,$3,$4) ON CONFLICT(kind,id) DO UPDATE SET updated=excluded.updated,data=excluded.data',[data.kind,key(s,id),updated,payload]);
      return json({kind:data.kind,id,updated,data:data.data});
    }
    if(route==='system/delete'){
      if(!kinds.includes(data.kind))throw Error('Invalid kind');
      await query('DELETE FROM workspace_records WHERE kind=$1 AND id=$2',[data.kind,key(s,String(data.id))]);return json({ok:true});
    }
    if(route==='reset'){
      if(data.confirm!=='DELETE')throw Error('Type DELETE to confirm');
      const mine=own(s,1);
      await query('DELETE FROM trades WHERE '+mine.sql,[mine.value]);
      await query("DELETE FROM workspace_records WHERE (kind='reviews' OR kind='runs' OR (kind='sessions' AND (id LIKE $1 OR id LIKE $2))"+(data.sessions===true?" OR kind='backtests'":'')+') AND '+own(s,3).sql,[s+'active',s+'active.%',mine.value]);
      return json({ok:true});
    }
    if(route==='save')return json({id:await saveTrade(data,s)});
    if(route==='delete'){await query('DELETE FROM trades WHERE id=$1',[key(s,String(data.id))]);return json({ok:true})}
    if(route==='import'){
      if(!Array.isArray(data))throw Error('Expected a list');
      for(const row of data)await saveTrade(row,s);return json({count:data.length});
    }
    if(route==='history/import-day'){
      const source=String(data.source||'public');
      if(source==='s3'&&data.confirmRequesterPays!==true)throw Error('Confirm AWS Requester Pays charges first');
      return json(await importDay(data.day,Number(data.frame||1),source));
    }
    if(route==='history/import-csv'){
      const frame=String(data.frame||'1');if(!['1','5'].includes(frame))throw Error('Choose M1 or M5');
      const table=frame==='5'?'candles_m5':'candles';
      if(!Array.isArray(data.bars)||!data.bars.length||data.bars.length>2000)throw Error('Send 1 to 2000 candles');
      const values:number[]=[];
      for(const b of data.bars){
        if(!b||![b.time,b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)||
          !Number.isSafeInteger(b.time)||b.time%(Number(frame)*60)!==0||b.time<631152000||b.time+Number(frame)*60>Math.floor(Date.now()/60000)*60||
          b.low<=0||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||b.volume<0)
          throw Error('Invalid candle or timestamp for selected timeframe');
        values.push(b.time,b.open,b.high,b.low,b.close,b.volume);
      }
      const groups=data.bars.map((_:unknown,i:number)=>'('+Array.from({length:6},(_,j)=>'$'+(i*6+j+1)).join(',')+')');
      const inserted=await query('INSERT INTO '+table+'(time,o,h,l,c,v) VALUES '+groups.join(',')+' ON CONFLICT(time) DO NOTHING RETURNING time',values);
      return json({inserted:inserted.length,skipped:data.bars.length-inserted.length});
    }
    return json({error:'Not found'},404);
  }catch(e){console.error('Workspace POST failed',e);return json({error:e instanceof Error?e.message:'Request failed'},400)}
}
