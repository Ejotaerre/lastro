import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
const temp = "output/playwright/filme";
mkdirSync(temp, { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
let p = await b.newPage({ viewport: { width: 1600, height: 820 } });
const frame = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.setDefaultTimeout(8000);
const btn = (name) => p.getByRole("button", { name, exact: true }).first();
const click = (name) => btn(name).click();
let count = 0;
await frame.setContent(`<style>
*{box-sizing:border-box}body{margin:0;background:#102b38;color:white;font:23px "Segoe UI",sans-serif}
footer{display:flex;align-items:center;gap:30px;height:80px;padding:0 38px}
b{font:600 19px "Segoe UI",sans-serif;color:#8ee5cc;letter-spacing:2px}
small{font:18px "Segoe UI",sans-serif;color:#b7ccd3;margin-left:auto}
i{position:absolute;left:0;bottom:0;height:4px;background:#8ee5cc}
img{display:block;width:1600px;height:820px}span{line-height:1.2}
</style><img/><footer><b></b><span></span><small>LASTRO &nbsp; / &nbsp; DEMONSTRAÇÃO</small></footer><i></i>`);
async function shot(section, description, focus) {
  await p.waitForTimeout(300);
  if (focus) {
    await focus.scrollIntoViewIfNeeded();
    await focus.evaluate((el) => {
      el.style.outline = "3px solid #e59634";
      el.style.outlineOffset = "2px";
    });
  }
  await p.waitForTimeout(240);
  const jpg = (await p.screenshot({ type: "jpeg", quality: 96 })).toString(
    "base64",
  );
  if (focus)
    await focus.evaluate((el) => {
      el.style.outline = "";
      el.style.outlineOffset = "";
    });
  count++;
  await frame.evaluate(
    async ({ jpg, section, description, count }) => {
      const img = document.querySelector("img");
      img.src = "data:image/jpeg;base64," + jpg;
      await img.decode();
      document.querySelector("b").textContent =
        String(count).padStart(2, "0") + "   /   " + section;
      document.querySelector("span").textContent = description;
      document.querySelector("i").style.width = (count / 15) * 100 + "%";
    },
    { jpg, section, description, count },
  );
  await frame.screenshot({
    path: temp + "/" + String(count).padStart(2, "0") + ".png",
  });
}
try {
  await p.goto("http://127.0.0.1:3000");
  await p.locator("canvas").waitFor();
  await p.evaluate(() => document.fonts.ready);
  await shot(
    "TRIAGEM",
    "O caso fictício reúne o relato da cliente, a compra e um protocolo de atendimento.",
  );
  await shot(
    "EVIDÊNCIA",
    "O rastreio indica entrega. A cliente diz que não recebeu o produto.",
    btn("p. 3"),
  );
  await btn("p. 3").click();
  await p.locator("canvas").waitFor();
  assert.equal(await p.locator(".pager b").textContent(), "3");
  await shot(
    "ORIGINAL",
    "A referência abre a página exata do PDF para conferência.",
    p.locator(".pager b"),
  );
  await click("Linha do tempo");
  await shot(
    "CRONOLOGIA",
    "A linha do tempo organiza os fatos e mantém o vínculo com os documentos.",
  );
  await p.locator(".tabs button").nth(2).click();
  await shot(
    "ENTREVISTA",
    "As perguntas ajudam a esclarecer a divergência antes de concluir a revisão.",
  );
  await click("Base jurídica");
  await p.locator("input[type=search]").fill("art. 35");
  await shot(
    "PESQUISA",
    "A busca mostra a redação disponível e o link da fonte oficial.",
    btn("Adicionar ao dossiê"),
  );
  await click("Adicionar ao dossiê");
  await btn("Adicionada ao dossiê").waitFor();
  await click("Voltar ao caso 041");
  await click("Gestão");
  await p.getByTitle("Adicionar · Compromissos e tarefas").click();
  await p.locator("input[name=label]").fill("Solicitar declaração da portaria");
  await p.locator("input[name=date]").fill("2030-02-12");
  await shot(
    "GESTÃO",
    "Registre uma tarefa com data definida por você.",
    btn("Salvar registro"),
  );
  await click("Salvar registro");
  await p.getByText("Alterações salvas.").waitFor();
  await click("Visão geral");
  await btn("Baixar agenda").waitFor();
  await shot(
    "AGENDA",
    "A visão geral reúne os compromissos pendentes dos casos ativos.",
    btn("Baixar agenda"),
  );
  await click("Voltar ao caso 041");
  await click("Concluir revisão");
  await shot(
    "REVISÃO",
    "A decisão de concluir a revisão é humana. O dossiê preserva as pendências.",
    btn("Confirmar revisão"),
  );
  await click("Confirmar revisão");
  await btn("Reabrir").waitFor();
  await click("Exportar dossiê");
  await shot(
    "DOSSIÊ",
    "Antes de imprimir, escolha o documento completo ou a versão reduzida.",
    btn("Abrir impressão"),
  );
  await p.keyboard.press("Escape");
  await click("Histórico");
  await p.locator(".block summary").click();
  await shot(
    "HISTÓRICO",
    "O texto aprovado permanece disponível mesmo após alterações na ficha.",
  );
  await click("Backup");
  await shot(
    "BACKUP",
    "O ZIP reúne documentos e revisões. Guarde o arquivo em local privado.",
    btn("Todos os casos"),
  );
  const [down] = await Promise.all([
    p.waitForEvent("download"),
    click("Todos os casos"),
  ]);
  const archive = "output/lastro-exemplo.zip";
  await down.saveAs(archive);
  await p.locator(".workspace input[type=file]").setInputFiles(archive);
  await p.getByText(/Ignorados 1/).waitFor();
  await shot(
    "PROTEÇÃO",
    "Ao reencontrar o mesmo caso, o Lastro preserva a versão local.",
    p.locator(".block [role=status]"),
  );
  // A new isolated profile always starts with its own copy of the sample.
  const fresh = await b.newPage({ viewport: { width: 1600, height: 820 } });
  await fresh.goto("http://127.0.0.1:3000");
  await fresh.locator("canvas").waitFor();
  await fresh.getByRole("button", { name: "Backup", exact: true }).click();
  await fresh.locator(".workspace input[type=file]").setInputFiles(archive);
  await fresh.getByText(/Importados 1/).waitFor();
  p = fresh;
  await shot(
    "RESTAURAÇÃO",
    "Em outro perfil, o arquivo recupera o caso e mantém a demonstração inicial.",
    p.locator(".block [role=status]"),
  );
  await click("Voltar ao caso 042");
  await p.locator("canvas").waitFor();
  await btn("Reabrir").waitFor();
  await shot(
    "RESULTADO",
    "O caso restaurado conserva a revisão, as fontes e os dois PDFs.",
    p.locator(".status.done"),
  );
  assert.equal(count, 15);
} finally {
  await b.close();
}
const result = spawnSync(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-y",
    "-framerate",
    "1/6",
    "-start_number",
    "1",
    "-i",
    temp + "/%02d.png",
    "-vf",
    "fps=24,format=yuv420p",
    "-t",
    "90",
    "-vcodec",
    "libx264",
    "-crf",
    "16",
    "-preset",
    "veryfast",
    "-movflags",
    "+faststart",
    "output/Lastro-demo.mp4",
  ],
  { stdio: "inherit" },
);
if (result.status !== 0) throw Error("Verifique a instalação do FFmpeg.");
