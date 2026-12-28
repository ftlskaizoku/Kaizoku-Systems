import { authConfigured, isAuthenticated } from '@/lib/auth';
import { redirect } from 'next/navigation';
import LoginForm from './LoginForm';
export const dynamic='force-dynamic';
export default async function Login(){
  if(await isAuthenticated())redirect('/');
  return <main className="login-page"><section className="login-card">
    <div className="eyebrow">Kaizoku Systems</div><h1>Private workspace</h1>
    <p className="mut">Sign in to access your replay, journal and strategy data.</p>
    {authConfigured()?<LoginForm/>:<p className="coachnext">Set APP_PASSWORD and SESSION_SECRET to at least 16 and 32 characters respectively in your environment.</p>}
  </section></main>;
}
