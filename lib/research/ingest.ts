import { createHash } from "node:crypto";
import { sourceCatalog, stjThemeUrl, type LawId, type ResearchEntry } from "./catalog.ts";

function textContent(html: string) {
  const entities: Record<string, string> = {
    amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ",
    ordm: "º", ordf: "ª", sect: "§", ndash: "–", mdash: "—",
    ldquo: "“", rdquo: "”", shy: "", rsquo: "’", lsquo: "‘",
  };
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
      if (entity.startsWith("#")) {
        const value = /^#x/i.test(entity) ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
        if (Number.isInteger(value) && value > 0 && value <= 0x10ffff) return String.fromCodePoint(value);
      }
      return Object.hasOwn(entities, entity) ? entities[entity] : match;
    })
    .replace(/[\s\u200b\u00ad]+/g, " ").trim();
}

function revision(parts: unknown) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 20);
}

export function ingestLaw(id: LawId, html: string, checkedAt: string): ResearchEntry[] {
  const source = sourceCatalog[id];
  const paragraphs = new Map<string, string[]>();
  const wanted = new Set<string>(source.articles);
  let article: string | undefined;

  for (const match of html.matchAll(/<(p|h[1-6])(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)) {
    const [, tag, inner] = match;
    if (tag.toLowerCase() !== "p") {
      article = undefined;
      continue;
    }
    const paragraph = textContent(inner);
    if (!paragraph) continue;
    const start = paragraph.match(/^Art\.\s*([\d.]*\d(?:\s*[-‑–]\s*[A-Z])?)(?:[.º°]|\s|$)/i);
    if (start) {
      const device = start[1].replace(/[.\s]/g, "").replace(/[‑–]/g, "-").toUpperCase();
      article = wanted.has(device) ? device : undefined;
      if (article) {
        if (paragraphs.has(article)) throw new Error("Artigo duplicado na fonte");
        paragraphs.set(article, []);
      }
    }
    if (!article) continue;
    if (/^(?:[IVXLCDM]+\s*[-–—.]|\(?[a-z]\)|§|Parágrafo\b|Art\.)/i.test(paragraph)) {
      // As notas editoriais são mantidas. Elas documentam vetos, revogações e remissões.
      paragraphs.get(article)!.push(paragraph);
    }
  }

  return source.articles.map((device) => {
    const excerpt = paragraphs.get(device)?.join("\n");
    if (!excerpt || excerpt.length < 40 || excerpt.length > 20_000 || excerpt.includes("\ufffd")) {
      throw new Error("Redação ausente ou ilegível");
    }
    const status = excerpt.split("\n")[0].match(/^Art\.\s*[\d.]+(?:-[A-Z])?[.º°]?\s*\((Revogado|Vetado)\)/i)?.[1];
    return {
      id: id + ":" + device,
      sourceId: id,
      device,
      title: source.alias + " · Art. " + device,
      url: source.url,
      checkedAt,
      version: revision(excerpt),
      excerpt,
      edition: "consolidated",
      situation: status || "Texto compilado pela Câmara",
    };
  });
}

function parseCsv(csv: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const input = csv.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let index = 0; index < input.length; index++) {
    const character = input[index];
    if (character === '"') {
      if (quoted && input[index + 1] === '"') {
        field += '"';
        index++;
      } else if (quoted || !field) {
        quoted = !quoted;
      } else {
        field += character;
      }
    } else if (quoted || (character !== "," && character !== "\n")) {
      field += character;
    } else {
      row.push(field);
      field = "";
      if (character === "\n") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    }
  }
  if (quoted || !rows.length) throw new Error("CSV de precedentes inválido");
  return rows;
}

function selectedRows(csv: string, required: string[]) {
  const [headers, ...rows] = parseCsv(csv);
  if (!required.every((name) => headers.includes(name))) throw new Error("Colunas da fonte ausentes");
  if (rows.some((row) => row.length !== headers.length)) throw new Error("Linha incompleta na fonte");
  return rows.map((row) => Object.fromEntries(required.map((name) => [name, row[headers.indexOf(name)].trim()])));
}

export function ingestStj(themes: string, proceedingsCsv: string, checkedAt: string): ResearchEntry[] {
  const data = selectedRows(themes, ["sequencialPrecedente", "numeroPrecedente", "tipoPrecedente", "situacao", "questaoSubmetidaAJulgamento", "teseFirmada"]);
  const cases = selectedRows(proceedingsCsv, ["sequencialPrecedente", "Processo"]);
  return sourceCatalog.stj.themes.map((device) => {
    const matching = data.filter((row) => row.numeroPrecedente === device && (!row.tipoPrecedente || row.tipoPrecedente === "Tema"));
    if (matching.length !== 1) throw new Error("Tema no recorte ausente ou duplicado");
    const { sequencialPrecedente, situacao, questaoSubmetidaAJulgamento, teseFirmada } = matching[0];
    const proceedings = [...new Set(cases.filter((row) => row.sequencialPrecedente === sequencialPrecedente).map((row) => row.Processo).filter(Boolean))].sort();
    if (!situacao || !questaoSubmetidaAJulgamento || !sequencialPrecedente || !proceedings.length) {
      throw new Error("Metadados do tema incompletos");
    }
    return {
      id: "stj:" + device,
      sourceId: "stj",
      device,
      title: "STJ · Tema repetitivo " + device,
      url: stjThemeUrl(device),
      checkedAt,
      version: revision([situacao, questaoSubmetidaAJulgamento, teseFirmada, proceedings]),
      excerpt: teseFirmada,
      question: questaoSubmetidaAJulgamento,
      proceedings,
      edition: "precedent",
      situation: situacao,
    };
  });
}
