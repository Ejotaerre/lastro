import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { zipSync, unzipSync } from "fflate";
import {
  blank,
  digest,
  exportArchive,
  readArchive,
  migrateV1,
  mergeLibrary,
} from "../lib/local/archive.ts";
import {
  workOf,
  parseCents,
  calendar,
  timestamp,
  listUpcoming,
} from "../lib/work.ts";
import { employmentRule } from "../lib/templates/employment.ts";
import { validCloudCase, projectCase } from "../lib/local/cloud-data.ts";

const base = {
  id: "041",
  title: "Fictício",
  report: "",
  edits: {},
  docs: [],
  version: 1,
  updated: 1,
};
const activity = {
  id: crypto.randomUUID(),
  type: "Audiência",
  label: "Privado",
  date: "2030-05-10",
  time: "09:30",
  zone: "America/Sao_Paulo",
  owner: "Pessoa fictícia",
  done: false,
};
const item = {
  ...base,
  uid: crypto.randomUUID(),
  work: { ...workOf(base), activities: [activity] },
};
test("migração preserva a biblioteca antiga e só aplica consumo ao exemplo", () => {
  const original = { ...blank, items: [base, { ...base, id: "042" }] };
  const next = migrateV1(original);
  assert.equal(base.uid, undefined);
  assert.deepEqual(
    next.items.map((c) => c.topics),
    [["consumer.delivery"], ["general"]],
  );
  assert.deepEqual(migrateV1(next), next);
});
test("backup preserva PDF, histórico e agenda e rejeita corrupção e caminhos externos", async () => {
  const data = new Uint8Array(readFileSync("exemplos/caso-041/compra.pdf"));
  const id = await digest(data);
  const doc = {
    id,
    name: "compra.pdf",
    pages: [{ text: "Fictício", mode: "Texto" }],
    file: new Blob([data]),
  };
  const approved = new Date().toISOString();
  const { docs, ...record } = item;
  const snapshot = {
    approved,
    version: 1,
    data: record,
    documents: [{ id, name: doc.name }],
    html: "Texto da revisão",
  };
  const blob = await exportArchive([
    { ...item, docs: [doc], approved, history: [snapshot] },
  ]);
  const [copy] = await readArchive(blob);
  assert.equal(copy.history[0].html, snapshot.html);
  assert.deepEqual(copy.work, item.work);
  assert.equal(
    await digest(new Uint8Array(await copy.docs[0].file.arrayBuffer())),
    id,
  );
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  function restore(map) {
    return readArchive(new Blob([zipSync(map, { level: 0 })]));
  }
  await assert.rejects(restore({ ...files, "../fora": data }));
  await assert.rejects(restore({ ...files, "lastro.json": data }));
  files["pdf/" + id + ".pdf"][75] ^= 1;
  await assert.rejects(restore(files));
});
test("mesclagem preserva versões conflitantes e atribui outro número em colisão", () => {
  const db = { ...blank, items: [item] };
  const merged = mergeLibrary(db, [
    { ...item, version: 2 },
    { ...item, uid: crypto.randomUUID() },
  ]);
  assert.equal(merged.conflicts, 1);
  assert.equal(merged.added, 1);
  assert.equal(merged.next.items[0].id, "042");
  assert.equal(merged.next.items[1].version, 1);
  assert.equal(db.items.length, 1);
});
test("agenda respeita fuso, conclusão e encerramento e exporta compromissos sem nomes", () => {
  assert.equal(timestamp(activity).toISOString(), "2030-05-10T12:30:00.000Z");
  assert.match(calendar([item]), /DTSTART:20300510T123000Z/);
  assert.doesNotMatch(calendar([item]), /Privado|Pessoa|Fictício/);
  assert.equal(
    listUpcoming([
      { ...item, work: { ...item.work, stage: "Encerrado" } },
      {
        ...item,
        work: { ...item.work, activities: [{ ...activity, done: true }] },
      },
    ]).length,
    0,
  );
  assert.equal(parseCents("12,3"), 1230);
  assert.throws(() => parseCents("1.000,00"));
});
test("rejeita datas impossíveis e hora 25 na sincronização", () => {
  const data = projectCase(item, item.uid, true);
  assert.ok(validCloudCase(data));
  for (const patch of [{ date: "2031-02-29" }, { time: "25:00" }])
    assert.equal(
      validCloudCase({
        ...data,
        work: { ...data.work, activities: [{ ...activity, ...patch }] },
      }),
      false,
    );
});
test("rótulos trabalhistas preservam o grupo que contém o nome", () => {
  for (const suffix of ["", "(a)"]) {
    const result = employmentRule(item, [
      {
        documentVersionId: "demo",
        page: 1,
        text:
          "Empregado" + suffix + ": Teste A\nEmpregador" + suffix + ": Teste B",
      },
    ]);
    assert.equal(
      result.candidates["employment.termination.employee"][0].value,
      "Teste A",
    );
    assert.equal(
      result.candidates["employment.termination.employer"][0].value,
      "Teste B",
    );
  }
});
