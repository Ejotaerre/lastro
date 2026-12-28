export const dataJudTerms =
  "https://formularios.cnj.jus.br/wp-content/uploads/2023/05/Termos-de-uso-api-publica-V1.1.pdf";
export const dataJudHelp = "https://datajud-wiki.cnj.jus.br/api-publica/";
export const tribunals = {
  tjsp: { name: "TJSP", url: "https://esaj.tjsp.jus.br/cpopg/open.do" },
  tjrj: { name: "TJRJ", url: "https://www3.tjrj.jus.br/consultaprocessual/" },
  tjmg: {
    name: "TJMG",
    url: "https://www.tjmg.jus.br/portal-tjmg/processos/consulta-processual/",
  },
  tjdft: {
    name: "TJDFT",
    url: "https://www.tjdft.jus.br/consultas/consultas-processuais",
  },
  trf1: {
    name: "TRF1",
    url: "https://processual.trf1.jus.br/consultaProcessual/",
  },
  trf3: {
    name: "TRF3",
    url: "https://web.trf3.jus.br/consultas/Internet/ConsultaProcessual",
  },
  trt2: { name: "TRT2", url: "https://pje.trt2.jus.br/consultaprocessual/" },
  trt15: { name: "TRT15", url: "https://pje.trt15.jus.br/consultaprocessual/" },
  tst: { name: "TST", url: "https://consultaprocessual.tst.jus.br/" },
  stj: { name: "STJ", url: "https://processo.stj.jus.br/processo/pesquisa/" },
} as const;

export type Tribunal = keyof typeof tribunals;
export function isTribunal(value: unknown): value is Tribunal {
  return typeof value === "string" && Object.hasOwn(tribunals, value);
}

export function cnjNumber(raw: unknown) {
  if (typeof raw !== "string") return undefined;
  const text = raw.trim();
  if (!/^(?:\d{20}|\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4})$/.test(text))
    return undefined;
  const number = text.replace(/\D/g, "");
  const ordered = number.slice(0, 7) + number.slice(9) + number.slice(7, 9);
  return BigInt(ordered) % 97n === 1n ? number : undefined;
}

export type ProcessRecord = {
  className?: string;
  filingDate?: string;
  lastUpdate?: string;
  courtUnit?: string;
  level?: string;
  movements: { code: number; name: string; at: string }[];
};

export type ProcessResult =
  | { status: "ok"; checkedAt: string; records: ProcessRecord[] }
  | { status: "empty"; checkedAt: string }
  | { status: "unavailable" | "disabled" | "limited" | "private" };

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function label(value: unknown) {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, 180)
    : undefined;
}

function timestamp(value: unknown) {
  return typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,7})?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(
      value,
    ) &&
    Number.isFinite(Date.parse(value))
    ? value
    : undefined;
}

const safeMovementNames: Record<number, true> = {
  26: true,
  36: true,
  51: true,
  60: true,
  110: true,
  196: true,
  246: true,
  861: true,
  848: true,
  123: true,
};

export function parseDataJud(
  raw: unknown,
  number: string,
  tribunal: Tribunal,
  checkedAt: string,
): ProcessResult {
  const root = object(raw);
  const hits = object(root.hits).hits;
  if (
    root.timed_out !== false ||
    object(root._shards).failed !== 0 ||
    !Array.isArray(hits)
  )
    return { status: "unavailable" };
  if (!hits.length) return { status: "empty", checkedAt };

  const records: ProcessRecord[] = [];
  for (const hit of hits.slice(0, 5)) {
    const fields = object(object(hit)._source);
    if (
      fields.nivelSigilo !== 0 ||
      fields.numeroProcesso !== number ||
      label(fields.tribunal)?.toLowerCase() !== tribunal
    )
      continue;
    const movements = Array.isArray(fields.movimentos)
      ? fields.movimentos
          .flatMap((rawMovement: unknown) => {
            const movement = object(rawMovement);
            const at = timestamp(movement.dataHora);
            const code = movement.codigo;
            if (
              !at ||
              typeof code !== "number" ||
              !Number.isSafeInteger(code) ||
              code < 1
            )
              return [];
            // Títulos de movimentos restritos a códigos pré-selecionados. Complementos e campos livres são descartados.
            const name = Object.hasOwn(safeMovementNames, code)
              ? label(movement.nome)
              : undefined;
            return [{ code, at, name: name || "Movimento " + code }];
          })
          .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
          .slice(0, 5)
      : [];
    records.push({
      className: label(object(fields.classe).nome),
      courtUnit: label(object(fields.orgaoJulgador).nome),
      filingDate: timestamp(fields.dataAjuizamento),
      lastUpdate: timestamp(fields.dataHoraUltimaAtualizacao),
      level: label(fields.grau),
      movements,
    });
  }
  return records.length
    ? { status: "ok", records, checkedAt }
    : { status: "unavailable" };
}
