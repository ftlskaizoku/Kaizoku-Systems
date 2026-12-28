import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const base=process.env.TEST_URL||'http://localhost:3000';
assert.ok(process.env.APP_PASSWORD,'APP_PASSWORD is required');
const denied=await fetch(base+'/api/system');assert.equal(denied.status,401);
const login=await fetch(base+'/api/login',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},
  body:JSON.stringify({password:process.env.APP_PASSWORD})});
assert.equal(login.status,200,'Login failed');
const cookie=login.headers.get('set-cookie').split(';')[0];
const headers={Cookie:cookie,Origin:base,'Content-Type':'application/json'};
const id='smoke-'+randomUUID();
async function post(path,body){
  const r=await fetch(base+path,{method:'POST',headers,body:JSON.stringify(body)});
  assert.equal(r.status,200,path+': '+await r.text());
}
try{
  await post('/api/system/save',{kind:'reviews',id,data:{test:true}});
  const records=await (await fetch(base+'/api/system?kind=reviews',{headers})).json();
  assert.ok(records.some(r=>r.id===id));
  const history=await (await fetch(base+'/api/history/status',{headers})).json();
  assert.equal(typeof history.bars,'number');
  const page=await fetch(base+'/',{headers});assert.equal(page.status,200);
  const asset=await fetch(base+'/legacy/coach.js',{headers});assert.equal(asset.status,200);
  assert.equal((await fetch(base+'/legacy/coach.js')).status,401);
  console.log('Authenticated API, protected assets and history verified. Candles:',history.bars);
}finally{await post('/api/system/delete',{kind:'reviews',id})}
