import { query } from './db.mjs';
export async function* exportWorkspace(){
  let kind='',id='';
  while(true){
    const rows=await query('SELECT kind,id,updated,data FROM workspace_records WHERE kind>$1 OR (kind=$1 AND id>$2) ORDER BY kind,id LIMIT 100',[kind,id]);
    if(!rows.length)break;
    for(const r of rows){yield {type:'record',data:{...r,data:JSON.parse(r.data)}};kind=r.kind;id=r.id}
  }
  id='';
  while(true){
    const rows=await query('SELECT id,data FROM trades WHERE id>$1 ORDER BY id LIMIT 20',[id]);
    if(!rows.length)break;
    for(const r of rows){yield {type:'trade',data:{...JSON.parse(r.data),id:r.id}};id=r.id}
  }
  let time=-1;
  while(true){
    const rows=await query('SELECT * FROM candles WHERE time>$1 ORDER BY time LIMIT 2000',[time]);
    if(!rows.length)break;
    for(const r of rows){yield {type:'candle',data:{...r,time:Number(r.time)}};time=Number(r.time)}
  }
  time=-1;
  while(true){
    const rows=await query('SELECT * FROM candles_m5 WHERE time>$1 ORDER BY time LIMIT 2000',[time]);
    if(!rows.length)break;
    for(const r of rows){yield {type:'candle_m5',data:{...r,time:Number(r.time)}};time=Number(r.time)}
  }
  let day='';
  while(true){
    const rows=await query('SELECT * FROM history_days WHERE day>$1 ORDER BY day LIMIT 500',[day]);
    if(!rows.length)break;
    for(const r of rows){yield {type:'day',data:r};day=r.day}
  }
}
