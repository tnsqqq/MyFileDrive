import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "myfiledrive",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-06",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      VINEXT_KV_CACHE: bindings.kv({
        id: "2b430c232d944c598700acc58a0e0d38",
      }),
    },
  }),
});
