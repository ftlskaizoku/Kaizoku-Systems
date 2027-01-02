import { isAuthenticated } from '@/lib/auth';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
const allowed=new Set(['workspace-storage.js','lightweight-charts.js','app.js','replay.js','system.js','coach.js','rules.js','custom-indicators.js','appearance.js','insights.js','upgrades.js','chart-pro.js','pine.js','pine-worker.js','pinets.min.browser.js','draw.js','fx-layout.js','study.js','trade.js','home.js','trade-journal.js','backtests.js','journal.js','risk.js','ai-review.js']);
export const dynamic='force-dynamic';
export async function GET(_req:Request,ctx:{params:Promise<{file:string}>}){
  if(!await isAuthenticated())return new Response('Sign in required',{status:401});
  const {file}=await ctx.params;if(!allowed.has(file))return new Response('Not found',{status:404});
  const body=await readFile(path.join(process.cwd(),'src/legacy',file),'utf8');
  return new Response(body,{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
