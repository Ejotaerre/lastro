import { createStore, get, update } from "idb-keyval";
import type { CloudCase } from "./cloud-data";

let db: ReturnType<typeof createStore> | undefined;
const store = () => (db ??= createStore("lastro-cloud", "sync"));
function ownerKey(owner: string) {
  return `owner:${owner}`;
}

export type RemoteSummary = {
  uid: string;
  id: string;
  title: string;
  revision: number;
  updated: string;
};
export type RemoteOriginal = {
  id: string;
  documentId: string;
  bytes: number;
  digest: string;
};
export type RemoteCase = {
  payload: CloudCase;
  revision: number;
  updated: string;
  originals: RemoteOriginal[];
};
export type Conflict = { revision: number; payload: CloudCase | null };
export type PendingCopy = {
  uid: string;
  expectedRevision: number;
  operationId: string;
  payload: CloudCase | null;
  conflict?: Conflict;
};
type Queue = {
  pending: Record<string, PendingCopy>;
  revisions: Record<string, number>;
};

function empty(): Queue {
  return { pending: {}, revisions: {} };
}

export async function pendingCopies(owner: string) {
  return Object.values(
    (await get<Queue>(ownerKey(owner), store()))?.pending ?? {},
  );
}

export async function rememberRevision(
  owner: string,
  uid: string,
  revision: number,
) {
  await update<Queue>(
    ownerKey(owner),
    (current) => {
      const queue = current ?? empty();
      queue.revisions[uid] = Math.max(queue.revisions[uid] ?? 0, revision);
      return queue;
    },
    store(),
  );
}

export async function queueCopy(
  owner: string,
  uid: string,
  payload: CloudCase | null,
  revision?: number,
) {
  await update<Queue>(
    ownerKey(owner),
    (current) => {
      const queue = current ?? empty();
      if (queue.pending[uid])
        throw new Error(
          "Conclua ou descarte a operação pendente antes de enviar outra.",
        );
      queue.pending[uid] = {
        uid,
        payload,
        expectedRevision: revision ?? queue.revisions[uid] ?? 0,
        operationId: crypto.randomUUID(),
      };
      return queue;
    },
    store(),
  );
}

export async function resolveConflict(
  owner: string,
  pending: PendingCopy,
  keepLocal: boolean,
) {
  await update<Queue>(
    ownerKey(owner),
    (current) => {
      const queue = current ?? empty();
      if (queue.pending[pending.uid]?.operationId !== pending.operationId)
        return queue;
      delete queue.pending[pending.uid];
      if (keepLocal && pending.conflict?.payload) {
        queue.pending[pending.uid] = {
          uid: pending.uid,
          payload: pending.payload,
          expectedRevision: pending.conflict.revision,
          operationId: crypto.randomUUID(),
        };
      }
      return queue;
    },
    store(),
  );
}

export async function cloudRequest<T>(
  owner: string,
  path: string,
  signal: AbortSignal,
  method = "GET",
  body?: unknown,
) {
  const res = await fetch(`/api/cloud/${path}`, {
    method,
    signal,
    cache: "no-store",
    credentials: "same-origin",
    headers: {
      "x-lastro-member": owner,
      ...(body !== undefined && { "content-type": "application/json" }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  const value = (await res.json().catch(() => ({}))) as T & { error?: string };
  return { res, value };
}

export async function flushPending(owner: string, signal: AbortSignal) {
  let sent = 0;
  let failed = 0;
  let lastError = "";
  let accessLost = false;
  for (const operation of await pendingCopies(owner)) {
    if (signal.aborted) break;
    if (operation.conflict) {
      failed++;
      continue;
    }
    try {
      const create = operation.expectedRevision === 0;
      const { res, value } = await cloudRequest<Partial<Conflict>>(
        owner,
        create ? "cases" : `cases/${operation.uid}`,
        signal,
        create ? "POST" : "PATCH",
        {
          operationId: operation.operationId,
          expectedRevision: operation.expectedRevision,
          payload: operation.payload,
        },
      );
      if (signal.aborted) break;
      const revision = value.revision;
      if (res.ok && typeof revision === "number") {
        await update<Queue>(
          ownerKey(owner),
          (current) => {
            const queue = current ?? empty();
            if (
              queue.pending[operation.uid]?.operationId ===
              operation.operationId
            )
              delete queue.pending[operation.uid];
            queue.revisions[operation.uid] = Math.max(
              queue.revisions[operation.uid] ?? 0,
              revision,
            );
            return queue;
          },
          store(),
        );
        sent++;
        continue;
      }
      if (
        res.status === 409 &&
        typeof revision === "number" &&
        value.payload !== undefined
      ) {
        const payload = value.payload;
        await update<Queue>(
          ownerKey(owner),
          (current) => {
            const queue = current ?? empty();
            if (
              queue.pending[operation.uid]?.operationId ===
              operation.operationId
            ) {
              queue.pending[operation.uid].conflict = { revision, payload };
            }
            return queue;
          },
          store(),
        );
      }
      failed++;
      accessLost = res.status === 401 || res.status === 403;
      lastError =
        value.error ||
        (res.status === 409
          ? "Há versões divergentes para conferir."
          : "Falha no envio.");
      if (accessLost || [429, 402, 503].includes(res.status)) break;
    } catch {
      if (signal.aborted) break;
      lastError =
        "Pendente de sincronização. Tente novamente quando a conexão voltar.";
      failed++;
      break;
    }
  }
  return { sent, failed, lastError, accessLost };
}

export async function pdfDigest(file: Blob) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
    ),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
}
