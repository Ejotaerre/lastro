const storage = process.env.LASTRO_S3_ENDPOINT ?? "";
const connect = /^https:\/\/[a-z0-9.-]+\.neon\.tech$/.test(storage)
  ? " " + storage
  : "";
export default {
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self' blob: data:" +
              connect +
              "; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'",
          },
        ],
      },
    ];
  },
};
