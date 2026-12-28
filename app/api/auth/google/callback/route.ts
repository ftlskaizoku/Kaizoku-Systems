import { NextRequest, NextResponse } from 'next/server';
import { COOKIE, cookieOptions, equal, makeSession, openOAuth } from '@/lib/auth';
import { bindOwner, FLOW_COOKIE, FLOW_PATH, googleConfig, verifyGoogleToken } from '@/lib/google';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
  const config=googleConfig();
  const finish=(error?:string,session?:string)=>{
    const target=new URL(error?'/login?error='+error:'/',config?.redirectUri||req.url);
    const res=NextResponse.redirect(target,303);
    res.cookies.set(FLOW_COOKIE,'',{...cookieOptions(),path:FLOW_PATH,maxAge:0});
    if(session)res.cookies.set(COOKIE,session,cookieOptions());
    res.headers.set('Cache-Control','no-store');res.headers.set('Referrer-Policy','no-referrer');
    return res;
  };
  if(!config)return finish('google_unavailable');
  const flow=openOAuth(req.cookies.get(FLOW_COOKIE)?.value),params=req.nextUrl.searchParams;
  if(!flow||typeof flow.state!=='string'||typeof flow.nonce!=='string'||typeof flow.verifier!=='string'||
    !params.get('state')||!equal(flow.state,params.get('state')!))return finish('google_failed');
  if(params.has('error'))return finish('google_denied');
  const code=params.get('code');if(!code||code.length>2048)return finish('google_failed');
  try{
    const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',cache:'no-store',
      headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({code,client_id:config.clientId,client_secret:config.clientSecret,
        redirect_uri:config.redirectUri,grant_type:'authorization_code',code_verifier:flow.verifier}),
      signal:AbortSignal.timeout(15000)});
    if(!response.ok)return finish('google_failed');
    const tokens=await response.json();
    const identity=await verifyGoogleToken(tokens.id_token,flow.nonce,config.clientId);
    if(!await bindOwner(identity))return finish('google_not_allowed');
    return finish(undefined,makeSession({provider:'google',...identity}));
  }catch{return finish('google_failed')}
}
