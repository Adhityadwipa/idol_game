import { z } from 'zod';
import { withService } from '@/server/route';
import { parseSlot } from '@/server/saveService';

const Create = z.object({ slot: z.number().int(), agencyName: z.string().min(1).max(30), color: z.string().max(7), legacyFrom: z.number().int().optional() });

export async function GET() {
  return withService((svc, uid) => svc.list(uid));
}

export async function POST(req: Request) {
  const body = Create.parse(await req.json());
  return withService((svc, uid) => svc.create(uid, parseSlot(body.slot), body.agencyName, body.color, undefined, body.legacyFrom === undefined ? undefined : parseSlot(body.legacyFrom)));
}
