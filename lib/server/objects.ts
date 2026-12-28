import { createHash, randomUUID } from "node:crypto";
import {
  DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { PoolClient } from "@neondatabase/serverless";
import { documentIdPattern, objectRecord, uuidPattern, type CloudCase } from "../local/cloud-data";
import { lockMember, withMember } from "./db";
import { CloudError } from "./http";
import { originalsEnabled, type Member } from "./session";

const maxFile = 15 * 1024 * 1024;
const storageBudget = 128 * 1024 * 1024;
const transferBudget = 512 * 1024 * 1024;
const stagingLifetime = 300;

type Original = {
  id: string;
  case_id: string;
  document_id: string;
  bytes: number;
  digest: string;
  created_at: Date;
  status: "reserved" | "confirmed";
};

export function fitsBudget(used: number, next: number, budget: number) {
  return used + next <= Math.floor(budget * 0.8);
}

export function validPdf(body: Uint8Array, bytes: number, digest: string) {
  const data = Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  return data.length === bytes &&
    data.subarray(0, 5).toString("ascii") === "%PDF-" &&
    data.subarray(-2048).includes("%%EOF") &&
    createHash("sha256").update(data).digest("hex") === digest;
}

function storage() {
  if (!originalsEnabled()) throw new CloudError(404, "Originais permanecem no dispositivo.");
  return {
    Bucket: process.env.LASTRO_S3_BUCKET!,
    s3: new S3Client({
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      endpoint: process.env.LASTRO_S3_ENDPOINT!,
      region: process.env.LASTRO_S3_REGION!,
      credentials: {
        accessKeyId: process.env.LASTRO_S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.LASTRO_S3_SECRET_ACCESS_KEY!,
      },
      maxAttempts: 2,
    }),
  };
}

type Storage = ReturnType<typeof storage>;

function key(owner: string, id: string, phase: "staging" | "originals") {
  return `lastro/${owner}/${phase}/${id}.pdf`;
}

function remove(store: Storage, Key: string) {
  return store.s3.send(new DeleteObjectCommand({ Bucket: store.Bucket, Key }), {
    abortSignal: AbortSignal.timeout(10000),
  });
}

async function cleanup(client: PoolClient, actor: Member, store: Storage) {
  const { rows } = await client.query<{ id: string }>(`
    SELECT id FROM lastro.originals WHERE owner_id = $1 AND status = 'reserved'
    AND created_at <= now() - interval '6 minutes' ORDER BY created_at LIMIT 8
  `, [actor.userId]);
  for (const { id } of rows) {
    await remove(store, key(actor.userId, id, "staging"));
    await remove(store, key(actor.userId, id, "originals"));
    await client.query("DELETE FROM lastro.originals WHERE owner_id = $1 AND id = $2", [actor.userId, id]);
  }
}

async function currentDocument(client: PoolClient, actor: Member, caseId: string, docId: string) {
  const { rows: [item] } = await client.query<{ payload: CloudCase | null }>(`
    SELECT payload FROM lastro.cases WHERE owner_id = $1 AND id = $2
  `, [actor.userId, caseId]);
  if (!item?.payload?.docs.some((doc) => doc.id === docId)) {
    throw new CloudError(404, "Documento ausente na cópia em nuvem.");
  }
}

async function chargeTransfer(client: PoolClient, actor: Member, bytes: number) {
  const { rows: [meter] } = await client.query<{ bytes: string }>(`
    INSERT INTO lastro.download_usage (owner_id, month, bytes)
    VALUES ($1, date_trunc('month', now() AT TIME ZONE 'UTC')::date, 0)
    ON CONFLICT (owner_id, month) DO UPDATE SET bytes = lastro.download_usage.bytes
    RETURNING bytes
  `, [actor.userId]);
  const used = Number(meter.bytes);
  if (!fitsBudget(used, bytes, transferBudget)) throw new CloudError(429, "Limite mensal de originais atingido.");
  await client.query(`
    UPDATE lastro.download_usage SET bytes = bytes + $2
    WHERE owner_id = $1 AND month = date_trunc('month', now() AT TIME ZONE 'UTC')::date
  `, [actor.userId, bytes]);
  return (used + bytes) / transferBudget;
}

export async function reserveUpload(actor: Member, input: unknown) {
  const store = storage();
  if (!objectRecord(input) || typeof input.caseId !== "string" || !uuidPattern.test(input.caseId) ||
      typeof input.documentId !== "string" || !documentIdPattern.test(input.documentId) ||
      typeof input.bytes !== "number" || !Number.isSafeInteger(input.bytes) || input.bytes < 5 ||
      typeof input.digest !== "string" || !/^[a-f0-9]{64}$/.test(input.digest)) {
    throw new CloudError(400, "Original inválido.");
  }
  const { caseId, documentId, bytes, digest } = input;
  if (bytes > maxFile) throw new CloudError(413, "Originais de até 15 MiB podem ser enviados.");
  const id = randomUUID();
  // Limpeza isolada para que um limite posterior não restaure suas reservas.
  await withMember(actor, async (client) => {
    await lockMember(client, actor);
    await currentDocument(client, actor, caseId, documentId);
    await cleanup(client, actor, store);
  });
  const warnings = await withMember(actor, async (client) => {
    await lockMember(client, actor);
    await currentDocument(client, actor, caseId, documentId);
    const { rows: [existing] } = await client.query<{ id: string }>(`
      SELECT id FROM lastro.originals WHERE owner_id = $1 AND case_id = $2 AND document_id = $3
    `, [actor.userId, caseId, documentId]);
    if (existing) throw new CloudError(409, "Já existe um original ou uma reserva para este documento. Aguarde até seis minutos antes de retentar uma reserva vencida.");
    const { rows: [meter] } = await client.query<{ bytes: string; count: number }>(`
      SELECT coalesce(sum(bytes * 2), 0) AS bytes, count(*)::int AS count
      FROM lastro.originals WHERE owner_id = $1
    `, [actor.userId]);
    const used = Number(meter.bytes);
    if (meter.count >= 256 || !fitsBudget(used, 2 * bytes, storageBudget)) {
      throw new CloudError(429, "Limite de armazenamento atingido. O original permanece no dispositivo.");
    }
    const transferRatio = await chargeTransfer(client, actor, 2 * bytes);
    await client.query(`
      INSERT INTO lastro.originals (owner_id, id, case_id, document_id, bytes, digest, status)
      VALUES ($1, $2, $3, $4, $5, $6, 'reserved')
    `, [actor.userId, id, caseId, documentId, bytes, digest]);
    return transferRatio >= 0.7 || (used + 2 * bytes) / storageBudget >= 0.7;
  });
  const url = await getSignedUrl(store.s3, new PutObjectCommand({
    Bucket: store.Bucket,
    Key: key(actor.userId, id, "staging"),
    ContentType: "application/pdf",
    ContentLength: bytes,
  }), {
    expiresIn: stagingLifetime,
    signableHeaders: new Set(["content-length", "content-type"]),
  });
  const headers = new URL(url).searchParams.get("X-Amz-SignedHeaders")?.split(";");
  if (!headers?.includes("content-length") || !headers.includes("content-type")) {
    throw new CloudError(503, "Armazenamento sem limite de envio verificável.");
  }
  return { id, url, warning: warnings };
}

async function findOriginal(client: PoolClient, actor: Member, id: string) {
  if (!uuidPattern.test(id)) throw new CloudError(404, "Original não encontrado.");
  const { rows: [file] } = await client.query<Original>(`
    SELECT * FROM lastro.originals WHERE owner_id = $1 AND id = $2
  `, [actor.userId, id]);
  if (!file) throw new CloudError(404, "Original não encontrado.");
  return file;
}

export async function confirmUpload(actor: Member, id: string) {
  const store = storage();
  await withMember(actor, async (client) => {
    await lockMember(client, actor);
    const file = await findOriginal(client, actor, id);
    await currentDocument(client, actor, file.case_id, file.document_id);
    if (file.status === "confirmed") return;
    if (+new Date(file.created_at) + stagingLifetime * 1000 <= Date.now()) {
      throw new CloudError(410, "Reserva expirada. O original continua no dispositivo.");
    }
    const response = await store.s3.send(new GetObjectCommand({
      Bucket: store.Bucket, Key: key(actor.userId, id, "staging"),
    }), { abortSignal: AbortSignal.timeout(15000) });
    if (response.ContentLength !== file.bytes || response.ContentType !== "application/pdf" || !response.Body) {
      throw new CloudError(422, "O tamanho ou tipo do original diverge.");
    }
    const body = await response.Body.transformToByteArray();
    if (!validPdf(body, file.bytes, file.digest)) {
      throw new CloudError(422, "A assinatura ou a integridade do PDF diverge.");
    }
    await store.s3.send(new PutObjectCommand({
      Bucket: store.Bucket,
      Key: key(actor.userId, id, "originals"),
      Body: body,
      ContentType: "application/pdf",
      ContentDisposition: "attachment",
      CacheControl: "private, no-store",
    }), { abortSignal: AbortSignal.timeout(15000) });
    await remove(store, key(actor.userId, id, "staging"));
    await client.query("UPDATE lastro.originals SET status = 'confirmed' WHERE owner_id = $1 AND id = $2", [actor.userId, id]);
  });
}

export async function signDownload(actor: Member, id: string) {
  const store = storage();
  return withMember(actor, async (client) => {
    await lockMember(client, actor);
    const file = await findOriginal(client, actor, id);
    if (file.status !== "confirmed") throw new CloudError(404, "Original não encontrado.");
    await currentDocument(client, actor, file.case_id, file.document_id);
    const ratio = await chargeTransfer(client, actor, file.bytes);
    const url = await getSignedUrl(store.s3, new GetObjectCommand({
      Bucket: store.Bucket,
      Key: key(actor.userId, id, "originals"),
      ResponseCacheControl: "private, no-store",
      ResponseContentDisposition: "attachment",
    }), { expiresIn: 60 });
    return { url, digest: file.digest, bytes: file.bytes, warning: ratio >= 0.7 };
  });
}

export async function removeOriginal(actor: Member, id: string) {
  const store = storage();
  return withMember(actor, async (client) => {
    await lockMember(client, actor);
    const file = await findOriginal(client, actor, id);
    if (+new Date(file.created_at) + 360000 > Date.now()) {
      throw new CloudError(409, "Aguarde até seis minutos do envio para remover este original.");
    }
    await remove(store, key(actor.userId, id, "staging"));
    await remove(store, key(actor.userId, id, "originals"));
    await client.query("DELETE FROM lastro.originals WHERE owner_id = $1 AND id = $2", [actor.userId, id]);
  });
}
