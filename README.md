# MyFileDrive

MyFileDrive is a private cloud file manager built with Next.js App Router,
Clerk authentication, and AWS S3.

https://myfiledrive.tnsqqqbaliyan.workers.dev

## Architecture

```text
Browser -> Clerk session -> Next.js route handlers -> AWS S3
   |                              |
   | signed POST/GET URLs         | server-side auth and ownership checks
   └------------------------------> S3 for file bytes
```

- Next.js never receives file bytes for normal uploads or downloads.
- Each file is stored under `users/{clerkUserId}/{path}`.
- S3 remains private and objects are never public.
- Folders are represented by `.keep` marker objects.
- Files over 100 MB use direct multipart upload with 10 MB parts.

## Local setup

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Copy `.env.example` to `.env.local`.

3. Configure Clerk development keys and S3 values:

   ```env
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
   CLERK_SECRET_KEY=
   NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
   NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
   NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/drive
   NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/drive

   AWS_REGION=ap-south-1
   AWS_ACCESS_KEY_ID=
   AWS_SECRET_ACCESS_KEY=
   S3_BUCKET_NAME=
   MAX_UPLOAD_BYTES=104857600
   ```

4. Start the app:

   ```bash
   pnpm dev
   ```

## AWS setup

Create a private S3 bucket with SSE-S3, Block Public Access enabled, and this
development CORS configuration:

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000"],
    "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

The IAM user must have access to the bucket and `users/*` object prefix. Add
an incomplete multipart upload lifecycle rule to expire uploads after one day.

## Scripts

```bash
pnpm dev
pnpm lint
pnpm tsc
pnpm test
pnpm build
```

## Security model

- Clerk `auth()` provides the server-side user ID.
- All user keys are built through `lib/keys.ts`.
- Every mutation and API route checks authentication.
- Client paths are zod-validated and traversal/backslash/control characters are
  rejected.
- Presigned POST expiry is 300 seconds.
- Presigned GET expiry is 120 seconds.
- HTML, SVG, executable, and unknown binary uploads are denied or forced to
  attachment mode.
- `.env.local` is ignored and must never be committed.

## Manual QA checklist

- Sign out and visit `/drive`; confirm redirect to sign-in.
- Send an unauthenticated `/api/files` request; confirm `401`.
- Sign in as user A and upload a file.
- Confirm the object is under `users/<user-a-id>/`.
- Sign in as user B and confirm user A's objects are not listed or downloadable.
- Upload a file larger than `MAX_UPLOAD_BYTES`; confirm `413`.
- Try `../`, absolute, backslash, control-character, and encoded traversal paths;
  confirm they are rejected.
- Upload a DOCX, PDF, image, text, video, or audio file and verify preview.
- Upload a large file over 100 MB and verify multipart upload and completion.
- Cancel a large upload and verify its multipart upload is aborted.
- Rename, move, delete, and recursively delete a folder.
- Verify the bucket is private and CORS allows only approved origins.

## Limitations

- Storage metadata is derived directly from S3; there is no database.
- The in-memory API limiter resets when the server process restarts and should
  be replaced by Cloudflare or Redis in production.
- Cloudflare and production deployment require dashboard configuration.
- DOCX preview uses Mammoth and is best suited to simple Word documents.
