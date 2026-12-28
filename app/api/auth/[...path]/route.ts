import { CloudError, requireOrigin, route } from "../../../../lib/server/http";
import { authProvider } from "../../../../lib/server/session";

export const runtime = "nodejs";

// The owner is provisioned in Neon Auth. This proxy only exposes session access.
export function POST(request: Request, context: { params: Promise<{ path: string[] }> }) {
  return route(async () => {
    const { path } = await context.params;
    if (!["sign-in/email", "sign-out"].includes(path.join("/"))) {
      throw new CloudError(404, "Rota de login ausente.");
    }
    requireOrigin(request);
    const response = await authProvider().handler().POST(request, context);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  });
}
