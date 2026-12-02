import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (WASM) e pdfkit (font AFM + dati) leggono file dal filesystem:
  // il bundling li romperebbe, restano esterni. L'SDK MCP porta con sé server
  // HTTP interi (express, hono): esterno anche lui, non va impacchettato.
  // `pg` (Postgres standard, installazione su server proprio) usa moduli Node.
  serverExternalPackages: ["@electric-sql/pglite", "pdfkit", "@modelcontextprotocol/sdk", "pg"],
  turbopack: {
    // lib/db è raggiungibile (con import dinamici mai eseguiti) anche dal
    // bundle client: lì `pg` diventa un segnaposto.
    resolveAlias: {
      pg: { browser: "./lib/db/pg-browser-stub.ts" },
    },
  },
};

export default nextConfig;
