import { uuidPattern } from "../../../../../lib/local/cloud-data";
import { applyChange, findCase, parseChange } from "../../../../../lib/server/cases";
import { CloudError, readJson, reply, route } from "../../../../../lib/server/http";
import { requireMember } from "../../../../../lib/server/session";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export function GET(request: Request, context: Context) {
  return route(async () => {
    const actor = await requireMember(request);
    const { id } = await context.params;
    if (!uuidPattern.test(id)) throw new CloudError(404, "Cópia não encontrada.");
    return reply(await findCase(actor, id));
  });
}

export function PATCH(request: Request, context: Context) {
  return route(async () => {
    const actor = await requireMember(request);
    const { id } = await context.params;
    if (!uuidPattern.test(id)) throw new CloudError(404, "Cópia não encontrada.");
    const result = await applyChange(actor, parseChange(await readJson(request), id));
    return reply(result, result.status);
  });
}
