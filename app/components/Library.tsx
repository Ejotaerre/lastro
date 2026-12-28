"use client";
import { useState } from "react";
import {
  Folder,
  ChevronRight,
  Download,
  CalendarDays,
  Search,
  Upload,
} from "lucide-react";
import { type Case, kindLabels } from "../../lib/analyze";
import {
  topicIds,
  topicLabel,
  catalog,
  templateRef,
} from "../../lib/templates/registry";
import {
  stages,
  workOf,
  download,
  calendar,
  listUpcoming,
  displayDate,
} from "../../lib/work";
import {
  type Library,
  exportArchive,
  readArchive,
  mergeLibrary,
} from "../../lib/local/archive";

export function CaseFields({ item }: { item?: Case }) {
  const active = item ? topicIds(item) : ["general"];
  const [primary, set] = useState(active[0]);
  const options = [
    ...catalog.map((t) => ({
      key: active.find((id) => id.split("@")[0] === t.id) ?? t.id,
      label: t.label,
    })),
    ...(item?.customTemplates ?? [])
      .filter((t) => active.includes(templateRef(t)))
      .map((t) => ({
        key: templateRef(t),
        label: t.label + " · v" + t.version,
      })),
  ];
  return (
    <>
      <div className="pair">
        <label>
          Área principal
          <select
            name="primary"
            value={primary}
            onChange={(e) => set(e.target.value)}
          >
            {options.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tipo de atuação
          <select name="kind" defaultValue={item?.kind ?? "extrajudicial"}>
            {Object.entries(kindLabels).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <details className="topics">
        <summary>Combinar com outras áreas</summary>
        {options
          .filter((t) => t.key !== primary)
          .map((t) => (
            <label className="tick" key={t.key}>
              <input
                type="checkbox"
                name="topics"
                value={t.key}
                defaultChecked={active.slice(1).includes(t.key)}
              />
              {t.label}
            </label>
          ))}
      </details>
      <label>
        Assunto
        <input name="subject" maxLength={180} defaultValue={item?.subject} />
      </label>
      <label>
        Objetivo
        <input
          name="objective"
          maxLength={500}
          defaultValue={item?.objective}
        />
      </label>
    </>
  );
}
export function matches(c: Case, q: string) {
  const w = workOf(c);
  const norm = (s: string) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return norm(
    [
      c.title,
      c.id,
      c.subject,
      c.objective,
      topicLabel(c),
      ...w.people.flatMap((p) => [p.name, p.contact]),
      ...w.processes.map((p) => p.number),
    ].join(" "),
  ).includes(norm(q.trim()));
}
export function Overview({
  items,
  open,
}: {
  items: Case[];
  open: (id: string, work?: boolean) => void;
}) {
  const [stage, setStage] = useState(""),
    [q, search] = useState("");
  const filtered = items.filter(
    (c) => (!stage || workOf(c).stage === stage) && matches(c, q),
  );
  const agenda = listUpcoming(filtered);
  return (
    <div className="work-grid">
      <section className="block">
        <div className="block-head">
          <Folder />
          <h2>Casos ({filtered.length})</h2>
        </div>
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="Filtrar casos"
            placeholder="Caso, pessoa ou processo"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          aria-label="Filtrar etapa"
          value={stage}
          onChange={(e) => setStage(e.target.value)}
        >
          <option value="">Todas as etapas</option>
          {stages.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {filtered.map((c) => (
          <button key={c.uid} className="list" onClick={() => open(c.id)}>
            <span>
              {c.title}
              <small>
                {c.id} · {topicLabel(c)} · {workOf(c).stage}
              </small>
            </span>
            <ChevronRight />
          </button>
        ))}
        {!filtered.length && <p>Nenhum caso encontrado.</p>}
      </section>
      <section className="block">
        <div className="block-head">
          <CalendarDays />
          <h2>Agenda dos casos ativos</h2>
        </div>
        {agenda.length ? (
          <>
            <p>
              Datas cadastradas manualmente. O calendário exportado inclui
              apenas o tipo e a data de cada compromisso.
            </p>
            <button
              className="outline"
              onClick={() =>
                download(
                  new Blob([calendar(filtered)], { type: "text/calendar" }),
                  "lastro.ics",
                )
              }
            >
              <Download />
              Baixar agenda
            </button>
            {agenda.map(({ item, a, at }) => (
              <button
                className="list"
                key={item.uid! + a.id}
                onClick={() => open(item.id, true)}
              >
                <span>
                  {displayDate(a.date)} {a.time} · {a.label}
                  <small>
                    {at.getTime() < Date.now() ? "Em atraso · " : ""}
                    {a.type} · {item.title} · {a.zone}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </>
        ) : (
          <p>
            Sem compromissos pendentes. Abra a gestão de um caso para cadastrar
            tarefas, audiências ou prazos.
          </p>
        )}
      </section>
    </div>
  );
}
export function Backup({
  db,
  item,
  save,
}: {
  db: Library;
  item?: Case;
  save: (data: Library) => Promise<boolean>;
}) {
  const [notice, set] = useState(""),
    [busy, lock] = useState(false);
  async function run(fn: () => Promise<string>) {
    lock(true);
    try {
      set(await fn());
    } catch (e) {
      set(
        e instanceof Error && e.message.length < 200
          ? e.message
          : "Backup inválido. Confira o arquivo e o formato.",
      );
    } finally {
      lock(false);
    }
  }
  function backup(items: Case[]) {
    void run(async () => {
      download(
        await exportArchive(items),
        "lastro-" + (items.length === 1 ? items[0].id : "todos") + ".zip",
      );
      return "Backup gerado. Guarde o ZIP em lugar seguro.";
    });
  }
  return (
    <section className="block">
      <h2>Backup local</h2>
      <p>
        O ZIP contém PDFs, dados restritos, notas e revisões, sem criptografia.
        Guarde-o em local privado. Limite de 256 MiB por pacote.
      </p>
      <div className="work-bar">
        <button
          className="primary"
          disabled={busy || !db.items.length}
          onClick={() => backup(db.items)}
        >
          <Download />
          Todos os casos
        </button>
        {item && (
          <button
            disabled={busy}
            className="outline"
            onClick={() => backup([item])}
          >
            Apenas caso {item.id}
          </button>
        )}
      </div>
      <h2>Restaurar</h2>
      <p>
        Importe somente arquivos confiáveis. Casos com o mesmo identificador
        interno serão ignorados para preservar os dados locais.
      </p>
      <label>
        <Upload /> Escolher backup
        <input
          type="file"
          accept=".zip"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file)
              void run(async () => {
                const { next, added, skipped, conflicts } = mergeLibrary(
                  db,
                  await readArchive(file),
                );
                if (added && !(await save(next)))
                  return "Não foi possível salvar.";
                return (
                  "Importados " +
                  added +
                  " · Ignorados " +
                  skipped +
                  " · Versões em conflito " +
                  conflicts
                );
              });
          }}
        />
      </label>
      <p role="status">{busy ? "Verificando…" : notice}</p>
    </section>
  );
}
export function History({ item }: { item: Case }) {
  return (
    <section className="block">
      <h2>Revisões concluídas</h2>
      <p>
        O histórico guarda o texto integral da revisão e a identificação dos
        documentos. Os arquivos originais ficam na ficha atual.
      </p>
      {!item.history?.length && <p>Ainda não há versões registradas.</p>}
      {item.history?.map((s) => (
        <details key={s.approved}>
          <summary>
            Versão {s.version} · {new Date(s.approved).toLocaleString("pt-BR")}{" "}
            · {s.documents.length} documento(s)
          </summary>
          <pre>{s.html}</pre>
          <button
            className="outline"
            onClick={() =>
              download(
                new Blob([s.html], { type: "text/plain;charset=utf-8" }),
                "lastro-" + item.id + "-v" + s.version + ".txt",
              )
            }
          >
            Baixar texto da revisão
          </button>
        </details>
      ))}
    </section>
  );
}
