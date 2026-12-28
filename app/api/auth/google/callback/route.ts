import { NextRequest, NextResponse } from 'next/server';
import { COOKIE, cookieOptions, equal, makeSession, openOAuth } from '@/lib/auth';
import { bindOwner, FLOW_COOKIE, FLOW_PATH, flowCookieName, googleConfig, verifyGoogleToken } from '@/lib/google';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
  const config=googleConfig();
  const params=req.nextUrl.searchParams,state=params.get('state')||'';
  const currentCookie=flowCookieName(state);
  const cookieName=currentCookie&&req.cookies.has(currentCookie)?currentCookie:FLOW_COOKIE;
  const finish=(error?:string,session?:string)=>{
    const target=new URL(error?'/login?error='+error:'/',config?.redirectUri||req.url);
    const res=NextResponse.redirect(target,303);
    res.cookies.set(cookieName,'',{...cookieOptions(),path:FLOW_PATH,maxAge:0});
    if(session)res.cookies.set(COOKIE,session,cookieOptions());
    res.headers.set('Cache-Control','no-store');res.headers.set('Referrer-Policy','no-referrer');
    return res;
  };
  if(!config)return finish('google_unavailable');
  if(!currentCookie)return finish('google_state');
  const cookie=req.cookies.get(cookieName)?.value;
  if(!cookie){
    console.warn('Google OAuth: flow cookie missing');
    return finish('google_cookie');
  }
  const flow=openOAuth(cookie);
  if(!flow||typeof flow.state!=='string'||typeof flow.nonce!=='string'||typeof flow.verifier!=='string'||
    !params.get('state')||!equal(flow.state,params.get('state')!)){
    console.warn('Google OAuth: state or flow cookie rejected');
    return finish('google_state');
  }
  if(params.has('error'))return finish('google_denied');
  const code=params.get('code');if(!code||code.length>2048)return finish('google_failed');
  let idToken:string;
  try{
    const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',cache:'no-store',
      headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({code,client_id:config.clientId,client_secret:config.clientSecret,
        redirect_uri:config.redirectUri,grant_type:'authorization_code',code_verifier:flow.verifier}),
      signal:AbortSignal.timeout(15000)});
    if(!response.ok){
      let reason='unknown';
      try{
        const body=await response.json();
        if(['invalid_client','invalid_grant','redirect_uri_mismatch','unauthorized_client','invalid_request'].includes(body.error))reason=body.error;
      }catch{}
      console.warn('Google OAuth: token exchange rejected', {status:response.status,reason});
      return finish('google_exchange');
    }
    const tokens=await response.json();
    idToken=tokens.id_token;
  }catch{
    console.warn('Google OAuth: token exchange unavailable');
    return finish('google_exchange');
  }
  let identity:{sub:string,email:string};
  try{
    identity=await verifyGoogleToken(idToken,flow.nonce,config.clientId);
  }catch(e){
    const known=['Invalid token','Invalid token header','Invalid signing key','Invalid signature','Invalid identity claims','Google keys unavailable','Invalid Google keys'];
    const reason=e instanceof Error&&known.includes(e.message)?e.message:'verification unavailable';
    console.warn('Google OAuth: identity rejected', {reason});
    return finish('google_identity');
  }
  try{
    if(!await bindOwner(identity))return finish('google_not_allowed');
  }catch{
    console.warn('Google OAuth: owner database unavailable');
    return finish('google_storage');
  }
  return finish(undefined,makeSession({provider:'google',...identity}));
}
