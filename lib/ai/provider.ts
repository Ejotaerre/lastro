import { words } from "../research/catalog.ts";
import { validateFindings, type Finding, type PageInput } from "./validate.ts";

export const localRanker = {
  version: "lastro-extrativo-1",
  label: "Busca ampliada (experimental)",
  maxPages: 500,
  maxCharacters: 2_000_000,
} as const;

const ignored = new Set([
  "a", "ao", "aos", "as", "ate", "com", "consta", "da", "das", "de", "do", "dos", "documento",
  "e", "em", "esta", "este", "foi", "ha", "me", "na", "nas", "no", "nos", "o", "os",
  "onde", "ou", "para", "pelo", "por", "qual", "quando", "que", "quem", "sao", "se", "um", "uma",
]);

// Sinônimos revisáveis. Termos jurídicos com sentidos distintos (como validade e vigência) ficam separados.
const vocabulary = [
  ["saida", "desligamento", "termino", "encerramento"],
  ["entrega", "recebimento"],
  ["prevista", "prometida", "estimada"],
  ["recibo", "comprovante"],
  ["pagamento", "quitacao"],
  ["valor", "quantia", "montante", "importe"],
  ["vencimento", "vencera"],
  ["contratacao", "admissao"],
  ["empregado", "trabalhador"],
  ["fornecedor", "vendedor", "loja"],
  ["assinatura", "assinado", "assinaram"],
  ["rastreio", "rastreamento"],
  ["funcao", "cargo"],
];

function splitExcerpts(text: string) {
  const output: string[] = [];
  for (const match of text.matchAll(/[^\r\n]+/g)) {
    let rest = match[0].trim();
    while (rest.length > 440) {
      const space = rest.lastIndexOf(" ", 440);
      const end = space >= 250 ? space : 440;
      output.push(rest.slice(0, end).trim());
      const overlap = rest.lastIndexOf(" ", end - 60);
      rest = rest.slice(overlap >= 150 ? overlap + 1 : end).trim();
    }
    if (rest) output.push(rest);
  }
  return output;
}

export function boundedPages(pages: readonly PageInput[]) {
  if (pages.length > localRanker.maxPages || pages.some((page) => page.caseId !== pages[0].caseId || page.revision !== pages[0].revision)) return false;
  return pages.reduce((total, page) => total + page.text.length, 0) <= localRanker.maxCharacters;
}

export async function suggest(pages: readonly PageInput[], question: string, mode: "rules" | "expanded" = "rules"): Promise<Finding[]> {
  if (question.length > 180 || !boundedPages(pages)) return [];
  const query = [...new Set(words(question).filter((term) => !ignored.has(term)))].slice(0, 14);
  if (!query.length) return [];
  const groups = query.map((term) => mode === "expanded" ? vocabulary.find((group) => group.includes(term)) || [] : []);
  const threshold = Math.min(2, query.length);
  const candidates = pages.flatMap(({ caseId, revision, documentId, page, text }) =>
    splitExcerpts(text).flatMap((excerpt) => {
      const tokens = words(excerpt);
      const terms = new Set(tokens);
      let matched = 0;
      let score = 0;
      query.forEach((term, index) => {
        const exact = terms.has(term);
        if (!exact && !groups[index].some((synonym) => terms.has(synonym))) return;
        matched++;
        score += exact ? 3 : 2;
      });
      if (matched < threshold) return [];
      const phrase = tokens.join(" ").includes(query.join(" "));
      return [{
        score: score + (phrase && query.length > 1 ? 2 : 0),
        finding: { caseId, revision, documentId, page, excerpt, kind: "suggestion" as const },
      }];
    }),
  );
  candidates.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const suggestions = candidates.flatMap(({ finding }) => {
    const key = JSON.stringify([finding.documentId, finding.page, finding.excerpt]);
    if (seen.has(key)) return [];
    seen.add(key);
    return [finding];
  }).slice(0, 12);
  return validateFindings(suggestions, pages);
}
