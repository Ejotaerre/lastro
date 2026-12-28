import test from "node:test";
import assert from "node:assert/strict";
import { catalog, generalId } from "../lib/templates/catalog.ts";
import { loadTemplate, resolveFields, resolveTemplates } from "../lib/templates/registry.ts";
import { analyzeCase } from "../lib/domain/analyze.ts";

test("catálogo tem chaves únicas por roteiro e mantém as áreas do lote 1", () => {
  assert.ok(catalog.length >= 12);
  for (const template of catalog) {
    const keys = template.fields.map((field) => field.key);
    assert.equal(new Set(keys).size, keys.length, template.id);
    assert.ok(template.version > 0);
    assert.ok(template.questions.every((question) => question.text.trim()));
  }
});

test("carrega versão exata ou mais recente e resolve campos de caso misto", () => {
  const general = loadTemplate(generalId, 1);
  assert.equal(general.id, generalId);
  assert.equal(loadTemplate(generalId, 99), undefined);
  const ids = ["employment.termination", "civil.contracts"];
  const templates = resolveTemplates(ids);
  assert.deepEqual(templates.map((template) => template.id), ids);
  const fields = resolveFields(ids);
  assert.ok(fields.some((field) => field.key === "employment.termination.employee"));
  assert.ok(fields.some((field) => field.key === "civil.contracts.charged"));
});

test("roteiros guiados oferecem exemplos de perguntas, documentos e papéis", () => {
  for (const id of ["employment.termination", "civil.contracts", "family.succession", "criminal.records", "health.sensitive"]) {
    const template = loadTemplate(id, 1);
    assert.ok(template, id);
    assert.ok(template.fields.length > 0, id);
    if (id !== "criminal.records") assert.ok(template.questions.length > 0, id);
    assert.ok((template.documents ?? []).length > 0, id);
    assert.ok((template.roles ?? []).length > 0, id);
  }
});

test("roteiros de temas sensíveis marcam campos restritos e timeline respeita ocultação", () => {
  const template = loadTemplate("family.succession", 1);
  assert.ok(template.fields.some((field) => field.restricted));
  const item = { id: "family", title: "Sintético", report: "Relato fictício", docs: [], edits: {}, version: 1, updated: 0, topics: ["family.succession"], events: [{ id: "e1", date: "2030-02-01", description: "Ato", restricted: true }] };
  const result = analyzeCase(item, []);
  assert.equal(result.timeline[0].restricted, true);
});
