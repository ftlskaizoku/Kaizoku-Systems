// Run from the project root: node path/to/install.mjs
import fs from 'node:fs';
const from=new URL('./files/',import.meta.url);
const route='app/legacy/[file]/route.ts',boot='app/WorkspaceBootstrap.tsx';
for(const [f,names] of [[boot,['chart-pro.js','pine.js','draw.js','fx-layout.js','study.js','trade.js','home.js']],[route,['chart-pro.js','pine.js','pine-worker.js','pinets.min.browser.js','draw.js','fx-layout.js','study.js','trade.js','home.js']]]){
  let s=fs.readFileSync(f,'utf8');
  const add=names.filter(n=>!s.includes(`'${n}'`));
  if(!add.length)continue;
  const next=s.replace(/('appearance\.js'[^\]]*)\]/,(m,a)=>a+add.map(n=>`,'${n}'`).join('')+']');
  if(next===s){console.error('Could not update '+f+'. Nothing was copied for it.');process.exit(1)}
  fs.writeFileSync(f,next);
}
for(const n of fs.readdirSync(from))fs.copyFileSync(new URL(n,from),'src/legacy/'+n);
console.log('Installed. Run npm run build, then commit and push.');
