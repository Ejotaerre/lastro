import { reply, route } from "../../../../../lib/server/http";
import { removeOriginal, signDownload } from "../../../../../lib/server/objects";
import { requireMember } from "../../../../../lib/server/session";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export function POST(request: Request, context: Context) {
  return route(async () => {
    const actor = await requireMember(request);
    const { id } = await context.params;
    return reply(await signDownload(actor, id));
  });
}

export function DELETE(request: Request, context: Context) {
  return route(async () => {
    const actor = await requireMember(request);
    const { id } = await context.params;
    await removeOriginal(actor, id);
    return reply({ deleted: true });
  });
}
