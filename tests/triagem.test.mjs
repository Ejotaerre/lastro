import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { analyze } from "../lib/analyze.ts";

const read = (name) =>
  readFile(new URL("../exemplos/caso-041/" + name, import.meta.url));
async function extract(name) {
  const data = new Uint8Array(await read(name));
  const pdf = await getDocument({ data, verbosity: 0 }).promise;
  const pages = [];
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : " ") : ""))
        .join("")
        .trim();
      pages.push({ text, mode: "Texto" });
    }
    return { pages, id: name, name };
  } finally {
    await pdf.loadingTask.destroy();
  }
}
const docs = await Promise.all(
  ["compra.pdf", "sac.pdf", "portaria.pdf", "outro-pedido.pdf"].map(extract),
);
const report = String(await read("relato.txt"));
const sample = { docs, report, edits: {} };
const golden = JSON.parse(await read("gabarito.json"));
test("campos e fontes conferem com o gabarito do caso 041", () => {
  const { facts } = analyze(sample);
  const fields = [
    "product",
    "price",
    "shipping",
    "total",
    "expected",
    "paid",
    "paymentDate",
    "status",
    "event",
    "protocol",
    "support",
    "reception",
  ];
  const expected = [...golden.campos, golden.complemento];
  assert.equal(expected.length, fields.length);
  fields.forEach((name, index) => {
    const fact = facts[name],
      want = expected[index];
    assert.equal(
      fact?.value,
      want.trecho.replace(/^(Até|Protocolo) /, ""),
      name,
    );
    if (typeof want.valor === "number")
      assert.equal(Number(fact.value.replace(/\D/g, "")), want.valor);
    if (/^\d{4}-/.test(want.valor))
      assert.equal(fact.value.split("/").reverse().join("-"), want.valor);
    assert.equal(fact.id, want.arquivo);
    assert.equal(fact.page, want.pagina);
  });
});
test("detecta conflito sem presumir quem recebeu e exclui o pedido 482", () => {
  const r = analyze({ ...sample, docs: docs.toReversed() });
  assert.ok(r.conflict);
  assert.deepEqual(r.excluded, [{ id: "outro-pedido.pdf", page: 1 }]);
  assert.equal(r.value("order"), "481");
  assert.equal(r.questions.length, 2);
  assert.deepEqual(
    r.timeline.map((e) => e.date),
    ["03/09/2026", "12/09/2026", "13/09/2026"],
  );
});
test("correção preserva a fonte e recalcula a análise", () => {
  const r = analyze({
    ...sample,
    edits: { status: "Em trânsito", paid: "R$ 29,00" },
  });
  assert.equal(r.facts.status.value, "Entregue");
  assert.equal(r.value("status"), "Em trânsito");
  assert.ok(!r.conflict);
  assert.ok(r.warnings.some((w) => w.includes("pagamento")));
});
test("faltas e páginas ilegíveis não geram confirmação", () => {
  const r = analyze({
    report: "Ainda não chegou",
    edits: {},
    docs: [{ id: "x", name: "x", pages: [{ mode: "Ilegível", text: "" }] }],
  });
  assert.deepEqual(r.facts, {});
  assert.ok(!r.conflict);
  assert.ok(r.warnings.length);
  assert.ok(r.questions.length);
});
test("separa o nome do produto da quantidade no OCR e não atribui a venda ao recebedor", () => {
  const text =
    "Produto Cafeteira elétrica e 1 unidade\nRecebedor do pagamento Banco Teste";
  const r = analyze({
    ...sample,
    docs: [{ id: "x", pages: [{ text, mode: "OCR" }] }],
  });
  assert.equal(r.value("product"), "Cafeteira elétrica");
  assert.equal(r.value("store"), "");
  assert.equal(analyze(sample).value("store"), "Loja Ipê");
});
test("não confunde não entregue com entregue", () => {
  const r = analyze({
    ...sample,
    docs: [{ id: "a", pages: [{ text: "Rastreio 05/05/2026 Não entregue" }] }],
  });
  assert.equal(r.value("status"), "Não entregue");
  assert.ok(!r.conflict);
});
