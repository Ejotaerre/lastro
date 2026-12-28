import { catalog } from "../templates/registry.ts";
import { stages } from "../work.ts";
import type { Case, CaseKind } from "../domain/types";
import type { Activity, Amount, Person, Proceeding, Work } from "../work";

export type CloudDocument = { id: string; name: string; pages: number };
export type CloudCase = {
  uid: string;
  id: string;
  title: string;
  report: string;
  edits: Record<string, string>;
  docs: CloudDocument[];
  topics?: string[];
  kind?: CaseKind;
  subject?: string;
  objective?: string;
  work?: Pick<
    Work,
    "stage" | "people" | "processes" | "activities" | "amounts"
  >;
};

export const uuidPattern =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const documentIdPattern = /^[a-z0-9_-]{1,128}$/i;

export function objectRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function projectCase(
  item: Case,
  uid: string,
  includeWork = false,
): CloudCase {
  const restricted = new Set(
    [...catalog, ...(item.customTemplates ?? [])]
      .flatMap((t) => t.fields ?? [])
      .filter((f) => f.restricted)
      .map((f) => f.key),
  );
  const edits = Object.fromEntries(
    Object.entries(item.edits).filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === "string" &&
        !item.hiddenFields?.includes(entry[0]) &&
        !restricted.has(entry[0]) &&
        !item.customFields?.some(
          (field) => field.key === entry[0] && field.restricted,
        ),
    ),
  );
  return {
    uid,
    id: item.id,
    title: item.title,
    report: item.report,
    edits,
    docs: item.docs.map((doc) => ({
      id: doc.id,
      name: doc.name,
      pages: doc.pages.length,
    })),
    ...(item.topics && { topics: [...item.topics] }),
    ...(item.kind && { kind: item.kind }),
    ...(item.subject && { subject: item.subject }),
    ...(item.objective && { objective: item.objective }),
    ...(includeWork &&
      item.work && {
        work: {
          stage: item.work.stage,
          people: item.work.people.map(
            ({ id, name, role, contact }): Person => ({
              id,
              name,
              role,
              contact,
            }),
          ),
          processes: item.work.processes.map(
            ({ id, number, unit, phase }): Proceeding => ({
              id,
              number,
              unit,
              phase,
            }),
          ),
          activities: item.work.activities.map(
            ({ id, label, type, date, time, zone, owner, done }): Activity => ({
              id,
              label,
              type,
              date,
              time,
              zone,
              owner,
              done,
            }),
          ),
          amounts: item.work.amounts.map(
            ({ id, label, cents, currency }): Amount => ({
              id,
              label,
              cents,
              currency,
            }),
          ),
        },
      }),
  };
}

function strings(value: Record<string, unknown>, keys: string[]) {
  return keys.every(
    (key) => typeof value[key] === "string" && value[key].length <= 2000,
  );
}

const workFields = {
  people: ["id", "name", "role", "contact"],
  processes: ["id", "number", "unit", "phase"],
  activities: ["id", "label", "type", "date", "time", "zone", "owner"],
  amounts: ["id", "label", "currency"],
};

function validWork(value: unknown) {
  if (
    !objectRecord(value) ||
    !strings(value, ["stage"]) ||
    !stages.includes(String(value.stage)) ||
    Object.keys(value).some(
      (key) => key !== "stage" && !Object.hasOwn(workFields, key),
    )
  )
    return false;
  return Object.entries(workFields).every(([group, fields]) => {
    const entries = value[group];
    const extra =
      group === "activities" ? "done" : group === "amounts" ? "cents" : "";
    return (
      Array.isArray(entries) &&
      entries.length <= 128 &&
      entries.every((entry) => {
        if (
          !objectRecord(entry) ||
          !strings(entry, fields) ||
          Object.keys(entry).some(
            (key) => key !== extra && !fields.includes(key),
          )
        )
          return false;
        if (group === "activities") {
          return (
            ["Audiência", "Prazo", "Tarefa", "Reunião"].includes(
              String(entry.type),
            ) &&
            /^\d{4}-\d{2}-\d{2}$/.test(String(entry.date)) &&
            Number.isFinite(Date.parse(String(entry.date))) &&
            new Date(String(entry.date)).toISOString().slice(0, 10) ===
              entry.date &&
            (!entry.time ||
              /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(entry.time))) &&
            [
              "America/Sao_Paulo",
              "America/Manaus",
              "America/Rio_Branco",
              "America/Noronha",
              "America/Belem",
              "America/Cuiaba",
              "UTC",
            ].includes(String(entry.zone)) &&
            typeof entry.done === "boolean"
          );
        }
        if (group === "amounts") {
          return (
            ["BRL", "EUR", "USD"].includes(String(entry.currency)) &&
            Number.isSafeInteger(entry.cents) &&
            Number(entry.cents) >= 0
          );
        }
        return true;
      })
    );
  });
}

export function validCloudCase(value: unknown): value is CloudCase {
  if (
    !objectRecord(value) ||
    Object.keys(value).some(
      (key) =>
        ![
          "uid",
          "id",
          "title",
          "report",
          "edits",
          "docs",
          "topics",
          "kind",
          "subject",
          "objective",
          "work",
        ].includes(key),
    ) ||
    typeof value.uid !== "string" ||
    !uuidPattern.test(value.uid) ||
    typeof value.id !== "string" ||
    value.id.length < 1 ||
    value.id.length > 128 ||
    typeof value.title !== "string" ||
    value.title.length > 500 ||
    typeof value.report !== "string" ||
    value.report.length > 40000 ||
    !objectRecord(value.edits) ||
    Object.keys(value.edits).length > 128 ||
    !Array.isArray(value.docs) ||
    value.docs.length > 64
  )
    return false;
  if (value.work !== undefined && !validWork(value.work)) return false;
  if (value.subject !== undefined && !strings(value, ["subject"])) return false;
  if (value.objective !== undefined && !strings(value, ["objective"]))
    return false;
  if (
    value.kind !== undefined &&
    !["judicial", "administrative", "advisory", "extrajudicial"].includes(
      String(value.kind),
    )
  )
    return false;
  if (
    value.topics !== undefined &&
    (!Array.isArray(value.topics) ||
      value.topics.length > 32 ||
      !value.topics.every(
        (topic) => typeof topic === "string" && topic.length <= 200,
      ))
  )
    return false;
  if (
    !Object.entries(value.edits).every(
      ([key, edit]) =>
        /^[\w.-]{1,100}$/u.test(key) &&
        !["__proto__", "constructor", "prototype"].includes(key) &&
        typeof edit === "string" &&
        edit.length <= 2000,
    )
  )
    return false;
  const ids = new Set<string>();
  return value.docs.every((doc) => {
    if (
      !objectRecord(doc) ||
      Object.keys(doc).some((key) => !["id", "name", "pages"].includes(key)) ||
      typeof doc.id !== "string" ||
      !documentIdPattern.test(doc.id) ||
      ids.has(doc.id) ||
      typeof doc.name !== "string" ||
      !doc.name.length ||
      doc.name.length > 255 ||
      typeof doc.pages !== "number" ||
      !Number.isInteger(doc.pages) ||
      doc.pages < 0 ||
      doc.pages > 2000
    )
      return false;
    ids.add(doc.id);
    return true;
  });
}
