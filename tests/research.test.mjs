import test from "node:test";
import assert from "node:assert/strict";
import { searchResearch, editionLabel, needsRefresh, isSourceId } from "../lib/research/catalog.ts";
import { knownEntries, lookup, mergeResearch, retainLastSuccess } from "../lib/research/sources.ts";
import { ingestLaw, ingestStj } from "../lib/research/ingest.ts";
import { cnjNumber, parseDataJud } from "../lib/research/datajud.ts";

test("versão anterior e data da conferência sobrevivem à falha da fonte", () => {
  const [prev] = knownEntries.filter((entry) => entry.id === "cdc:35");
  const result = retainLastSuccess([prev], { status: "unavailable" });
  assert.equal(result[0].checkedAt, prev.checkedAt);
  const candidate = { ...prev, checkedAt: "2027-01-08T10:00:00.000Z", version: "redacao-nova", excerpt: "Nova redação fictícia" };
  const [next] = mergeResearch([prev], [candidate]);
  assert.equal(next.checkedAt, candidate.checkedAt);
  assert.equal(next.changedFrom, prev.version);
  assert.equal(next.effectiveFrom, undefined);
  assert.equal(editionLabel(next, ""), "Texto alterado · vigência a revisar");
  assert.notEqual(prev.excerpt, next.excerpt);
  assert.equal(needsRefresh(prev.checkedAt, Date.parse(prev.checkedAt) + 7 * 86_400_000), true);
});

test("recorte oficial local busca artigo, acento e edição histórica", async () => {
  assert.equal(isSourceId("toString"), false);
  assert.deepEqual((await lookup("art. 35", "cdc")).map((item) => item.id), ["cdc:35"]);
  assert.deepEqual(searchResearch("boa-fe", knownEntries).map((item) => item.id), ["civil:422"]);
  const [old] = searchResearch("CC 421", knownEntries, "2018-03-10");
  assert.equal(old.edition, "historical");
  assert.deepEqual(searchResearch("421", knownEntries, "2019-07-01"), []);
  assert.equal(searchResearch("CC 421", knownEntries, "2020-03-10")[0].edition, "consolidated");
  assert.equal(editionLabel(knownEntries.find(({ id }) => id === "clt:477"), ""), "Vigência da redação a conferir");
});

test("HTML separa os artigos e guarda incisos e notas como texto", () => {
  const html = `<p>Art. <span>6º</span> São direitos fictícios deste teste de extração:</p>
    <p>I - uma <strong>amostra</strong> &amp; outra amostra.</p>
    <p>Art. 30. A oferta fictícia permanece específica para o teste.</p>
    <p>Art. 35. Falso exemplo <a href="https://invalid.test">com diversidade.</a></p>
    <p>II - (Revogado).</p><h1>Capítulo</h1><p>III - seção diferente.</p>
    <p>Art. 49. Exemplo fictício para cabeçalho e texto deste artigo.</p>`;
  const result = ingestLaw("cdc", html, "2026-12-20");
  assert.match(result[0].excerpt, /amostra & outra amostra/);
  assert.match(result[2].excerpt, /Revogado/);
  assert.doesNotMatch(result[2].excerpt, /invalid\.test|seção diferente/);
  assert.throws(() => ingestLaw("cdc", "<p>falhou</p>", "2026-12-20"));
});

test("STJ vincula os recursos pelo sequencial e admite tema ainda sem tese", () => {
  const themes = [
    "sequencialPrecedente,numeroPrecedente,tipoPrecedente,situacao,questaoSubmetidaAJulgamento,teseFirmada",
    'a,970,Tema,Afetado,"Questão, com vírgula\ne outra linha",',
    'b,971,Tema,Julgado,"Outra ""questão""",Texto da tese',
    "c,1095,Tema,Julgado,Questão,Outra tese",
  ].join("\n");
  const proceedings = "sequencialPrecedente,Processo\na,REsp fictício A\nb,REsp fictício B\nc,REsp fictício C\n";
  const date = "2026-12-20";
  const [entry] = ingestStj(themes, proceedings, date);
  assert.equal(entry.excerpt, "");
  assert.equal(entry.question, "Questão, com vírgula\ne outra linha");
  assert.deepEqual(entry.proceedings, ["REsp fictício A"]);
  assert.throws(() => ingestStj(themes, "id,erro", date));
});

test("DataJud distingue erro, retorno vazio e metadados públicos selecionados", () => {
  const reference = "000000120208260100";
  const check = (98n - BigInt(reference + "00") % 97n).toString().padStart(2, "0");
  const formatted = "0000001-" + check + ".2020.8.26.0100";
  const number = cnjNumber(formatted);
  assert.ok(number);
  assert.equal(cnjNumber("0000001-00.2020.8.26.0100"), undefined);
  assert.equal(cnjNumber(formatted + " nome da parte"), undefined);
  const wrapper = { timed_out: false, _shards: { failed: 0 }, hits: { hits: [] } };
  const date = "2026-12-20T10:00:00.000Z";
  assert.deepEqual(parseDataJud(wrapper, number, "tjsp", date), { status: "empty", checkedAt: date });
  assert.deepEqual(parseDataJud({ ...wrapper, timed_out: true }, number, "tjsp", date), { status: "unavailable" });
  const fields = {
    tribunal: "TJSP", numeroProcesso: number, nivelSigilo: 0, classe: { nome: "Procedimento comum" },
    movimentos: [{ codigo: 26, nome: "Distribuição", dataHora: "2026-12-19T10:00:00.000Z", complemento: "Pessoa fictícia" }],
    partes: ["Pessoa fictícia"],
  };
  const parseFields = (_source) => parseDataJud({ ...wrapper, hits: { hits: [{ _source }] } }, number, "tjsp", date);
  assert.equal(parseFields({ ...fields, nivelSigilo: 1 }).status, "unavailable");
  const data = parseFields(fields);
  assert.equal(data.status, "ok");
  assert.equal(data.records[0].movements.length, 1);
  assert.doesNotMatch(JSON.stringify(data), /Pessoa fictícia|partes|complemento/);
});
