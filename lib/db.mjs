import pg from 'pg';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
export const schema=`
CREATE TABLE IF NOT EXISTS workspace_records (kind TEXT NOT NULL,id TEXT NOT NULL,updated TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(kind,id));
CREATE TABLE IF NOT EXISTS trades (id TEXT PRIMARY KEY,data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS candles (time BIGINT PRIMARY KEY,o DOUBLE PRECISION NOT NULL,h DOUBLE PRECISION NOT NULL,l DOUBLE PRECISION NOT NULL,c DOUBLE PRECISION NOT NULL,v DOUBLE PRECISION NOT NULL);
CREATE TABLE IF NOT EXISTS candles_m5 (time BIGINT PRIMARY KEY,o DOUBLE PRECISION NOT NULL,h DOUBLE PRECISION NOT NULL,l DOUBLE PRECISION NOT NULL,c DOUBLE PRECISION NOT NULL,v DOUBLE PRECISION NOT NULL);
CREATE TABLE IF NOT EXISTS history_days (day TEXT PRIMARY KEY,status TEXT NOT NULL,detail TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS login_attempts (key TEXT PRIMARY KEY,attempts INTEGER NOT NULL,expires BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS google_accounts (owner TEXT PRIMARY KEY,subject TEXT NOT NULL UNIQUE,email TEXT NOT NULL,created TEXT NOT NULL);
`;
const state=globalThis.__kaizokuDbState??={};
function database(){
  if(process.env.DATABASE_URL){
    return state.pool??=new pg.Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:10000,idleTimeoutMillis:10000});
  }
  if(process.env.VERCEL||process.env.NODE_ENV==='production')throw Error('DATABASE_URL is required in production');
  if(!state.sqlite){
    fs.mkdirSync(path.join(process.cwd(),'.local-data'),{recursive:true});
    state.sqlite=new DatabaseSync(path.join(process.cwd(),'.local-data','kaizoku.sqlite'));
    state.sqlite.exec('PRAGMA journal_mode=WAL');
  }
  return null;
}
export async function ensureSchema(){
  if(!state.ready)state.ready=(async()=>{
    const pool=database();
    if(!pool){state.sqlite.exec(schema);return}
    const client=await pool.connect();
    try{
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(74219631)');
      await client.query(schema);
      await client.query('COMMIT');
    }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
  })().catch(e=>{state.ready=null;throw e});
  return state.ready;
}
export async function query(sql,params=[]){
  await ensureSchema();
  const pool=database();
  if(pool)return (await pool.query(sql,params)).rows;
  const ordered=[];
  const converted=sql.replace(/\$(\d+)/g,(_,n)=>{ordered.push(params[Number(n)-1]);return '?'});
  const stmt=state.sqlite.prepare(converted);
  if(/^\s*(SELECT|WITH)/i.test(sql)||/\bRETURNING\b/i.test(sql))return stmt.all(...ordered);
  stmt.run(...ordered);return [];
}
export async function close(){
  if(state.pool){await state.pool.end();state.pool=null}
  if(state.sqlite){state.sqlite.close();state.sqlite=null}
  state.ready=null;
}
