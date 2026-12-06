import { NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { getDb } from "@/db";
import { folders } from "@/db/schema";

const folderSchema = z.object({
  path: z.string().min(1).max(1024),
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
  const parsed = folderSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid folder path" }, { status: 400 });
  }

  try {
    const db = getDb();
    const segments = parsed.data.path.split("/").filter(Boolean);
    const name = segments.pop();
    if (!name) {
      return Response.json({ error: "Invalid folder path" }, { status: 400 });
    }
    let parentId: string | null = null;
    for (const segment of segments) {
      const parentRows = await db
        .select()
        .from(folders)
        .where(
          and(
            eq(folders.userId, userId),
            eq(folders.name, segment),
            parentId ? eq(folders.parentId, parentId) : isNull(folders.parentId),
          ),
        )
        .limit(1);
      if (!parentRows[0]) {
        const created: Array<{ id: string }> = await db
          .insert(folders)
          .values({ name: segment, parentId, userId })
          .returning();
        parentId = created[0].id;
      } else {
        parentId = parentRows[0].id;
      }
    }
    const inserted = await db
      .insert(folders)
      .values({ name, parentId, userId })
      .returning();
    return Response.json(inserted[0], { status: 201 });
  } catch {
    return Response.json({ error: "Could not create folder" }, { status: 500 });
  }
}
