import type { Case, Doc, Page } from "./analyze";
import type { PDFPageProxy } from "pdfjs-dist";
import type { Worker } from "tesseract.js";

export async function open(file: Blob) {
  const [pdf, data] = await Promise.all([
    import("pdfjs-dist"),
    file.arrayBuffer(),
  ]);
  pdf.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  return pdf.getDocument({
    data,
    standardFontDataUrl: "/vendor/standard_fonts/",
    cMapUrl: "/vendor/cmaps/",
    wasmUrl: "/vendor/wasm/",
    iccUrl: "/vendor/iccs/",
    maxImageSize: 24_000_000,
  }).promise;
}
export async function render(page: PDFPageProxy, width: number) {
  const { width: w, height: h } = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(width / w, 3500 / h) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport }).promise;
  return canvas;
}
async function createOCR() {
  const t = await import("tesseract.js");
  const root = location.origin + "/vendor";
  return t.createWorker("por", t.OEM.LSTM_ONLY, {
    workerPath: root + "/worker.min.js",
    workerBlobURL: false,
    langPath: root,
    corePath: root,
    cacheMethod: "none",
  });
}
export async function ingest(
  files: File[],
  existing: Doc[],
  progress: (s: string) => void,
) {
  const docs: Doc[] = [],
    errors: string[] = [];
  let worker: Worker | undefined;
  try {
    for (const file of files) {
      try {
        if (file.size > 15 * 1024 * 1024)
          throw Error("O limite é 15 MB por arquivo.");
        if (!(await file.slice(0, 1024).text()).includes("%PDF-"))
          throw Error("Selecione um arquivo PDF.");
        const id = Array.from(
          new Uint8Array(
            await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
          ),
          (x) => x.toString(16).padStart(2, "0"),
        ).join("");
        if ([...existing, ...docs].some((d) => d.id === id))
          throw Error("Arquivo já incluído.");
        if (existing.length + docs.length >= 12)
          throw Error("Limite de 12 PDFs por caso.");
        progress("Abrindo " + file.name);
        const pdf = await open(file);
        try {
          if (pdf.numPages > 40) throw Error("O limite é 40 páginas por PDF.");
          const pages: Page[] = [];
          for (let n = 1; n <= pdf.numPages; n++) {
            const title = file.name + " • " + n + " de " + pdf.numPages;
            progress("Lendo " + title);
            let text = "",
              mode: Page["mode"] = "Texto";
            try {
              const page = await pdf.getPage(n);
              const content = await page.getTextContent();
              text = content.items
                .map((it) =>
                  "str" in it ? it.str + (it.hasEOL ? "\n" : " ") : "",
                )
                .join("")
                .trim();
              if (text.replace(/\s/g, "").length < 18) {
                progress("Leitura óptica • " + title);
                worker ??= await createOCR();
                const { data } = await worker.recognize(
                  await render(page, 1700),
                );
                if (data.text.trim().length > text.length) {
                  text = data.text.trim();
                  mode = "OCR";
                }
              }
              page.cleanup();
            } catch {
              mode = "Ilegível";
            }
            pages.push({ text, mode: text ? mode : "Ilegível" });
          }
          docs.push({ id, name: file.name, file, pages });
        } finally {
          await pdf.loadingTask.destroy();
        }
      } catch (e) {
        errors.push(
          file.name +
            " • " +
            (e instanceof Error && e.name === "Error"
              ? e.message
              : "Não foi possível abrir. Verifique se o PDF está protegido ou danificado."),
        );
      }
    }
  } finally {
    if (worker) await worker.terminate();
  }
  return { docs, errors };
}
export async function demo(progress: (s: string) => void): Promise<Case> {
  const load = async (name: string) => {
    const r = await fetch("/demo/" + name);
    if (!r.ok) throw Error("Exemplo indisponível.");
    return new File([await r.blob()], name);
  };
  const [a, b, r] = await Promise.all([
    load("compra.pdf"),
    load("sac.pdf"),
    load("relato.txt"),
  ]);
  const { docs, errors } = await ingest([a, b], [], progress);
  if (errors.length) throw Error(errors.join(" "));
  return {
    id: "041",
    title: "Entrega contestada",
    docs,
    report: (await r.text()).trim(),
    edits: {},
    version: 1,
    updated: Date.now(),
  };
}
