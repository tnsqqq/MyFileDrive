import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { NextRequest } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";

import { requireUser } from "@/lib/auth";
import { buildKey, sanitizePath } from "@/lib/keys";
import { getMaxUploadBytes, isAllowedUploadType } from "@/lib/limits";
import { getBucketName, s3Client } from "@/lib/s3";

const uploadSchema = z.object({
  path: z.string().max(1024).optional().default(""),
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1).max(255).regex(/^[\w!#$&^.+-]+\/[\w!#$&^.+-]+$/),
  size: z.number().int().positive(),
});

function suffixedFilename(filename: string, attempt: number): string {
  if (attempt === 0) return filename;
  const dot = filename.lastIndexOf(".");
  if (dot <= 0) return `${filename} (${attempt})`;
  return `${filename.slice(0, dot)} (${attempt})${filename.slice(dot)}`;
}

export async function POST(request: NextRequest) {
  let userId: string;
  try {
    userId = await requireUser();
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = uploadSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid upload request" }, { status: 400 });
  }

  if (parsed.data.size > getMaxUploadBytes()) {
    return Response.json({ error: "File is too large" }, { status: 413 });
  }
  if (!isAllowedUploadType(parsed.data.contentType)) {
    return Response.json({ error: "File type is not allowed" }, { status: 415 });
  }

  try {
    const folderPath = sanitizePath(parsed.data.path);
    const filename = sanitizePath(parsed.data.filename);

    let candidate = filename;
    for (let attempt = 0; attempt < 1000; attempt += 1) {
      candidate = suffixedFilename(filename, attempt);
      const relativePath = folderPath
        ? `${folderPath}/${randomUUID()}-${candidate}`
        : `${randomUUID()}-${candidate}`;
      const key = buildKey(userId, relativePath);

      try {
        await s3Client.send(
          new HeadObjectCommand({ Bucket: getBucketName(), Key: key }),
        );
      } catch (error) {
        const statusCode =
          error &&
          typeof error === "object" &&
          "$metadata" in error &&
          typeof error.$metadata === "object" &&
          error.$metadata &&
          "httpStatusCode" in error.$metadata
            ? error.$metadata.httpStatusCode
            : undefined;
        const isNotFound =
          statusCode === 404 ||
          (error &&
            typeof error === "object" &&
            "name" in error &&
            (error.name === "NotFound" || error.name === "NoSuchKey"));

        if (isNotFound) {
          const post = await createPresignedPost(s3Client, {
            Bucket: getBucketName(),
            Key: key,
            Expires: 300,
            Conditions: [
              ["content-length-range", 1, getMaxUploadBytes()],
              { key },
              ["starts-with", "$Content-Type", parsed.data.contentType],
            ],
            Fields: { "Content-Type": parsed.data.contentType },
          });
          return Response.json({ ...post, key });
        }
        throw error;
      }
    }

    return Response.json({ error: "Could not choose a filename" }, { status: 409 });
  } catch (error) {
    if (error instanceof Error && error.message === "Invalid path") {
      return Response.json({ error: "Invalid path" }, { status: 400 });
    }
    const awsError =
      error && typeof error === "object"
        ? {
            name:
              "name" in error && typeof error.name === "string"
                ? error.name
                : "Unknown",
            code:
              "Code" in error && typeof error.Code === "string"
                ? error.Code
                : "$metadata" in error &&
                    typeof error.$metadata === "object" &&
                    error.$metadata &&
                    "httpStatusCode" in error.$metadata
                  ? `HTTP_${error.$metadata.httpStatusCode}`
                  : undefined,
            message:
              "message" in error && typeof error.message === "string"
                ? error.message
                : undefined,
          }
        : { name: "Unknown" };
    return Response.json({
      error: "Could not create upload URL",
      ...awsError,
    }, { status: 500 });
  }
}
