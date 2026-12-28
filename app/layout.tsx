import './globals.css';
import './hosting.css';
import './theme.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Kaizoku Systems', description: 'Private gold replay and strategy workspace' };
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="en"><head><meta name="local-token" content="" /></head><body>{children}</body></html>;
}
