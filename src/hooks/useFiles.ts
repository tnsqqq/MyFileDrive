"use client";

import useSWR from "swr";

export type DriveFile = {
  id?: string;
  name: string;
  size: number;
  lastModified: string | null;
  contentType: string;
  s3Key?: string;
};

export type DriveFolder = string;

type Listing = {
  folders: DriveFolder[];
  files: DriveFile[];
  nextContinuationToken: string | null;
};

const fetcher = async (url: string): Promise<Listing> => {
  const response = await fetch(url.replace("/api/files", "/api/metadata"));
  const payload = (await response.json()) as {
    folders?: Array<{ id: string; name: string }>;
    files?: Array<{
      id: string;
      name: string;
      s3Key: string;
      size: number;
      mimeType: string;
      createdAt: string;
    }>;
    error?: string;
  };
  if (!response.ok) throw new Error(payload.error || "Could not load files");
  return {
    folders: (payload.folders ?? []).map((folder) => folder.name),
    files: (payload.files ?? []).map((file) => ({
      id: file.id,
      name: file.name,
      size: Number(file.size),
      lastModified: file.createdAt,
      contentType: file.mimeType,
      s3Key: file.s3Key,
    })),
    nextContinuationToken: null,
  };
};

export function useFiles(path: string) {
  const query = new URLSearchParams({ folder: path || "root" });
  return useSWR<Listing>(
    `/api/files?${query.toString()}`,
    fetcher,
    { refreshInterval: 0, revalidateOnFocus: true },
  );
}
