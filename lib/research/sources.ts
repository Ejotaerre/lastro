import data from "./official.json" with { type: "json" };
import { searchResearch, type ResearchEntry } from "./catalog.ts";

const cdcEffective = {
  effectiveFrom: "1991-03-11",
  effectiveAuthority: "https://www12.senado.leg.br/noticias/audios/2021/03/dia-mundial-do-consumidor-e-celebrado-nesta-segunda-feira",
};
const civilEffective = {
  effectiveFrom: "2003-01-11",
  effectiveAuthority: "https://www.camara.leg.br/noticias/74036-camara-analisa-dezenas-de-alteracoes-no-codigo-civil/",
};
const reform = {
  effectiveFrom: "2017-11-11",
  effectiveAuthority: "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2017/lei/l13467.htm",
};
const freedom = {
  effectiveFrom: "2019-09-20",
  effectiveAuthority: "https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2019/lei/l13874.htm",
};

const dates: Partial<Record<string, Pick<ResearchEntry, "effectiveFrom" | "effectiveAuthority">>> = {
  "cdc:30": cdcEffective,
  "cdc:35": cdcEffective,
  "cdc:49": cdcEffective,
  "clt:484-A": reform,
  "civil:421": freedom,
  "civil:421-A": freedom,
  "civil:422": civilEffective,
  "civil:475": civilEffective,
};

// Art. 477 reúne redações e inclusões de datas diferentes. Nenhuma data inicial é atribuída ao artigo inteiro.
export const knownEntries: ResearchEntry[] = (data as ResearchEntry[]).map((entry) => ({ ...entry, ...dates[entry.id] }));

knownEntries.push({
  id: "civil:421:original",
  sourceId: "civil",
  device: "421",
  title: "CC · Art. 421 · redação original",
  url: "https://www2.camara.leg.br/legin/fed/lei/2002/lei-10406-10-janeiro-2002-432893-publicacaooriginal-1-pl.html",
  checkedAt: knownEntries.find((entry) => entry.id === "civil:421")!.checkedAt,
  version: "lei-10406-2002-original",
  excerpt: "Art. 421. A liberdade de contratar será exercida em razão e nos limites da função social do contrato.",
  edition: "historical",
  situation: "Redação anterior à Medida Provisória nº 881/2019",
  ...civilEffective,
  effectiveUntil: "2019-04-29",
});

export function mergeResearch(previous: readonly ResearchEntry[], refreshed: readonly ResearchEntry[]) {
  const incoming = new Map(refreshed.map((entry) => [entry.id, entry]));
  return previous.map((entry) => {
    const next = incoming.get(entry.id);
    if (!next || next.checkedAt < entry.checkedAt) return entry;
    if (entry.version === next.version) return { ...entry, checkedAt: next.checkedAt };
    const baseline = knownEntries.find((known) => known.id === entry.id && known.version === next.version);
    const changed = {
      ...next,
      effectiveFrom: undefined,
      effectiveUntil: undefined,
      effectiveAuthority: undefined,
      ...dates[baseline?.id || ""],
      changedFrom: next.edition === "consolidated" ? entry.version : undefined,
    };
    return changed;
  });
}

export function retainLastSuccess(previous: readonly ResearchEntry[], result: { status: "ok"; entries: ResearchEntry[] } | { status: "unavailable" }) {
  return result.status === "ok" ? mergeResearch(previous, result.entries) : previous;
}

export async function lookup(query: string, sourceId: string): Promise<ResearchEntry[]> {
  return searchResearch(query, knownEntries.filter((entry) => entry.sourceId === sourceId));
}
