import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (WASM) e pdfkit (font AFM + dati) leggono file dal filesystem:
  // il bundling li romperebbe, restano esterni. L'SDK MCP porta con sé server
  // HTTP interi (express, hono): esterno anche lui, non va impacchettato.
  // `pg` (Postgres standard, installazione su server proprio) usa moduli Node.
  // pdfjs-dist (lettura degli e-lap PDF) carica il proprio worker da file.
  serverExternalPackages: ["@electric-sql/pglite", "pdfkit", "@modelcontextprotocol/sdk", "pg", "pdfjs-dist"],
  experimental: {
    // Il proxy (proxy.ts) legge il corpo delle richieste: senza questo un e-lap
    // PDF oltre i 10 MB arriverebbe troncato. Allineato a PRINT_MAX_UPLOAD_MB.
    proxyClientMaxBodySize: `${Math.max(1, Number(process.env.PRINT_MAX_UPLOAD_MB) || 150)}mb`,
  },
  turbopack: {
    // lib/db è raggiungibile (con import dinamici mai eseguiti) anche dal
    // bundle client: lì `pg` diventa un segnaposto.
    resolveAlias: {
      pg: { browser: "./lib/db/pg-browser-stub.ts" },
    },
  },
};

export default nextConfig;
