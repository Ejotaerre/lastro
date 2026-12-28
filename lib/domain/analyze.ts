import { catalog, consumerId, resolveFields, resolveTemplates, topicIds } from "../templates/registry.ts";
import { consumerRule, labels } from "../templates/consumer.ts";
import { employmentId, employmentRule } from "../templates/employment.ts";
import { contractId, contractRule } from "../templates/contracts.ts";
import type { Case, CaseKind, Fact, FieldState, Finding, PageInput, Rule, Source, TimelineEvent } from "./types";

export { labels };
export const kindLabels: Record<CaseKind, string> = {
  judicial: "Judicial",
  administrative: "Administrativo",
  advisory: "Consultivo",
  extrajudicial: "Extrajudicial",
};
export const stateLabels: Record<FieldState, string> = {
  missing: "Não localizado",
  unreadable: "Ilegível",
  suggested: "Sugestão documental",
  disputed: "Em disputa",
  reported: "Informado manualmente",
  confirmed: "Conferido",
};
const rules = new Map<string, Rule>([
  [`${consumerId}@1`, consumerRule],
  [`${employmentId}@1`, employmentRule],
  [`${contractId}@1`, contractRule],
]);

export function civilDate(value: string): string {
  const date = /^\d{2}\/\d{2}\/\d{4}$/.test(value) ? value.split("/").reverse().join("-") : value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const converted = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(converted.getTime()) || converted.toISOString().slice(0, 10) !== date ? "" : date;
}

export function analyzeCase(item: Case, pages: PageInput[]) {
  const ids = topicIds(item);
  const templates = resolveTemplates(ids, item.customTemplates);
  const fields = resolveFields(ids, item.customTemplates, item.customFields);
  const active = new Set(fields.map(field => field.key));
  const knownFields = new Map(catalog.flatMap(template => template.fields).map(field => [field.key, field]));
  for (const key of new Set([...Object.keys(item.edits), ...Object.keys(item.fieldReviews ?? {})])) {
    if (!active.has(key)) fields.push({ ...(knownFields.get(key) ?? { key, label: key, type: "text" }), archived: true });
  }
  const descriptions = new Map(fields.map(field => [field.key, field.label]));
  const label = (key: string) => descriptions.get(key) ?? key;
  const results = templates.flatMap(template => {
    const rule = rules.get(`${template.id}@${template.version}`);
    return rule ? [rule(item, pages)] : [];
  });
  const sources = new Map<string, Fact[]>();
  const warnings = new Set<string>();
  const questions = new Set<string>();
  const excluded = new Map<string, Source>();
  const pageKey = (id: string, page: number) => JSON.stringify([id, page]);
  const pageIndex = new Map(pages.map(page => [pageKey(page.documentVersionId, page.page), page]));
  const validSource = (source: Source) => {
    const original = pageIndex.get(pageKey(source.id, source.page));
    if (!original) return false;
    return !source.value || original.text.includes(source.value);
  };
  for (const page of pages) {
    if (page.mode === "Ilegível") warnings.add(`${page.documentName ?? page.documentVersionId}, p. ${page.page} sem leitura. Confira o original.`);
  }
  for (const result of results) {
    for (const [key, candidates] of Object.entries(result.candidates)) {
      sources.set(key, [...(sources.get(key) ?? []), ...candidates]);
    }
    for (const warning of result.warnings) warnings.add(warning);
    for (const question of result.questions) questions.add(question);
    for (const source of result.excluded) excluded.set(pageKey(source.id, source.page), source);
  }
  const facts = Object.fromEntries([...sources].map(([key, matches]) => [key, matches[0]]));
  const edit = (key: string) => Object.hasOwn(item.edits, key) ? item.edits[key] : undefined;
  const value = (key: string) => edit(key) ?? (Object.hasOwn(facts, key) ? facts[key]?.value : "") ?? "";
  const findings: Finding[] = fields.map(field => {
    const options = sources.get(field.key) ?? [];
    const review = Object.hasOwn(item.fieldReviews ?? {}, field.key) ? item.fieldReviews?.[field.key] : undefined;
    const entered = value(field.key);
    const reviewed = review && (!review.source || validSource(review.source)) ? review : undefined;
    const alternatives = new Set(options.map(option => field.type === "date" ? civilDate(option.value) || option.value : option.value));
    let state: FieldState = "missing";
    if (reviewed?.state === "unreadable") state = "unreadable";
    else if (reviewed?.state === "disputed") state = "disputed";
    else if (reviewed?.state === "confirmed" && entered) state = "confirmed";
    else if (alternatives.size > 1) state = "disputed";
    else if (entered) state = edit(field.key) === undefined ? "suggested" : "reported";
    const allSources = [...options];
    if (reviewed?.source && !allSources.some(source => source.id === reviewed.source?.id && source.page === reviewed.source.page && source.value === reviewed.source.value)) {
      allSources.push({ ...reviewed.source, key: field.key, value: reviewed.source.value ?? "", excerpt: reviewed.source.value, origin: "Vínculo manual" });
    }
    return { field, state, value: entered, sources: allSources, review };
  });
  for (const finding of findings) {
    if (finding.state === "disputed") questions.add(`Qual fonte deve prevalecer para o campo “${finding.field.label}”?`);
  }
  for (const template of templates) {
    for (const { text, when } of template.questions) {
      const current = when ? value(when.field).trim() : "";
      if (!when ||
        (when.operator === "missing" && !current) ||
        (when.operator === "present" && current) ||
        (when.operator === "equals" && current === when.value)) questions.add(text);
    }
  }
  if (!item.report.trim()) questions.add("O que aconteceu e qual é a solução desejada?");
  const allRestricted = new Set([
    ...(item.hiddenFields ?? []),
    ...fields.filter(field => field.restricted).map(field => field.key),
  ]);
  const timeline: TimelineEvent[] = results.flatMap(result => result.timeline
    .filter(event => findings.find(finding => finding.field.key === event.key)?.state !== "unreadable")
    .map(event => ({
      ...event,
      restricted: allRestricted.has(event.key) ||
        (event.key === "paymentDate" && allRestricted.has("paid")) ||
        (event.key === "event" && allRestricted.has("status")),
    })));
  const dated = new Set(timeline.map(event => event.key));
  for (const { field, value: date, state, sources, review } of findings) {
    if (field.type !== "date" || !date || state === "unreadable" || field.archived) continue;
    const restricted = allRestricted.has(field.key);
    if (state === "disputed" && sources.length > 1) {
      const existing = timeline.findIndex(event => event.key === field.key);
      if (existing >= 0) timeline.splice(existing, 1);
      sources.forEach((source, i) => {
        if (civilDate(source.value)) timeline.push({ key: `${field.key}:${i}`, date: source.value, description: label(field.key), source, restricted, disputed: true });
      });
    } else if (!dated.has(field.key) && civilDate(date)) {
      timeline.push({ key: field.key, date, description: label(field.key), source: review?.source && validSource(review.source) ? review.source : edit(field.key) === undefined ? sources[0] : undefined, restricted, disputed: state === "disputed" });
    }
  }
  for (const event of item.events ?? []) {
    if (civilDate(event.date)) timeline.push({
      key: `event:${event.id}`,
      date: event.date, description: event.description, restricted: event.restricted,
      source: event.source && validSource(event.source) ? event.source : undefined,
    });
  }
  timeline.sort((a, b) => (civilDate(a.date) || "~").localeCompare(civilDate(b.date) || "~"));
  return {
    templates, fields, label, facts, value, findings,
    conflict: results.some(result => result.conflict),
    warnings: [...warnings],
    questions: [...questions],
    excluded: [...excluded.values()],
    timeline,
  };
}

export function analyze(item: Case) {
  return analyzeCase(item, item.docs.flatMap(doc => doc.pages.map((page, index) => ({
    documentVersionId: doc.id,
    documentName: doc.name,
    page: index + 1,
    ...page,
  }))));
}
