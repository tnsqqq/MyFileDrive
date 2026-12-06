import { NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { getDb } from "@/db";
import { files, folders } from "@/db/schema";

const moveSchema = z.object({
  source: z.string().min(1).max(1024),
  destination: z.string().min(1).max(1024),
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
  const parsed = moveSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid move paths" }, { status: 400 });
  }

  try {
    const db = getDb();
    const sourceSegments = parsed.data.source.split("/").filter(Boolean);
    const destinationSegments = parsed.data.destination.split("/").filter(Boolean);
    const sourceName = sourceSegments.pop();
    const destinationName = destinationSegments.pop();

    if (!sourceName || !destinationName) {
      return Response.json({ error: "Invalid move paths" }, { status: 400 });
    }

    const sourceFile = await db
      .select()
      .from(files)
      .where(and(eq(files.userId, userId), eq(files.name, sourceName)))
      .limit(1);
    if (sourceFile[0]) {
      await db
        .update(files)
        .set({ name: destinationName })
        .where(and(eq(files.id, sourceFile[0].id), eq(files.userId, userId)));
      return Response.json({ moved: true });
    }

    const sourceFolder = await db
      .select()
      .from(folders)
      .where(and(eq(folders.userId, userId), eq(folders.name, sourceName)))
      .limit(1);
    if (!sourceFolder[0]) {
      return Response.json({ error: "Source not found" }, { status: 404 });
    }

    let destinationParentId: string | null = null;
    for (const segment of destinationSegments) {
      const matches = await db
        .select()
        .from(folders)
        .where(
          and(
            eq(folders.userId, userId),
            eq(folders.name, segment),
            destinationParentId
              ? eq(folders.parentId, destinationParentId)
              : isNull(folders.parentId),
          ),
        )
        .limit(1);
      if (!matches[0]) {
        const created: Array<{ id: string }> = await db
          .insert(folders)
          .values({ name: segment, parentId: destinationParentId, userId })
          .returning();
        destinationParentId = created[0].id;
      } else {
        destinationParentId = matches[0].id;
      }
    }
    await db
      .update(folders)
      .set({ name: destinationName, parentId: destinationParentId })
      .where(and(eq(folders.id, sourceFolder[0].id), eq(folders.userId, userId)));
    return Response.json({ moved: true });
  } catch {
    return Response.json({ error: "Could not move path" }, { status: 500 });
  }
}
