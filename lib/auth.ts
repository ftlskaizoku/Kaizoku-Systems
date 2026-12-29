import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
export const COOKIE='kaizoku_session';
const lifetime=7*24*60*60;
function secret(){return process.env.SESSION_SECRET||''}
export function sessionConfigured(){return secret().length>=32}
export function authConfigured(){return secret().length>=32&&(process.env.APP_PASSWORD?.length||0)>=16}
export function googleAllowedEmail(){return (process.env.GOOGLE_ALLOWED_EMAIL||'').trim().toLowerCase()}
export function googleConfigured(){
  return sessionConfigured()&&!!process.env.GOOGLE_CLIENT_ID&&!!process.env.GOOGLE_CLIENT_SECRET&&
    !!process.env.GOOGLE_REDIRECT_URI&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(googleAllowedEmail());
}
export function friendEmails(){return (process.env.FRIEND_EMAILS||'').toLowerCase().split(',').map(e=>e.trim()).filter(Boolean)}
export function emailAllowed(email:unknown){return typeof email==='string'&&(email===googleAllowedEmail()||friendEmails().includes(email))}
function sign(value:string){return createHmac('sha256',secret()).update(value).digest('base64url')}
export function equal(a:string,b:string){
  const x=createHash('sha256').update(a).digest(),y=createHash('sha256').update(b).digest();
  return timingSafeEqual(x,y);
}
export function passwordMatches(password:string){
  return authConfigured()&&equal(password,process.env.APP_PASSWORD||'');
}
export function makeSession(identity?:{provider:'google',sub:string,email:string}){
  if(identity){
    const body=Buffer.from(JSON.stringify({...identity,exp:Math.floor(Date.now()/1000)+lifetime})).toString('base64url');
    return 'v2.'+body+'.'+sign('session:'+body);
  }
  const value=String(Math.floor(Date.now()/1000)+lifetime);
  return value+'.'+sign(value);
}
export function sealOAuth(data:object){
  const body=Buffer.from(JSON.stringify(data)).toString('base64url');
  return body+'.'+sign('oauth:'+body);
}
export function openOAuth(token:string|undefined):Record<string,unknown>|null{
  if(!sessionConfigured()||!token||token.length>2048)return null;
  const [body,sig,...rest]=token.split('.');
  if(rest.length||!body||!sig||!equal(sig,sign('oauth:'+body)))return null;
  try{
    const data=JSON.parse(Buffer.from(body,'base64url').toString('utf8'));
    return data&&typeof data==='object'&&Number(data.exp)>Date.now()/1000?data:null;
  }catch{return null}
}
function valid(token:string|undefined){
  if(!sessionConfigured()||!token||token.length>2048)return false;
  if(token.startsWith('v2.')){
    const [,body,sig,...rest]=token.split('.');
    if(rest.length||!body||!sig||!googleConfigured()||!equal(sig,sign('session:'+body)))return false;
    try{
      const data=JSON.parse(Buffer.from(body,'base64url').toString('utf8'));
      return data.provider==='google'&&typeof data.sub==='string'&&!!data.sub&&
        emailAllowed(data.email)&&Number(data.exp)>Date.now()/1000;
    }catch{return false}
  }
  if(!authConfigured())return false;
  const [expiry,signature,...rest]=token.split('.');
  return !rest.length&&/^\d{10,12}$/.test(expiry)&&Number(expiry)>Date.now()/1000&&
    typeof signature==='string'&&equal(signature,sign(expiry));
}
export async function isAuthenticated(){return valid((await cookies()).get(COOKIE)?.value)}
// Data namespace of the signed-in person: '' for the owner, a private ID prefix for each friend
export async function scope(){
  const token=(await cookies()).get(COOKIE)?.value;
  if(!valid(token))throw Error('Sign in required');
  if(!token!.startsWith('v2.'))return '';
  const {email,sub}=JSON.parse(Buffer.from(token!.split('.')[1],'base64url').toString('utf8'));
  return email===googleAllowedEmail()?'':'u:'+createHash('sha256').update(sub).digest('hex').slice(0,24)+':';
}
export function sameOrigin(req:NextRequest){
  const origin=req.headers.get('origin');
  if(!origin)return false;
  try{return new URL(origin).host===req.headers.get('host')}catch{return false}
}
export const cookieOptions=()=>({httpOnly:true,secure:!!process.env.VERCEL||process.env.NODE_ENV==='production',sameSite:'lax' as const,path:'/',maxAge:lifetime});
