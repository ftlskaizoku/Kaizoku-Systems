import { NextRequest, NextResponse } from 'next/server';
import { COOKIE, cookieOptions, sameOrigin } from '@/lib/auth';
export async function POST(req:NextRequest){
  if(!sameOrigin(req))return NextResponse.json({error:'Invalid origin'},{status:403});
  const res=NextResponse.json({ok:true});res.cookies.set(COOKIE,'',{...cookieOptions(),maxAge:0});return res;
}
