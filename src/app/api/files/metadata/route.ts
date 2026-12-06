import { and, eq, isNull, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { getDb } from "@/db";
import { files } from "@/db/schema";
import { getMaxUploadBytes } from "@/lib/limits";

const schema = z.object({
  name: z.string().min(1).max(255),
  s3Key: z.string().min(1).max(1024),
  size: z.number().int().positive(),
  mimeType: z.string().min(1).max(255),
  folderId: z.string().uuid().nullable().optional(),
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
    return Response.json({ error: "Invalid file metadata" }, { status: 400 });
  }
  if (parsed.data.size > getMaxUploadBytes()) {
    return Response.json({ error: "File is too large" }, { status: 413 });
  }

  try {
    const db = getDb();
    if (!parsed.data.s3Key.startsWith(`users/${userId}/`)) {
      return Response.json({ error: "Invalid object key" }, { status: 403 });
    }
    const usage = await db
      .select({ total: sql<number>`coalesce(sum(${files.size}), 0)` })
      .from(files)
      .where(and(eq(files.userId, userId), isNull(files.deletedAt)));
    const currentUsage = Number(usage[0]?.total ?? 0);
    if (currentUsage + parsed.data.size > getMaxUploadBytes()) {
      return Response.json({ error: "Storage limit exceeded" }, { status: 413 });
    }

    const inserted = await db
      .insert(files)
      .values({
        name: parsed.data.name,
        s3Key: parsed.data.s3Key,
        size: parsed.data.size,
        mimeType: parsed.data.mimeType,
        folderId: parsed.data.folderId ?? null,
        userId,
      })
      .returning();

    return Response.json(inserted[0], { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Could not save metadata" },
      { status: 500 },
    );
  }
}
