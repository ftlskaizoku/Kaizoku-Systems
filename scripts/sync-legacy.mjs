import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=process.argv[2]||path.resolve(root,'../replay-companion');
fs.mkdirSync(path.join(root,'src/legacy'),{recursive:true});
for(const name of ['app.js','replay.js','system.js','coach.js','appearance.js','custom-indicators.js','lightweight-charts.js','LIGHTWEIGHT-CHARTS-LICENSE.txt','dr_idr_fxreplay.pine']){
  let content=fs.readFileSync(path.join(source,name),'utf8');
  if(name==='app.js')content=content.replaceAll("fetch('/indicator')","fetch('/api/indicator')");
  if(name==='app.js')content=content.replaceAll('4_000_000','2_000_000');
  if(name==='app.js')content=content.replace(
    "const r=await post('/api/import',rows);await refresh();status(r.count+' records imported.')",
    "let count=0;for(const row of rows){await post('/api/import',[row]);count++}await refresh();status(count+' records imported.')"
  );
  if(name==='replay.js'){
    const start=content.indexOf('async function historyStatus()');
    const end=content.indexOf('\nhistoryStatus();',start)+'\nhistoryStatus();'.length;
    if(start<0||end<start)throw Error('History controls not found');
    content=content.slice(0,start)+fs.readFileSync(path.join(root,'scripts/history-client.js'),'utf8')+content.slice(end);
  }
  fs.writeFileSync(path.join(root,'src/legacy',name),content);
}
let html=fs.readFileSync(path.join(source,'index.html'),'utf8');
html=html.match(/<body>([\s\S]*?)<script src="\/app.js">/i)[1];
html=html.replaceAll('href="/indicator"','href="/api/indicator"');
html=html.replace('<strong>Replay</strong><span>COMPANION</span>','<strong>Kaizoku</strong><span>SYSTEMS</span>');
html=html.replace('</a></header>','</a><button id="signout" class="signout">Sign out</button></header>');
fs.mkdirSync(path.join(root,'src'),{recursive:true});
fs.writeFileSync(path.join(root,'src/workspace.html'),html);
fs.mkdirSync(path.join(root,'app'),{recursive:true});
fs.copyFileSync(path.join(source,'style.css'),path.join(root,'app/globals.css'));
