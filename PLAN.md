# MyFileDrive: Implementation Plan

Stack: Next.js (App Router, TypeScript) · AWS S3 · Clerk Auth · Cloudflare (DNS/CDN/WAF)

## Goals (from resume bullets)
1. Full-stack cloud file manager: upload, organize (folders), preview, download, delete.
2. Clerk auth + protected routes; every user's data lives under their own S3 prefix (`users/{clerkUserId}/`).
3. Uploads and downloads go **directly browser <-> S3** via pre-signed URLs, so the Next.js server never streams file bytes.

## Phases and manual checkpoints

Legend: 🧑 = YOU must do this in a dashboard (needs your login/account). 🤖 = the coding agent does it.

| Phase | What | Who |
|---|---|---|
| 0 | Repo setup, Next.js, Tailwind, shadcn/ui, env template | 🤖 |
| **M1** | **Clerk: create app, copy dev keys** | 🧑 |
| 1 | Clerk integration, middleware, sign-in/up pages, protected `/drive` | 🤖 |
| **M2** | **AWS: bucket, block public access, CORS, IAM policy/user, access keys** | 🧑 |
| 2 | S3 client, key-building + path-validation helpers, list API | 🤖 |
| 3 | Pre-signed upload (POST policy), upload UI with progress | 🤖 |
| 4 | Pre-signed download/preview, preview modal (image/pdf/video/text) | 🤖 |
| 5 | Folders (virtual prefixes), breadcrumbs, create/rename/move/delete | 🤖 |
| 6 | Multipart upload for large files (>100 MB), retries | 🤖 |
| 7 | Hardening: validation, rate limits, headers, error states, tests | 🤖 |
| **M3** | **Cloudflare: add domain, DNS, SSL, WAF/rate limit; Clerk production DNS** | 🧑 |
| **M4** | **Deploy + production env vars + switch Clerk to production keys, update S3 CORS** | 🧑 |
| 8 | Final QA checklist, README | 🤖 |

## Architecture

```
Browser ──(Clerk session)──> Next.js route handlers ──(AWS SDK)──> S3
   │                              │ returns short-lived pre-signed URL/POST
   └──────── file bytes ──────────┴──────────────> S3 directly
Cloudflare sits in front of the app domain (DNS, TLS, WAF, rate limiting, static caching).
```

Important truth: pre-signed S3 URLs point at `*.amazonaws.com`, so **file bytes do not pass through Cloudflare**. Cloudflare protects and accelerates the app/API domain only. (Optional later: a custom domain for the bucket via CloudFront.)

## Key design decisions
- **No database for v1.** S3 is the source of truth. Folders are virtual prefixes (`ListObjectsV2` with `Delimiter="/"`). An empty folder is a zero-byte `.keep` object.
- **User isolation:** the S3 key is *always* built on the server as `users/${userId}/${cleanPath}` where `userId` comes from Clerk `auth()`. The client never sends a full key or a userId.
- **Uploads:** `createPresignedPost` with conditions (`content-length-range`, exact key, content-type prefix) so S3 itself enforces size. Short expiry (5 min).
- **Downloads/preview:** server verifies the key starts with the caller's prefix, then returns a pre-signed GET (60-300 s) with `ResponseContentDisposition` for download vs inline.
- **Bucket is private.** Block Public Access stays ON.
- **Large files:** multipart upload with pre-signed `UploadPart` URLs; abort incomplete uploads via lifecycle rule.

## API surface (all require Clerk auth; 401 otherwise)
| Method | Route | Purpose |
|---|---|---|
| GET | `/api/files?path=` | List folders + files at path |
| POST | `/api/files/upload-url` | Return pre-signed POST for one file |
| POST | `/api/files/multipart/start` `/part-urls` `/complete` `/abort` | Large uploads |
| GET | `/api/files/url?path=&mode=preview\|download` | Pre-signed GET |
| POST | `/api/folders` | Create folder |
| POST | `/api/files/move` | Rename/move (copy + delete) |
| DELETE | `/api/files` | Delete file or folder (recursive by prefix) |

## Definition of done
- User A cannot list, read, overwrite or delete anything under user B's prefix (tested).
- Upload of 1 GB file works with progress and doesn't hit Next.js body limits.
- Unauthenticated access to `/drive` and `/api/*` is blocked.
- Bucket has no public access; CORS limited to your origins.
