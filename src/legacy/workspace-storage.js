// Keep browser storage as a fast working cache, and mirror Kaizoku records to
// the signed-in user's database. Existing browser data is imported once when
// the database has no browser-state record for this user.
(()=>{
  const endpoint='/api/system',recordId='browser-state',prefix='kaizoku-';
  const status=()=>{
    let el=document.getElementById('kz-storage-status');
    if(!el){el=document.createElement('div');el.id='kz-storage-status';el.setAttribute('role','status');
      el.style.cssText='position:fixed;left:56px;bottom:100px;pointer-events:none;z-index:1000;padding:7px 10px;border:1px solid #334155;border-radius:8px;background:#111827;color:#cbd5e1;font:12px system-ui;box-shadow:0 4px 16px #0005';document.body.append(el)}
    return el;
  };
  const announce=(text,bad=false)=>{const el=status();el.textContent=text;el.style.color=bad?'#fda4af':'#cbd5e1';el.style.display='block';
    clearTimeout(el._hide);if(!bad)el._hide=setTimeout(()=>{el.style.display='none'},2200)};
  const keys=()=>Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k&&k.startsWith(prefix));
  const snapshot=()=>Object.fromEntries(keys().map(k=>[k,localStorage.getItem(k)]));
  // A large workspace is split into parts. The head record is written last, so a failed save never leaves half a copy
  const OWNER='kzsync-owner',DIRTY='kzsync-dirty',PART=1200000;
  let timer=null,chain=Promise.resolve(),dirty=false,owner='',stamp='',oldParts=[];
  const post=async(route,body)=>{const r=await fetch(endpoint+'/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'settings',...body})});
    if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Database save failed')};
  const flush=()=>{
    clearTimeout(timer);timer=null;if(!dirty)return chain;
    dirty=false;
    chain=chain.then(async()=>{
      const items=snapshot(),text=JSON.stringify(items),next=String(Date.now()),ids=[];
      if(text.length>PART)for(let n=0;n*PART<text.length;n++){ids.push(recordId+'.'+next+'.'+n);await post('save',{id:ids[n],data:{text:text.slice(n*PART,(n+1)*PART)}})}
      await post('save',{id:recordId,data:ids.length?{version:2,owner,stamp:next,parts:ids}:{version:1,owner,stamp:next,items}});
      stamp=next;const stale=oldParts;oldParts=ids;
      if(dirty)localStorage.setItem(DIRTY,stamp);else localStorage.removeItem(DIRTY);
      for(const id of stale)await post('delete',{id}).catch(()=>{});
      announce('Workspace saved to your database');
    }).catch(e=>{dirty=true;announce('Workspace database save failed: '+e.message,true);clearTimeout(timer);timer=setTimeout(flush,15000)});
    return chain;
  };
  const queue=()=>{dirty=true;localStorage.setItem(DIRTY,stamp||'none');clearTimeout(timer);timer=setTimeout(flush,650)};
  window.kzInitWorkspaceStorage=async()=>{
    let response;
    try{response=await fetch(endpoint+'?kind=settings',{cache:'no-store'})}catch{throw Error('Could not reach workspace storage')}
    if(!response.ok)throw Error('Could not load workspace storage ('+response.status+')');
    const rows=await response.json(),find=id=>rows.find(x=>x.id===id),head=find(recordId)?.data;
    let items=head?.items;
    if(head?.parts){const texts=head.parts.map(id=>find(id)?.data.text);
      if(texts.includes(undefined))throw Error('Saved workspace is incomplete. Restore it from a backup.');
      items=JSON.parse(texts.join(''));oldParts=head.parts}
    // Data left in this browser by another account is removed, never uploaded into this one
    const local=localStorage.getItem(OWNER),foreign=local&&local!==head?.owner;
    if(foreign){for(const k of keys())localStorage.removeItem(k);localStorage.removeItem(DIRTY)}
    owner=head?.owner||crypto.randomUUID();stamp=head?.stamp||'';
    // Changes that never reached the database (tab closed too soon) win, unless another device saved since
    const unsent=localStorage.getItem(DIRTY)===(stamp||'none');
    if(items&&!unsent){
      for(const k of keys())localStorage.removeItem(k);
      for(const [k,v] of Object.entries(items))if(k.startsWith(prefix)&&typeof v==='string')localStorage.setItem(k,v);
      localStorage.removeItem(DIRTY);announce('Workspace loaded from your database');
    }
    localStorage.setItem(OWNER,owner);
    if(!items||unsent||!head.owner){dirty=true;await flush()}
    const proto=Storage.prototype,set=proto.setItem,remove=proto.removeItem,clear=proto.clear;
    proto.setItem=function(k,v){set.call(this,k,v);if(this===localStorage&&String(k).startsWith(prefix))queue()};
    proto.removeItem=function(k){remove.call(this,k);if(this===localStorage&&String(k).startsWith(prefix))queue()};
    proto.clear=function(){const had=this===localStorage&&keys().length>0;clear.call(this);if(had)queue()};
    window.kzFlushStorage=flush;
    window.addEventListener('online',()=>{if(dirty)flush()});
  };
})();
