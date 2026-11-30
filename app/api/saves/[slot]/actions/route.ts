import { withService } from '@/server/route';
import { parseSlot } from '@/server/saveService';

/** Kirim aksi; divalidasi Zod & dihitung di server (SPEC §18.3–18.4). */
export async function POST(req: Request, ctx: { params: Promise<{ slot: string }> }) {
  const { slot } = await ctx.params;
  const action = (await req.json()) as unknown;
  return withService((svc, uid) => svc.act(uid, parseSlot(slot), action));
}
