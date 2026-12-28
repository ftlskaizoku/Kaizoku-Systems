import { authConfigured, isAuthenticated } from '@/lib/auth';
import { googleConfig } from '@/lib/google';
import { redirect } from 'next/navigation';
import LoginForm from './LoginForm';
export const dynamic='force-dynamic';
const errors:Record<string,string>={
  google_unavailable:'Google sign-in is not configured yet.',
  google_denied:'Google sign-in was cancelled.',
  google_not_allowed:'This Google account is not authorized for the private workspace.',
  google_state:'The sign-in request expired or its cookie was rejected. Start again from this site.',
  google_cookie:'The browser did not return the sign-in cookie. Start again from this site and allow its cookies.',
  google_exchange:'Google could not complete the code exchange. Check the OAuth client ID, secret and redirect URI in Vercel.',
  google_identity:'The Google identity token could not be verified. Try again and check the Vercel function logs if it persists.',
  google_storage:'The workspace database could not be reached. Check DATABASE_URL and the Neon connection in Vercel.',
  google_failed:'Google sign-in could not be verified. Please try again.'
};
export default async function Login({searchParams}:{searchParams:Promise<{error?:string}>}){
  if(await isAuthenticated())redirect('/');
  const error=(await searchParams).error,google=!!googleConfig(),password=authConfigured();
  return <main className="login-page"><section className="login-card">
    <div className="eyebrow">Kaizoku Systems</div><h1>Private workspace</h1>
    <p className="mut">Sign in to access your replay, journal and strategy data.</p>
    {error&&Object.hasOwn(errors,error)&&<p role="alert" className="negative">{errors[error]}</p>}
    {google&&<><a className="google-button" href="/api/auth/google/start">
      <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
        <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11.1a9.5 9.5 0 0 1-4.1 6.2v5.2h6.7c3.9-3.6 5.9-8.7 5.9-15.1z"/>
        <path fill="#34A853" d="M24 44c5.6 0 10.3-1.9 13.7-5.1l-6.7-5.2a12.4 12.4 0 0 1-18.4-6.5H5.7v5.4A20 20 0 0 0 24 44z"/>
        <path fill="#FBBC05" d="M12.6 27.2a12 12 0 0 1 0-7.4v-5.4H5.7a20 20 0 0 0 0 18.2z"/>
        <path fill="#EA4335" d="M24 11.5c3 0 5.7 1 7.8 3.1l5.8-5.8A19.7 19.7 0 0 0 24 3.5 20 20 0 0 0 5.7 14.4l6.9 5.4A12 12 0 0 1 24 11.5z"/>
      </svg> Continue with Google
    </a><p className="mut google-note">Your first sign-in registers the authorized owner account.</p></>}
    {!google&&<><button className="google-button" disabled>Continue with Google</button>
      <p className="mut google-note">Google sign-in is awaiting OAuth configuration.</p></>}
    {google&&password&&<div className="login-divider"><span>or use password</span></div>}
    {password&&<LoginForm/>}
    {!google&&!password&&<p className="coachnext">Configure Google OAuth or the password login and set SESSION_SECRET in your environment.</p>}
  </section></main>;
}
