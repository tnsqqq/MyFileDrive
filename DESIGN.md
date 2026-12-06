# MyFileDrive: Design Document

## 1. UX / Pages
| Route | Access | Description |
|---|---|---|
| `/` | public | Landing: hero, features, Sign in / Get started |
| `/sign-in/[[...sign-in]]`, `/sign-up/[[...sign-up]]` | public | Clerk components |
| `/drive` | protected | Root of the user's drive |
| `/drive/[...path]` | protected | Nested folder view (path in URL) |

### Drive layout
- **Top bar:** logo, search (client-side filter of the current folder), upload button, Clerk `<UserButton />`.
- **Sidebar:** My Files, (later) Recent, Storage used.
- **Main:** breadcrumbs, grid/list toggle, file rows (icon/thumbnail, name, size, modified), context menu (Preview, Download, Rename, Move, Delete).
- **Upload:** drag-and-drop zone over the whole main area + button; queue panel bottom-right with per-file progress, cancel, retry.
- **Preview modal:** images, PDF (iframe/`<embed>`), video/audio (native tags), text/code/markdown (fetch and render), fallback = download card.
- States: loading skeletons, empty folder, error toast, confirm dialog on delete.
- Style: Tailwind + shadcn/ui, light/dark, responsive (mobile = list view only).

## 2. S3 layout
```
s3://<bucket>/
  users/
    user_2abc.../           <- Clerk userId
      Documents/
        .keep               <- empty-folder marker
        resume.pdf
      photo.png
```
Rules:
- Key = `users/{userId}/{path}`; path segments sanitized: no `..`, no leading `/`, no control chars, no backslashes, max 1024 bytes total, max 255 per segment.
- Folder names end with `/` in listings; `.keep` is hidden from the UI.
- Name collisions: reject (409) or auto-suffix ` (1)`; v1 = auto-suffix on upload.

## 3. Core modules (suggested file tree)
```
src/
  middleware.ts                 # Clerk route protection (proxy.ts on Next 16, follow Clerk docs)
  app/
    page.tsx
    sign-in/[[...sign-in]]/page.tsx
    sign-up/[[...sign-up]]/page.tsx
    drive/[[...path]]/page.tsx
    api/
      files/route.ts            # GET list, DELETE
      files/upload-url/route.ts
      files/url/route.ts
      files/move/route.ts
      files/multipart/{start,part-urls,complete,abort}/route.ts
      folders/route.ts
  lib/
    s3.ts                       # S3Client singleton
    keys.ts                     # buildKey(userId,path), assertOwnedKey, sanitizePath
    auth.ts                     # requireUser(): returns userId or throws 401
    validation.ts               # zod schemas
    limits.ts                   # MAX sizes, allowed types
  components/
    drive/{FileList,FileRow,Breadcrumbs,UploadDropzone,UploadQueue,PreviewModal,NewFolderDialog,ContextMenu}.tsx
    ui/                         # shadcn
  hooks/
    useUpload.ts                # presign -> XHR upload with progress
    useFiles.ts                 # SWR/React Query list + mutations
```

## 4. Upload flow (pre-signed POST)
1. Client: `POST /api/files/upload-url { path, filename, contentType, size }`.
2. Server: `requireUser()`, validate with zod, check size <= MAX, build key, call `createPresignedPost` with conditions:
   `["content-length-range", 1, MAX]`, `{ key }`, `["starts-with","$Content-Type", <type>]`, expires 300 s.
3. Server returns `{ url, fields, key }`.
4. Client: `XMLHttpRequest` multipart `FormData` (fields first, then `file` last) to S3 `url`, reporting `upload.onprogress`.
5. On 204: refresh list.

## 5. Download / preview flow
1. Client: `GET /api/files/url?path=...&mode=preview`.
2. Server: build key from `userId`, `HeadObject` (404 if missing), sign `GetObjectCommand` with `ResponseContentDisposition: inline|attachment; filename="..."`, expires 120 s.
3. Client: open in modal or trigger download.

## 6. Security checklist
- Every handler starts with `requireUser()`; key is never taken raw from the client.
- Private bucket + Block Public Access; IAM least privilege scoped to the one bucket.
- CORS: exact origins only (localhost:3000 + your domains); never `*` in prod.
- Pre-sign expiries short; no long-lived URLs stored.
- Server-side encryption (SSE-S3) enabled on bucket.
- Content sniffing: serve with `X-Content-Type-Options: nosniff`; never render HTML/SVG inline from S3 (force download for those types).
- Rate limit `/api/*` (Cloudflare rule + simple in-app limiter).
- Secrets only in env vars, never `NEXT_PUBLIC_` except the Clerk publishable key.

## 7. Env vars (`.env.local`, commit only `.env.example`)
```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/drive
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/drive
AWS_REGION=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_BUCKET_NAME=
MAX_UPLOAD_BYTES=104857600
```

## 8. AWS reference configs (you will paste these in the AWS console at M2)

**IAM policy** (replace `YOUR_BUCKET`):
```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["s3:ListBucket"], "Resource": "arn:aws:s3:::YOUR_BUCKET" },
    { "Effect": "Allow",
      "Action": ["s3:GetObject","s3:PutObject","s3:DeleteObject","s3:AbortMultipartUpload","s3:ListMultipartUploadParts"],
      "Resource": "arn:aws:s3:::YOUR_BUCKET/users/*" }
  ]
}
```

**Bucket CORS** (Permissions -> CORS):
```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://YOUR_DOMAIN"],
    "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

**Lifecycle rule:** abort incomplete multipart uploads after 1 day.
