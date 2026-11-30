import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabase } from '@/server/supabase';

const Bug = z.object({ message: z.string().min(1).max(2000), week: z.number().int().optional(), slot: z.number().int().optional() });

/** Tombol "Laporkan bug" (SPEC §18.4): melampirkan id save dan minggu. */
export async function POST(req: Request) {
  const body = Bug.parse(await req.json());
  const db = await createServerSupabase();
  if (!db) return NextResponse.json({ ok: false, error: 'err.noSupabase' }, { status: 501 });
  const { data } = await db.auth.getUser();
  if (!data.user) return NextResponse.json({ error: 'err.unauthorized' }, { status: 401 });
  const save = body.slot ? (await db.from('saves').select('id').eq('user_id', data.user.id).eq('slot', body.slot).maybeSingle()).data : null;
  const { error } = await db.from('bug_reports').insert({ user_id: data.user.id, save_id: save?.id ?? null, week: body.week ?? null, message: body.message });
  return NextResponse.json({ ok: !error });
}
