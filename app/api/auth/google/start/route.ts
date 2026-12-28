import { NextResponse } from 'next/server';
import { sealOAuth, cookieOptions } from '@/lib/auth';
import { challenge, FLOW_COOKIE, FLOW_PATH, googleConfig, newFlow } from '@/lib/google';
export const dynamic='force-dynamic';
export function GET(request:Request){
  const config=googleConfig();
  if(!config)return NextResponse.redirect(new URL('/login?error=google_unavailable',request.url));
  const flow=newFlow(),url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search=new URLSearchParams({client_id:config.clientId,redirect_uri:config.redirectUri,response_type:'code',
    scope:'openid email',state:flow.state,nonce:flow.nonce,code_challenge:challenge(flow.verifier),
    code_challenge_method:'S256',prompt:'select_account'}).toString();
  const res=NextResponse.redirect(url);
  res.cookies.set(FLOW_COOKIE,sealOAuth(flow),{...cookieOptions(),path:FLOW_PATH,maxAge:600});
  res.headers.set('Cache-Control','no-store');res.headers.set('Referrer-Policy','no-referrer');
  return res;
}
