import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { authConfigured, COOKIE, cookieOptions, makeSession, passwordMatches, sameOrigin } from '@/lib/auth';
import { query, ensureSchema } from '@/lib/db.mjs';
export const runtime='nodejs';
export async function POST(req:NextRequest){
  if(!sameOrigin(req))return NextResponse.json({error:'Invalid origin'},{status:403});
  if(!authConfigured())return NextResponse.json({error:'Sign-in is not configured'},{status:503});
  try{
    const data=await req.json();
    const ip=(req.headers.get('x-forwarded-for')||'local').split(',')[0].trim();
    const key=createHash('sha256').update(ip).digest('hex'),now=Date.now(),until=now+15*60*1000;
    await ensureSchema();
    const rows=await query(`INSERT INTO login_attempts (key, attempts, expires) VALUES ($1,1,$2)
      ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN login_attempts.expires < $3 THEN 1 ELSE login_attempts.attempts+1 END,
      expires=CASE WHEN login_attempts.expires < $3 THEN $2 ELSE login_attempts.expires END RETURNING attempts`,[key,until,now]);
    if(Number(rows[0].attempts)>15)return NextResponse.json({error:'Too many attempts. Try again in 15 minutes.'},{status:429});
    if(typeof data.password!=='string'||data.password.length>1024||!passwordMatches(data.password))
      return NextResponse.json({error:'Invalid password'},{status:401});
    await query('DELETE FROM login_attempts WHERE key=$1',[key]);
    const res=NextResponse.json({ok:true});res.cookies.set(COOKIE,makeSession(),cookieOptions());return res;
  }catch{return NextResponse.json({error:'Sign-in service unavailable. Check database configuration.'},{status:503})}
}
