// Keep browser storage as a fast working cache, and mirror Kaizoku records to
// the signed-in user's database. Existing browser data is imported once when
// the database has no browser-state record for this user.
(()=>{
  const endpoint='/api/system',recordId='browser-state',prefix='kaizoku-';
  const status=()=>{
    let el=document.getElementById('kz-storage-status');
    if(!el){el=document.createElement('div');el.id='kz-storage-status';el.setAttribute('role','status');
      el.style.cssText='position:fixed;right:12px;bottom:12px;z-index:1000;padding:7px 10px;border:1px solid #334155;border-radius:8px;background:#111827;color:#cbd5e1;font:12px system-ui;box-shadow:0 4px 16px #0005';document.body.append(el)}
    return el;
  };
  const announce=(text,bad=false)=>{const el=status();el.textContent=text;el.style.color=bad?'#fda4af':'#cbd5e1';el.style.display='block';
    clearTimeout(el._hide);if(!bad)el._hide=setTimeout(()=>{el.style.display='none'},2200)};
  const keys=()=>Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k&&k.startsWith(prefix));
  const snapshot=()=>Object.fromEntries(keys().map(k=>[k,localStorage.getItem(k)]));
  let timer=null,chain=Promise.resolve(),dirty=false;
  const flush=()=>{
    clearTimeout(timer);timer=null;if(!dirty)return chain;
    const items=snapshot(),body=JSON.stringify({version:1,items});
    if(body.length>3400000){announce('Workspace save is too large. Export a backup before adding more data.',true);return chain}
    dirty=false;
    chain=chain.catch(()=>{}).then(async()=>{
      const r=await fetch(endpoint+'/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'settings',id:recordId,data:{version:1,items}})});
      if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Database save failed');
      announce('Workspace saved to your database');
    }).catch(e=>{dirty=true;announce('Workspace database save failed: '+e.message,true)});
    return chain;
  };
  const queue=()=>{dirty=true;clearTimeout(timer);timer=setTimeout(flush,650)};
  window.kzInitWorkspaceStorage=async()=>{
    let response;
    try{response=await fetch(endpoint+'?kind=settings',{cache:'no-store'})}catch{throw Error('Could not reach workspace storage')}
    if(!response.ok)throw Error('Could not load workspace storage ('+response.status+')');
    const rows=await response.json(),saved=Array.isArray(rows)?rows.find(x=>x.id===recordId):null;
    if(saved&&saved.data&&saved.data.version===1&&saved.data.items&&typeof saved.data.items==='object'){
      for(const k of keys())localStorage.removeItem(k);
      for(const [k,v] of Object.entries(saved.data.items))if(k.startsWith(prefix)&&typeof v==='string')localStorage.setItem(k,v);
      announce('Workspace loaded from your database');
    }else{
      const existing=snapshot();
      if(Object.keys(existing).length){dirty=true;await flush();announce('Existing browser workspace copied to your database')}
      else announce('Workspace storage connected');
    }
    const proto=Storage.prototype,set=proto.setItem,remove=proto.removeItem,clear=proto.clear;
    proto.setItem=function(k,v){set.call(this,k,v);if(this===localStorage&&String(k).startsWith(prefix))queue()};
    proto.removeItem=function(k){remove.call(this,k);if(this===localStorage&&String(k).startsWith(prefix))queue()};
    proto.clear=function(){const had=this===localStorage&&keys().length>0;clear.call(this);if(had)queue()};
    window.addEventListener('online',()=>{if(dirty)flush()});
  };
})();
