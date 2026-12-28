"use client";
import { useEffect, useMemo, useState, useRef, type ReactNode } from "react";
import { get, update } from "idb-keyval";
import {
  Layers,
  FolderOpen,
  Files,
  BookOpen,
  Plus,
  Upload,
  Download,
  ChevronRight,
  CheckCircle2,
  CircleHelp,
  Monitor,
  FileText,
  X,
  Menu,
  Trash2,
  Cloud as CloudIcon,
  LayoutDashboard,
  LoaderCircle,
  Search,
  RotateCcw,
  Scale,
  Folder,
  HardDrive,
} from "lucide-react";
import {
  analyze,
  kindLabels,
  type CaseKind,
  type Field,
  type Source,
  type Case,
} from "../lib/analyze";
import { demo, ingest } from "../lib/pdf";
import { Viewer } from "./Viewer";
import { Analysis, Dossier } from "./Analysis";

import {
  blank,
  migrateV1,
  mergeLibrary,
  type Library,
} from "../lib/local/archive";
import { topicLabel } from "../lib/templates/registry";
import { workOf } from "../lib/work";
import {
  Backup,
  Overview,
  History,
  CaseFields,
  matches,
} from "./components/Library";
import dynamic from "next/dynamic";
const Research = dynamic(() => import("./components/Research"));
const Cloud = dynamic(() => import("./components/Cloud"));
const WorkView = dynamic(() => import("./components/Work"));
const TemplateEditor = dynamic(() => import("./components/TemplateEditor"));
const key = "lastro-v2";
const screens = {
  home: "Visão geral",
  research: "Base jurídica",
  backup: "Backup",
  cloud: "Nuvem privada",
  case: "Conferência",
  work: "Gestão",
  templates: "Roteiros",
  history: "Histórico",
};
type View = keyof typeof screens;
const sections = ["case", "work", "templates", "history"] as const;
type Modal =
  | "cases"
  | "files"
  | "new"
  | "edit"
  | "help"
  | "field"
  | "approve"
  | "delete"
  | "deleteFile"
  | "export";

let initializing: Promise<Library> | undefined;
async function load(progress: (s: string) => void) {
  const data = await get<Library>(key);
  if (data) return data;
  const older = await get<Library>("lastro-v1");
  const first = older ? undefined : await demo(progress);
  let db: Library = migrateV1(
    older ?? {
      ...blank,
      items: [first!],
      selected: first!.id,
      revision: 0,
    },
  );
  await update<Library>(key, (current) => {
    db = current ?? db;
    return db;
  });
  return db;
}
function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = el.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={el}
      onCancel={close}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
      aria-label={title}
    >
      <div className="modal">
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon" title="Fechar" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export default function Home() {
  const [view, setView] = useState<View>("case");
  const [shared, setShared] = useState(false);
  const inCase = sections.some((s) => s === view);
  function navigate(v: View) {
    setView(v);
    setMenu(false);
    close();
    window.scrollTo(0, 0);
  }

  const [db, setDb] = useState<Library>(blank);
  const [busy, setBusy] = useState("Abrindo seus casos");
  const [error, setError] = useState("");
  const [modal, setModal] = useState<Modal>();
  const [menu, setMenu] = useState(false);
  const [filter, setFilter] = useState("");
  const [field, setField] = useState<Field>("order");
  const [fileId, setFileId] = useState("");
  const [source, setSource] = useState<Source>({ id: "", page: 1 });
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [local, setLocal] = useState(true);
  const item = db.items.find((c) => c.id === db.selected);
  const result = useMemo(() => (item ? analyze(item) : undefined), [item]);
  useEffect(() => {
    initializing ??= load(setBusy);
    initializing
      .then(setDb)
      .catch((e) => {
        setLocal(false);
        setError("Falha ao abrir os dados locais. " + e.message);
      })
      .finally(() => {
        initializing = undefined;
        setBusy("");
      });
  }, []);
  function close() {
    setModal(undefined);
    setFilter("");
  }
  function show(name: Modal) {
    setMenu(false);
    setFilter("");
    setModal(name);
    if (name === "export" || name === "approve") setShared(false);
  }
  async function save(data: Library) {
    try {
      const next = migrateV1({ ...data, revision: (db.revision ?? 0) + 1 });
      await update<Library>(key, (prev) => {
        if (prev?.revision !== db.revision) throw Error("outdated");
        return next;
      });
      setDb(next);
      setLocal(true);
      close();
      return true;
    } catch {
      setLocal(false);
      setError(
        "Não foi possível salvar. Se abriu outra aba, recarregue a página. Confira o espaço disponível e as permissões do navegador.",
      );
      return false;
    }
  }
  async function switchTo(id: string, work = false) {
    setMenu(false);
    if (await save({ ...db, selected: id })) {
      setSource({ id: "", page: 1 });
      navigate(work ? "work" : "case");
    }
  }
  async function change(patch: Partial<Case>, revision = true) {
    if (!item) return;
    const updated = {
      ...item,
      updated: Date.now(),
      ...(revision ? { approved: undefined, version: item.version + 1 } : {}),
      ...patch,
    };
    return save({
      ...db,
      items: [updated, ...db.items.filter((c) => c.id !== item.id)],
    });
  }
  async function add(files: File[]) {
    if (!item || !files.length || busy) return;
    setBusy("Verificando arquivos");
    setError("");
    close();
    try {
      const { docs, errors } = await ingest(files, item.docs, setBusy);
      if (docs.length && (await change({ docs: [...item.docs, ...docs] })))
        go({ id: docs[0].id, page: 1 });
      if (errors.length) setError(errors.join(" • "));
    } catch {
      setError("Falha ao processar. Tente incluir um PDF de cada vez.");
    } finally {
      setBusy("");
    }
  }
  function upload() {
    input.current?.click();
  }
  function go(s: Source) {
    navigate("case");
    setSource(s);
    if (window.innerWidth <= 950)
      requestAnimationFrame(() =>
        document.getElementById("viewer")?.scrollIntoView({ block: "start" }),
      );
  }
  async function restore() {
    close();
    setBusy("Carregando demonstração");
    try {
      const d = await demo(setBusy);
      if (await save({ ...db, items: [d, ...db.items], selected: d.id }))
        navigate("case");
    } catch {
      setError("Não foi possível carregar o exemplo.");
    } finally {
      setBusy("");
    }
  }
  function edit(k: Field) {
    setField(k);
    show("field");
  }
  async function importCloud(copy: Case) {
    if (db.items.some((c) => c.uid === copy.uid)) {
      if (
        !confirm(
          "Já existe uma ficha local. Criar uma cópia independente com os dados disponíveis na nuvem?",
        )
      )
        throw Error("Importação cancelada.");
      copy = {
        ...copy,
        uid: crypto.randomUUID(),
        title: copy.title + " (cópia)",
      };
    }
    if (!/^\d{1,10}$/.test(copy.id))
      copy = { ...copy, id: String(db.next).padStart(3, "0") };
    if (copy.work)
      for (const entries of [
        copy.work.people,
        copy.work.processes,
        copy.work.activities,
        copy.work.amounts,
      ])
        for (const row of entries) row.id = crypto.randomUUID();
    const { next } = mergeLibrary(db, [copy]);
    if (!(await save(next))) throw Error("Falha ao salvar a cópia.");
    setSource({ id: "", page: 1 });
    navigate("case");
  }
  function approve() {
    if (!item) return;
    const approved = new Date().toISOString();
    const { history = [], docs, ...data } = item;
    const html = Array.from(
      document.querySelectorAll(
        ".dossier h1,.dossier h2,.dossier p,.dossier dt,.dossier dd:not(:has(p)),.dossier li",
      ),
    )
      .map((n) => n.textContent)
      .join("\n")
      .replace(
        "Rascunho",
        "Revisado em " + new Date(approved).toLocaleString("pt-BR"),
      );
    const snapshot = {
      approved,
      version: item.version,
      data: { ...data, approved },
      documents: docs.map(({ id, name }) => ({ id, name })),
      html,
    };
    void change({ approved, history: [snapshot, ...history] }, false);
  }
  const options = result?.fields.find((f) => f.key === field)?.options;
  const fieldReviews = { ...item?.fieldReviews };
  delete fieldReviews[field];
  const toRemove = item?.docs.find((d) => d.id === fileId);
  return (
    <>
      <div className="shell">
        {menu && (
          <button
            className="scrim"
            aria-label="Ocultar menu"
            onClick={() => setMenu(false)}
          />
        )}
        <aside className={menu ? "open" : ""}>
          <div className="brand">
            <Layers size={32} />
            <span>Lastro</span>
          </div>
          <button className="create" onClick={() => show("new")}>
            <Plus />
            Novo caso
          </button>
          <nav>
            <button
              className={view === "home" ? "current" : ""}
              onClick={() => navigate("home")}
            >
              <LayoutDashboard />
              Visão geral
            </button>
            <button
              className={inCase ? "current" : ""}
              onClick={() => show("cases")}
            >
              <FolderOpen />
              Meus casos
            </button>
            <button disabled={!item} onClick={() => show("files")}>
              <Files />
              Documentos
            </button>
            <button
              className={view === "research" ? "current" : ""}
              disabled={!item}
              onClick={() => navigate("research")}
            >
              <BookOpen />
              Base jurídica
            </button>
            <button
              className={view === "cloud" ? "current" : ""}
              onClick={() => navigate("cloud")}
            >
              <CloudIcon />
              Nuvem privada
            </button>
            <button
              className={view === "backup" ? "current" : ""}
              onClick={() => navigate("backup")}
            >
              <HardDrive />
              Backup
            </button>
          </nav>
          <div className="recent">
            <span>Casos recentes</span>
            {db.items.slice(0, 5).map((c) => (
              <button
                key={c.id}
                onClick={() => switchTo(c.id)}
                className={c.id === db.selected ? "selected" : ""}
              >
                <i />
                <span>{c.title}</span>
              </button>
            ))}
          </div>
          <div className="bottom">
            <button onClick={() => show("help")}>
              <CircleHelp />
              Ajuda
            </button>
            <button onClick={() => show("help")} className="device">
              <span>
                <Monitor />
              </span>
              <div>
                <b>Área pessoal</b>
                <small>Armazenamento local</small>
              </div>
            </button>
          </div>
        </aside>
        <main>
          <header>
            <button
              className="mobile icon"
              title="Menu"
              onClick={() => setMenu(true)}
            >
              <Menu />
            </button>
            <button className="crumb" onClick={() => show("cases")}>
              Meus casos
            </button>
            {item && (
              <>
                <ChevronRight />
                <span>{inCase ? "Caso " + item.id : screens[view]}</span>
              </>
            )}
            <button className="saved" onClick={() => show("help")}>
              {local ? <CheckCircle2 /> : <HardDrive />}
              {local ? "Salvo localmente" : "Confira o armazenamento"}
            </button>
          </header>
          <input
            hidden
            ref={input}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            onChange={(e) => {
              add(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
          {!inCase ? (
            <div className="workspace">
              <div className="work-bar">
                <h1>{screens[view]}</h1>
                {item && (
                  <button className="outline" onClick={() => navigate("case")}>
                    Voltar ao caso {item.id}
                  </button>
                )}
              </div>
              {view === "home" && <Overview items={db.items} open={switchTo} />}
              {view === "cloud" && <Cloud item={item} onImport={importCloud} />}
              {view === "backup" && <Backup item={item} db={db} save={save} />}
              {view === "research" && item && (
                <Research
                  item={item}
                  onSource={go}
                  onAttach={(r) => {
                    const w = workOf(item);
                    if (
                      !w.references.some(
                        (a) => a.id === r.id && a.version === r.version,
                      )
                    )
                      void change({
                        work: { ...w, references: [...w.references, r] },
                      });
                  }}
                />
              )}
            </div>
          ) : item && result ? (
            <div
              className={view === "case" ? "content" : "workspace"}
              onDragOver={(e) => {
                e.preventDefault();
                if (!busy) setDrag(true);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                add(Array.from(e.dataTransfer.files));
              }}
            >
              <div className="page-top">
                <div>
                  <div className="heading">
                    <h1>{item.title}</h1>
                    <span className={item.approved ? "status done" : "status"}>
                      <i />
                      {item.approved ? "Revisado" : "Em revisão"}
                    </span>
                  </div>
                  <div className="meta">
                    <Scale />
                    {topicLabel(item)} <i />
                    <Files />
                    {item.docs.length}{" "}
                    {item.docs.length === 1 ? "documento" : "documentos"}
                    {item.id === "041" && (
                      <>
                        <i />
                        Exemplo
                      </>
                    )}
                  </div>
                </div>
                <div className="actions">
                  <button className="outline" onClick={upload}>
                    <Upload />
                    Adicionar PDF
                  </button>
                  <button
                    className="primary"

                    onClick={() => show("export")}
                  >
                    <Download />
                    Exportar dossiê
                  </button>
                </div>
              </div>
              <div className="case-tabs">
                {sections.map((k) => (
                  <button
                    key={k}
                    aria-pressed={k === view}
                    onClick={() => navigate(k)}
                  >
                    {screens[k]}
                  </button>
                ))}
                <button onClick={() => show("edit")}>Editar caso</button>
              </div>
              {view === "work" ? (
                <WorkView
                  key={item.id}
                  change={change}
                  item={item}
                  items={db.items}
                />
              ) : view === "templates" ? (
                <TemplateEditor key={item.id} item={item} onSave={change} />
              ) : view === "history" ? (
                <History item={item} />
              ) : (
                <div className="columns">
                  <Viewer
                    docs={item.docs}
                    source={source}
                    select={go}
                    upload={upload}
                  />
                  <Analysis
                    key={item.id}
                    item={item}
                    result={result}
                    go={go}
                    edit={edit}
                    onSave={change}
                    report={() => show("edit")}
                    approve={() => show("approve")}
                    reopen={() => change({ approved: undefined })}
                  />
                </div>
              )}
              {drag && (
                <div className="drag" onDragLeave={() => setDrag(false)}>
                  Solte os PDFs para incluir no caso {item.id}
                </div>
              )}
            </div>
          ) : (
            !busy && (
              <div className="empty">
                <Folder size={44} />
                <h1>Seus casos</h1>
                <p>Crie um caso ou explore a demonstração.</p>
                <button className="primary" onClick={() => show("new")}>
                  Novo caso
                </button>
                <button className="link" onClick={restore}>
                  Abrir exemplo
                </button>
              </div>
            )
          )}
        </main>
      </div>
      {item && result && (
        <Dossier shared={shared} item={item} result={result} />
      )}
      {busy && (
        <div className="busy" role="status">
          <LoaderCircle className="spin" />
          {busy}
        </div>
      )}
      {error && (
        <Dialog title="Aviso" close={() => setError("")}>
          <p>{error}</p>
          <button className="primary" onClick={() => setError("")}>
            Entendi
          </button>
        </Dialog>
      )}

      {modal === "cases" && (
        <Dialog title="Meus casos" close={close}>
          <label className="search">
            <Search />
            <input
              type="search"
              aria-label="Buscar caso"
              placeholder="Caso, pessoa ou processo"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          {db.items
            .filter((c) => matches(c, filter))
            .map((c) => (
              <button
                key={c.id}
                className="list"
                onClick={() => switchTo(c.id)}
              >
                <Folder />
                <span>
                  {c.title}
                  <small>
                    Caso {c.id} • {c.approved ? "Revisado" : "Em revisão"}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
          <div className="form-foot">
            {!db.items.some((c) => c.id === "041") && (
              <button className="link" onClick={restore}>
                Abrir exemplo
              </button>
            )}
            <button className="primary" onClick={() => show("new")}>
              <Plus />
              Novo caso
            </button>
          </div>
        </Dialog>
      )}
      {(modal === "new" || modal === "edit") && (
        <Dialog
          title={modal === "new" ? "Novo caso" : "Dados do caso"}
          close={close}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const title = String(f.get("title")).trim(),
                report = String(f.get("report")).trim();
              if (!title) return;
              const fields = {
                title,
                report,
                topics: [
                  String(f.get("primary")),
                  ...f.getAll("topics").map(String),
                ],
                kind: f.get("kind") as CaseKind,
                subject: String(f.get("subject")).trim(),
                objective: String(f.get("objective")).trim(),
              };
              if (modal === "edit") await change(fields);
              else {
                const id = String(db.next).padStart(3, "0");
                const data = {
                  id,
                  ...fields,
                  docs: [],
                  edits: {},
                  updated: Date.now(),
                  version: 1,
                };
                if (
                  await save({
                    selected: id,
                    next: db.next + 1,
                    items: [data, ...db.items],
                  })
                ) {
                  setSource({ id: "", page: 1 });
                  navigate("case");
                }
              }
            }}
          >
            <label>
              Título do caso
              <input
                name="title"
                placeholder="Ex. Atraso na entrega"
                required
                pattern=".*\S.*"
                maxLength={65}
                defaultValue={modal === "edit" ? item?.title : ""}
              />
            </label>
            <CaseFields item={modal === "edit" ? item : undefined} />
            <label>
              Relato do cliente
              <textarea
                name="report"
                maxLength={10000}
                rows={6}
                placeholder="O que aconteceu? Inclua datas, pessoas e referências conhecidas."
                defaultValue={modal === "edit" ? item?.report : ""}
              />
            </label>
            <p>
              {modal === "new"
                ? "Use dados fictícios nesta demonstração. Adicione os PDFs depois de criar o caso."
                : "Alterações reabrem a revisão."}
            </p>
            <div className="form-foot">
              {modal === "edit" && (
                <button
                  className="danger"
                  type="button"
                  onClick={() => show("delete")}
                >
                  <Trash2 />
                  Excluir caso
                </button>
              )}
              <button className="primary">
                {modal === "new" ? "Criar caso" : "Salvar alterações"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {modal === "files" && item && (
        <Dialog title="Documentos do caso" close={close}>
          <p>{item.title} • até 12 arquivos de 15 MB e 40 páginas cada.</p>
          {item.docs.map((d) => (
            <div key={d.id} className="file-line">
              <button
                className="list"
                onClick={() => go({ id: d.id, page: 1 })}
              >
                <FileText />
                <span>
                  {d.name}
                  <small>
                    {d.pages.length} pág. • {Math.ceil(d.file.size / 1024)} KB
                  </small>
                </span>
              </button>
              <button
                className="icon"
                title={"Excluir " + d.name}
                onClick={() => {
                  setFileId(d.id);
                  show("deleteFile");
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <div className="form-foot">
            <button className="primary" onClick={upload}>
              <Upload />
              Adicionar PDF
            </button>
          </div>
        </Dialog>
      )}
      {modal === "field" && item && result && (
        <Dialog title={"Editar " + result.label(field)} close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const value = String(
                new FormData(e.currentTarget).get("value"),
              ).trim();
              change({
                fieldReviews,
                edits: { ...item.edits, [field]: value },
              });
            }}
          >
            <label>
              Valor revisado
              {options?.length ? (
                <select name="value" defaultValue={result.value(field)}>
                  <option value="">Sem informação</option>
                  {options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input
                  name="value"
                  maxLength={2000}
                  defaultValue={result.value(field)}
                />
              )}
            </label>
            <p>
              Leitura original •{" "}
              {result.facts[field]?.value || "Não localizada"}
            </p>
            <div className="form-foot">
              {field in item.edits && (
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    const edits = { ...item.edits };
                    delete edits[field];
                    change({ edits, fieldReviews });
                  }}
                >
                  <RotateCcw />
                  Restaurar
                </button>
              )}
              <button className="primary">Salvar correção</button>
            </div>
          </form>
        </Dialog>
      )}
      {modal === "delete" && item && (
        <Dialog title="Excluir o caso?" close={close}>
          <p>
            O caso {item.id}, as correções e os PDFs salvos nele serão removidos
            da ficha local. Backups, a versão anterior da biblioteca e cópias na
            nuvem permanecem independentes.
          </p>
          <div className="form-foot">
            <button className="outline" onClick={close}>
              Cancelar
            </button>
            <button
              className="danger"
              onClick={() => {
                const items = db.items.filter((c) => c.id !== item.id);
                void save({ ...db, items, selected: items[0]?.id ?? "" }).then(
                  (ok) => {
                    if (ok) navigate("case");
                  },
                );
              }}
            >
              Excluir caso
            </button>
          </div>
        </Dialog>
      )}
      {modal === "deleteFile" && item && toRemove && (
        <Dialog title="Remover documento?" close={close}>
          <p>
            O arquivo {toRemove.name} será removido. As correções manuais
            permanecerão na ficha para nova conferência.
          </p>
          <div className="form-foot">
            <button className="outline" onClick={close}>
              Cancelar
            </button>
            <button
              className="danger"
              onClick={() =>
                change({ docs: item.docs.filter((d) => d.id !== fileId) })
              }
            >
              Remover PDF
            </button>
          </div>
        </Dialog>
      )}
      {modal === "approve" && item && (
        <Dialog title="Concluir revisão?" close={close}>
          <p>
            Confira valores, páginas e divergências. O dossiê manterá os alertas
            e as perguntas pendentes. A revisão registra sua conferência e
            guarda o texto integral do dossiê no histórico.
          </p>
          <div className="form-foot">
            <button className="outline" onClick={close}>
              Voltar
            </button>
            <button className="primary" onClick={approve}>
              Confirmar revisão
            </button>
          </div>
        </Dialog>
      )}
      {modal === "export" && item && (
        <Dialog title="Exportar dossiê" close={close}>
          {item.approved ? (
            <>
              <p>
                Selecione “Salvar como PDF” no painel de impressão para guardar
                o resumo com as referências e pendências.
              </p>
              <label className="tick">
                <input
                  type="checkbox"
                  checked={shared}
                  onChange={(e) => setShared(e.target.checked)}
                />
                Versão reduzida para compartilhar
              </label>
              <p>
                Confira a prévia. Mesmo sem os campos restritos, pode haver
                dados pessoais no texto.
              </p>
              <button
                className="primary"
                onClick={() => {
                  close();
                  setTimeout(() => window.print(), 100);
                }}
              >
                Abrir impressão
              </button>
            </>
          ) : (
            <>
              <p>
                Confira os dados e conclua a revisão para liberar a exportação
                em PDF.
              </p>
              <button className="primary" onClick={() => show("approve")}>
                Concluir revisão
              </button>
            </>
          )}
        </Dialog>
      )}
      {modal === "help" && (
        <Dialog title="Como usar o Lastro" close={close}>
          <h3>Da leitura à revisão</h3>
          <p>
            Crie um caso e inclua os PDFs. Clique nos números das páginas para
            conferir as fontes. Use o lápis para corrigir campos e “Relato” para
            editar o caso ou excluí-lo.
          </p>
          <h3>Seu computador</h3>
          <p>
            Arquivos e dados ficam neste perfil de navegador. Use uma aba de
            cada vez. A limpeza dos dados do site apaga os casos. Faça um backup
            antes de trocar de navegador. Somente o titular pode enviar uma
            cópia parcial à nuvem, mediante confirmação.
          </p>
          <h3>Limites da leitura</h3>
          <p>
            O Lastro reconhece textos em português por OCR e procura padrões de
            consumo, contratos e trabalho. As demais áreas usam roteiros de
            conferência manual. A leitura pode falhar. Confira as informações
            nos originais. Use dados fictícios nesta versão.
          </p>
        </Dialog>
      )}
    </>
  );
}
