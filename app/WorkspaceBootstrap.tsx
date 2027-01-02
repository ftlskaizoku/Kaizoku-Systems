'use client';
import { useEffect, useState } from 'react';
declare global { interface Window { __kaizokuBoot?: Promise<void> } }
const scripts=['lightweight-charts.js','app.js','replay.js','system.js','coach.js','rules.js','custom-indicators.js','appearance.js','insights.js','upgrades.js','chart-pro.js','pine.js','draw.js','fx-layout.js','study.js','trade.js','home.js','trade-journal.js','backtests.js','journal.js','risk.js','ai-review.js'];
function boot(){
  if(!window.__kaizokuBoot)window.__kaizokuBoot=(async()=>{
    await new Promise<void>((resolve,reject)=>{
      const script=document.createElement('script');script.src='/legacy/workspace-storage.js';
      script.onload=()=>resolve();script.onerror=()=>reject(Error('Could not load workspace storage'));
      document.body.appendChild(script);
    });
    await (window as typeof window & { kzInitWorkspaceStorage?:()=>Promise<void> }).kzInitWorkspaceStorage?.();
    for(const file of scripts)await new Promise<void>((resolve,reject)=>{
      const script=document.createElement('script');script.src='/legacy/'+file;
      script.onload=()=>resolve();script.onerror=()=>reject(Error('Could not load '+file));
      document.body.appendChild(script);
    });
  })();
  return window.__kaizokuBoot;
}
export default function WorkspaceBootstrap(){
  const [error,setError]=useState('');
  useEffect(()=>{
    boot().then(()=>{
      const button=document.getElementById('signout');
      if(button)button.onclick=async()=>{
        const r=await fetch('/api/logout',{method:'POST'});
        if(r.ok)window.location.assign('/login');
      };
    }).catch(e=>setError(e.message));
  },[]);
  return error?<p role="alert">{error}. Reload the page to retry.</p>:null;
}
