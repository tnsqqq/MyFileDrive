import { UploadPartCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { buildKey } from "@/lib/keys";
import { getBucketName, s3Client } from "@/lib/s3";

const schema = z.object({
  path: z.string().min(1).max(1024),
  uploadId: z.string().min(1).max(1024),
  partNumbers: z.array(z.number().int().min(1).max(10000)).min(1).max(100),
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
    return Response.json({ error: "Invalid part request" }, { status: 400 });
  }
  try {
    const key = buildKey(userId, parsed.data.path);
    const urls = await Promise.all(
      parsed.data.partNumbers.map(async (partNumber) => ({
        partNumber,
        url: await getSignedUrl(
          s3Client,
          new UploadPartCommand({
            Bucket: getBucketName(),
            Key: key,
            UploadId: parsed.data.uploadId,
            PartNumber: partNumber,
          }),
          { expiresIn: 300 },
        ),
      })),
    );
    return Response.json({ urls });
  } catch {
    return Response.json({ error: "Could not create part URLs" }, { status: 500 });
  }
}
