"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  BookOpen,
  FileText,
  Landmark,
  Library,
  RefreshCw,
  Search,
} from "lucide-react";
import type { Case } from "../../lib/analyze";
import { boundedPages, localRanker, suggest } from "../../lib/ai/provider";
import {
  validateFindings,
  type Finding,
  type PageInput,
} from "../../lib/ai/validate";
import {
  editionLabel,
  formatReference,
  isSourceId,
  needsRefresh,
  searchResearch,
  sourceCatalog,
  type ResearchEntry,
  type ResearchReference,
  type SourceId,
} from "../../lib/research/catalog";
import {
  cnjNumber,
  dataJudHelp,
  dataJudTerms,
  tribunals,
  type ProcessResult,
  type Tribunal,
} from "../../lib/research/datajud";
import { documentModels } from "../../lib/research/models";
import { knownEntries, mergeResearch } from "../../lib/research/sources";
import "../research.css";

type Props = {
  item: Case;
  onAttach?: (source: ResearchReference) => void;
  onSource?: (source: { id: string; page: number; value?: string }) => void;
};

const sections = [
  { id: "case", label: "Material do caso", icon: FileText },
  { id: "law", label: "Legislação", icon: BookOpen },
  { id: "precedents", label: "Precedentes", icon: Library },
  { id: "process", label: "Consulta processual", icon: Landmark },
  { id: "models", label: "Modelos", icon: FileText },
] as const;

type Section = (typeof sections)[number]["id"];
const lawIds: SourceId[] = ["cdc", "clt", "civil"];
const cacheKey = "lastro:official-sources:v1";

function displayDate(timestamp: string) {
  return timestamp.slice(0, 10).split("-").reverse().join("/");
}

function openLink(url: string, title: string) {
  return (
    <a
      className="research-link"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {title} ↗
    </a>
  );
}

function publicSnapshot(value: unknown): value is ResearchEntry[] {
  return (
    Array.isArray(value) &&
    value.length <= knownEntries.length &&
    value.every(
      (entry) =>
        entry &&
        isSourceId(entry.sourceId) &&
        knownEntries.some(
          (known) => known.id === entry.id && known.url === entry.url,
        ) &&
        typeof entry.excerpt === "string" &&
        entry.excerpt.length <= 20_000 &&
        typeof entry.checkedAt === "string" &&
        Number.isFinite(Date.parse(entry.checkedAt)) &&
        typeof entry.version === "string",
    )
  );
}

export default function Research(props: Props) {
  const [section, setSection] = useState<Section>("law");
  return (
    <section className="research-panel" aria-label="Pesquisa jurídica">
      <div className="research-heading">
        <p>
          Encontre trechos do caso, confira fontes oficiais e prepare documentos
          para revisão.
        </p>
      </div>
      <nav className="research-tabs" aria-label="Seções de pesquisa">
        {sections.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            key={id}
            aria-current={section === id ? "page" : undefined}
            onClick={() => setSection(id)}
          >
            <Icon size={17} aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
      <div className="research-content">
        {section === "case" && (
          <CaseSearch
            key={JSON.stringify([
              props.item.id,
              props.item.version,
              props.item.updated,
            ])}
            {...props}
          />
        )}
        {(section === "law" || section === "precedents") && (
          <OfficialSearch
            key={section}
            section={section}
            onAttach={props.onAttach}
          />
        )}
        {section === "process" && <ProcessSearch key={props.item.id} />}
        {section === "models" && <Models key={props.item.id} />}
      </div>
    </section>
  );
}

function CaseSearch({ item, onSource }: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [includeReport, setIncludeReport] = useState(false);
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState("rules");
  const [findings, setFindings] = useState<Finding[]>([]);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      window.clearTimeout(timerRef.current);
    },
    [],
  );

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const scope = { caseId: item.id, revision: item.version };
    const pages: PageInput[] = item.docs
      .filter((doc) => selected.includes(doc.id))
      .flatMap((doc) =>
        doc.pages.flatMap(({ text, mode }, index) =>
          mode !== "Ilegível" && text.trim()
            ? [{ ...scope, documentId: doc.id, page: index + 1, text }]
            : [],
        ),
      );
    if (includeReport && item.report.trim())
      pages.push({
        ...scope,
        documentId: "relato",
        page: 0,
        text: item.report,
        kind: "report",
      });
    setFindings([]);
    if (!pages.length) {
      setFeedback("Selecione material com texto legível para pesquisar.");
      return;
    }
    if (!boundedPages(pages)) {
      setFeedback(
        "O material excede o limite de 500 páginas ou 2 milhões de caracteres. Selecione menos arquivos.",
      );
      return;
    }
    setBusy(true);
    const query = question.trim();
    setFeedback("Buscando trechos no dispositivo…");

    const finish = (raw: unknown, note = "") => {
      workerRef.current?.terminate();
      workerRef.current = null;
      window.clearTimeout(timerRef.current);
      const verified = validateFindings(raw, pages);
      setFindings(verified);
      setFeedback(
        note +
          (verified.length
            ? verified.length +
              (verified.length === 1
                ? " sugestão de trecho."
                : " sugestões de trechos.")
            : "Fonte insuficiente para a busca no material selecionado."),
      );
      setBusy(false);
    };

    function ruleSearch(note = "") {
      void suggest(pages, query).then(
        (result) => finish(result, note),
        () => finish([], note),
      );
    }
    if (mode === "rules") {
      ruleSearch();
      return;
    }
    try {
      const worker = new Worker(
        new URL("../../lib/ai/local.worker.ts", import.meta.url),
        { type: "module" },
      );
      workerRef.current = worker;
      const fallback = () => {
        worker.terminate();
        if (workerRef.current !== worker) return;
        workerRef.current = null;
        window.clearTimeout(timerRef.current);
        ruleSearch("Busca ampliada indisponível. Busca textual executada. ");
      };
      worker.onmessage = ({ data }) => {
        if (workerRef.current === worker) {
          if (data?.failed) fallback();
          else finish(data?.findings);
        }
      };
      worker.onerror = fallback;
      timerRef.current = window.setTimeout(fallback, 8_000);
      worker.postMessage({ pages, question: query });
    } catch {
      ruleSearch("Busca ampliada indisponível. Busca textual executada. ");
    }
  }

  return (
    <>
      <h2>Material do caso</h2>
      <p className="research-description">
        Selecione as fontes e pesquise por termos como “entrega prevista”. A
        busca acontece neste dispositivo.
      </p>
      <form className="research-form" onSubmit={search}>
        <fieldset disabled={busy} className="research-documents">
          <legend>Material autorizado para esta busca</legend>
          {item.docs.length > 1 && (
            <button
              type="button"
              className="research-link"
              onClick={() =>
                setSelected(
                  selected.length === item.docs.length
                    ? []
                    : item.docs.map((doc) => doc.id),
                )
              }
            >
              {selected.length === item.docs.length
                ? "Limpar seleção de PDFs"
                : "Selecionar todos os PDFs"}
            </button>
          )}
          {item.docs.map((doc) => (
            <label key={doc.id} className="research-checkbox">
              <input
                type="checkbox"
                checked={selected.includes(doc.id)}
                onChange={(event) =>
                  setSelected(
                    event.target.checked
                      ? [...selected, doc.id]
                      : selected.filter((id) => id !== doc.id),
                  )
                }
              />
              {doc.name} · {doc.pages.length} pág.
            </label>
          ))}
          {item.report.trim() && (
            <label className="research-checkbox">
              <input
                type="checkbox"
                checked={includeReport}
                onChange={(event) => setIncludeReport(event.target.checked)}
              />
              Relato inserido na ficha
            </label>
          )}
          {!item.docs.length && !item.report.trim() && (
            <p className="research-description">
              Adicione um PDF ou um relato ao caso para pesquisar.
            </p>
          )}
        </fieldset>
        <div className="research-row">
          <label className="research-grow">
            Termos ou pergunta
            <input
              type="search"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={180}
              required
              disabled={busy}
            />
          </label>
          <label>
            Método
            <select
              value={mode}
              disabled={busy}
              onChange={(event) => setMode(event.target.value)}
            >
              <option value="rules">Busca textual</option>
              <option value="expanded">{localRanker.label}</option>
            </select>
          </label>
          <button
            className="research-primary"
            type="submit"
            disabled={
              busy || !question.trim() || (!selected.length && !includeReport)
            }
          >
            <Search size={16} />
            Buscar trechos
          </button>
        </div>
      </form>
      <p className="research-status" aria-live="polite">
        {feedback}
      </p>
      <div className="research-results">
        {findings.map((finding, index) => {
          const doc = item.docs.find(({ id }) => id === finding.documentId);
          return (
            <article key={index} className="research-result">
              <div className="research-result-head">
                <h3>
                  {finding.page === 0
                    ? "Relato da ficha"
                    : (doc?.name || "Documento") + " · pág. " + finding.page}
                </h3>
                <span className="research-tag">Sugestão</span>
              </div>
              <blockquote>{finding.excerpt}</blockquote>
              {finding.page > 0 && doc && onSource && (
                <button
                  type="button"
                  className="research-link"
                  onClick={() =>
                    onSource({
                      id: doc.id,
                      page: finding.page,
                      value: finding.excerpt,
                    })
                  }
                >
                  Conferir no PDF ↗
                </button>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}

function OfficialSearch({
  section,
  onAttach,
}: {
  section: "law" | "precedents";
  onAttach: Props["onAttach"];
}) {
  const isLaw = section === "law";
  const [source, setSource] = useState<SourceId | "all">(isLaw ? "all" : "stj");
  const [selectedRefresh, setSelectedRefresh] = useState<SourceId>(
    isLaw ? "cdc" : "stj",
  );
  const [entries, setEntries] =
    useState<readonly ResearchEntry[]>(knownEntries);
  const [query, setQuery] = useState("");
  const [date, setDate] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [attached, setAttached] = useState<string[]>([]);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(
        window.localStorage.getItem(cacheKey) || "null",
      );
      if (publicSnapshot(saved)) setEntries(mergeResearch(knownEntries, saved));
    } catch {
      // A seleção embarcada continua disponível se o armazenamento estiver bloqueado.
    }
    return () => requestRef.current?.abort();
  }, []);

  const relevant = entries.filter(
    (entry) =>
      (isLaw ? entry.sourceId !== "stj" : entry.sourceId === "stj") &&
      (source === "all" || source === entry.sourceId),
  );
  const results = searchResearch(query, relevant, date);
  const outdated = relevant.some(({ checkedAt }) => needsRefresh(checkedAt));
  const refreshId = source === "all" ? selectedRefresh : source;

  async function refresh() {
    if (busy) return;
    setBusy(true);
    setFeedback("Consultando " + sourceCatalog[refreshId].institution + "…");
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "refresh", sourceId: refreshId }),
        signal: controller.signal,
      });
      const payload = await response.json();
      if (
        !response.ok ||
        payload.status !== "ok" ||
        !publicSnapshot(payload.entries) ||
        !payload.entries.length ||
        payload.entries.some(
          (entry: ResearchEntry) => entry.sourceId !== refreshId,
        )
      )
        throw new Error();
      const changed = payload.entries.some(
        (next: ResearchEntry) =>
          entries.find((entry) => entry.id === next.id)?.version !==
          next.version,
      );
      const refreshed = mergeResearch(entries, payload.entries);
      setEntries(refreshed);
      try {
        window.localStorage.setItem(cacheKey, JSON.stringify(refreshed));
      } catch {
        // Rede e resultado em memória continuam utilizáveis.
      }
      setFeedback(
        changed
          ? "A fonte retornou alterações. Confira as redações e as referências já adicionadas ao dossiê."
          : "Fonte conferida. A redação do recorte permaneceu igual.",
      );
    } catch {
      if (!controller.signal.aborted)
        setFeedback(
          "Fonte indisponível ou resposta incompleta. A data da última conferência foi preservada.",
        );
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  async function copy(entry: ResearchEntry) {
    try {
      await navigator.clipboard.writeText(formatReference(entry));
      setFeedback("Referência copiada.");
    } catch {
      setFeedback(
        "A cópia automática está indisponível. Você pode selecionar o texto e o endereço da fonte.",
      );
    }
  }

  return (
    <>
      <h2>
        {isLaw ? "Legislação federal" : "Precedentes qualificados do STJ"}
      </h2>
      <p className="research-description">
        {isLaw
          ? "Pesquise o recorte por artigo ou palavra. A data do fato serve para localizar redações documentadas no catálogo."
          : "Recorte de temas repetitivos extraído dos dados abertos do STJ sob licença Creative Commons Atribuição."}
      </p>
      <div className="research-row">
        <label className="research-grow">
          {isLaw ? "Palavra ou artigo" : "Palavra, tema ou recurso"}
          <input
            type="search"
            value={query}
            placeholder={
              isLaw
                ? "Ex. art. 35 ou boa-fé"
                : "Ex. tema 970 ou alienação fiduciária"
            }
            onChange={(event) => setQuery(event.target.value)}
            maxLength={160}
          />
        </label>
        {isLaw && (
          <>
            <label>
              Fonte
              <select
                value={source}
                onChange={(event) =>
                  setSource(event.target.value as SourceId | "all")
                }
                disabled={busy}
              >
                <option value="all">Todas as normas</option>
                {lawIds.map((id) => (
                  <option key={id} value={id}>
                    {sourceCatalog[id].alias}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Data do fato
              <input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </label>
          </>
        )}
      </div>
      <div className="research-source-bar">
        {source === "all" && (
          <label>
            Fonte para atualizar
            <select
              value={selectedRefresh}
              onChange={(event) =>
                setSelectedRefresh(event.target.value as SourceId)
              }
              disabled={busy}
            >
              {lawIds.map((id) => (
                <option key={id} value={id}>
                  {sourceCatalog[id].alias}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          className="research-secondary"
          type="button"
          disabled={busy}
          onClick={() => void refresh()}
        >
          <RefreshCw size={15} />
          {busy ? "Conferindo…" : "Conferir fonte online"}
        </button>
        {openLink(sourceCatalog[refreshId].url, "Abrir fonte oficial")}
      </div>
      {outdated && (
        <p className="research-status">
          Há fontes com mais de sete dias sem conferência.
        </p>
      )}
      {date && (
        <p className="research-description">
          O catálogo inclui apenas alguns artigos e redações. Confira transições
          e atos posteriores na fonte oficial.
        </p>
      )}
      <p className="research-status" aria-live="polite">
        {feedback ||
          (results.length
            ? results.length +
              (results.length === 1
                ? " resultado no recorte."
                : " resultados no recorte.")
            : "Sem resultado neste recorte. Consulte a fonte oficial.")}
      </p>
      <div className="research-results">
        {results.map((entry) => {
          const selected = attached.includes(entry.id + "@" + entry.version);
          const info = sourceCatalog[entry.sourceId];
          const lines = entry.excerpt.split("\n");
          const long = lines.length > 1 || entry.excerpt.length > 420;
          return (
            <article className="research-result" key={entry.id}>
              <div className="research-result-head">
                <h3>{entry.title}</h3>
                <span className="research-tag">
                  {editionLabel(entry, date)}
                </span>
              </div>
              <p className="research-meta">
                {info.number} · {info.institution} · {info.jurisdiction}
              </p>
              {entry.question && <p>{entry.question}</p>}
              {entry.excerpt ? (
                <>
                  <blockquote>
                    {long
                      ? lines[0].slice(0, 420) +
                        (lines[0].length > 420 ? "…" : "")
                      : entry.excerpt}
                  </blockquote>
                  {long && (
                    <details>
                      <summary>Ver texto e notas da fonte</summary>
                      <blockquote>{entry.excerpt}</blockquote>
                    </details>
                  )}
                </>
              ) : (
                <p className="research-status">
                  O conjunto consultado não trouxe tese firmada para este tema.
                </p>
              )}
              {entry.proceedings?.length ? (
                <p className="research-meta">
                  Recursos vinculados · {entry.proceedings.join(", ")}
                </p>
              ) : null}
              <p className="research-meta">
                Conferida em {displayDate(entry.checkedAt)} · Versão{" "}
                <code>{entry.version}</code>
                {entry.effectiveFrom && (
                  <>
                    {" "}
                    · Início documentado em {displayDate(entry.effectiveFrom)}
                  </>
                )}
                {entry.effectiveUntil && (
                  <> · Até {displayDate(entry.effectiveUntil)}</>
                )}
              </p>
              <div className="research-result-actions">
                {openLink(entry.url, "Ver fonte")}
                {entry.effectiveAuthority &&
                  openLink(entry.effectiveAuthority, "Conferir vigência")}
                <button
                  className="research-link"
                  type="button"
                  onClick={() => void copy(entry)}
                >
                  Copiar referência
                </button>
                {onAttach && (
                  <button
                    className="research-secondary"
                    type="button"
                    disabled={selected}
                    onClick={() => {
                      onAttach(entry);
                      setAttached([
                        ...attached,
                        entry.id + "@" + entry.version,
                      ]);
                    }}
                  >
                    {selected ? "Adicionada ao dossiê" : "Adicionar ao dossiê"}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

function ProcessSearch() {
  const [tribunal, setTribunal] = useState<Tribunal>("tjsp");
  const [number, setNumber] = useState("");
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState<ProcessResult | null>(null);
  const [busy, setBusy] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  const normalized = cnjNumber(number);

  useEffect(() => () => requestRef.current?.abort(), []);
  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!normalized || !consent || busy) return;
    setResult(null);
    setBusy(true);
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "process",
          tribunal,
          number: normalized,
          consent: true,
        }),
        signal: controller.signal,
      });
      if ([401, 403].includes(response.status)) {
        setResult({ status: "private" });
        return;
      }
      if (!response.ok) throw new Error();
      setResult(await response.json());
    } catch {
      if (!controller.signal.aborted) setResult({ status: "unavailable" });
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <>
      <h2>Consulta processual</h2>
      <p>
        Recurso privado do titular. Use apenas processos públicos cuja consulta
        esteja autorizada. A demonstração oferece os links dos tribunais.
      </p>
      <p className="research-description">
        Metadados públicos do Conselho Nacional de Justiça (CNJ), Base Nacional
        de Dados do Poder Judiciário (DataJud). Confirme movimentações e
        intimações no tribunal.
      </p>
      <form className="research-form" onSubmit={search}>
        <div className="research-row">
          <label>
            Tribunal
            <select
              disabled={busy}
              value={tribunal}
              onChange={(event) => {
                setTribunal(event.target.value as Tribunal);
                setResult(null);
                setConsent(false);
              }}
            >
              {Object.entries(tribunals).map(([id, data]) => (
                <option key={id} value={id}>
                  {data.name}
                </option>
              ))}
            </select>
          </label>
          <label className="research-grow">
            Número CNJ de processo público
            <input
              disabled={busy}
              value={number}
              onChange={(event) => {
                setNumber(event.target.value);
                setResult(null);
                setConsent(false);
              }}
              placeholder="0000000-00.0000.0.00.0000"
              maxLength={25}
              autoComplete="off"
            />
          </label>
          <button
            type="submit"
            className="research-primary"
            disabled={busy || !normalized || !consent}
          >
            <Search size={16} />
            Consultar DataJud
          </button>
        </div>
        {number && !normalized && (
          <p className="research-status">
            Informe os 20 dígitos do número CNJ com o dígito verificador válido.
          </p>
        )}
        <label className="research-checkbox">
          <input
            type="checkbox"
            checked={consent}
            disabled={busy}
            onChange={(event) => setConsent(event.target.checked)}
          />
          Li os termos do DataJud e autorizo o envio deste número público e do
          tribunal ao CNJ para esta consulta pessoal do titular.
        </label>
        <div className="research-result-actions">
          {openLink(dataJudTerms, "Termos do DataJud")}
          {openLink(
            tribunals[tribunal].url,
            "Consultar no " + tribunals[tribunal].name,
          )}
          {openLink(dataJudHelp, "Tribunais e API pública")}
        </div>
      </form>
      <div className="research-status" aria-live="polite">
        {busy && "Consultando o DataJud…"}
        {result?.status === "empty" &&
          "A consulta não retornou registros em " +
            displayDate(result.checkedAt) +
            ". Confirme no tribunal."}
        {result?.status === "unavailable" &&
          "Dados indisponíveis ou incompletos. Use a consulta do tribunal."}
        {result?.status === "private" &&
          "Consulta exclusiva do titular. Entre em Nuvem privada ou use o portal do tribunal."}
        {result?.status === "disabled" &&
          "DataJud sem chave pública configurada neste servidor. Use a consulta do tribunal."}
        {result?.status === "limited" &&
          "Limite temporário de consultas atingido. Aguarde um minuto ou use a consulta do tribunal."}
        {result?.status === "ok" &&
          "Retorno do DataJud consultado em " +
            displayDate(result.checkedAt) +
            "."}
      </div>
      {result?.status === "ok" && (
        <div className="research-results">
          {result.records.map((record, index) => (
            <article className="research-result" key={index}>
              <h3>
                {record.className || "Registro processual"}
                {record.level ? " · " + record.level : ""}
              </h3>
              {record.courtUnit && <p>{record.courtUnit}</p>}
              {record.filingDate && (
                <p className="research-meta">
                  Ajuizamento informado em {displayDate(record.filingDate)}
                </p>
              )}
              {record.lastUpdate && (
                <p className="research-meta">
                  Última atualização informada em{" "}
                  {displayDate(record.lastUpdate)}
                </p>
              )}
              {record.movements.length > 0 && (
                <>
                  <h4>Movimentações retornadas</h4>
                  <ul>
                    {record.movements.map((move, movementIndex) => (
                      <li key={movementIndex}>
                        {displayDate(move.at)} · {move.name}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </article>
          ))}
        </div>
      )}
    </>
  );
}

function Models() {
  const [modelIndex, setModelIndex] = useState(0);
  const [draft, setDraft] = useState("");
  function begin() {
    const model = documentModels[modelIndex];
    setDraft(model.title + "\n\n" + model.sections.join("\n\n"));
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([draft], { type: "text/plain;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "lastro-minuta.txt";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <h2>Modelos de documentos</h2>
      <p className="research-description">
        Crie uma minuta editável. Preencha os campos, revise o conteúdo e baixe
        uma cópia antes de sair.
      </p>
      <div className="research-row">
        <label className="research-grow">
          Modelo
          <select
            value={modelIndex}
            onChange={(event) => setModelIndex(Number(event.target.value))}
          >
            {documentModels.map(({ id, title }, index) => (
              <option key={id} value={index}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="research-secondary"
          onClick={begin}
          disabled={!!draft}
        >
          Abrir modelo
        </button>
      </div>
      {draft && (
        <div className="research-form research-draft">
          <label>
            Minuta
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={16}
            />
          </label>
          <div className="research-result-actions">
            <button
              type="button"
              className="research-primary"
              onClick={download}
            >
              Baixar minuta (.txt)
            </button>
            <button
              type="button"
              className="research-link"
              onClick={() => {
                if (
                  window.confirm(
                    "Fechar esta minuta e descartar as alterações de texto?",
                  )
                )
                  setDraft("");
              }}
            >
              Fechar minuta
            </button>
          </div>
        </div>
      )}
    </>
  );
}
