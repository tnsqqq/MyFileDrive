import { auth } from "@clerk/nextjs/server";

import { DriveClient } from "@/components/drive/DriveClient";

export default async function DrivePage({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  await auth.protect();
  const { path } = await params;
  return <DriveClient path={path?.join("/") ?? ""} />;
}
