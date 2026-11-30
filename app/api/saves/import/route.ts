import { withService } from '@/server/route';

/** Pindahkan save mode lokal ke akun saat login pertama (Fase 4). */
export async function POST(req: Request) {
  const body = (await req.json()) as { saves?: { slot: 1 | 2 | 3; state: unknown }[] };
  return withService((svc, uid) => svc.importLocal(uid, (body.saves ?? []) as never));
}
