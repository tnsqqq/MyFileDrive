# MyFileDrive: Step-by-Step Prompts

How to use: put `PLAN.md`, `DESIGN.md`, `AGENTS.md` in the repo root. Open your coding agent (Claude Code, Cursor, etc.) and paste prompts **in order**, one at a time. Finish each step before the next.

🧑 = you must do it yourself in a dashboard. 🤖 = paste the prompt to the agent.

---

## Phase 0: Project setup 🤖
```
Read AGENTS.md, PLAN.md and DESIGN.md. Do Phase 0 only: create a Next.js App Router project in this folder with TypeScript strict, Tailwind, ESLint, src/ directory. Install and init shadcn/ui, plus zod, swr, server-only. Create .env.example from DESIGN.md section 7 (empty values) and make sure .env* is gitignored except .env.example. Add scripts for lint, typecheck, test (set up Vitest). Create the empty folder structure from DESIGN.md section 3. Run lint, typecheck and build, then summarize.
```

---

## 🧑 M1: Configure Clerk (do this now)
1. Go to **dashboard.clerk.com**, sign in, **Create application** named "MyFileDrive". Enable Email and Google (or whatever sign-in methods you want).
2. Open **API Keys**, choose Next.js, copy `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` (these are **development** keys).
3. Create `.env.local` in the project and paste them, plus the 4 URL vars from `.env.example`.
4. Never paste the secret key into the chat with the agent; just tell it "keys are in .env.local".

## Phase 1: Auth 🤖
```
Do Phase 1 only. Integrate Clerk using the CURRENT official Clerk Next.js App Router quickstart (check the docs, don't rely on memory). Wrap the app in ClerkProvider, add the middleware (clerkMiddleware) that protects /drive(.*) and /api/(.*) but keeps /, /sign-in, /sign-up public. Create the sign-in and sign-up catch-all pages, a simple landing page with Sign in / Get started buttons, and a protected /drive page that shows the UserButton and a placeholder. Create lib/auth.ts with requireUser() that returns the Clerk userId or throws a 401 response. Verify unauthenticated visits to /drive redirect to sign-in and /api/* returns 401. Keys are already in .env.local.
```

---

## 🧑 M2: Configure AWS (do this now)
1. **Create/log into AWS account** -> pick a region close to you (e.g. `ap-south-1` Mumbai) and remember it.
2. **S3 -> Create bucket**: unique name (e.g. `myfiledrive-yourname-dev`), same region, **Block all public access = ON**, Default encryption = SSE-S3, Bucket Versioning optional.
3. Bucket -> **Permissions -> CORS**: paste the CORS JSON from `DESIGN.md` section 8 (origins: `http://localhost:3000` for now).
4. Bucket -> **Management -> Lifecycle rule**: "Delete incomplete multipart uploads after 1 day".
5. **IAM -> Policies -> Create policy** -> JSON: paste the policy from `DESIGN.md` section 8 with your bucket name. Name it `MyFileDriveS3Access`.
6. **IAM -> Users -> Create user** `myfiledrive-app` (no console access) -> attach that policy -> **Security credentials -> Create access key** (use case: "Application running outside AWS") -> copy the Access Key ID and Secret.
7. Put in `.env.local`: `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_BUCKET_NAME`.
8. Also turn on **billing alerts / a budget** in AWS so you aren't surprised by costs.

## Phase 2: S3 core and listing 🤖
```
Do Phase 2 only. Create lib/s3.ts (single S3Client from env), lib/keys.ts with sanitizePath, buildKey(userId, path), assertOwnedKey(userId, key) exactly per AGENTS.md security rules, and Vitest tests covering traversal attacks and long/unicode names. Then implement GET /api/files?path= which lists folders (CommonPrefixes) and files (Contents) under users/{userId}/{path}, hides .keep, handles pagination (ContinuationToken), and returns { folders: [...], files: [{name,size,lastModified,contentType?}] }. Use zod for query validation. Add tests with aws-sdk-client-mock proving user A cannot list user B's prefix.
```

## Phase 3: Pre-signed uploads 🤖
```
Do Phase 3 only. Implement POST /api/files/upload-url using createPresignedPost from @aws-sdk/s3-presigned-post per DESIGN.md section 4 (conditions: exact key, content-length-range 1..MAX_UPLOAD_BYTES, content-type starts-with, expires 300s). Auto-suffix name collisions. Build the UI: UploadDropzone (drag-and-drop over the main area + button), useUpload hook that uses XMLHttpRequest for progress, and an UploadQueue panel with progress, cancel and retry. Refresh the file list after success. Add route tests for 401, oversized file, bad path.
```

**Test it:** upload a file in the browser, then check it appears in the S3 console under `users/<your clerk id>/`. If you get a CORS error, recheck M2 step 3.

## Phase 4: Download and preview 🤖
```
Do Phase 4 only. Implement GET /api/files/url?path=&mode=preview|download that verifies ownership, HeadObject, then returns a pre-signed GET (120s) with ResponseContentDisposition inline or attachment. Force attachment for html, svg and unknown types. Build the file list UI (grid/list toggle, icons, size, modified) and a PreviewModal supporting images, pdf, video/audio, text/markdown/code, with a download fallback card. Add loading skeletons and error toasts.
```

## Phase 5: Folders and file operations 🤖
```
Do Phase 5 only. Implement POST /api/folders (creates users/{id}/{path}/.keep), POST /api/files/move (rename/move via CopyObject then DeleteObject, folder moves handled by prefix with pagination), and DELETE /api/files (file, or folder recursively by prefix using DeleteObjects in batches of 1000). Add the /drive/[[...path]] nested route, Breadcrumbs, NewFolderDialog, context menu (Preview, Download, Rename, Move, Delete) and a confirm dialog for delete. Add tests for ownership checks on every mutation.
```

## Phase 6: Large files (multipart) 🤖
```
Do Phase 6 only. For files over 100 MB, implement multipart upload: routes /api/files/multipart/start, /part-urls (pre-signed UploadPart URLs for requested part numbers), /complete, /abort, all ownership-checked. Client splits into 10 MB parts, uploads 3-4 in parallel with per-part retry and overall progress, calls abort on cancel/failure. Keep the small-file path from Phase 3. Test with a 500 MB+ file.
```

## Phase 7: Hardening 🤖
```
Do Phase 7 only. Audit against the DESIGN.md section 6 security checklist and AGENTS.md hard rules. Add: security headers in next.config (nosniff, frame-ancestors, referrer policy), a basic in-memory/rate limiter for /api/*, MIME allow/deny rules in lib/limits.ts, consistent error JSON, empty/loading/error states everywhere, and an optional storage-used indicator. Write a short list of anything that still violates the rules.
```

---

## 🧑 M3: Cloudflare (when you own a domain)
1. **dash.cloudflare.com -> Add a site** -> enter your domain -> Free plan.
2. At your domain registrar, change nameservers to the two Cloudflare gives you; wait until status is **Active**.
3. **SSL/TLS -> Overview -> mode = Full (strict)**. Turn on **Always Use HTTPS**.
4. **DNS**: add the record your host tells you (e.g. Vercel: `CNAME www -> cname.vercel-dns.com`, and the apex A record they show).
   - Vercel/hosts often prefer **DNS only (grey cloud)**. Orange-cloud proxy works with many hosts but can cause redirect/SSL loops; start grey, then enable proxy and test.
5. **Security -> WAF -> Rate limiting rule**: path starts with `/api/` -> e.g. 100 requests / 10 s / IP -> Block or Challenge.
6. **Security -> Bots**: enable Bot Fight Mode. **Caching**: leave default (never cache `/api/*`; add a Cache Rule "Bypass cache" for `/api/*` if needed).
7. **Clerk production DNS** (in M4): Clerk gives CNAME records; add them in Cloudflare as **DNS only (grey cloud)**. Proxied Clerk records will break.

Remember: pre-signed S3 traffic goes straight to S3, not through Cloudflare.

## 🧑 M4: Deploy and go to production
1. Push the repo to GitHub. Deploy on **Vercel** (or your host) and add all env vars from `.env.local` in the project settings.
2. **Clerk**: in the dashboard switch to **Production instance**, enter your domain, add the DNS records it lists in Cloudflare (grey cloud), wait for verification, then copy the **production** publishable + secret keys into your host's env vars (not into `.env.local`).
3. **AWS S3 CORS**: add `https://yourdomain.com` (and `https://www.yourdomain.com`) to AllowedOrigins. For production, consider a separate bucket and IAM user.
4. Redeploy, then test sign-up, upload, preview, delete on the live domain.
5. Rotate any key that was ever pasted somewhere public.

## Phase 8: Final QA and README 🤖
```
Do Phase 8 only. Write a README with: what it is, architecture diagram (text), setup steps (Clerk, AWS, env vars), scripts, security model, and limitations. Then produce a manual QA checklist and run through what can be automated: two-user isolation test, unauthenticated access test, oversized upload test, path traversal test, large file test. Report results.
```

---

## Handy "fix it" prompts
- Upload fails with CORS: `The browser upload to S3 fails with a CORS error. Show me the exact request and which CORS setting I must change in the S3 console.`
- 403 from S3: `S3 returns 403 on the pre-signed request. Check signing region, conditions, key, Content-Type and clock skew, and tell me which one is wrong.`
- Review: `Review the whole repo against AGENTS.md hard security rules and list every violation with file and line.`
