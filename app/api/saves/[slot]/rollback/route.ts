import { z } from 'zod';
import { withService } from '@/server/route';
import { parseSlot } from '@/server/saveService';

export async function GET(_req: Request, ctx: { params: Promise<{ slot: string }> }) {
  const { slot } = await ctx.params;
  return withService((svc, uid) => svc.snapshots(uid, parseSlot(slot)));
}

export async function POST(req: Request, ctx: { params: Promise<{ slot: string }> }) {
  const { slot } = await ctx.params;
  const { snapshot_id } = z.object({ snapshot_id: z.number().int() }).parse(await req.json());
  return withService((svc, uid) => svc.rollback(uid, parseSlot(slot), snapshot_id));
}
