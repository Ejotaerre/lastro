"use client";
import { useState, type FormEvent } from "react";
import {
  CalendarDays,
  BriefcaseBusiness,
  UserRound,
  Wallet,
  X,
  Plus,
  Check,
  FileText,
  SquarePen,
  CornerDownRight,
} from "lucide-react";
import type { Case } from "../../lib/analyze";
import {
  workOf,
  displayDate,
  money,
  parseCents,
  stages,
  zones,
  timestamp,
  type Work,
  type Activity,
} from "../../lib/work";
type Section = "activities" | "people" | "processes" | "amounts";
type Entry = Work[Section][number];
const names = {
  activities: "Compromissos e tarefas",
  people: "Pessoas e organizações",
  processes: "Processos vinculados",
  amounts: "Valores registrados",
};
function describe(record: Entry) {
  if ("role" in record)
    return [
      record.name,
      [record.role, record.contact].filter(Boolean).join(" · "),
    ];
  if ("number" in record)
    return [record.number, record.unit + " · " + record.phase];
  if ("cents" in record) return [money(record), record.label];
  return [
    record.label,
    [
      record.type,
      displayDate(record.date),
      record.time,
      record.time && record.zone,
      record.owner,
      record.done ? "Concluída" : "Pendente",
    ]
      .filter(Boolean)
      .join(" · "),
  ];
}
type Props = {
  item: Case;
  items: Case[];
  change: (patch: Partial<Case>) => Promise<boolean | undefined>;
};
export default function WorkView({ item, items, change }: Props) {
  const w = workOf(item);
  const [selected, select] = useState<{ group: Section; id?: string }>();
  const [message, notice] = useState("");
  const [notes, setNotes] = useState(w.notes);
  const [mode, setMode] = useState<Activity["type"]>("Tarefa");
  const people = Array.from(
    new Map(
      items
        .flatMap((c) => workOf(c).people)
        .map((p) => [p.name + " · " + p.contact, p]),
    ).values(),
  );
  const store = async (patch: Partial<Work>) => {
    if (await change({ work: { ...w, ...patch } })) {
      select(undefined);
      notice("Alterações salvas.");
    }
  };
  function add(e: FormEvent<HTMLFormElement>, group: Section) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (key: string) => String(data.get(key) ?? "").trim();
    try {
      const id = selected?.id ?? crypto.randomUUID();
      let row: Entry;
      if (group === "activities") {
        const activity: Activity = {
          id,
          label: get("label"),
          type: mode,
          date: get("date"),
          time: get("time"),
          owner: get("owner"),
          zone: get("zone") || zones[0],
          done: w.activities.find((a) => a.id === id)?.done ?? false,
        };
        timestamp(activity);
        row = activity;
      } else if (group === "people") {
        if (
          w.people.some(
            (p) =>
              p.name.toLowerCase() === get("name").toLowerCase() &&
              p.role === get("role") &&
              p.id !== id,
          )
        )
          throw Error("Esta pessoa já possui esse papel no caso.");
        row = {
          id,
          name: get("name"),
          role: get("role"),
          contact: get("contact"),
        };
      } else if (group === "processes") {
        if (w.processes.some((p) => p.number === get("number") && p.id !== id))
          throw Error("Processo já vinculado.");
        row = {
          id,
          number: get("number"),
          unit: get("unit"),
          phase: get("phase"),
        };
      } else
        row = {
          id,
          label: get("label"),
          cents: parseCents(get("amount")),
          currency: get("currency") as "BRL" | "EUR" | "USD",
        };
      if (!("label" in row ? row.label : "name" in row ? row.name : row.number))
        throw Error("Preencha os campos sem deixar apenas espaços.");
      void store({ [group]: [...w[group].filter((p) => p.id !== id), row] });
    } catch (e) {
      notice(e instanceof Error ? e.message : "Dados inválidos");
    }
  }
  function section(group: Section) {
    const icon = {
      people: <UserRound />,
      processes: <BriefcaseBusiness />,
      amounts: <Wallet />,
      activities: <CalendarDays />,
    }[group];
    const rec = w[group].find((x) => x.id === selected?.id);
    const val = (key: string) => String(rec?.[key as keyof typeof rec] ?? "");
    const field = (
      key: string,
      label: string,
      required = true,
      type = "text",
    ) => (
      <label>
        {label}
        <input
          name={key}
          maxLength={150}
          defaultValue={val(key)}
          type={type}
          required={required}
        />
      </label>
    );
    return (
      <section className="block" key={group}>
        <div className="block-head">
          {icon}
          <h2>{names[group]}</h2>
          <button
            className="icon"
            title={"Adicionar · " + names[group]}
            onClick={() => {
              notice("");
              setMode("Tarefa");
              select({ group });
            }}
          >
            <Plus />
          </button>
        </div>
        {w[group].length === 0 && selected?.group !== group && (
          <button
            className="quiet"
            onClick={() => {
              select({ group });
              setMode("Tarefa");
              notice("");
            }}
          >
            <Plus />
            Adicionar registro
          </button>
        )}
        {w[group].map((row) => {
          const [title, info] = describe(row);
          return (
            <div className="entry" key={row.id}>
              {"done" in row && (
                <button
                  className={"tick " + (row.done ? "checked" : "")}
                  title={row.done ? "Reabrir tarefa" : "Concluir tarefa"}
                  onClick={() =>
                    store({
                      activities: w.activities.map((a) =>
                        a.id === row.id ? { ...a, done: !a.done } : a,
                      ),
                    })
                  }
                >
                  {row.done && <Check />}
                </button>
              )}
              <span>
                {title}
                <small>{info}</small>
              </span>
              <button
                className="icon"
                title={"Editar " + title}
                onClick={() => {
                  notice("");
                  select({ group, id: row.id });
                  if ("type" in row) setMode(row.type);
                }}
              >
                <SquarePen />
              </button>
              <button
                className="icon"
                title={"Remover " + title}
                onClick={() => {
                  if (confirm("Remover este registro do caso?"))
                    void store({
                      [group]: w[group].filter((p) => p.id !== row.id),
                    });
                }}
              >
                <X />
              </button>
            </div>
          );
        })}
        {selected?.group === group && (
          <form
            key={selected.id ?? "new"}
            className="work-form"
            onSubmit={(e) => add(e, group)}
          >
            {group === "people" && (
              <>
                {people.length > 0 && (
                  <label>
                    Reutilizar dados de contato
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const p = people[Number(e.target.value)];
                        if (!p) return;
                        for (const key of ["name", "contact"] as const)
                          (
                            e.target.form!.elements.namedItem(
                              key,
                            ) as HTMLInputElement
                          ).value = p[key];
                      }}
                    >
                      <option value="" disabled>
                        Selecionar pessoa cadastrada
                      </option>
                      {people.map((p, i) => (
                        <option key={p.id} value={i}>
                          {p.name} · {p.contact}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {field("name", "Nome ou organização")}
                {field("role", "Papel no caso")}
                {field("contact", "Contato (opcional)", false)}
              </>
            )}
            {group === "processes" && (
              <>
                {field("number", "Número ou referência")}
                {field("unit", "Órgão ou unidade")}
                {field("phase", "Fase")}
              </>
            )}
            {group === "activities" && (
              <>
                <label>
                  Tipo
                  <select
                    value={mode}
                    onChange={(e) =>
                      setMode(e.target.value as Activity["type"])
                    }
                  >
                    {["Tarefa", "Audiência", "Prazo", "Reunião"].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                {field("label", "Descrição")}
                {field("owner", "Responsável", false)}
                <div className="pair">
                  {field("date", "Data", true, "date")}
                  {mode !== "Prazo" &&
                    field(
                      "time",
                      "Hora",
                      mode === "Audiência" || mode === "Reunião",
                      "time",
                    )}
                </div>
                <label>
                  Fuso horário
                  <select name="zone" defaultValue={val("zone") || zones[0]}>
                    {zones.map((z) => (
                      <option key={z}>{z}</option>
                    ))}
                  </select>
                </label>
                <p>
                  Data informada manualmente. Confira o prazo na fonte oficial.
                </p>
              </>
            )}
            {group === "amounts" && (
              <>
                {field("label", "Descrição")}
                <div className="pair">
                  <label>
                    Valor
                    <input
                      required
                      name="amount"
                      inputMode="decimal"
                      defaultValue={
                        rec && "cents" in rec
                          ? (rec.cents / 100).toFixed(2)
                          : ""
                      }
                    />
                  </label>
                  <label>
                    Moeda
                    <select
                      name="currency"
                      defaultValue={val("currency") || "BRL"}
                    >
                      {["BRL", "USD", "EUR"].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}
            <div className="form-foot">
              <button
                type="button"
                onClick={() => {
                  select(undefined);
                  notice("");
                }}
              >
                Cancelar
              </button>
              <button className="primary">Salvar registro</button>
            </div>
            {message && <p role="alert">{message}</p>}
          </form>
        )}
      </section>
    );
  }
  return (
    <>
      <div className="work-bar">
        <label>
          Etapa do caso
          <select
            value={w.stage}
            onChange={(e) => {
              const stage = e.target.value;
              if (
                stage === "Encerrado" &&
                w.activities.some((a) => !a.done) &&
                !confirm(
                  "Há compromissos pendentes. Encerrar e ocultá-los da agenda ativa?",
                )
              )
                return;
              void store({ stage });
            }}
          >
            {stages.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {!selected && <span role="status">{message}</span>}
      </div>
      <div className="work-grid">
        {section("activities")}
        {section("people")}
        {section("processes")}
        {section("amounts")}
        <section className="block">
          <div className="block-head">
            <FileText />
            <h2>Notas privadas</h2>
          </div>
          <p>
            Ficam no dispositivo e no backup. O dossiê e a nuvem não incluem
            estas notas.
          </p>
          <textarea
            rows={4}
            aria-label="Notas privadas"
            value={notes}
            maxLength={10000}
            onChange={(e) => setNotes(e.target.value)}
          />
          <button
            disabled={notes === w.notes}
            className="outline"
            onClick={() => store({ notes })}
          >
            Salvar notas
          </button>
        </section>
        <section className="block">
          <div className="block-head">
            <CornerDownRight />
            <h2>Referências do caso</h2>
          </div>
          {!w.references.length && (
            <p>Use a base jurídica para vincular referências à revisão.</p>
          )}
          {w.references.map((r, i) => (
            <div className="entry" key={r.id + r.version}>
              <span>
                <a target="_blank" rel="noreferrer" href={r.url}>
                  {r.title}
                </a>
                <small>
                  {r.version} · {r.excerpt}
                </small>
              </span>
              <button
                className="icon"
                title="Desvincular referência"
                onClick={() =>
                  store({ references: w.references.filter((_, n) => n !== i) })
                }
              >
                <X />
              </button>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
