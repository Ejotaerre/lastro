import { type ProcessResult, type Tribunal, parseDataJud } from "./datajud.ts";
import { readBounded } from "./refresh.ts";

const requests = new Map<string, { until: number; request: Promise<ProcessResult> }>();
const maxPerMinute = 12;
let windowStart = 0;
let count = 0;

export function consultDataJud(tribunal: Tribunal, number: string): Promise<ProcessResult> {
  const key = process.env.DATAJUD_API_KEY?.trim();
  if (!key) return Promise.resolve({ status: "disabled" });
  const now = Date.now();
  for (const [id, request] of requests) {
    if (request.until <= now) requests.delete(id);
  }
  const id = tribunal + ":" + number;
  const cached = requests.get(id);
  if (cached) return cached.request;
  if (now - windowStart >= 60_000) {
    windowStart = now;
    count = 0;
  }
  if (count >= maxPerMinute || requests.size >= 60) return Promise.resolve({ status: "limited" });
  count++;

  const request = (async (): Promise<ProcessResult> => {
    try {
      const response = await fetch("https://api-publica.datajud.cnj.jus.br/api_publica_" + tribunal + "/_search", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(8_000),
        cache: "no-store",
        headers: { Authorization: "APIKey " + key, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          size: 5,
          track_total_hits: false,
          query: { bool: { filter: [{ term: { numeroProcesso: number } }, { term: { nivelSigilo: 0 } }] } },
          _source: ["tribunal", "numeroProcesso", "nivelSigilo", "grau", "classe.nome", "orgaoJulgador.nome", "dataAjuizamento", "dataHoraUltimaAtualizacao", "movimentos.codigo", "movimentos.nome", "movimentos.dataHora"],
        }),
      });
      if (!response.ok || !response.headers.get("content-type")?.includes("json")) return { status: "unavailable" };
      const body = JSON.parse(await readBounded(response.body, 512 * 1024)) as unknown;
      return parseDataJud(body, number, tribunal, new Date().toISOString());
    } catch {
      return { status: "unavailable" };
    }
  })();

  requests.set(id, { until: now + 2 * 60_000, request });
  void request.then((result) => {
    if (result.status === "unavailable" && requests.get(id)?.request === request) requests.delete(id);
  });
  return request;
}
