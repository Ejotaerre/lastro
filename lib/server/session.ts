import { createNeonAuth } from "@neondatabase/auth/next/server";
import { preflight } from "./env.mjs";
import { CloudError, requireOrigin } from "./http";

export type Member = { userId: string; workspaceId: string };

export function cloudEnabled() {
  return process.env.LASTRO_CLOUD_ENABLED === "1" && preflight(process.env).ok;
}

export function originalsEnabled() {
  return cloudEnabled() && process.env.LASTRO_ORIGINALS_ENABLED === "1";
}

export function authProvider() {
  if (!cloudEnabled()) throw new CloudError(404, "Sincronização desativada.");
  return createNeonAuth({
    baseUrl: process.env.NEON_AUTH_BASE_URL!,
    cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET!, sessionDataTtl: 1 },
  });
}

export function memberFor(userId?: string): Member {
  if (!userId) throw new CloudError(401, "Entre novamente para acessar sua cópia.");
  if (userId !== process.env.LASTRO_OWNER_ID) {
    throw new CloudError(403, "Esta conta não tem acesso ao espaço privado.");
  }
  return { userId, workspaceId: userId };
}

export async function requireMember(request: Request, bootstrap = false): Promise<Member> {
  const auth = authProvider();
  if (!["GET", "HEAD"].includes(request.method)) requireOrigin(request);
  const { data } = await auth.getSession();
  const member = memberFor(data?.user?.id);
  if (!bootstrap && request.headers.get("x-lastro-member") !== member.workspaceId) {
    throw new CloudError(403, "A sessão mudou. Abra novamente o painel de nuvem.");
  }
  return member;
}
