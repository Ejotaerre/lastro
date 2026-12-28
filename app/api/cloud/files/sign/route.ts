import { readJson, reply, route } from "../../../../../lib/server/http";
import { reserveUpload } from "../../../../../lib/server/objects";
import { requireMember } from "../../../../../lib/server/session";

export const runtime = "nodejs";

export function POST(request: Request) {
  return route(async () => {
    const actor = await requireMember(request);
    return reply(await reserveUpload(actor, await readJson(request, 1024)), 201);
  });
}
