import { CreateMultipartUploadCommand } from "@aws-sdk/client-s3";
import { NextRequest } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";

import { requireUser } from "@/lib/auth";
import { buildKey } from "@/lib/keys";
import { getBucketName, s3Client } from "@/lib/s3";

const schema = z.object({
  path: z.string().max(1024).optional().default(""),
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1).max(255),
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
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid multipart request" }, { status: 400 });
  }
  try {
    const relative = parsed.data.path
      ? `${parsed.data.path}/${randomUUID()}-${parsed.data.filename}`
      : `${randomUUID()}-${parsed.data.filename}`;
    const key = buildKey(userId, relative);
    const result = await s3Client.send(
      new CreateMultipartUploadCommand({
        Bucket: getBucketName(),
        Key: key,
        ContentType: parsed.data.contentType,
        ServerSideEncryption: "AES256",
      }),
    );
    return Response.json({
      key,
      path: relative,
      uploadId: result.UploadId,
    });
  } catch {
    return Response.json({ error: "Could not start multipart upload" }, { status: 500 });
  }
}
