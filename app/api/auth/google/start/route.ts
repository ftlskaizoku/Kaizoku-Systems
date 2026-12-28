import { NextResponse } from 'next/server';
import { sealOAuth, cookieOptions } from '@/lib/auth';
import { challenge, FLOW_COOKIE, FLOW_PATH, flowCookieName, googleConfig, newFlow } from '@/lib/google';
export const dynamic='force-dynamic';
export function GET(request:Request){
  const config=googleConfig();
  if(!config)return NextResponse.redirect(new URL('/login?error=google_unavailable',request.url));
  // Cookies belong to the host that set them. Vercel preview and production
  // aliases must enter the OAuth flow on the same host as the callback.
  const canonical=new URL(config.redirectUri);
  if(request.headers.get('host')?.toLowerCase()!==canonical.host.toLowerCase())
    return NextResponse.redirect(new URL(FLOW_PATH+'/start',canonical));
  const flow=newFlow(),url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search=new URLSearchParams({client_id:config.clientId,redirect_uri:config.redirectUri,response_type:'code',
    scope:'openid email',state:flow.state,nonce:flow.nonce,code_challenge:challenge(flow.verifier),
    code_challenge_method:'S256',prompt:'select_account'}).toString();
  const res=NextResponse.redirect(url);
  const options={...cookieOptions(),path:FLOW_PATH,maxAge:900};
  // Separate cookies prevent another tab's sign-in from replacing this flow.
  const existing=(request.headers.get('cookie')||'').split(';').map(c=>c.trim().split('=')[0])
    .filter(n=>n.startsWith(FLOW_COOKIE+'_')&&flowCookieName(n.slice(FLOW_COOKIE.length+1))===n);
  for(const name of existing.slice(0,Math.max(0,existing.length-4)))
    res.cookies.set(name,'',{...options,maxAge:0});
  res.cookies.set(flowCookieName(flow.state)!,sealOAuth(flow),options);
  res.headers.set('Cache-Control','no-store');res.headers.set('Referrer-Policy','no-referrer');
  return res;
}
