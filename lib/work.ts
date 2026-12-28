import type { Case } from "./analyze";
export type Person = {
  id: string;
  name: string;
  role: string;
  contact: string;
};
export type Activity = {
  id: string;
  label: string;
  type: "Audiência" | "Prazo" | "Tarefa" | "Reunião";
  date: string;
  time: string;
  zone: string;
  owner: string;
  done: boolean;
};
export type Proceeding = {
  id: string;
  number: string;
  unit: string;
  phase: string;
};
export type Amount = {
  id: string;
  label: string;
  cents: number;
  currency: "BRL" | "EUR" | "USD";
};
export type Reference = {
  id: string;
  sourceId: string;
  title: string;
  url: string;
  version: string;
  checkedAt: string;
  excerpt: string;
};
export type Work = {
  stage: string;
  people: Person[];
  processes: Proceeding[];
  activities: Activity[];
  amounts: Amount[];
  notes: string;
  references: Reference[];
};
export type Snapshot = {
  approved: string;
  version: number;
  data: Omit<Case, "history" | "docs">;
  documents: { id: string; name: string }[];
  html: string;
};
export const stages = [
  "Atendimento",
  "Triagem",
  "Aguardando documentos",
  "Análise",
  "Acompanhamento",
  "Encerrado",
];
export const zones = [
  "America/Sao_Paulo",
  "America/Manaus",
  "America/Rio_Branco",
  "America/Noronha",
  "America/Belem",
  "America/Cuiaba",
  "UTC",
];
export function workOf(item: Case): Work {
  return {
    stage: stages[0],
    people: [],
    activities: [],
    processes: [],
    amounts: [],
    notes: "",
    references: [],
    ...item.work,
  };
}
export function displayDate(date: string) {
  return date.split("-").reverse().join("/");
}
export function money(a: Amount) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: a.currency,
  }).format(a.cents / 100);
}
export function parseCents(raw: string) {
  if (!/^\d{1,12}(?:[.,]\d{1,2})?$/.test(raw.trim()))
    throw Error(
      "Informe o valor sem separadores de milhar e com até duas casas decimais.",
    );
  const [whole, fraction = ""] = raw.trim().split(/[.,]/);
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
export function localDate(instant: Date, zone: string) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return (
    values.year +
    "-" +
    values.month +
    "-" +
    values.day +
    "T" +
    values.hour +
    ":" +
    values.minute
  );
}
export function timestamp(a: Activity) {
  const stamp = a.date + "T" + (a.time || "23:59");
  const utc = Date.parse(stamp + "Z");
  let date = new Date(utc);
  for (let i = 0; i < 3; i++) {
    const seen = localDate(date, a.zone);
    if (seen === stamp) return date;
    date = new Date(+date + utc - Date.parse(seen + "Z"));
  }
  throw Error("Data ou hora indisponível neste fuso.");
}
export function listUpcoming(items: Case[]) {
  return items
    .flatMap((item) => {
      const work = workOf(item);
      return work.stage === "Encerrado"
        ? []
        : work.activities
            .filter((a) => !a.done)
            .map((a) => ({ item, a, at: timestamp(a) }));
    })
    .sort((a, b) => +a.at - +b.at);
}
export function calendar(items: Case[]) {
  const compact = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Lastro//Agenda pessoal//PT-BR",
    "CALSCALE:GREGORIAN",
  ];
  for (const { a, at } of listUpcoming(items)) {
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + a.id + "@lastro.local",
      "DTSTAMP:" + compact(new Date()),
      a.time
        ? "DTSTART:" + compact(at)
        : "DTSTART;VALUE=DATE:" + a.date.replaceAll("-", ""),
      "SUMMARY:Lastro - " + a.type,
      "CLASS:PRIVATE",
      "END:VEVENT",
    );
  }
  return [...lines, "END:VCALENDAR", ""].join("\r\n");
}
export function download(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}
