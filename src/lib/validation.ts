import { z } from "zod";

export const listFilesSchema = z.object({
  path: z.string().max(1024).optional().default(""),
  continuationToken: z.string().max(4096).optional(),
});
