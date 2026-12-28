import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCase } from "../lib/domain/analyze.ts";
import { consumerId, generalId } from "../lib/templates/registry.ts";
import { employmentId } from "../lib/templates/employment.ts";
import { contractId } from "../lib/templates/contracts.ts";

const base = (id, topics, report = "Relato sintético; conferir documentos e objetivo.") => ({
  id, title: id, report, docs: [], edits: {}, version: 1, updated: 0, topics,
  kind: "extrajudicial",
});
const pages = (...items) => items.map(([documentVersionId, page, text, mode = "Texto"]) => ({
  documentVersionId, documentName: documentVersionId, page, text, mode,
}));
const finding = (result, key) => result.findings.find((item) => item.field.key === key);

test("trabalho preserva as duas datas divergentes, páginas e estado de disputa", () => {
  const item = base("labor-dates", [employmentId], "O desligamento é contestado. Identificador do vínculo: V-7");
  const result = analyzeCase(item, pages(
    ["termo", 1, "Identificador do vínculo: V-7\nData de desligamento: 21/02/2030"],
    ["recibo", 2, "Identificador do vínculo: V-7\nData de saída: 28/02/2030"],
  ));
  const date = finding(result, `${employmentId}.termination`);
  assert.equal(date.state, "disputed");
  assert.deepEqual(date.sources.map(({ id, page, value }) => ({ id, page, value })), [
    { id: "termo", page: 1, value: "21/02/2030" },
    { id: "recibo", page: 2, value: "28/02/2030" },
  ]);
  assert.equal(result.timeline.filter((event) => event.disputed).length, 2);
});

test("trabalho exclui identificador intruso, não preenche documento ausente e registra ilegibilidade", () => {
  const item = base("labor-mixed", [employmentId], "Identificador do vínculo: V-7");
  const result = analyzeCase(item, pages(
    ["contrato", 1, "Identificador do vínculo: V-7"],
    ["outro", 1, "Identificador do vínculo: V-99\nValor do recibo de rescisão: R$ 9.999,00"],
    ["digitalizacao", 1, "", "Ilegível"],
  ));
  assert.equal(finding(result, `${employmentId}.receipt`).state, "missing");
  assert.deepEqual(result.excluded, [{ id: "outro", page: 1 }]);
  assert.ok(result.warnings.some((warning) => warning.includes("sem leitura")));
});

test("contratos sem processo separam previsto, cobrado e pago; duplicatas da mesma página não inflam fontes", () => {
  const item = base("contract-no-docket", [contractId], "Identificador do contrato: CT-18");
  const text = "Identificador do contrato: CT-18\nValor contratado: R$ 1.200,00\nValor cobrado: R$ 1.250,00\nValor pago: R$ 400,00";
  const result = analyzeCase(item, pages(["contrato", 1, text], ["contrato", 1, text]));
  assert.equal(finding(result, `${contractId}.expected`).value, "R$ 1.200,00");
  assert.equal(finding(result, `${contractId}.charged`).value, "R$ 1.250,00");
  assert.equal(finding(result, `${contractId}.paid`).value, "R$ 400,00");
  assert.equal(finding(result, `${contractId}.expected`).sources.length, 1);
  assert.equal(result.templates[0].id, contractId);
});

test("compra 041 mantém sua trilha e a área geral não dispara extrator especializado", () => {
  const consumer = base("041", [consumerId], "Não recebi a encomenda.");
  const consumerResult = analyzeCase(consumer, pages(
    ["pedido", 1, "Pedido 481\nFornecedor: Loja Ipê\nValor total: R$ 29,00"],
    ["rastreio", 1, "Pedido 481\nRastreio 12/09/2026 Entregue"],
    ["intruso", 1, "Pedido 482\nFornecedor: Loja Intrusa"],
  ));
  assert.equal(consumerResult.value("order"), "481");
  assert.equal(consumerResult.conflict, true);
  assert.deepEqual(consumerResult.excluded, [{ id: "intruso", page: 1 }]);
  const general = analyzeCase(base("novel", [generalId], ""), pages(["doc", 1, "Data de desligamento: 21/02/2030"]));
  assert.equal(general.findings.some((item) => item.field.key === `${employmentId}.termination`), false);
  assert.ok(general.questions.some((question) => question.includes("O que aconteceu")));
});

test("regra especializada pode conviver com roteiro geral sem perder campos", () => {
  const result = analyzeCase(base("mixed", [generalId, contractId], "Discussão sobre obrigação e cobrança."), pages(
    ["contrato", 1, "Identificador do contrato: CT-4\nObrigação contratual: entrega de relatório"],
  ));
  assert.deepEqual(new Set(result.templates.map((template) => template.id)), new Set([generalId, contractId]));
  assert.equal(finding(result, `${contractId}.obligation`).value, "entrega de relatório");
  assert.ok(result.findings.some((item) => item.field.key.endsWith("facts")));
});
