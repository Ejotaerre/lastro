import { objectRecord } from "../../../../../lib/local/cloud-data";
import { CloudError, readJson, reply, route } from "../../../../../lib/server/http";
import { confirmUpload } from "../../../../../lib/server/objects";
import { requireMember } from "../../../../../lib/server/session";

export const runtime = "nodejs";

export function POST(request: Request) {
  return route(async () => {
    const actor = await requireMember(request);
    const input = await readJson(request, 1024);
    if (!objectRecord(input) || typeof input.id !== "string") throw new CloudError(400, "Original inválido.");
    await confirmUpload(actor, input.id);
    return reply({ confirmed: true });
  });
}
