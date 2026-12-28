import { readFile } from "node:fs/promises";
import { analyzeCase } from "../lib/domain/analyze.ts";
import { consumerId } from "../lib/templates/registry.ts";
import { employmentId } from "../lib/templates/employment.ts";
import { contractId } from "../lib/templates/contracts.ts";

const areas = [
  ["consumo", "../exemplos/consumo/casos.json", consumerId],
  ["trabalho", "../exemplos/trabalho/casos.json", employmentId],
  ["contratos", "../exemplos/contratos/casos.json", contractId],
];
const totals = { cases: 0, errors: 0, expected: 0, matched: 0, citationsExpected: 0, citationsValid: 0, disputedExpected: 0, disputedDetected: 0, excludedExpected: 0, excludedDetected: 0, missingExpected: 0, missingDetected: 0 };
const reports = [];

for (const [area, file, topic] of areas) {
  const dataset = JSON.parse((await readFile(new URL(file, import.meta.url), "utf8")).replace(/^\uFEFF/, ""));
  if (dataset.evaluation.length !== 6) throw new Error(`${area}: esperados seis casos de avaliação`);
  const result = { area, cases: dataset.evaluation.length, errors: [], expected: 0, matched: 0, citationChecks: 0, validCitations: 0, disputedExpected: 0, disputedDetected: 0, excludedExpected: 0, excludedDetected: 0, missingExpected: 0, missingDetected: 0 };
  for (const sample of dataset.evaluation) {
    totals.cases++;
    const input = {
      id: sample.id, title: sample.id, report: sample.report, docs: [], edits: {}, version: 1, updated: 0, topics: [topic], kind: "extrajudicial",
    };
    const pages = sample.pages.map((page, index) => ({ documentVersionId: page.id, documentName: page.id, page: index + 1, text: page.text, mode: page.mode ?? "Texto" }));
    let analysis;
    try { analysis = analyzeCase(input, pages); }
    catch (error) {
      result.errors.push({ id: sample.id, message: error instanceof Error ? error.message : String(error) });
      totals.errors++;
      continue;
    }
    const prefix = topic === consumerId ? "" : `${topic}.`;
    for (const [key, expected] of Object.entries(sample.expected)) {
      result.expected++; totals.expected++;
      const found = analysis.findings.find((finding) => finding.field.key === `${prefix}${key}`);
      if (found?.value === expected) { result.matched++; totals.matched++; }
      if (found?.sources.length) {
        result.citationChecks++; totals.citationsExpected++;
        const valid = found.sources.every((source) => pages.some((page) => page.documentVersionId === source.id && page.page === source.page && page.text.includes(source.value)));
        if (valid) { result.validCitations++; totals.citationsValid++; }
      }
    }
    for (const key of sample.expectedDisputed ?? []) {
      result.disputedExpected++; totals.disputedExpected++;
      const found = analysis.findings.find((finding) => finding.field.key === `${prefix}${key}`);
      if (found?.state === "disputed") { result.disputedDetected++; totals.disputedDetected++; }
    }
    for (const id of sample.expectedExcluded ?? []) {
      result.excludedExpected++; totals.excludedExpected++;
      if (analysis.excluded.some((source) => source.id === id)) { result.excludedDetected++; totals.excludedDetected++; }
    }
    for (const key of sample.expectedMissing ?? []) {
      result.missingExpected++; totals.missingExpected++;
      const found = analysis.findings.find((finding) => finding.field.key === `${prefix}${key}`);
      if (found && ["missing", "unreadable"].includes(found.state)) { result.missingDetected++; totals.missingDetected++; }
    }
  }
  reports.push(result);
}
console.log(JSON.stringify({ dataset: "lastro-synthetic-evaluation-v1", split: "evaluation (6/área; sem dados de desenvolvimento)", areas: reports, totals }, null, 2));
