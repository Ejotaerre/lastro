import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const origin = "https://lastro.invalid";
const owner = "proprietario-sintetico";
const visitor = "visitante-sintetico";
const caseId = "00000000-0000-4000-8000-000000000001";
const originalId = "00000000-0000-4000-8000-000000000002";
const changeId = (number) => `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const context = (id) => ({ params: Promise.resolve({ id }) });
const db = new PGlite();
const fixture = { userId: undefined, providerCalls: 0, proxyCalls: 0 };

const config = {
  LASTRO_CLOUD_ENABLED: "1",
  LASTRO_ORIGINALS_ENABLED: "0",
  DATABASE_URL: "postgresql://lastro_app:synthetic@example-pooler.neon.tech/lastro?sslmode=verify-full",
  NEON_AUTH_BASE_URL: "https://auth.neon.tech/synthetic/auth",
  NEON_AUTH_COOKIE_SECRET: "cookie-sintetico-para-testes-locais",
  LASTRO_OWNER_ID: owner,
  LASTRO_ORIGIN: origin,
};

// The application routes, SQL, transactions and RLS are real. Replace only the
// identity provider and remote connection transport. Never connect to Neon here.
globalThis.lastroCloudFixture = fixture;
const substitutes = {
  "@neondatabase/auth/next/server": `export function createNeonAuth() {
    const fixture = globalThis.lastroCloudFixture;
    fixture.providerCalls++;
    return {
      getSession: async () => ({ data: { user: fixture.userId && { id: fixture.userId } } }),
      handler: () => ({ POST: async () => {
        fixture.proxyCalls++;
        return Response.json({ proxied: true });
      } }),
    };
  }`,
  "@neondatabase/serverless": `export class Pool {
    on() {}
    async connect() { return globalThis.lastroCloudFixture.connect(); }
  }`,
};

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (Object.hasOwn(substitutes, specifier)) {
      return { url: `data:text/javascript,${encodeURIComponent(substitutes[specifier])}`, shortCircuit: true };
    }
    // Next resolves these TypeScript paths without extensions. Node needs one.
    if (context.parentURL?.endsWith(".ts") && /^\.\.?\//.test(specifier) && !/\.[a-z]+$/i.test(specifier)) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const [session, auth, cases, oneCase, files, sign, confirm, objects] = await Promise.all([
  import("../app/api/cloud/session/route.ts"),
  import("../app/api/auth/[...path]/route.ts"),
  import("../app/api/cloud/cases/route.ts"),
  import("../app/api/cloud/cases/[id]/route.ts"),
  import("../app/api/cloud/files/[id]/route.ts"),
  import("../app/api/cloud/files/sign/route.ts"),
  import("../app/api/cloud/files/confirm/route.ts"),
  import("../lib/server/objects.ts"),
]);

let savedEnv;
let fetchBefore;
before(async () => {
  savedEnv = process.env;
  process.env = { ...config };
  fetchBefore = globalThis.fetch;
  globalThis.fetch = async () => { throw Error("Conexões externas desativadas durante os testes."); };
  for (const migration of ["0001_cases.sql", "0002_documents.sql"]) {
    await db.exec(await readFile(new URL(`../db/migrations/${migration}`, import.meta.url), "utf8"));
  }
  await db.exec("SET ROLE lastro_app");
  fixture.connect = async () => ({ query: db.query.bind(db), release() {} });
});

after(async () => {
  process.env = savedEnv;
  globalThis.fetch = fetchBefore;
  hooks.deregister();
  delete globalThis.lastroCloudFixture;
  await db.close();
});

function request(path, { method = "GET", member, from, body, type = "application/json" } = {}) {
  const headers = new Headers();
  if (member) headers.set("x-lastro-member", member);
  if (from) headers.set("origin", from);
  if (body !== undefined) headers.set("content-type", type);
  return new Request(`${origin}/api/${path}`, { method, headers, body });
}

async function checkResponse(response, status) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("vary"), "Cookie");
  return response.json();
}

test("sessão desativada informa modo local sem consultar o provedor", async (t) => {
  const previous = process.env.LASTRO_CLOUD_ENABLED;
  t.after(() => { process.env.LASTRO_CLOUD_ENABLED = previous; });
  process.env.LASTRO_CLOUD_ENABLED = "0";
  const previousCalls = fixture.providerCalls;
  assert.deepEqual(await checkResponse(await session.GET(request("cloud/session")), 200), { enabled: false });
  await checkResponse(await cases.GET(request("cloud/cases")), 404);
  assert.equal(fixture.providerCalls, previousCalls);
});

test("todas as rotas privadas rejeitam sessão anônima e conta diferente", async () => {
  const protectedRoutes = [
    ["GET", "cloud/cases", cases.GET],
    ["POST", "cloud/cases", cases.POST],
    ["GET", `cloud/cases/${caseId}`, oneCase.GET, context(caseId)],
    ["PATCH", `cloud/cases/${caseId}`, oneCase.PATCH, context(caseId)],
    ["POST", "cloud/files/sign", sign.POST],
    ["POST", "cloud/files/confirm", confirm.POST],
    ["POST", `cloud/files/${originalId}`, files.POST, context(originalId)],
    ["DELETE", `cloud/files/${originalId}`, files.DELETE, context(originalId)],
  ];
  for (const [userId, wanted] of [[undefined, 401], [visitor, 403]]) {
    fixture.userId = userId;
    await checkResponse(await session.GET(request("cloud/session")), wanted);
    for (const [method, path, handler, params] of protectedRoutes) {
      const response = await handler(request(path, { method, member: owner, from: origin }), params);
      assert.equal(response.status, wanted, `${method} ${path}`);
      await checkResponse(response, wanted);
    }
  }
});

test("identidade vem da sessão, membro obsoleto e origem divergente são recusados", async () => {
  fixture.userId = owner;
  assert.deepEqual(await checkResponse(await session.GET(request("cloud/session")), 200), {
    enabled: true, member: owner, originals: false,
  });
  for (const member of [undefined, visitor]) {
    await checkResponse(await cases.GET(request("cloud/cases", { member })), 403);
  }
  for (const from of [undefined, "https://outra-origem.invalid"]) {
    const denied = request("cloud/cases", { method: "POST", member: owner, from });
    await checkResponse(await cases.POST(denied), 403);
  }
  const allowed = await checkResponse(await cases.GET(request("cloud/cases", { member: owner })), 200);
  assert.deepEqual(allowed, { items: [], next: null });
});

test("proxy de autenticação só encaminha entrada e saída da origem configurada", async () => {
  const invoke = (path, from) => auth.POST(request(`auth/${path}`, { method: "POST", from }), {
    params: Promise.resolve({ path: path.split("/") }),
  });
  const calls = fixture.proxyCalls;
  for (const path of ["sign-up/email", "get-session", "callback/google"]) {
    await checkResponse(await invoke(path, origin), 404);
  }
  await checkResponse(await invoke("sign-in/email", "https://outra-origem.invalid"), 403);
  assert.equal(fixture.proxyCalls, calls);
  for (const path of ["sign-in/email", "sign-out"]) {
    const response = await invoke(path, origin);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(await response.json(), { proxied: true });
  }
  assert.equal(fixture.proxyCalls, calls + 2);
});

test("API aplica a migração, repete operação sem criar revisão e devolve o conflito", async () => {
  fixture.userId = owner;
  const body = { uid: caseId, id: "Caso sintético", title: "Primeira versão", report: "Relato", edits: {}, docs: [] };
  const write = (operationId, expectedRevision, payload, id = caseId) => {
    const path = expectedRevision ? `cloud/cases/${id}` : "cloud/cases";
    const input = request(path, {
      method: expectedRevision ? "PATCH" : "POST", from: origin, member: owner,
      body: JSON.stringify({ operationId, expectedRevision, payload }),
    });
    return expectedRevision ? oneCase.PATCH(input, context(id)) : cases.POST(input);
  };
  assert.deepEqual(await checkResponse(await write(changeId(101), 0, body), 201), { status: 201, revision: 1 });
  assert.deepEqual(await checkResponse(await write(changeId(101), 0, body), 200), { status: 200, revision: 1 });
  await checkResponse(await write(changeId(101), 0, { ...body, title: "Operação diferente" }), 409);
  const updated = { ...body, title: "Segunda versão" };
  await checkResponse(await write(changeId(102), 1, updated), 200);
  assert.deepEqual(await checkResponse(await write(changeId(103), 1, body), 409), {
    status: 409, revision: 2, payload: updated,
  });
  const open = (id) => oneCase.GET(request(`cloud/cases/${id}`, { member: owner }), context(id));
  const current = await checkResponse(await open(caseId), 200);
  assert.deepEqual(current.payload, updated);
  assert.deepEqual(current.originals, []);
  assert.equal(current.revision, 2);
  await checkResponse(await open(originalId), 404);
  await checkResponse(await write(changeId(104), 2, null), 200);
  await checkResponse(await open(caseId), 404);
  assert.deepEqual(await checkResponse(await cases.GET(request("cloud/cases", { member: owner })), 200), {
    items: [], next: null,
  });
});

test("API rejeita tipos, tamanhos e campos inesperados antes de gravar", async () => {
  fixture.userId = owner;
  const post = (body, type) => cases.POST(request("cloud/cases", { method: "POST", from: origin, member: owner, body, type }));
  await checkResponse(await post("{}", "text/plain"), 415);
  await checkResponse(await post("{"), 400);
  await checkResponse(await post(JSON.stringify({ text: "x".repeat(128 * 1024) })), 413);
  const payload = { uid: caseId, id: "Caso sintético", title: "Título", report: "Relato", edits: {}, docs: [] };
  await checkResponse(await post(JSON.stringify({ operationId: changeId(201), expectedRevision: 0,
    payload: { ...payload, docs: [{ id: "a", name: "a.pdf", pages: 1, text: "Conteúdo local" }] },
  })), 400);
  await checkResponse(await post(JSON.stringify({ operationId: changeId(202), expectedRevision: 0,
    payload: { ...payload, report: "é".repeat(40000), edits: Object.fromEntries(
      Array.from({ length: 12 }, (_, index) => [`campo${index}`, "x".repeat(2000)]),
    ) },
  })), 413);
});

test("RLS limita cada tabela ao dono e perde o contexto ao reutilizar a conexão", async () => {
  const first = "isolamento-a";
  const second = "isolamento-b";
  const tables = ["cases", "changes", "originals", "download_usage"];
  const identity = async (tx, id) => {
    await tx.query("SELECT set_config('lastro.actor', $1, true)", [id]);
  };
  const visible = async (client, owners) => {
    for (const table of tables) {
      const { rows } = await client.query(`SELECT DISTINCT owner_id FROM lastro.${table} ORDER BY owner_id`);
      assert.deepEqual(rows.map((row) => row.owner_id), owners, table);
    }
  };
  const insertCase = "INSERT INTO lastro.cases (owner_id, id, revision, payload) VALUES ($1, $2, 1, '{}')";
  const insertOriginal = `INSERT INTO lastro.originals (owner_id, id, case_id, document_id, bytes, digest, status)
    VALUES ($1, $2, $3, 'doc-a', 10, $4, 'confirmed')`;
  const digest = "a".repeat(64);

  const { rows: [role] } = await db.query(`SELECT current_user AS name, rolsuper, rolbypassrls
    FROM pg_roles WHERE rolname = current_user`);
  assert.deepEqual(role, { name: "lastro_app", rolsuper: false, rolbypassrls: false });
  await visible(db, []);
  await assert.rejects(db.query(insertCase, [first, changeId(301)]), { code: "42501" });

  for (const [id, suffix] of [[first, 301], [second, 311]]) {
    await db.transaction(async (tx) => {
      await identity(tx, id);
      await tx.query(insertCase, [id, changeId(suffix)]);
      await tx.query(`INSERT INTO lastro.changes (owner_id, operation_id, case_id, revision, operation, fingerprint)
        VALUES ($1, $2, $3, 1, 'created', 'sintético')`, [id, changeId(suffix + 1), changeId(suffix)]);
      await tx.query(insertOriginal, [id, changeId(suffix + 2), changeId(suffix), digest]);
      await tx.query("INSERT INTO lastro.download_usage (owner_id, month, bytes) VALUES ($1, '2026-12-01', 10)", [id]);
      await visible(tx, [id]);
    });
    await visible(db, []);
  }

  await db.transaction(async (tx) => {
    await identity(tx, second);
    await visible(tx, [second]);
    assert.equal((await tx.query("UPDATE lastro.cases SET revision = 2 WHERE owner_id = $1", [first])).affectedRows, 0);
    assert.equal((await tx.query("DELETE FROM lastro.originals WHERE owner_id = $1", [first])).affectedRows, 0);
  });
  await assert.rejects(db.transaction(async (tx) => {
    await identity(tx, second);
    await tx.query(insertCase, [first, changeId(320)]);
  }), { code: "42501" });
  await assert.rejects(db.transaction(async (tx) => {
    await identity(tx, first);
    await tx.query("UPDATE lastro.cases SET owner_id = $2 WHERE owner_id = $1", [first, second]);
  }), { code: "42501" });
  await assert.rejects(db.transaction(async (tx) => {
    await identity(tx, second);
    await tx.query(insertOriginal, [second, changeId(321), changeId(301), digest]);
  }), { code: "23503" });
  await visible(db, []);
  fixture.userId = owner;
  const foreignCase = changeId(301);
  await checkResponse(await oneCase.GET(request(`cloud/cases/${foreignCase}`, { member: owner }), context(foreignCase)), 404);
});

test("originais conferem tamanho, assinatura e hash e respeitam o limite projetado", async () => {
  const pdf = new TextEncoder().encode("%PDF-1.4\nSintético\n%%EOF\n");
  const sha256 = async (bytes) => Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex");
  assert.equal(objects.validPdf(pdf, pdf.length, await sha256(pdf)), true);
  assert.equal(objects.validPdf(pdf, pdf.length - 1, await sha256(pdf)), false);
  assert.equal(objects.validPdf(pdf, pdf.length, "0".repeat(64)), false);
  for (const text of ["PDF sem cabeçalho\n%%EOF", "%PDF-1.4\nSem marcador final"]) {
    const bytes = new TextEncoder().encode(text);
    assert.equal(objects.validPdf(bytes, bytes.length, await sha256(bytes)), false);
  }
  assert.equal(objects.fitsBudget(75, 5, 100), true);
  assert.equal(objects.fitsBudget(75, 6, 100), false);
});
