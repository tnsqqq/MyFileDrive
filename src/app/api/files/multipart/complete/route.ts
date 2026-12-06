import { CompleteMultipartUploadCommand } from "@aws-sdk/client-s3";
import { NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { buildKey } from "@/lib/keys";
import { getBucketName, s3Client } from "@/lib/s3";

const schema = z.object({
  path: z.string().min(1).max(1024),
  uploadId: z.string().min(1).max(1024),
  parts: z.array(z.object({
    ETag: z.string().min(1),
    PartNumber: z.number().int().min(1).max(10000),
  })).min(1),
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
    return Response.json({ error: "Invalid complete request" }, { status: 400 });
  }
  try {
    const key = buildKey(userId, parsed.data.path);
    await s3Client.send(
      new CompleteMultipartUploadCommand({
        Bucket: getBucketName(),
        Key: key,
        UploadId: parsed.data.uploadId,
        MultipartUpload: { Parts: parsed.data.parts },
      }),
    );
    return Response.json({ completed: true, key });
  } catch {
    return Response.json({ error: "Could not complete multipart upload" }, { status: 500 });
  }
}
