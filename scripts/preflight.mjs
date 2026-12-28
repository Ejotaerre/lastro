import { pathToFileURL } from "node:url";
import nextEnv from "@next/env";
export { preflight } from "../lib/server/env.mjs";
import { preflight } from "../lib/server/env.mjs";

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  nextEnv.loadEnvConfig(process.cwd());
  const result = preflight(process.env);
  if (!result.ok) {
    for (const error of result.errors) console.error(error);
    process.exitCode = 1;
  } else {
    console.log(process.env.LASTRO_CLOUD_ENABLED === "1" ? "Configuração de nuvem válida." : "Modo local ativo.");
  }
}
