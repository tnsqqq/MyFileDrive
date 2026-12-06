import "server-only";

import { auth } from "@clerk/nextjs/server";

export async function requireUser(): Promise<string> {
  const { isAuthenticated, userId } = await auth();

  if (!isAuthenticated || !userId) {
    throw Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  return userId;
}
