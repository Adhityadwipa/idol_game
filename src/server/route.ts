// Pembantu route handler: autentikasi + service + penanganan error.
import { NextResponse } from 'next/server';
import { createServerSupabase } from './supabase';
import { createSupabaseRepo } from './supabaseRepo';
import { createSaveService, ServiceError, type SaveService } from './saveService';

export async function withService(fn: (svc: SaveService, userId: string) => Promise<unknown>): Promise<NextResponse> {
  const db = await createServerSupabase();
  if (!db) return NextResponse.json({ error: 'err.noSupabase' }, { status: 501 });
  const { data } = await db.auth.getUser();
  if (!data.user) return NextResponse.json({ error: 'err.unauthorized' }, { status: 401 });
  try {
    const out = await fn(createSaveService(createSupabaseRepo(db)), data.user.id);
    return NextResponse.json(out ?? { ok: true });
  } catch (e) {
    if (e instanceof ServiceError) return NextResponse.json({ error: e.key }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: 'err.server' }, { status: 500 });
  }
}
