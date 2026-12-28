import assert from "node:assert/strict";
import test from "node:test";
import { projectCase, validCloudCase } from "../lib/local/cloud-data.ts";
import { preflight } from "../lib/server/env.mjs";

const uid = "00000000-0000-4000-8000-000000000004";
const person = { id: "pessoa-a", name: "Amostra Pessoa", role: "Interessada", contact: "amostra@example.invalid" };
const proceeding = { id: "processo-a", number: "PROCESSO FICTÍCIO", unit: "Unidade Teste", phase: "Inicial" };
const activity = {
  id: "atividade-a", label: "Prazo fictício", type: "Prazo", date: "2030-02-19", time: "10:00",
  zone: "America/Sao_Paulo", owner: "Amostra Pessoa", done: false,
};
const amount = { id: "valor-a", label: "Proposta", cents: 1234, currency: "BRL" };
const marker = "CONTEÚDO LOCAL RESTRITO";
const local = {
  uid, id: "FICTÍCIO-01", title: "Ficha fictícia", report: "Relato autorizado para a cópia", kind: "advisory",
  subject: "Conferência", objective: "Registrar", topics: ["Civil"],
  version: 5, updated: Date.UTC(2030, 1, 19), approved: marker, draft: marker,
  edits: { publicavel: "Correção conferida", oculto: marker, restrito: marker, ausente: undefined },
  docs: [{
    id: "doc-a", name: "ficticio.pdf", file: new Blob([marker]), pages: [{ text: marker, mode: "OCR" }],
  }],
  hiddenFields: ["oculto"],
  customFields: [{ key: "restrito", label: marker, type: "text", restricted: true }],
  customTemplates: [{ label: marker }],
  fieldReviews: { publicavel: { state: "confirmed", note: marker } },
  events: [{ description: marker }],
  history: [{ data: marker }],
  work: {
    stage: "Análise",
    people: [{ ...person, privateNote: marker }],
    processes: [{ ...proceeding, privateNote: marker }],
    activities: [{ ...activity, privateNote: marker }],
    amounts: [{ ...amount, privateNote: marker }],
    notes: marker, references: [{ excerpt: marker }],
  },
};

test("prévia contém apenas a projeção enviada e exclui conteúdo local restrito", () => {
  const expected = {
    uid, id: local.id, title: local.title, report: local.report, kind: local.kind,
    subject: local.subject, objective: local.objective, topics: ["Civil"],
    edits: { publicavel: "Correção conferida" }, docs: [{ id: "doc-a", name: "ficticio.pdf", pages: 1 }],
  };
  const base = projectCase(local, uid);
  assert.deepEqual(base, expected);
  assert.equal(validCloudCase(base), true);
  const optedIn = projectCase(local, uid, true);
  assert.deepEqual(optedIn, {
    ...expected,
    work: { stage: "Análise", people: [person], processes: [proceeding], activities: [activity], amounts: [amount] },
  });
  assert.equal(validCloudCase(optedIn), true);
  assert.doesNotMatch(JSON.stringify(optedIn), new RegExp(marker));
  assert.equal(local.docs[0].pages[0].text, marker);
  assert.equal(local.edits.restrito, marker);
});

test("validador recusa metadados forjados, conteúdo privado e anexos repetidos", () => {
  const payload = projectCase(local, uid, true);
  assert.equal(validCloudCase({ ...payload, ownerId: "proprietario-forjado" }), false);
  assert.equal(validCloudCase({ ...payload, docs: [local.docs[0]] }), false);
  assert.equal(validCloudCase({ ...payload, docs: [payload.docs[0], payload.docs[0]] }), false);
  assert.equal(validCloudCase({ ...payload, work: { ...payload.work, notes: marker } }), false);
  assert.equal(validCloudCase({ ...payload, work: { ...payload.work, people: local.work.people } }), false);
  assert.equal(validCloudCase({ ...payload, edits: JSON.parse('{"__proto__":"indevido"}') }), false);
});

test("preflight admite o modo local e exige configuração privada da nuvem", () => {
  assert.deepEqual(preflight({}), { ok: true, errors: [] });
  assert.equal(preflight({ LASTRO_ORIGINALS_ENABLED: "1" }).ok, false);
  assert.equal(preflight({ LASTRO_CLOUD_ENABLED: "1" }).ok, false);
  const config = {
    LASTRO_CLOUD_ENABLED: "1",
    LASTRO_ORIGIN: "http://127.0.0.1:3000",
    DATABASE_URL: "postgresql://lastro_app:synthetic@example-pooler.neon.tech/lastro?sslmode=verify-full",
    NEON_AUTH_BASE_URL: "https://auth.neon.tech/synthetic/auth",
    NEON_AUTH_COOKIE_SECRET: "cookie-sintetico-para-testes-locais",
    LASTRO_OWNER_ID: "proprietario-sintetico",
  };
  assert.equal(preflight(config).ok, true);
  assert.equal(preflight({ ...config, VERCEL: "1" }).ok, false);
  assert.equal(preflight({ ...config, LASTRO_ORIGIN: `${config.LASTRO_ORIGIN}/` }).ok, false);
  assert.equal(preflight({ ...config, DATABASE_URL: config.DATABASE_URL.replace("verify-full", "require") }).ok, false);
  assert.equal(preflight({ ...config, DATABASE_URL: config.DATABASE_URL.replace("lastro_app", "owner") }).ok, false);
  assert.equal(preflight({ ...config, DATABASE_URL: config.DATABASE_URL.replace("-pooler", "") }).ok, false);
  const exposed = preflight({ ...config, NEXT_PUBLIC_NEON_AUTH_COOKIE_SECRET: marker });
  assert.equal(exposed.ok, false);
  assert.doesNotMatch(exposed.errors.join(" "), new RegExp(marker));
  const storage = {
    LASTRO_ORIGINALS_ENABLED: "1", LASTRO_S3_ENDPOINT: "https://objects.neon.tech", LASTRO_S3_REGION: "synthetic",
    LASTRO_S3_BUCKET: "lastro-sintetico", LASTRO_S3_ACCESS_KEY_ID: "sintetico", LASTRO_S3_SECRET_ACCESS_KEY: "sintetico",
  };
  assert.equal(preflight({ ...config, ...storage }).ok, true);
  assert.equal(preflight({ ...config, ...storage, LASTRO_S3_BUCKET: "" }).ok, false);
  assert.equal(preflight({ ...config, ...storage, LASTRO_S3_ENDPOINT: "https://example.invalid/bucket" }).ok, false);
});
