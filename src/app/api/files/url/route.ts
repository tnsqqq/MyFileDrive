import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { getBucketName, s3Client } from "@/lib/s3";
import { getDb } from "@/db";
import { files } from "@/db/schema";
import { and, eq, isNull, or } from "drizzle-orm";

const querySchema = z.object({
  path: z.string().min(1).max(1024),
  mode: z.enum(["preview", "download"]),
});

export async function GET(request: NextRequest) {
  let userId: string;
  try {
    userId = await requireUser();
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = querySchema.safeParse({
    path: request.nextUrl.searchParams.get("path") ?? "",
    mode: request.nextUrl.searchParams.get("mode") ?? "preview",
  });
  if (!parsed.success) {
    return Response.json({ error: "Invalid query parameters" }, { status: 400 });
  }

  try {
    const db = getDb();
    const name = parsed.data.path.split("/").pop();
    const rows = await db
      .select()
      .from(files)
      .where(
        and(
          eq(files.name, name ?? ""),
          or(eq(files.userId, userId), eq(files.isPublic, true)),
          isNull(files.deletedAt),
        ),
      )
      .limit(1);
    const metadata = rows[0];
    if (!metadata) {
      return Response.json({ error: "File not found" }, { status: 404 });
    }
    if (metadata.userId !== userId && !metadata.isPublic) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
    const key = metadata.s3Key;
    const head = await s3Client.send(
      new HeadObjectCommand({ Bucket: getBucketName(), Key: key }),
    );
    const contentType = head.ContentType ?? "application/octet-stream";
    const filename = parsed.data.path.split("/").pop() ?? "download";
    const safeFilename = filename.replace(/["\r\n]/g, "_");
    const allowedPreviewType =
      contentType.startsWith("image/") ||
      contentType.startsWith("video/") ||
      contentType.startsWith("audio/") ||
      contentType === "application/pdf" ||
      contentType.startsWith("text/") ||
      contentType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    const dangerous =
      parsed.data.mode === "preview" &&
      (contentType === "text/html" ||
        contentType === "image/svg+xml" ||
        !allowedPreviewType);
    const disposition = parsed.data.mode === "download" || dangerous
      ? "attachment"
      : "inline";

    const url = await getSignedUrl(
      s3Client,
      new GetObjectCommand({
        Bucket: getBucketName(),
        Key: key,
        ResponseContentDisposition:
          `${disposition}; filename="${safeFilename}"`,
        ResponseContentType: contentType,
      }),
      { expiresIn: 120 },
    );

    return Response.json({ url, contentType, filename });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "$metadata" in error &&
      typeof error.$metadata === "object" &&
      error.$metadata &&
      "httpStatusCode" in error.$metadata &&
      error.$metadata.httpStatusCode === 404
    ) {
      return Response.json({ error: "File not found" }, { status: 404 });
    }
    return Response.json({ error: "Could not create download URL" }, { status: 500 });
  }
}
