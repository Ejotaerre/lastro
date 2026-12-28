import { useEffect, useState, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Minus,
  Plus,
  Maximize2,
  Minimize2,
  FileText,
  FileUp,
  LoaderCircle,
  ScanText,
} from "lucide-react";
import type { Doc, Source } from "../lib/analyze";
import { open, render } from "../lib/pdf";

export function Viewer({
  docs,
  source,
  select,
  upload,
}: {
  docs: Doc[];
  source: Source;
  select: (s: Source) => void;
  upload: () => void;
}) {
  const doc = docs.find((d) => d.id === source.id) ?? docs[0];
  const page = doc?.id === source.id ? source.page : 1;
  const [zoom, setZoom] = useState(100);
  const [full, setFull] = useState(false);
  const [error, setError] = useState(false);
  const [reading, setReading] = useState(false);
  const [showText, setText] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!doc || showText) return;
    let ignore = false;
    const dest = sheet.current!;
    dest.replaceChildren();
    setReading(true);
    setError(false);
    async function draw() {
      const pdf = await open(doc.file);
      try {
        if (ignore) return;
        const p = await pdf.getPage(page);
        const canvas = await render(p, 1800);
        let focusY = 0;
        if (source.value && source.id === doc.id) {
          const query = source.value.toLocaleLowerCase("pt-BR");
          const { items } = await p.getTextContent();
          const hit = items.find(
            (t) =>
              "str" in t && t.str.toLocaleLowerCase("pt-BR").includes(query),
          );
          if (hit && "str" in hit && !p.rotate) {
            const viewport = p.getViewport({
              scale: canvas.width / p.getViewport({ scale: 1 }).width,
            });
            const [x, y] = viewport.convertToViewportPoint(
              hit.transform[4],
              hit.transform[5],
            );
            const h = hit.height * viewport.scale;
            const ctx = canvas.getContext("2d")!;
            ctx.fillStyle = "#ffca2666";
            ctx.fillRect(
              x - 6,
              y - h,
              hit.width * viewport.scale + 12,
              h * 1.36,
            );
            focusY = y / canvas.height;
          }
        }
        if (!ignore) {
          dest.replaceChildren(canvas);
          if (area.current)
            area.current.scrollTop =
              focusY * canvas.clientHeight - area.current.clientHeight / 2;
        }
      } finally {
        await pdf.loadingTask.destroy();
      }
    }
    draw()
      .catch(() => {
        if (!ignore) setError(true);
      })
      .finally(() => {
        if (!ignore) setReading(false);
      });
    return () => {
      ignore = true;
    };
  }, [doc, page, showText, source]);
  useEffect(() => {
    function exit(e: KeyboardEvent) {
      if (e.key === "Escape") setFull(false);
    }
    if (full) window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, [full]);
  if (!doc)
    return (
      <section id="viewer" className="panel drop">
        <FileUp size={38} />
        <h2>Adicione seu primeiro PDF</h2>
        <p>Arraste para cá ou selecione no computador.</p>
        <button className="primary" onClick={upload}>
          Selecionar PDFs
        </button>
      </section>
    );
  const entry = doc.pages[page - 1];
  return (
    <section
      className={"panel viewer" + (full ? " full" : "")}
      id="viewer"
      aria-label="Visualizador de documentos"
    >
      <div className="toolbar">
        <label className="doc-select">
          <FileText size={20} />
          <span>{doc.name}</span>
          <ChevronDown size={15} />
          <select
            aria-label="Documento aberto"
            value={doc.id}
            onChange={(e) => select({ id: e.target.value, page: 1 })}
          >
            {docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <div className="tools">
          <button
            title="Diminuir zoom"
            disabled={zoom <= 60 || showText}
            onClick={() => setZoom(zoom - 20)}
          >
            <Minus />
          </button>
          <button
            className="pct"
            title="Restaurar zoom"
            disabled={showText}
            onClick={() => setZoom(100)}
          >
            {zoom}%
          </button>
          <button
            title="Aumentar zoom"
            disabled={zoom >= 220 || showText}
            onClick={() => setZoom(zoom + 20)}
          >
            <Plus />
          </button>
          <button
            title={showText ? "Exibir PDF" : "Ver texto extraído"}
            className={showText ? "active" : ""}
            onClick={() => setText(!showText)}
          >
            <ScanText />
          </button>
          <button
            title={full ? "Sair da tela cheia" : "Tela cheia"}
            onClick={() => setFull(!full)}
          >
            {full ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
      </div>
      <div ref={area} className="paper-area">
        {showText ? (
          <pre>{entry.text || "Nenhum texto encontrado."}</pre>
        ) : (
          <>
            {reading && <LoaderCircle className="spin" />}
            {error && (
              <p>A visualização falhou. Tente abrir o texto extraído.</p>
            )}
            <div
              ref={sheet}
              className="paper"
              style={{ width: zoom + "%" }}
              role="img"
              aria-label={doc.name + " página " + page}
            />
          </>
        )}
      </div>
      <div className="pager">
        <button
          title="Página anterior"
          disabled={page === 1}
          onClick={() => select({ id: doc.id, page: page - 1 })}
        >
          <ChevronLeft />
        </button>
        <span>
          Página <b>{page}</b> de {doc.pages.length}
        </span>
        <button
          title="Próxima página"
          disabled={page === doc.pages.length}
          onClick={() => select({ id: doc.id, page: page + 1 })}
        >
          <ChevronRight />
        </button>
        {entry.mode !== "Texto" && <small>{entry.mode}</small>}
      </div>
    </section>
  );
}
