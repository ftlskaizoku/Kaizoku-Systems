import { createHash, createPublicKey, randomBytes, verify, type JsonWebKey } from 'node:crypto';
import { equal, friendEmails, googleAllowedEmail, googleConfigured } from './auth';
import { query } from './db.mjs';
export const FLOW_COOKIE='kaizoku_google_flow';
export const FLOW_PATH='/api/auth/google';
export function flowCookieName(state:string){
  return /^[A-Za-z0-9_-]{43}$/.test(state)?FLOW_COOKIE+'_'+state:null;
}
export function googleConfig(){
  if(!googleConfigured())return null;
  try{
    const url=new URL(process.env.GOOGLE_REDIRECT_URI!);
    if(url.username||url.password||url.search||url.hash||url.pathname!==FLOW_PATH+'/callback'||
      (url.protocol!=='https:'&&!(url.protocol==='http:'&&url.hostname==='localhost')))return null;
    return {clientId:process.env.GOOGLE_CLIENT_ID!,clientSecret:process.env.GOOGLE_CLIENT_SECRET!,redirectUri:url.href};
  }catch{return null}
}
export function newFlow(){
  const random=()=>randomBytes(32).toString('base64url');
  return {state:random(),nonce:random(),verifier:random(),exp:Math.floor(Date.now()/1000)+900};
}
export function challenge(verifier:string){return createHash('sha256').update(verifier).digest('base64url')}
type GoogleKey=JsonWebKey & {kid?:string,alg?:string,use?:string};
let keys:GoogleKey[]=[],keysUntil=0;
async function publicKeys(refresh=false){
  if(!refresh&&Date.now()<keysUntil)return keys;
  const r=await fetch('https://www.googleapis.com/oauth2/v3/certs',{cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('Google keys unavailable');
  const result=await r.json();
  if(!Array.isArray(result.keys))throw Error('Invalid Google keys');
  keys=result.keys;
  const maxAge=Number(/max-age=(\d+)/i.exec(r.headers.get('cache-control')||'')?.[1]||300);
  keysUntil=Date.now()+Math.min(3600,Math.max(30,maxAge))*1000;
  return keys;
}
export async function verifyGoogleToken(token:string,nonce:string,clientId:string){
  if(typeof token!=='string'||token.length>20000)throw Error('Invalid token');
  const parts=token.split('.');
  if(parts.length!==3||parts.some(p=>!p||!/^[A-Za-z0-9_-]+$/.test(p)))throw Error('Invalid token');
  const header=JSON.parse(Buffer.from(parts[0],'base64url').toString('utf8'));
  if(header.alg!=='RS256'||typeof header.kid!=='string')throw Error('Invalid token header');
  let key=(await publicKeys()).find(k=>k.kid===header.kid);
  if(!key)key=(await publicKeys(true)).find(k=>k.kid===header.kid);
  if(!key||key.kty!=='RSA'||(key.use&&key.use!=='sig')||(key.alg&&key.alg!=='RS256'))throw Error('Invalid signing key');
  const publicKey=createPublicKey({key,format:'jwk'});
  if(!verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),publicKey,Buffer.from(parts[2],'base64url')))throw Error('Invalid signature');
  const c=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8')),now=Math.floor(Date.now()/1000);
  if(!['https://accounts.google.com','accounts.google.com'].includes(c.iss)||c.aud!==clientId||
    (c.azp&&c.azp!==clientId)||!Number.isFinite(c.exp)||c.exp<=now||!Number.isFinite(c.iat)||c.iat>now+60||
    typeof c.nonce!=='string'||!equal(c.nonce,nonce)||c.email_verified!==true||
    typeof c.sub!=='string'||!/^\d{1,255}$/.test(c.sub)||typeof c.email!=='string')throw Error('Invalid identity claims');
  return {sub:c.sub,email:c.email.trim().toLowerCase()};
}
export async function bindOwner(identity:{sub:string,email:string}){
  if(friendEmails().includes(identity.email)&&identity.email!==googleAllowedEmail()){
    const key='friend:'+identity.email;
    await query('INSERT INTO google_accounts(owner,subject,email,created) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[key,identity.sub,identity.email,new Date().toISOString()]);
    const [row]=await query('SELECT subject FROM google_accounts WHERE owner=$1',[key]);
    return row?.subject===identity.sub;
  }
  if(!equal(identity.email,googleAllowedEmail()))return false;
  await query('INSERT INTO google_accounts(owner,subject,email,created) VALUES($1,$2,$3,$4) ON CONFLICT(owner) DO NOTHING',
    ['owner',identity.sub,identity.email,new Date().toISOString()]);
  const [owner]=await query('SELECT subject FROM google_accounts WHERE owner=$1',['owner']);
  if(owner?.subject!==identity.sub)return false;
  await query('UPDATE google_accounts SET email=$1 WHERE owner=$2',[identity.email,'owner']);
  return true;
}
