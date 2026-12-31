import fs from 'node:fs';
import readline from 'node:readline';
import {query,close} from '../lib/db.mjs';
const file=process.argv[2];
if(!file||!fs.existsSync(file)){console.error('Usage: npm run db:import -- path/to/workspace.ndjson [--yes]');process.exit(1)}
if(process.env.DATABASE_URL&&!process.argv.includes('--yes')){
  console.error('Remote database import can replace matching IDs. Review the target and pass --yes to confirm.');process.exit(1);
}
const counts={record:0,trade:0,candle:0,candle_m5:0,day:0};
// M1 and M5 candles live in separate tables
const tables={candle:'candles',candle_m5:'candles_m5'},pending={candle:[],candle_m5:[]};
async function flush(type){
  const candles=pending[type];
  if(!candles.length)return;
  const params=candles.flatMap(b=>[Number(b.time),Number(b.o),Number(b.h),Number(b.l),Number(b.c),Number(b.v)]);
  if(params.some(n=>!Number.isFinite(n)))throw Error('Invalid candle');
  const groups=candles.map((_,i)=>'('+Array.from({length:6},(_,j)=>'$'+(i*6+j+1)).join(',')+')');
  await query('INSERT INTO '+tables[type]+'(time,o,h,l,c,v) VALUES '+groups.join(',')+
    ' ON CONFLICT(time) DO UPDATE SET o=excluded.o,h=excluded.h,l=excluded.l,c=excluded.c,v=excluded.v',params);
  pending[type]=[];
}
try{
  for await(const line of readline.createInterface({input:fs.createReadStream(file),crlfDelay:Infinity})){
    if(!line.trim())continue;
    const {type,data:d}=JSON.parse(line);
    if(Object.hasOwn(tables,type)){pending[type].push(d);if(pending[type].length>=500)await flush(type)}
    else if(type==='record'){
      if(!['backtests','sessions','settings','strategies','layouts','runs','reviews'].includes(d.kind)||!d.id)throw Error('Invalid record');
      await query('INSERT INTO workspace_records(kind,id,updated,data) VALUES($1,$2,$3,$4) ON CONFLICT(kind,id) DO UPDATE SET updated=excluded.updated,data=excluded.data',
        [d.kind,d.id,d.updated||new Date().toISOString(),JSON.stringify(d.data)]);
    }else if(type==='trade'){
      if(!d.id)throw Error('Missing trade ID');const {id,...data}=d;
      await query('INSERT INTO trades(id,data) VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET data=excluded.data',[id,JSON.stringify(data)]);
    }else if(type==='day'){
      await query('INSERT INTO history_days(day,status,detail) VALUES($1,$2,$3) ON CONFLICT(day) DO UPDATE SET status=excluded.status,detail=excluded.detail',[d.day,d.status,d.detail||'']);
    }else throw Error('Unknown record type: '+type);
    counts[type]++;
  }
  for(const type in tables)await flush(type);
  console.log('Imported',counts);
}finally{await close()}
