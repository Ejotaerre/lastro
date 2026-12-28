import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { after, beforeEach, test } from "node:test";

const owner = "conta-a";
const other = "conta-b";
const uid = "00000000-0000-4000-8000-000000000005";
const payload = { uid, id: "FICTÍCIO-05", title: "Cópia pendente", docs: [], report: "Relato", edits: {} };

// Substitute only IndexedDB. Preserve its structured-copy semantics.
const storage = new Map();
globalThis.lastroTestOutbox = storage;
const indexedDb = `
  export function createStore() { return globalThis.lastroTestOutbox; }
  export async function get(key, store) { return structuredClone(store.get(key)); }
  export async function update(key, updater, store) {
    store.set(key, structuredClone(updater(await get(key, store))));
  }
`;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "idb-keyval") {
      return { url: `data:text/javascript,${encodeURIComponent(indexedDb)}`, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { flushPending, pendingCopies, queueCopy, rememberRevision, resolveConflict } = await import("../lib/local/sync.ts");
hooks.deregister();
beforeEach(() => storage.clear());
after(() => { delete globalThis.lastroTestOutbox; });

test("fila separa contas e conserva a mesma operação após falha de conexão", async (t) => {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (path, options) => {
    requests.push({ path, options });
    if (requests.length === 1) throw Error("Offline");
    return Response.json({ revision: 1 }, { status: 200 });
  });
  const signal = new AbortController().signal;
  await queueCopy(owner, uid, payload);
  const [operation] = await pendingCopies(owner);
  await assert.rejects(queueCopy(owner, uid, payload), /operação pendente/);
  assert.deepEqual(await pendingCopies(other), []);
  assert.equal((await flushPending(other, signal)).sent, 0);
  assert.equal(requests.length, 0);
  const offline = await flushPending(owner, signal);
  assert.equal(offline.sent, 0);
  assert.equal(offline.failed, 1);
  assert.deepEqual(await pendingCopies(owner), [operation]);

  assert.equal((await flushPending(owner, signal)).sent, 1);
  assert.deepEqual(await pendingCopies(owner), []);
  for (const { path, options } of requests) {
    assert.equal(path, "/api/cloud/cases");
    assert.equal(options.method, "POST");
    assert.equal(options.credentials, "same-origin");
    assert.equal(options.headers["x-lastro-member"], owner);
    assert.deepEqual(JSON.parse(options.body), { operationId: operation.operationId, expectedRevision: 0, payload });
  }
  await queueCopy(owner, uid, payload);
  assert.equal((await pendingCopies(owner))[0].expectedRevision, 1);
});

test("fila pausa em perda de acesso ou cota, e abortar preserva a operação", async (t) => {
  let status = 401;
  const send = t.mock.method(globalThis, "fetch", async () => Response.json({ error: "Pausado" }, { status }));
  await queueCopy(owner, uid, payload);
  const second = "00000000-0000-4000-8000-000000000006";
  await queueCopy(owner, second, { ...payload, uid: second });
  const pending = await pendingCopies(owner);
  const signal = new AbortController().signal;
  for (const code of [401, 403, 429, 503]) {
    status = code;
    send.mock.resetCalls();
    const result = await flushPending(owner, signal);
    assert.equal(send.mock.callCount(), 1);
    assert.deepEqual(result, { sent: 0, failed: 1, lastError: "Pausado", accessLost: [401, 403].includes(code) });
    assert.deepEqual(await pendingCopies(owner), pending);
  }
  send.mock.resetCalls();
  assert.equal((await flushPending(owner, AbortSignal.abort())).sent, 0);
  assert.equal(send.mock.callCount(), 0);
  assert.deepEqual(await pendingCopies(owner), pending);
});

test("conflito preserva as versões até a escolha explícita e usa outra chave ao tentar de novo", async (t) => {
  await rememberRevision(owner, uid, 1);
  await queueCopy(owner, uid, payload);
  const [original] = await pendingCopies(owner);
  const remote = { revision: 2, payload: { ...payload, title: "Versão remota" } };
  const send = t.mock.method(globalThis, "fetch", async () => Response.json(remote, { status: 409 }));
  const signal = new AbortController().signal;
  assert.equal((await flushPending(owner, signal)).failed, 1);
  const [contested] = await pendingCopies(owner);
  assert.deepEqual(contested, { ...original, conflict: remote });
  assert.equal((await flushPending(owner, signal)).sent, 0);
  assert.equal(send.mock.callCount(), 1);

  await resolveConflict(other, contested, true);
  assert.deepEqual(await pendingCopies(other), []);
  assert.deepEqual(await pendingCopies(owner), [contested]);
  await resolveConflict(owner, contested, true);
  const [retry] = await pendingCopies(owner);
  assert.equal(retry.expectedRevision, remote.revision);
  assert.deepEqual(retry.payload, payload);
  assert.notEqual(retry.operationId, original.operationId);
  assert.equal(retry.conflict, undefined);
});
