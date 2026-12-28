export type PageInput = {
  caseId: string;
  revision: number;
  documentId: string;
  page: number;
  text: string;
  kind?: "attachment" | "report";
};

export type Finding = {
  caseId: string;
  revision: number;
  documentId: string;
  page: number;
  excerpt: string;
  kind: "suggestion";
};

export function validateFinding(value: unknown, pages: readonly PageInput[]) {
  if (!value || typeof value !== "object") return { accepted: false as const };
  const record = value as Partial<Finding>;
  if (record.kind !== "suggestion" || typeof record.caseId !== "string" || typeof record.documentId !== "string" ||
    typeof record.excerpt !== "string" || !record.excerpt.trim() || record.excerpt.length > 480 ||
    typeof record.page !== "number" || !Number.isSafeInteger(record.page) ||
    typeof record.revision !== "number" || !Number.isSafeInteger(record.revision)) return { accepted: false as const };
  const source = pages.find((page) =>
    page.caseId === record.caseId && page.revision === record.revision && page.documentId === record.documentId &&
    page.page === record.page && (page.kind === "report" ? page.page === 0 : page.page > 0));
  if (!source?.text.includes(record.excerpt)) return { accepted: false as const };
  return { accepted: true as const, finding: {
    kind: "suggestion" as const,
    caseId: record.caseId,
    revision: record.revision,
    documentId: record.documentId,
    page: record.page,
    excerpt: record.excerpt,
  } };
}

export function validateFindings(items: unknown, pages: readonly PageInput[]) {
  if (!Array.isArray(items) || items.length > 12) return [];
  return items.flatMap((item) => {
    const checked = validateFinding(item, pages);
    return checked.accepted ? [checked.finding] : [];
  });
}
