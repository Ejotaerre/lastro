const credentials = [
  "DATABASE_URL",
  "NEON_AUTH_BASE_URL",
  "NEON_AUTH_COOKIE_SECRET",
  "LASTRO_OWNER_ID",
  "LASTRO_ORIGIN",
  "LASTRO_S3_ENDPOINT",
  "LASTRO_S3_REGION",
  "LASTRO_S3_BUCKET",
  "LASTRO_S3_ACCESS_KEY_ID",
  "LASTRO_S3_SECRET_ACCESS_KEY",
];

function parseUrl(value) {
  try {
    return new URL(value || "");
  } catch {
    return undefined;
  }
}

/** @param {Record<string,string | undefined>} env */
export function preflight(env) {
  const errors = [];
  for (const key of credentials) {
    if (env[`NEXT_PUBLIC_${key}`]) errors.push(`Remova NEXT_PUBLIC_${key}.`);
  }
  for (const key of Object.keys(env)) {
    if (/^NEXT_PUBLIC_.*(?:SECRET|PASSWORD|PRIVATE_KEY|DATABASE_URL|ACCESS_KEY|AUTH_TOKEN)/i.test(key) && env[key]) {
      errors.push(`Remova a variável pública ${key}.`);
    }
  }
  const cloud = env.LASTRO_CLOUD_ENABLED === "1";
  const files = env.LASTRO_ORIGINALS_ENABLED === "1";
  if (files && !cloud) errors.push("Originais exigem sincronização ativa.");
  if (cloud) {
    const origin = parseUrl(env.LASTRO_ORIGIN);
    if (
      !origin || origin.origin !== env.LASTRO_ORIGIN ||
      (origin.protocol !== "https:" &&
       !(origin.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname) && !env.VERCEL))
    ) errors.push("Informe a origem exata em LASTRO_ORIGIN, com HTTPS na hospedagem.");
    const database = parseUrl(env.DATABASE_URL);
    if (
      !database || !["postgres:", "postgresql:"].includes(database.protocol) ||
      !database.hostname.split(".")[0].endsWith("-pooler") ||
      !database.hostname.endsWith(".neon.tech") || database.username !== "lastro_app" ||
      !database.password || database.searchParams.get("sslmode") !== "verify-full"
    ) errors.push("DATABASE_URL exige a conexão agrupada Neon, papel lastro_app e sslmode=verify-full.");
    const auth = parseUrl(env.NEON_AUTH_BASE_URL);
    if (!auth || auth.protocol !== "https:" || !auth.hostname.endsWith(".neon.tech") ||
      auth.pathname === "/" || auth.username || auth.password || auth.search || auth.hash
    ) errors.push("Informe NEON_AUTH_BASE_URL da branch Neon.");
    if (!env.NEON_AUTH_COOKIE_SECRET || env.NEON_AUTH_COOKIE_SECRET.length < 32) {
      errors.push("Informe NEON_AUTH_COOKIE_SECRET com pelo menos 32 caracteres.");
    }
    if (!env.LASTRO_OWNER_ID || !/^[A-Za-z0-9_-]{1,128}$/.test(env.LASTRO_OWNER_ID)) {
      errors.push("Informe o ID imutável do proprietário em LASTRO_OWNER_ID.");
    }
  }
  if (files) {
    const endpoint = parseUrl(env.LASTRO_S3_ENDPOINT);
    if (!endpoint || endpoint.protocol !== "https:" || !endpoint.hostname.endsWith(".neon.tech") ||
      endpoint.origin !== env.LASTRO_S3_ENDPOINT
    ) errors.push("LASTRO_S3_ENDPOINT deve conter somente a origem HTTPS do armazenamento Neon.");
    for (const key of credentials.slice(6)) if (!env[key]) errors.push(`Informe ${key}.`);
  }
  return { ok: errors.length === 0, errors: [...new Set(errors)] };
}
