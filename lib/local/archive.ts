import { strFromU8, strToU8, zipSync, unzipSync } from "fflate";
import { z } from "zod";
import type { Case, Doc } from "../analyze";
import { stages, zones, timestamp, type Activity } from "../work.ts";
const text = z.string().max(100000);
const key = z
  .string()
  .min(1)
  .max(200)
  .refine((k) => !["__proto__", "constructor", "prototype"].includes(k));
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const strings = z.array(text);
const field = z.object({
  key,
  label: text,
  type: z.enum(["text", "date", "money", "list", "select", "reference"]),
  options: strings.optional(),
  restricted: z.boolean().optional(),
  archived: z.boolean().optional(),
});
const source = z.object({
  id: key,
  page: z.number().int().positive(),
  value: text.optional(),
});
const docRef = z.object({ id: hash, name: text });
const stored = docRef.extend({
  pages: z
    .array(
      z.object({
        text: z.string(),
        mode: z.enum(["Texto", "OCR", "Ilegível"]),
      }),
    )
    .min(1)
    .max(40),
});
const entity = z.object({ id: z.uuid() });
const work = z.object({
  stage: z.enum(stages),
  people: z.array(entity.extend({ name: text, role: text, contact: text })),
  activities: z.array(
    entity
      .extend({
        label: text,
        type: z.enum(["Audiência", "Prazo", "Tarefa", "Reunião"]),
        date: z.iso.date(),
        time: z.union([z.literal(""), z.iso.time({ precision: -1 })]),
        zone: z.enum(zones),
        owner: text,
        done: z.boolean(),
      })
      .refine((value) => {
        try {
          timestamp(value as Activity);
          return true;
        } catch {
          return false;
        }
      }),
  ),
  processes: z.array(entity.extend({ number: text, unit: text, phase: text })),
  amounts: z.array(
    entity.extend({
      label: text,
      cents: z.number().int().nonnegative(),
      currency: z.enum(["BRL", "EUR", "USD"]),
    }),
  ),
  notes: text,
  references: z.array(
    z.object({
      id: key,
      sourceId: key,
      title: text,
      url: z.url({ protocol: /^https$/ }),
      version: text,
      checkedAt: text,
      excerpt: text,
    }),
  ),
});
const record = z.object({
  id: z.string().regex(/^\d{1,10}$/),
  uid: z.uuid(),
  title: text,
  report: text,
  version: z.number().int().positive(),
  updated: z.number(),
  edits: z.record(key, text.optional()),
  approved: z.iso.datetime().optional(),
  topics: strings.optional(),
  kind: z
    .enum(["judicial", "extrajudicial", "administrative", "advisory"])
    .optional(),
  subject: text.optional(),
  objective: text.optional(),
  customFields: z.array(field).optional(),
  customTemplates: z
    .array(
      z.object({
        id: key,
        label: text,
        version: z.number().int(),
        level: z.enum(["general", "guided", "automated"]),
        fields: z.array(field),
        questions: z.array(
          z.object({
            text,
            when: z
              .object({
                field: key,
                operator: z.enum(["missing", "present", "equals"]),
                value: text.optional(),
              })
              .optional(),
          }),
        ),
        documents: strings.optional(),
        roles: strings.optional(),
      }),
    )
    .optional(),
  fieldReviews: z
    .record(
      key,
      z.object({
        state: z.enum(["confirmed", "disputed", "unreadable"]),
        reviewer: text.optional(),
        at: z.number(),
        source: source.optional(),
        note: text.optional(),
      }),
    )
    .optional(),
  events: z
    .array(
      z.object({
        id: key,
        date: text,
        description: text,
        source: source.optional(),
        restricted: z.boolean().optional(),
      }),
    )
    .optional(),
  hiddenFields: strings.optional(),
  draft: text.optional(),
  work: work.optional(),
});
const itemSchema = record.extend({
  docs: z.array(stored).max(12),
  history: z
    .array(
      z.object({
        approved: z.iso.datetime(),
        version: z.number().int(),
        data: record,
        documents: z.array(docRef),
        html: z.string(),
      }),
    )
    .optional(),
});
export type Library = {
  items: Case[];
  selected: string;
  next: number;
  revision?: number;
};
export const blank: Library = { items: [], selected: "", next: 42 };
export function migrateV1(db: Library): Library {
  return {
    ...db,
    items: db.items.map((c) => ({
      ...c,
      uid: c.uid || crypto.randomUUID(),
      topics:
        c.topics ?? (c.id === "041" ? ["consumer.delivery"] : ["general"]),
      kind: c.kind ?? "extrajudicial",
    })),
  };
}
export async function digest(bytes: Uint8Array<ArrayBuffer>) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
}
const max = 256 * 1024 * 1024;
const maxManifest = 24 * 1024 * 1024;
export async function exportArchive(items: Case[]) {
  if (!items.length) throw Error("Nenhum caso para exportar.");
  if (items.length > 500)
    throw Error("Exporte no máximo 500 casos por pacote.");
  const files: Record<string, Uint8Array<ArrayBuffer>> = {};
  let total = 0;
  const data = items.map((c) =>
    itemSchema.parse({ ...c, docs: c.docs.map(({ file, ...rest }) => rest) }),
  );
  const manifest = strToU8(JSON.stringify({ format: 2, items: data }));
  if (manifest.length > maxManifest)
    throw Error("Ficha muito extensa. Exporte os casos separadamente.");
  files["lastro.json"] = manifest;
  files["lastro.sha256"] = strToU8(await digest(manifest));
  for (const c of items)
    for (const doc of c.docs) {
      const path = "pdf/" + doc.id + ".pdf";
      if (files[path]) continue;
      if (!doc.file?.size)
        throw Error(
          "Há originais ausentes. Recupere os PDFs antes de fazer o backup.",
        );
      total += doc.file.size;
      if (total + manifest.length > max - 65536)
        throw Error("Limite de 256 MiB. Exporte os casos separadamente.");
      const bytes = new Uint8Array(await doc.file.arrayBuffer());
      if ((await digest(bytes)) !== doc.id)
        throw Error("Arquivo alterado. Verifique " + doc.name);
      files[path] = bytes;
    }
  return new Blob([zipSync(files, { level: 0 })], { type: "application/zip" });
}
export async function readArchive(file: Blob): Promise<Case[]> {
  if (file.size > max) throw Error("Arquivo acima de 256 MiB.");
  let total = 0;
  const seen = new Set<string>();
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (entry) => {
      const { name, size, originalSize, compression } = entry;
      const limit =
        name === "lastro.json"
          ? maxManifest
          : name === "lastro.sha256"
            ? 64
            : /^pdf\/[a-f0-9]{64}\.pdf$/.test(name)
              ? 15 * 1024 * 1024
              : 0;
      total += size;
      if (
        !limit ||
        size > limit ||
        originalSize !== size ||
        compression !== 0 ||
        total > max ||
        seen.has(name)
      )
        throw Error("Caminho, tamanho ou compressão incompatível.");
      seen.add(name);
      return true;
    },
  });
  if (
    !files["lastro.json"] ||
    !files["lastro.sha256"] ||
    (await digest(files["lastro.json"])) !== strFromU8(files["lastro.sha256"])
  )
    throw Error("Manifesto ausente ou alterado.");
  const parsed = z
    .object({
      format: z.literal(2),
      items: z.array(itemSchema).min(1).max(500),
    })
    .parse(JSON.parse(strFromU8(files["lastro.json"])));
  const blobs = new Map<string, Blob>();
  const items: Case[] = [];
  for (const c of parsed.items) {
    const docs: Doc[] = [];
    for (const doc of c.docs) {
      const bytes = files["pdf/" + doc.id + ".pdf"];
      if (
        !bytes ||
        docs.some((d) => d.id === doc.id) ||
        !strFromU8(bytes.slice(0, 1024), true).includes("%PDF-") ||
        (await digest(bytes)) !== doc.id
      )
        throw Error("PDF ausente, repetido ou corrompido.");
      if (!blobs.has(doc.id))
        blobs.set(doc.id, new Blob([bytes], { type: "application/pdf" }));
      docs.push({ ...doc, file: blobs.get(doc.id)! });
    }
    items.push({ ...c, docs });
  }
  if (blobs.size + 2 !== seen.size)
    throw Error("Arquivos sem vínculo com a ficha.");
  return items;
}
export function mergeLibrary(db: Library, items: Case[]) {
  const next = { ...db, items: [...db.items] };
  let added = 0,
    skipped = 0,
    conflicts = 0;
  for (const c of items) {
    const same = next.items.find((x) => x.uid === c.uid);
    if (same) {
      skipped++;
      if (same.version !== c.version || same.updated !== c.updated) conflicts++;
      continue;
    }
    let id = c.id;
    while (next.items.some((x) => x.id === id))
      id = String(next.next++).padStart(3, "0");
    next.next = Math.max(next.next, Number(id) + 1);
    next.items.unshift({ ...c, id });
    next.selected = id;
    added++;
  }
  return { next, added, skipped, conflicts };
}
