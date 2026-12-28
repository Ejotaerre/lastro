import { uuidPattern } from "../../../../lib/local/cloud-data";
import { applyChange, listCases, parseChange } from "../../../../lib/server/cases";
import { CloudError, readJson, reply, route } from "../../../../lib/server/http";
import { requireMember } from "../../../../lib/server/session";

export const runtime = "nodejs";

export function GET(request: Request) {
  return route(async () => {
    const actor = await requireMember(request);
    const cursor = new URL(request.url).searchParams.get("after");
    if (cursor && !uuidPattern.test(cursor)) throw new CloudError(400, "Página inválida.");
    return reply(await listCases(actor, cursor || null));
  });
}

export function POST(request: Request) {
  return route(async () => {
    const actor = await requireMember(request);
    const result = await applyChange(actor, parseChange(await readJson(request)));
    return reply(result, result.status);
  });
}
