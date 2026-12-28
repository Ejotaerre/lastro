import { cpSync, mkdirSync, readdirSync } from "node:fs";
mkdirSync("public/vendor", { recursive: true });
function copy(src, dest = src.split("/").at(-1)) {
  cpSync("node_modules/" + src, "public/vendor/" + dest, { recursive: true });
}
copy("pdfjs-dist/build/pdf.worker.min.mjs");
for (const sub of ["standard_fonts", "cmaps", "wasm", "iccs"])
  copy("pdfjs-dist/" + sub);
copy("tesseract.js/dist/worker.min.js");
for (const item of readdirSync("node_modules/tesseract.js-core")) {
  if (item.endsWith("lstm.wasm.js")) copy("tesseract.js-core/" + item);
}
copy("@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz");
mkdirSync("public/demo", { recursive: true });
for (const file of ["compra.pdf", "sac.pdf", "relato.txt"])
  cpSync("exemplos/caso-041/" + file, "public/demo/" + file);
