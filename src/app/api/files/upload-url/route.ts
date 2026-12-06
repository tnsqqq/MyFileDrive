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

    const relativePath = folderPath
      ? `${folderPath}/${randomUUID()}-${filename}`
      : `${randomUUID()}-${filename}`;
    const key = buildKey(userId, relativePath);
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
