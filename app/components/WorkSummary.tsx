import type { Case } from "../../lib/analyze";
import { displayDate, money, workOf } from "../../lib/work";
export default function WorkSummary({
  item,
  shared,
}: {
  item: Case;
  shared: boolean;
}) {
  if (shared || !item.work) return null;
  const w = workOf(item);
  return (
    <>
      <h2>Acompanhamento · {w.stage}</h2>
      {w.people.map((p) => (
        <p key={p.id}>
          {p.role} · {p.name}
        </p>
      ))}
      {w.processes.map((p) => (
        <p key={p.id}>
          {p.number} · {p.unit} · {p.phase}
        </p>
      ))}
      {w.amounts.map((a) => (
        <p key={a.id}>
          {a.label} · {money(a)}
        </p>
      ))}
      {w.activities.map((a) => (
        <p key={a.id}>
          {displayDate(a.date)} {a.time} {a.time && a.zone} · {a.type} ·{" "}
          {a.label} · {a.owner} · {a.done ? "Concluída" : "Pendente"}
        </p>
      ))}
      {w.references.length > 0 && <h2>Referências consultadas</h2>}
      {w.references.map((r) => (
        <section key={r.id + r.version}>
          <p>
            <b>{r.title}</b> · {r.version} ·{" "}
            {displayDate(r.checkedAt.slice(0, 10))}
          </p>
          <p>{r.excerpt}</p>
          <p>{r.url}</p>
        </section>
      ))}
    </>
  );
}
