import type { Fact, PageInput, Rule, Source } from "../domain/types";

export const datePattern = "(\\d{2}/\\d{2}/\\d{4}|\\d{4}-\\d{2}-\\d{2})";
export const moneyPattern = "(R\\$[ \\t]*[\\d.]+,\\d{2})";
export const linePattern = "([^\\n\\r|•]{1,160})";

export function labelledRule(
  id: string,
  definitions: Record<string, [string, string]>,
  identifier: string,
): Rule {
  const rules = Object.entries(definitions).map(([key, [label, pattern]]) => [
    key,
    new RegExp(`(?:^|[\\r\\n|•])[ \\t]*(?:${label})[ \\t]*[:–-][ \\t]*${pattern}`, "gimu"),
  ] as const);
  const identifierRule = new RegExp(`(?:${identifier})[ \\t]*(?:n[º°o.]*)?[ \\t]*[:–-][ \\t]*([A-Z0-9][A-Z0-9./-]*)`, "giu");
  const identifiers = (text: string) => [...text.matchAll(identifierRule)].map(match => match[1].toUpperCase());
  const identifierKey = `${id}.identifier`;
  return (item, pages) => {
    const candidates: Record<string, Fact[]> = Object.create(null);
    const excluded: Source[] = [];
    const warnings: string[] = [];
    const documentIds = new Map<string, Set<string>>();
    const activePages = pages.filter(page => page.mode !== "Ilegível");
    for (const page of activePages) {
      const ids = documentIds.get(page.documentVersionId) ?? new Set<string>();
      for (const value of identifiers(page.text)) ids.add(value);
      documentIds.set(page.documentVersionId, ids);
    }
    const reportIds = identifiers(item.report);
    const selectedId = (item.edits[identifierKey] ?? (new Set(reportIds).size === 1 ? reportIds[0] : ""))?.trim().toUpperCase();
    function extract(page: PageInput) {
      const ids = documentIds.get(page.documentVersionId);
      if (selectedId && ids?.size && [...ids].some(value => value !== selectedId)) {
        excluded.push({ id: page.documentVersionId, page: page.page });
        warnings.push(`Identificador divergente. ${page.documentName ?? page.documentVersionId}, p. ${page.page}. Confira o vínculo com o caso.`);
        return;
      }
      for (const [key, pattern] of rules) {
        for (const match of page.text.matchAll(pattern)) {
          const value = match[1].trim();
          if (!value) continue;
          const matches = candidates[`${id}.${key}`] ??= [];
          if (matches.some(fact => fact.id === page.documentVersionId && fact.page === page.page && fact.value === value)) continue;
          matches.push({ id: page.documentVersionId, page: page.page, key: `${id}.${key}`, value, excerpt: match[0].trim(), origin: `${id}@1` });
        }
      }
    }
    activePages.forEach(extract);
    return { candidates, excluded, warnings, questions: [], timeline: [], conflict: false };
  };
}
