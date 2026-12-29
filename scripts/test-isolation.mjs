// Run against a local dev server started with the same environment variables.
import assert from 'node:assert/strict';
import {createHmac,randomUUID} from 'node:crypto';

const base=process.env.TEST_URL||'http://localhost:3000';
const friends=(process.env.FRIEND_EMAILS||'').split(',').map(e=>e.trim().toLowerCase()).filter(Boolean);
if(!process.env.SESSION_SECRET||process.env.SESSION_SECRET.length<32||!process.env.GOOGLE_ALLOWED_EMAIL||friends.length<2)
  throw Error('Set SESSION_SECRET, GOOGLE_ALLOWED_EMAIL, and at least two FRIEND_EMAILS before running this check.');
const cookie=(email,sub)=>{
  const body=Buffer.from(JSON.stringify({provider:'google',sub,email,exp:Math.floor(Date.now()/1000)+600})).toString('base64url');
  return 'kaizoku_session=v2.'+body+'.'+createHmac('sha256',process.env.SESSION_SECRET).update('session:'+body).digest('base64url');
};
const owner=cookie(process.env.GOOGLE_ALLOWED_EMAIL.trim().toLowerCase(),'isolation-owner');
const A=cookie(friends[0],'isolation-friend-a'),B=cookie(friends[1],'isolation-friend-b');
const call=async(who,path,body)=>{
  const r=await fetch(base+path,{method:body?'POST':'GET',headers:{Cookie:who,Origin:base,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
  return {status:r.status,text:await r.text()};
};
const id='isolation-'+randomUUID(),recordId=id;
const ownerMarker='OWNER-'+randomUUID(),friendMarker='FRIEND-'+randomUUID();
const trade={id,date:'2026-01-05T10:00',side:'Long'};
try{
  for(const [who,note] of [[owner,ownerMarker],[A,friendMarker]]){
    assert.equal((await call(who,'/api/save',{...trade,notes:note})).status,200);
    assert.equal((await call(who,'/api/system/save',{kind:'reviews',id:recordId,data:{note}})).status,200);
  }
  for(const path of ['/api/trades','/api/system','/api/backup']){
    const [o,x,y]=await Promise.all([owner,A,B].map(w=>call(w,path)));
    assert.ok(o.text.includes(ownerMarker)&&!o.text.includes(friendMarker),'owner '+path);
    assert.ok(x.text.includes(friendMarker)&&!x.text.includes(ownerMarker),'friend A '+path);
    assert.ok(!y.text.includes(ownerMarker)&&!y.text.includes(friendMarker),'friend B '+path);
  }
  await call(B,'/api/delete',{id});
  assert.ok((await call(A,'/api/trades')).text.includes(friendMarker),'friend B must not delete friend A trade');
  assert.ok((await call(owner,'/api/trades')).text.includes(ownerMarker),'friend B must not delete owner trade');
  assert.equal((await call(B,'/api/history/import-csv',{bars:[]})).status,403);
  assert.equal((await call(cookie('stranger@example.com','isolation-stranger'),'/api/trades')).status,401);
  console.log('Isolation test passed: owner and two friends see and change only their own journal data.');
}finally{
  for(const who of [owner,A,B]){
    await call(who,'/api/delete',{id});
    await call(who,'/api/system/delete',{kind:'reviews',id:recordId});
  }
}
