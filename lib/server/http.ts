export class CloudError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function reply(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}

export async function route(run: () => Promise<Response>) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof CloudError) return reply({ error: error.message }, error.status);
    return reply({ error: "Nuvem indisponível. A cópia local continua no navegador." }, 503);
  }
}

export function requireOrigin(request: Request) {
  if (request.headers.get("origin") !== process.env.LASTRO_ORIGIN) {
    throw new CloudError(403, "Origem não autorizada.");
  }
}

export async function readJson(request: Request, limit = 128 * 1024): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    throw new CloudError(415, "Envie JSON.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new CloudError(400, "Envio incompleto.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let received = 0;
  let payload = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > limit) {
        await reader.cancel();
        throw new CloudError(413, "A cópia excede o limite de sincronização.");
      }
      payload += decoder.decode(value, { stream: true });
    }
    return JSON.parse(payload + decoder.decode());
  } catch (error) {
    if (error instanceof CloudError) throw error;
    throw new CloudError(400, "Envio inválido.");
  } finally {
    reader.releaseLock();
  }
}
