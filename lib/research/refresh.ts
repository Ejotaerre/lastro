import { sourceCatalog, stjDownloads, type ResearchEntry, type SourceId } from "./catalog.ts";
import { ingestLaw, ingestStj } from "./ingest.ts";

export async function readBounded(stream: ReadableStream<Uint8Array> | null, limit: number, encoding = "utf-8") {
  if (!stream) throw new Error("Corpo ausente");
  const reader = stream.getReader();
  const decoder = new TextDecoder(encoding, { fatal: true });
  let bytes = 0;
  let result = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return result + decoder.decode();
      bytes += value.byteLength;
      if (bytes > limit) throw new Error("Corpo excede o limite permitido");
      result += decoder.decode(value, { stream: true });
    }
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

async function fetchSource(url: string, kind: "html" | "csv") {
  const response = await fetch(url, {
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
    headers: { Accept: kind === "html" ? "text/html" : "text/csv,application/octet-stream" },
  });
  const type = response.headers.get("content-type") || "";
  if (!response.ok || (kind === "html" ? !type.includes("text/html") : type.includes("text/html"))) {
    throw new Error("Formato inesperado da fonte");
  }
  return readBounded(response.body, 6 * 1024 * 1024, /(?:iso-8859-1|windows-1252)/i.test(type) ? "windows-1252" : "utf-8");
}

type Refresh = { status: "ok"; entries: ResearchEntry[] } | { status: "unavailable" };
const cache = new Map<SourceId, { until: number; request: Promise<Refresh> }>();

export function refreshSource(source: SourceId): Promise<Refresh> {
  const cached = cache.get(source);
  if (cached && cached.until > Date.now()) return cached.request;

  const request = (async (): Promise<Refresh> => {
    try {
      if (source === "stj") {
        const [themes, proceedings] = await Promise.all([
          fetchSource(stjDownloads.themes, "csv"),
          fetchSource(stjDownloads.proceedings, "csv"),
        ]);
        return { status: "ok", entries: ingestStj(themes, proceedings, new Date().toISOString()) };
      }
      const html = await fetchSource(sourceCatalog[source].url, "html");
      return { status: "ok", entries: ingestLaw(source, html, new Date().toISOString()) };
    } catch {
      return { status: "unavailable" };
    }
  })();
  cache.set(source, { until: Date.now() + 10 * 60_000, request });
  void request.then((result) => {
    const stored = cache.get(source);
    if (result.status === "unavailable" && stored?.request === request) stored.until = Date.now() + 15_000;
  });
  return request;
}
