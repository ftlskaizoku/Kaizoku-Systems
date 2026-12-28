'use client';
import { useState } from 'react';
export default function LoginForm(){
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  return <form onSubmit={async e=>{
    e.preventDefault();setBusy(true);setError('');
    const password=new FormData(e.currentTarget).get('password');
    try{
      const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});
      if(!r.ok)throw Error((await r.json()).error||'Sign in failed');
      window.location.assign('/');
    }catch(e){setError(e instanceof Error?e.message:'Sign in failed');setBusy(false)}
  }}><label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={1024}/></label>
  <button className="primary" disabled={busy}>{busy?'Signing in…':'Sign in'}</button>
  {error&&<p role="alert" className="negative">{error}</p>}</form>;
}
