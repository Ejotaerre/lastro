export const sourceCatalog = {
  cdc: {
    title: "Código de Defesa do Consumidor",
    alias: "CDC",
    number: "Lei nº 8.078/1990",
    institution: "Câmara dos Deputados",
    jurisdiction: "Brasil · legislação federal",
    url: "https://www2.camara.leg.br/legin/fed/lei/1990/lei-8078-11-setembro-1990-365086-normaatualizada-pl.html",
    articles: ["6", "30", "35", "49"],
  },
  clt: {
    title: "Consolidação das Leis do Trabalho",
    alias: "CLT",
    number: "Decreto-Lei nº 5.452/1943",
    institution: "Câmara dos Deputados",
    jurisdiction: "Brasil · legislação federal",
    url: "https://www2.camara.leg.br/legin/fed/declei/1940-1949/decreto-lei-5452-1-maio-1943-415500-normaatualizada-pe.html",
    articles: ["29", "477", "484-A", "487"],
  },
  civil: {
    title: "Código Civil",
    alias: "CC",
    number: "Lei nº 10.406/2002",
    institution: "Câmara dos Deputados",
    jurisdiction: "Brasil · legislação federal",
    url: "https://www2.camara.leg.br/legin/fed/lei/2002/lei-10406-10-janeiro-2002-432893-normaatualizada-pl.html",
    articles: ["397", "421", "421-A", "422", "475"],
  },
  stj: {
    title: "Precedentes qualificados",
    alias: "STJ",
    number: "Recursos especiais repetitivos",
    institution: "Superior Tribunal de Justiça",
    jurisdiction: "Brasil · interpretação de lei federal",
    url: "https://dadosabertos.web.stj.jus.br/dataset/precedentes-qualificados",
    themes: ["970", "971", "1095"],
  },
} as const;

export type SourceId = keyof typeof sourceCatalog;
export type LawId = Exclude<SourceId, "stj">;

export function isSourceId(id: unknown): id is SourceId {
  return typeof id === "string" && Object.hasOwn(sourceCatalog, id);
}

export const stjDownloads = {
  themes: "https://dadosabertos.web.stj.jus.br/dataset/4238da2f-c07b-4c1a-b345-4402accacdcf/resource/df29da13-7d6b-41ba-ad96-cd1a5bbd191c/download/temas.csv",
  proceedings: "https://dadosabertos.web.stj.jus.br/dataset/4238da2f-c07b-4c1a-b345-4402accacdcf/resource/7ed21202-0049-4fcb-aa7c-48d810d3c499/download/processos.csv",
};

export type ResearchReference = {
  id: string;
  sourceId: SourceId;
  title: string;
  url: string;
  checkedAt: string;
  version: string;
  excerpt: string;
};

export type ResearchEntry = ResearchReference & {
  device: string;
  edition: "consolidated" | "historical" | "precedent";
  situation: string;
  effectiveFrom?: string;
  effectiveUntil?: string;
  effectiveAuthority?: string;
  question?: string;
  proceedings?: string[];
  changedFrom?: string;
};

export function stjThemeUrl(theme: string) {
  return "https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?novaConsulta=true&tipo_pesquisa=T&cod_tema_inicial=" + theme + "&cod_tema_final=" + theme;
}

export function formatReference(entry: ResearchReference) {
  return [
    entry.title,
    sourceCatalog[entry.sourceId].institution,
    "Versão " + entry.version,
    "Conferida em " + entry.checkedAt.slice(0, 10),
    entry.url,
    entry.excerpt,
  ].join("\n");
}

export function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

export function words(text: string) {
  return normalize(text).match(/[a-z0-9]+/g) || [];
}

const searchIgnored = new Set(["art", "artigo", "tema", "de", "da", "do", "das", "dos", "e", "em", "o", "a", "um", "uma", "para", "sobre"]);

export function searchResearch(query: string, entries: readonly ResearchEntry[], date = "") {
  const terms = [...new Set(words(query).filter((word) => !searchIgnored.has(word)))];
  const device = normalize(query).match(/\b(?:art(?:igo)?\.?\s*|tema\s*)?(\d{1,4}(?:-[a-z])?)\s*(?:o\b|º|°)?$/)?.[1];
  const exact = device && /^(?:(?:cdc|clt|cc|stj)\s+)?(?:(?:art(?:igo)?\.?|tema)\s*)?\d{1,4}(?:-[a-z])?\s*(?:o|º|°)?$/i.test(query.trim());
  const alias = normalize(query.trim()).match(/^(cdc|clt|cc|stj)\b/)?.[1];
  return entries.filter((entry) => {
    if (date && entry.edition !== "precedent" && ((entry.effectiveFrom && date < entry.effectiveFrom) || (entry.effectiveUntil && date > entry.effectiveUntil))) {
      return false;
    }
    const source = sourceCatalog[entry.sourceId];
    if (alias && normalize(source.alias) !== alias) return false;
    if (exact) return entry.device.toLowerCase() === device;
    const tokens = new Set(words([source.title, source.alias, source.number, entry.device, entry.title, entry.excerpt, entry.question, entry.situation, ...(entry.proceedings || [])].join(" ")));
    return terms.every((word) => tokens.has(word));
  });
}

export function editionLabel(entry: ResearchEntry, date: string) {
  if (entry.edition === "precedent") return entry.situation || "Situação do tema desconhecida";
  if (entry.changedFrom) return "Texto alterado · vigência a revisar";
  if (!entry.effectiveFrom) return "Vigência da redação a conferir";
  if (entry.edition === "historical") return "Redação histórica selecionada";
  if (date && date > entry.checkedAt.slice(0, 10)) return "Data posterior à última conferência";
  return "Redação consolidada · início documentado";
}

export function needsRefresh(checkedAt: string, now = Date.now()) {
  return now - Date.parse(checkedAt) >= 7 * 24 * 60 * 60 * 1_000;
}
