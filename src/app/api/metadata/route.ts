import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth";
import { getDb } from "@/db";
import { files, folders } from "@/db/schema";

export async function GET(request: NextRequest) {
  let userId: string;
  try {
    userId = await requireUser();
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = getDb();
    const search = request.nextUrl.searchParams.get("search")?.trim();
    const view = request.nextUrl.searchParams.get("view") ?? "files";
    const sort = request.nextUrl.searchParams.get("sort") ?? "date";
    const folderParam = request.nextUrl.searchParams.get("folder");
    let folderId: string | null = null;
    if (folderParam && folderParam !== "root") {
      const segments = folderParam.split("/").filter(Boolean);
      for (const segment of segments) {
        const matches = await db
          .select()
          .from(folders)
          .where(
            and(
              eq(folders.userId, userId),
              eq(folders.name, segment),
              folderId ? eq(folders.parentId, folderId) : isNull(folders.parentId),
            ),
          )
          .limit(1);
        if (!matches[0]) {
          folderId = null;
          break;
        }
        folderId = matches[0].id;
      }
    }

    const folderRows = await db
      .select()
      .from(folders)
      .where(
        and(
          eq(folders.userId, userId),
          folderId
            ? eq(folders.parentId, folderId)
            : isNull(folders.parentId),
        ),
      )
      .orderBy(asc(folders.name));

    let fileRows = await db
      .select()
      .from(files)
      .where(
        and(
          eq(files.userId, userId),
          view === "trash"
            ? sql`${files.deletedAt} IS NOT NULL`
            : isNull(files.deletedAt),
          view === "starred"
            ? eq(files.isStarred, true)
            : folderId
              ? eq(files.folderId, folderId)
              : isNull(files.folderId),
        ),
      );

    if (search) {
      const needle = search.toLowerCase();
      fileRows = fileRows.filter((file) =>
        file.name.toLowerCase().includes(needle),
      );
    }
    if (sort === "name") {
      fileRows.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === "size") {
      fileRows.sort((a, b) => b.size - a.size);
    } else {
      fileRows.sort(
        (a, b) =>
          b.createdAt.getTime() - a.createdAt.getTime(),
      );
    }
    const usage = await db
      .select({ total: sql<number>`coalesce(sum(${files.size}), 0)` })
      .from(files)
      .where(and(eq(files.userId, userId), isNull(files.deletedAt)));

    return Response.json({
      folders: folderRows,
      files: fileRows,
      storageUsed: Number(usage[0]?.total ?? 0),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not load metadata";
    return Response.json(
      { error: message === "DATABASE_URL is not configured" ? "Database is not configured" : message },
      { status: 500 },
    );
  }
}
