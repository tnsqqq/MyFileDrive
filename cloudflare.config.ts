import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "myfiledrive",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-06",
    compatibilityFlags: ["nodejs_compat"],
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
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: bindings.text(
        "pk_test_Y2hlZXJmdWwtZ3JhY2tsZS0yNzQ4LmNsZXJrLmFjY291bnRzLmRldiQ",
      ),
      NEXT_PUBLIC_CLERK_SIGN_IN_URL: bindings.text("/sign-in"),
      NEXT_PUBLIC_CLERK_SIGN_UP_URL: bindings.text("/sign-up"),
      NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL: bindings.text("/drive"),
      NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL: bindings.text("/drive"),
      AWS_REGION: bindings.text("ap-southeast-2"),
      AWS_ACCESS_KEY_ID: bindings.secret(),
      AWS_SECRET_ACCESS_KEY: bindings.secret(),
      S3_BUCKET_NAME: bindings.text("s3ui-bucket1"),
      MAX_UPLOAD_BYTES: bindings.text("104857600"),
    },
  }),
});
