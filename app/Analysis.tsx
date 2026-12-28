import { useState, type FormEvent } from "react";
import {
  Check, ChevronRight, PencilLine, FileText, FileSearch, TriangleAlert,
  ClipboardCheck, MessageSquareText, Copy, CheckCheck, RotateCcw, EyeOff,
} from "lucide-react";
import {
  analyze, kindLabels, labels, stateLabels,
  type Case, type Source, type Field, type FieldReview,
} from "../lib/analyze";
import type { Finding } from "../lib/domain/types";
import { civilDate } from "../lib/domain/analyze";
import { reportContent } from "../lib/domain/review";
import { consumerId, templateRef } from "../lib/templates/registry";
import WorkSummary from "./components/WorkSummary";
import "./analysis.css";

export const fields = Object.keys(labels) as Field[];
export type Review = ReturnType<typeof analyze>;
type Save = (patch: Partial<Case>) => void | Promise<boolean | void>;
const displayDate = (date: string) => civilDate(date).split("-").reverse().join("/") || date;
const levels = { general: "Ficha livre", guided: "Guiado", automated: "Extração de entrega" };

function sourceName(item: Case, source: Source) {
  const file = item.docs.find(doc => doc.id === source.id);
  return file?.pages[source.page - 1] ? `${file.name} · p. ${source.page}` : undefined;
}

function sourceReference(item: Case, source: Source, go: (s: Source) => void) {
  const name = sourceName(item, source);
  return name ? (
    <button className="ref" title={name} onClick={() => go(source)}>
      <FileText />
      p. {source.page}
    </button>
  ) : <span className="field-state">Fonte indisponível</span>;
}

function EvidenceForm({ item, finding, onSave, close }: {
  item: Case; finding: Finding; onSave: Save; close: () => void;
}) {
  const { field, review } = finding;
  const [state, setState] = useState<FieldReview["state"]>(review?.state ?? (finding.state === "disputed" ? "disputed" : "confirmed"));
  const [file, setFile] = useState(review?.source?.id ?? "");
  const [page, setPage] = useState(review?.source?.page ?? 1);
  const [excerpt, setExcerpt] = useState(review?.source?.value ?? "");
  const [error, setError] = useState("");
  const doc = item.docs.find(doc => doc.id === file);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const quote = excerpt.trim();
    if ((file && !doc?.pages[page - 1]) || (quote && !doc?.pages[page - 1].text.includes(quote))) {
      setError("Selecione um documento e uma página que contenham o trecho informado.");
      return;
    }
    const next: FieldReview = {
      state, at: Date.now(), reviewer: String(data.get("reviewer")).trim(),
      note: String(data.get("note")).trim() || undefined,
      source: file ? { id: file, page, value: quote || undefined } : undefined,
    };
    if (await onSave({ fieldReviews: { ...item.fieldReviews, [field.key]: next } }) !== false) close();
  }
  return (
    <form className="analysis-form" onSubmit={save}>
      <label>Estado da conferência
        <select value={state} onChange={e => setState(e.target.value as FieldReview["state"])}>
          <option value="confirmed" disabled={!finding.value}>Conferido</option>
          <option value="disputed">Em disputa</option>
          <option value="unreadable">Ilegível</option>
        </select>
      </label>
      <label>Revisor <input name="reviewer" defaultValue={review?.reviewer} required maxLength={120} /></label>
      <label>Documento
        <select value={file} onChange={e => { setFile(e.target.value); setPage(1); setExcerpt(""); }}>
          <option value="">Sem vínculo documental</option>
          {item.docs.map(doc => <option key={doc.id} value={doc.id}>{doc.name}</option>)}
        </select>
      </label>
      {doc && <>
        <label>Página
          <select value={page} onChange={e => { setPage(Number(e.target.value)); setExcerpt(""); }}>
            {doc.pages.map((_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
        <label>Trecho literal <textarea value={excerpt} onChange={e => setExcerpt(e.target.value)} rows={2} /></label>
      </>}
      <label>Nota da conferência <textarea name="note" defaultValue={review?.note} rows={2} /></label>
      {error && <p role="alert">{error}</p>}
      <div className="analysis-actions">
        <button className="outline" type="button" onClick={close}>Cancelar</button>
        {review && <button className="outline" type="button" onClick={async () => {
          const next = { ...item.fieldReviews };
          delete next[field.key];
          if (await onSave({ fieldReviews: next }) !== false) close();
        }}>Remover conferência</button>}
        <button className="primary" disabled={state === "confirmed" && !finding.value}>Salvar conferência</button>
      </div>
    </form>
  );
}

function EventsForm({ item, onSave }: { item: Case; onSave: Save }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState("");
  const doc = item.docs.find(doc => doc.id === file);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const date = civilDate(String(data.get("date")));
    const description = String(data.get("description")).trim();
    if (!date || !description) return;
    const source = doc ? { id: doc.id, page: Number(data.get("page")) } : undefined;
    if (await onSave({ events: [...(item.events ?? []), {
      id: crypto.randomUUID(), date, description, source, restricted: data.has("restricted"),
    }] }) !== false) { setOpen(false); setFile(""); }
  }
  if (!open) return <button className="outline" onClick={() => setOpen(true)}>Adicionar evento</button>;
  return (
    <form className="analysis-form" onSubmit={save}>
      <label>Data do evento <input required name="date" type="date" /></label>
      <label>Descrição <input required name="description" maxLength={250} /></label>
      <label>Documento
        <select value={file} onChange={e => setFile(e.target.value)}>
          <option value="">Informação do caso</option>
          {item.docs.map(doc => <option key={doc.id} value={doc.id}>{doc.name}</option>)}
        </select>
      </label>
      {doc && <label>Página
        <select key={doc.id} name="page">
          {doc.pages.map((_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
      </label>}
      <label className="analysis-checkbox"><input type="checkbox" defaultChecked name="restricted" /> Ocultar no resumo compartilhável</label>
      <div className="analysis-actions">
        <button className="outline" type="button" onClick={() => setOpen(false)}>Cancelar</button>
        <button className="primary">Salvar evento</button>
      </div>
    </form>
  );
}

export function Analysis({
  item, result, go, edit, report, approve, reopen, onSave,
}: {
  item: Case;
  result: Review;
  go: (s: Source) => void;
  edit: (k: Field) => void;
  report: () => void;
  approve: () => void;
  reopen: () => void;
  onSave?: Save;
}) {
  const [tab, setTab] = useState(0);
  const [more, setMore] = useState(false);
  const [copied, setCopied] = useState("");
  const [reviewing, setReviewing] = useState<string>();
  const { value, conflict, questions, timeline, facts, warnings, findings, templates } = result;
  const visible = tab === 0 && !more && templates.length === 1 && templates[0].id === consumerId ? findings.slice(0, 6) : findings;
  const hiddenFields = new Set(item.hiddenFields);
  const tabs = ["Dados", "Linha do tempo", "Pendências", "Minuta"];
  return (
    <section className="panel review case-analysis" aria-label="Análise do caso">
      <div className="review-title">
        <FileSearch size={22} />
        <h2>Análise do caso</h2>
        <button onClick={report} title="Ver e editar relato"><MessageSquareText />Relato</button>
      </div>
      <div className="tabs">
        {tabs.map((name, i) => (
          <button key={name} onClick={() => setTab(i)} aria-pressed={tab === i}>
            {name}{i === 2 && questions.length > 0 && <small>{questions.length}</small>}
          </button>
        ))}
      </div>
      <div className="details" key={tab}>
        {tab === 0 && <>
          {(item.subject || item.objective) && <dl className="case-purpose">
            {item.subject && <div><dt>Assunto</dt><dd>{item.subject}</dd></div>}
            {item.objective && <div><dt>Objetivo</dt><dd>{item.objective}</dd></div>}
          </dl>}
          {conflict && (
            <button className="alert" onClick={() => facts.status ? go(facts.status) : report()}>
              <TriangleAlert size={19} />
              <span><b>Entrega contestada</b>O rastreio indica entrega{value("event") ? ` em ${value("event")}` : ""}, e o cliente relata que não recebeu o produto.</span>
              <ChevronRight />
            </button>
          )}
          {warnings.map(warning => <div key={warning} className="alert"><TriangleAlert /><span>{warning}</span></div>)}
          <div className="fields">
            {visible.map(finding => {
              const { field, sources, state, review } = finding;
              const hidden = field.restricted || hiddenFields.has(field.key);
              return (
                <div key={field.key} className="review-field">
                  <div className="row">
                    <span>{field.label}{hidden && <small className="visibility" title="Oculto no resumo compartilhável"><EyeOff size={12} /></small>}</span>
                    <strong>{finding.value || <em>{stateLabels[state]}</em>}
                      {finding.value && <small className="field-state" data-state={state}>{stateLabels[state]}</small>}
                      {field.archived && <small className="field-state">Campo arquivado</small>}
                    </strong>
                    <div className="source">{sources[0] && sourceReference(item, sources[0], go)}</div>
                    <button className="icon" title={`Editar ${field.label}`} onClick={() => edit(field.key)}><PencilLine /></button>
                  </div>
                  {(sources.length > 0 || onSave || review) && (
                    <details className="field-evidence">
                      <summary aria-label={`Fontes e conferência de ${field.label}`}>
                        {sources.length ? `${sources.length} ${sources.length === 1 ? "fonte" : "fontes"} e conferência` : "Conferência"}
                      </summary>
                      {sources.map((source, index) => <div key={index} className="evidence-source">
                        {sourceReference(item, source, go)}
                        <div><b>{sourceName(item, source)}</b>
                          {source.excerpt && <p>{source.excerpt}</p>}
                          {source.origin && <small>{source.origin}</small>}
                        </div>
                      </div>)}
                      {review && <p className="field-state">
                        {stateLabels[review.state]}{review.reviewer && ` por ${review.reviewer}`} em {new Date(review.at).toLocaleDateString("pt-BR")}.
                        {review.source && !sources.some(source => source.id === review.source?.id && source.page === review.source.page) && " O vínculo original precisa ser conferido."}
                        {review.note && ` ${review.note}`}
                      </p>}
                      {onSave && <div className="analysis-actions">
                        <button className="outline" onClick={() => setReviewing(field.key)}>Registrar conferência</button>
                        {!field.restricted && <button className="outline" onClick={() => {
                          const next = new Set(hiddenFields);
                          if (next.has(field.key)) next.delete(field.key); else next.add(field.key);
                          void onSave({ hiddenFields: [...next] });
                        }}>{hidden ? "Mostrar no resumo" : "Ocultar no resumo"}</button>}
                      </div>}
                      {reviewing === field.key && onSave && <EvidenceForm item={item} finding={finding} onSave={onSave} close={() => setReviewing(undefined)} />}
                    </details>
                  )}
                </div>
              );
            })}
          </div>
          {visible.length !== findings.length || more ? (
            <button className="more" onClick={() => setMore(!more)}>
              {more ? "Mostrar menos" : "Ver todos os campos"}<ChevronRight className={more ? "up" : "down"} />
            </button>
          ) : null}
        </>}
        {tab === 1 && <>
          <h3>Cronologia</h3>
          {!timeline.length && <p>As datas identificadas nos documentos e os eventos adicionados aparecem aqui.</p>}
          {timeline.map(entry => <div key={entry.key} className="event">
            <div><small>{displayDate(entry.date)}{entry.disputed && " · Em disputa"}</small><b>{entry.description}</b></div>
            {entry.source && sourceReference(item, entry.source, go)}
            {onSave && entry.key.startsWith("event:") && <button className="link" aria-label={`Remover evento ${entry.description}`} onClick={() => void onSave({ events: item.events?.filter(event => `event:${event.id}` !== entry.key) })}>Remover</button>}
          </div>)}
          {onSave && <EventsForm item={item} onSave={onSave} />}
          <h3>Relato do cliente</h3>
          <p className="wrap">{item.report || "Ainda sem relato."}</p>
          <button className="link" onClick={report}>Editar relato</button>
        </>}
        {tab === 2 && <>
          <h3>Perguntas para o cliente</h3>
          {!questions.length ? <p>Nenhuma pergunta sugerida.</p> : <>
            <p>Revise as sugestões antes de compartilhar.</p>
            {questions.map(q => <div key={q} className="question">{q}</div>)}
            <button className="outline" onClick={async () => {
              try { await navigator.clipboard.writeText(questions.join("\n\n")); setCopied("Copiadas"); }
              catch { setCopied("Selecione e copie o texto acima."); }
            }}><Copy />{copied || "Copiar perguntas"}</button>
          </>}
          {templates.some(template => template.documents?.length || template.roles?.length) && <>
            <h3>Orientações dos roteiros</h3>
            {templates.filter(template => template.documents?.length || template.roles?.length).map(template => (
              <section key={template.id} className="guide-info">
                <h4>{template.label} <small>{levels[template.level]} · v{template.version}</small></h4>
                {template.roles?.length ? <p>Papéis sugeridos — {template.roles.join(", ")}</p> : null}
                {template.documents?.length ? <ul>{template.documents.map(name => <li key={name}>{name}</li>)}</ul> : null}
              </section>
            ))}
          </>}
        </>}
        {tab === 3 && (
          <form className="analysis-form" onSubmit={event => {
            event.preventDefault();
            void onSave?.({ draft: String(new FormData(event.currentTarget).get("draft")) });
          }}>
            <label>Minuta do caso
              <textarea rows={8} name="draft" defaultValue={item.draft} readOnly={!onSave} />
            </label>
            {onSave && <div className="analysis-actions"><button className="primary">Salvar minuta</button></div>}
          </form>
        )}
      </div>
      <div className="review-foot">
        {item.approved ? <>
          <span><CheckCheck />Revisão concluída</span>
          <button className="outline" onClick={reopen}><RotateCcw />Reabrir</button>
        </> : <>
          <span><ClipboardCheck />{item.version === 1 ? "Aguardando revisão" : `Versão ${item.version}`}</span>
          <button className="primary" onClick={approve}><Check />Concluir revisão</button>
        </>}
      </div>
    </section>
  );
}

export function Dossier({ item, result, shared = false }: { item: Case; result: Review; shared?: boolean }) {
  const { findings, timeline } = reportContent(item, result, shared);
  return (
    <article className="print dossier">
      <h1>{shared ? "Resumo do caso" : item.title}</h1>
      <p>Lastro · Caso {item.id} · Versão {item.version} · {item.approved ? `Revisado em ${new Date(item.approved).toLocaleString("pt-BR")}` : "Rascunho"}</p>
      <p>{item.kind && `${kindLabels[item.kind]} · `}{result.templates.map(template => `${template.label} (${templateRef(template)})`).join(" + ")}</p>
      {!shared && <>
        {item.subject && <p><b>Assunto</b> {item.subject}</p>}
        {item.objective && <p><b>Objetivo</b> {item.objective}</p>}
        <h2>Relato</h2><p>{item.report || "Sem relato."}</p>
        {item.draft && <><h2>Minuta</h2><p>{item.draft}</p></>}
        {result.conflict && <p><b>Recebimento contestado.</b> O registro do rastreio diverge do relato.</p>}
        {result.warnings.length > 0 && <><h2>Alertas de conferência</h2>{result.warnings.map(warning => <p key={warning}>{warning}</p>)}</>}
      </>}
      <h2>{shared ? "Dados do caso" : "Dados e fontes"}</h2>
      <dl className="dossier-data">
        {findings.map(({ field, value, state, sources, review }) => (
          <div key={field.key}>
            <dt>{field.label}{field.archived && <small>Campo arquivado</small>}</dt>
            <dd>{value || stateLabels[state]}{value && <small>{stateLabels[state]}</small>}</dd>
            {!shared && <dd>
              {sources.map((source, index) => (
                <p key={index}>{sourceName(item, source) ?? `Fonte indisponível · p. ${source.page}`}{source.excerpt && ` — ${source.excerpt}`}</p>
              ))}
              {review && <p>{stateLabels[review.state]}{review.reviewer && ` por ${review.reviewer}`} em {new Date(review.at).toLocaleDateString("pt-BR")}.</p>}
            </dd>}
          </div>
        ))}
      </dl>
      {timeline.length > 0 && <>
        <h2>Linha do tempo</h2>
        <ol className="dossier-timeline">
          {timeline.map(event => <li key={event.key}>
            <b>{displayDate(event.date)}</b> · {event.description}{event.disputed && " · Em disputa"}
            {!shared && event.source && ` · ${sourceName(item, event.source) ?? "Fonte indisponível"}`}
          </li>)}
        </ol>
      </>}
      <WorkSummary item={item} shared={shared} />
      {!shared && <>
        {result.questions.length > 0 && <><h2>Perguntas sugeridas</h2><ul>{result.questions.map(q => <li key={q}>{q}</li>)}</ul></>}
        <h2>Índice de documentos</h2>
        {item.docs.length ? <ol>{item.docs.map(doc => <li key={doc.id}>{doc.name} · {doc.pages.length} pág.</li>)}</ol> : <p>Sem documentos anexados.</p>}
      </>}
    </article>
  );
}
