import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "edge-runtime",
    server: { deps: { inline: ["convex-test"] } },
    // The sheets' files are asked of the PDF server (convex/sheetPdf.ts): never the live one from a test. Nothing answers here.
    env: { ARISTORA_SITE: "http://127.0.0.1:9" },
    include: ["tests/**/*.test.ts"],
    testTimeout: 120_000,
  },
});
