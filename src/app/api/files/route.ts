import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth";
import { buildKey } from "@/lib/keys";
import { getBucketName, s3Client } from "@/lib/s3";
import { listFilesSchema } from "@/lib/validation";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { files as fileRows, folders } from "@/db/schema";

const deleteSchema = z.object({
  path: z.string().min(1).max(1024),
});

function contentTypeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (/\.(png|jpe?g|gif|webp|avif)$/.test(lower)) return "image/*";
  if (/\.(mp4|webm|mov)$/.test(lower)) return "video/*";
  if (/\.(mp3|wav|ogg|m4a)$/.test(lower)) return "audio/*";
  if (/\.(txt|md|js|ts|tsx|jsx|json|css|html|svg|csv|xml|yaml|yml)$/.test(lower)) {
    return "text/*";
  }
  return "application/octet-stream";
}

export async function GET(request: NextRequest) {
  let userId: string;
  try {
    userId = await requireUser();
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = listFilesSchema.safeParse({
    path: request.nextUrl.searchParams.get("path") ?? "",
    continuationToken:
      request.nextUrl.searchParams.get("continuationToken") ?? undefined,
  });
  if (!parsed.success) {
    return Response.json({ error: "Invalid query parameters" }, { status: 400 });
  }

  try {
    const basePrefix = buildKey(userId, parsed.data.path);
    const prefix = basePrefix.endsWith("/") ? basePrefix : `${basePrefix}/`;
    const result = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: getBucketName(),
        Prefix: prefix,
        Delimiter: "/",
        ContinuationToken: parsed.data.continuationToken,
      }),
    );

    const folders = (result.CommonPrefixes ?? [])
      .flatMap((item) => (item.Prefix ? [item.Prefix] : []))
      .map((folderPrefix) =>
        folderPrefix.slice(prefix.length).replace(/\/$/, ""),
      )
      .filter(Boolean);

    const files = (result.Contents ?? [])
      .filter(
        (item) =>
          item.Key &&
          item.Key !== prefix &&
          !item.Key.endsWith("/.keep"),
      )
      .flatMap((item) => {
        if (!item.Key) return [];
        return [
          {
            name: item.Key.slice(prefix.length),
            size: item.Size ?? 0,
            lastModified: item.LastModified?.toISOString() ?? null,
            contentType: contentTypeFromName(item.Key),
          },
        ];
      });

    return Response.json({
      folders,
      files,
      nextContinuationToken: result.NextContinuationToken ?? null,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to list files";
    return Response.json(
      { error: message },
      { status: error instanceof Error && message === "Invalid path" ? 400 : 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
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
  const parsed = deleteSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid file path" }, { status: 400 });
  }

  try {
    const db = getDb();
    const name = parsed.data.path.split("/").pop();
    if (!name) {
      return Response.json({ error: "Invalid file path" }, { status: 400 });
    }
    const fileMatch = await db
      .select()
      .from(fileRows)
      .where(
        and(
          eq(fileRows.userId, userId),
          eq(fileRows.name, name),
          isNull(fileRows.deletedAt),
        ),
      )
      .limit(1);
    if (fileMatch[0]) {
      await db
        .update(fileRows)
        .set({ deletedAt: new Date() })
        .where(and(eq(fileRows.id, fileMatch[0].id), eq(fileRows.userId, userId)));
      return Response.json({ deleted: true, mode: "trash" });
    }

    const folderMatch = await db
      .select()
      .from(folders)
      .where(and(eq(folders.userId, userId), eq(folders.name, name)))
      .limit(1);
    if (folderMatch[0]) {
      await db
        .delete(folders)
        .where(and(eq(folders.id, folderMatch[0].id), eq(folders.userId, userId)));
      return Response.json({ deleted: true, mode: "folder" });
    }
    return Response.json({ error: "Path not found" }, { status: 404 });
  } catch {
    return Response.json({ error: "Could not delete path" }, { status: 500 });
  }
}
