import { withService } from '@/server/route';
import { parseSlot } from '@/server/saveService';

export async function GET(_req: Request, ctx: { params: Promise<{ slot: string }> }) {
  const { slot } = await ctx.params;
  return withService((svc, uid) => svc.load(uid, parseSlot(slot)));
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ slot: string }> }) {
  const { slot } = await ctx.params;
  return withService((svc, uid) => svc.remove(uid, parseSlot(slot)));
}
