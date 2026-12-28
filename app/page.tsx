import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { redirect } from 'next/navigation';
import { isAuthenticated } from '@/lib/auth';
import WorkspaceBootstrap from './WorkspaceBootstrap';
export const dynamic='force-dynamic';
export default async function Workspace(){
  if(!await isAuthenticated())redirect('/login');
  const markup=await readFile(path.join(process.cwd(),'src/workspace.html'),'utf8');
  return <><div dangerouslySetInnerHTML={{__html:markup}} /><WorkspaceBootstrap /></>;
}
