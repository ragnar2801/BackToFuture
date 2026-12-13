import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "operation-medieval-ages",
    compatibilityDate: "2026-12-13",
    domains: ["operation-medival-ages.prudhvilabs.dev"],
    assets: {
      notFoundHandling: "single-page-application",
    },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
});
