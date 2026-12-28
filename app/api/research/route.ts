import { isSourceId } from "../../../lib/research/catalog";
import { cnjNumber, isTribunal } from "../../../lib/research/datajud";
import { consultDataJud } from "../../../lib/research/datajud.server";
import { readBounded, refreshSource } from "../../../lib/research/refresh";

import { requireMember } from "../../../lib/server/session";
import { CloudError } from "../../../lib/server/http";
export const runtime = "nodejs";

function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin &&
      origin !== new URL(request.url).origin &&
      origin !== process.env.LASTRO_ORIGIN)
  )
    return reply({ status: "invalid" }, 403);
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    return reply({ status: "invalid" }, 415);
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await readBounded(request.body, 1_024));
    if (!body || typeof body !== "object" || Array.isArray(body))
      return reply({ status: "invalid" }, 400);
  } catch {
    return reply({ status: "invalid" }, 400);
  }

  if (
    body.action === "refresh" &&
    Object.keys(body).length === 2 &&
    isSourceId(body.sourceId)
  ) {
    return reply(await refreshSource(body.sourceId));
  }
  if (
    body.action === "process" &&
    Object.keys(body).length === 4 &&
    body.consent === true &&
    isTribunal(body.tribunal)
  ) {
    const number = cnjNumber(body.number);
    if (number) {
      if (!process.env.DATAJUD_API_KEY) return reply({ status: "disabled" });
      try {
        await requireMember(request, true);
      } catch (error) {
        return reply(
          { status: "private" },
          error instanceof CloudError ? error.status : 503,
        );
      }
      return reply(await consultDataJud(body.tribunal, number));
    }
  }
  return reply({ status: "invalid" }, 400);
}
