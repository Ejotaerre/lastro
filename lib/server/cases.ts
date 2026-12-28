import { createHash } from "node:crypto";
import type { CloudCase } from "../local/cloud-data";
import { objectRecord, uuidPattern, validCloudCase } from "../local/cloud-data";
import { lockMember, withMember } from "./db";
import { CloudError } from "./http";
import type { Member } from "./session";

export type Change = {
  id: string;
  operationId: string;
  expectedRevision: number;
  payload: CloudCase | null;
};

export function parseChange(body: unknown, id?: string): Change {
  if (!objectRecord(body) || typeof body.operationId !== "string" ||
      !uuidPattern.test(body.operationId) || typeof body.expectedRevision !== "number" ||
      !Number.isInteger(body.expectedRevision) || body.expectedRevision < 0 || body.expectedRevision > 2000000000 ||
      !(validCloudCase(body.payload) || (id && body.payload === null))) {
    throw new CloudError(400, "Cópia inválida ou acima dos limites de tamanho e campos.");
  }
  const caseId = body.payload?.uid || id;
  if (!caseId || (id && caseId !== id.toLowerCase()) ||
      (id ? body.expectedRevision === 0 : body.expectedRevision !== 0)) {
    throw new CloudError(400, "Identidade ou revisão inválida.");
  }
  const payload = body.payload ? { ...body.payload, uid: caseId.toLowerCase() } : null;
  if (Buffer.byteLength(JSON.stringify(payload)) >= 100 * 1024) {
    throw new CloudError(413, "A cópia excede 100 KiB.");
  }
  return {
    id: caseId.toLowerCase(),
    operationId: body.operationId,
    expectedRevision: body.expectedRevision,
    payload,
  };
}

export async function listCases(actor: Member, cursor: string | null) {
  return withMember(actor, async (client) => {
    const { rows } = await client.query<{
      uid: string; revision: number; id: string; title: string; updated: Date;
    }>(`
      SELECT id AS uid, revision, payload->>'id' AS id, payload->>'title' AS title, updated_at AS updated
      FROM lastro.cases WHERE owner_id = $1 AND payload IS NOT NULL
        AND ($2::uuid IS NULL OR id > $2::uuid)
      ORDER BY id LIMIT 21
    `, [actor.userId, cursor]);
    const items = rows.slice(0, 20);
    return { items, next: rows.length > 20 ? items.at(-1)?.uid : null };
  });
}

export async function findCase(actor: Member, id: string) {
  return withMember(actor, async (client) => {
    const { rows: [item] } = await client.query<{ revision: number; payload: CloudCase; updated: Date }>(`
      SELECT revision, payload, updated_at AS updated FROM lastro.cases
      WHERE owner_id = $1 AND id = $2 AND payload IS NOT NULL
    `, [actor.userId, id]);
    if (!item) throw new CloudError(404, "Cópia não encontrada.");
    const { rows: originals } = await client.query<{
      id: string; documentId: string; digest: string; bytes: number;
    }>(`
      SELECT id, document_id AS "documentId", digest, bytes
      FROM lastro.originals WHERE owner_id = $1 AND case_id = $2 AND status = 'confirmed'
      ORDER BY document_id
    `, [actor.userId, id]);
    return { ...item, originals };
  });
}

export async function applyChange(actor: Member, change: Change) {
  const { id, operationId, expectedRevision, payload } = change;
  const fingerprint = createHash("sha256").update(JSON.stringify([id, expectedRevision, payload])).digest("hex");
  return withMember(actor, async (client) => {
    await lockMember(client, actor);
    const { rows: [previous] } = await client.query<{ revision: number; fingerprint: string }>(`
      SELECT revision, fingerprint FROM lastro.changes WHERE owner_id = $1 AND operation_id = $2
    `, [actor.userId, operationId]);
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw new CloudError(409, "Operação já utilizada.");
      return { status: 200, revision: previous.revision } as const;
    }

    const { rows: [current] } = await client.query<{ revision: number; payload: CloudCase | null }>(`
      SELECT revision, payload FROM lastro.cases WHERE owner_id = $1 AND id = $2
    `, [actor.userId, id]);
    if (expectedRevision > 0 && !current?.payload) throw new CloudError(404, "Cópia não encontrada.");
    if ((current?.revision ?? 0) !== expectedRevision) {
      return { status: 409, revision: current.revision, payload: current.payload } as const;
    }
    const { rows: [usage] } = await client.query<{ cases: number; changes: number }>(`
      SELECT (SELECT count(*)::int FROM lastro.cases WHERE owner_id = $1 AND payload IS NOT NULL) AS cases,
             (SELECT count(*)::int FROM lastro.changes WHERE owner_id = $1) AS changes
    `, [actor.userId]);
    if (payload && ((!current && usage.cases >= 256) || usage.changes >= 10000)) {
      throw new CloudError(429, "Limite da cópia em nuvem atingido. A alteração permanece no dispositivo.");
    }
    const { rows: originals } = await client.query<{ document_id: string }>(`
      SELECT DISTINCT document_id FROM lastro.originals
      WHERE owner_id = $1 AND case_id = $2 AND status = 'confirmed'
    `, [actor.userId, id]);
    if (originals.some((doc) => !payload?.docs.some((meta) => meta.id === doc.document_id))) {
      throw new CloudError(422, "Remova primeiro os originais vinculados a esta cópia.");
    }
    const revision = expectedRevision + 1;
    await client.query(`
      INSERT INTO lastro.cases (owner_id, id, revision, payload) VALUES ($1, $2, $3, $4)
      ON CONFLICT (owner_id, id) DO UPDATE
        SET revision = EXCLUDED.revision, payload = EXCLUDED.payload, updated_at = now()
    `, [actor.userId, id, revision, payload ? JSON.stringify(payload) : null]);
    await client.query(`
      INSERT INTO lastro.changes (owner_id, operation_id, case_id, revision, operation, fingerprint)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [actor.userId, operationId, id, revision, payload ? current ? "updated" : "created" : "deleted", fingerprint]);
    return { status: current ? 200 : 201, revision } as const;
  });
}
