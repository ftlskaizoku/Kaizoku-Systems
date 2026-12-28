import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
export const COOKIE='kaizoku_session';
const lifetime=7*24*60*60;
function secret(){return process.env.SESSION_SECRET||''}
export function authConfigured(){return secret().length>=32&&(process.env.APP_PASSWORD?.length||0)>=16}
function sign(value:string){return createHmac('sha256',secret()).update(value).digest('base64url')}
function equal(a:string,b:string){
  const x=createHash('sha256').update(a).digest(),y=createHash('sha256').update(b).digest();
  return timingSafeEqual(x,y);
}
export function passwordMatches(password:string){
  return authConfigured()&&equal(password,process.env.APP_PASSWORD||'');
}
export function makeSession(){
  const value=String(Math.floor(Date.now()/1000)+lifetime);
  return value+'.'+sign(value);
}
function valid(token:string|undefined){
  if(!authConfigured()||!token)return false;
  const [expiry,signature,...rest]=token.split('.');
  return !rest.length&&/^\d{10,12}$/.test(expiry)&&Number(expiry)>Date.now()/1000&&
    typeof signature==='string'&&equal(signature,sign(expiry));
}
export async function isAuthenticated(){return valid((await cookies()).get(COOKIE)?.value)}
export function sameOrigin(req:NextRequest){
  const origin=req.headers.get('origin');
  if(!origin)return false;
  try{return new URL(origin).host===req.headers.get('host')}catch{return false}
}
export const cookieOptions=()=>({httpOnly:true,secure:!!process.env.VERCEL,sameSite:'lax' as const,path:'/',maxAge:lifetime});
