import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/server/supabase';

/** Tujuan link verifikasi email / magic link / reset password. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const next = url.searchParams.get('next') ?? '/';
  const db = await createServerSupabase();
  if (db && code) await db.auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL(next.startsWith('/') ? next : '/', url.origin));
}
