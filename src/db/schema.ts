import {
  boolean,
  foreignKey,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const folders = pgTable(
  "folders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    parentId: uuid("parent_id"),
    userId: text("user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.parentId],
      foreignColumns: [table.id],
      name: "folders_parent_id_folders_id_fk",
    }).onDelete("cascade"),
  ],
);

export const files = pgTable(
  "files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    s3Key: text("s3_key").notNull(),
    size: integer("size").notNull(),
    mimeType: text("mime_type").notNull(),
    folderId: uuid("folder_id"),
    userId: text("user_id").notNull(),
    isStarred: boolean("is_starred").default(false).notNull(),
    isPublic: boolean("is_public").default(false).notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("files_s3_key_unique").on(table.s3Key),
    foreignKey({
      columns: [table.folderId],
      foreignColumns: [folders.id],
      name: "files_folder_id_folders_id_fk",
    }).onDelete("cascade"),
  ],
);
