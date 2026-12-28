import { reply, route } from "../../../../lib/server/http";
import { cloudEnabled, originalsEnabled, requireMember } from "../../../../lib/server/session";

export const runtime = "nodejs";

export function GET(request: Request) {
  return route(async () => {
    if (!cloudEnabled()) return reply({ enabled: false });
    const actor = await requireMember(request, true);
    return reply({ enabled: true, member: actor.workspaceId, originals: originalsEnabled() });
  });
}
