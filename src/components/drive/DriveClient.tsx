"use client";

import { UserButton } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Cloud, FolderPlus, Search } from "lucide-react";

import { UploadDropzone } from "./UploadDropzone";
import { UploadQueue } from "./UploadQueue";
import { FileList } from "./FileList";
import { PreviewModal } from "./PreviewModal";
import { useUpload } from "@/hooks/useUpload";
import { useFiles, type DriveFile } from "@/hooks/useFiles";

export function DriveClient({ path }: { path: string }) {
  const router = useRouter();
  const { items, uploadFiles, cancel, retry } = useUpload(path);
  const { data, error, isLoading, mutate } = useFiles(path);
  const [preview, setPreview] = useState<DriveFile | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const refresh = () => void mutate();
    window.addEventListener("myfiledrive:refresh", refresh);
    return () => window.removeEventListener("myfiledrive:refresh", refresh);
  }, [mutate]);

  const download = async (file: DriveFile) => {
    try {
      const relativePath = path ? `${path}/${file.name}` : file.name;
      const params = new URLSearchParams({ path: relativePath, mode: "download" });
      const response = await fetch(`/api/files/url?${params}`);
      const payload = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !payload.url) throw new Error(payload.error);
      window.location.assign(payload.url);
    } catch (caught) {
      window.alert(caught instanceof Error ? caught.message : "Download failed");
    }
  };

  const openFolder = (folder: string) => {
    const nextPath = path ? `${path}/${folder}` : folder;
    router.push(`/drive/${nextPath}`);
  };

  const createFolder = async () => {
    const name = window.prompt("Folder name");
    if (!name) return;
    try {
      const relativePath = path ? `${path}/${name}` : name;
      const response = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: relativePath }),
      });
      if (!response.ok) throw new Error("Could not create folder");
      await mutate();
    } catch (caught) {
      window.alert(caught instanceof Error ? caught.message : "Could not create folder");
    }
  };

  const deletePath = async (relativePath: string) => {
    if (!window.confirm(`Delete "${relativePath}"?`)) return;
    const response = await fetch("/api/files", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: relativePath }),
    });
    if (!response.ok) {
      window.alert("Could not delete");
      return;
    }
    await mutate();
  };

  const movePath = async (source: string, destination: string) => {
    const response = await fetch("/api/files/move", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source, destination }),
    });
    if (!response.ok) {
      window.alert("Could not move or rename");
      return;
    }
    await mutate();
  };

  const renameFile = async (file: DriveFile) => {
    const nextName = window.prompt("New name", file.name);
    if (!nextName || nextName === file.name) return;
    const source = path ? `${path}/${file.name}` : file.name;
    const destination = path ? `${path}/${nextName}` : nextName;
    await movePath(source, destination);
  };

  const moveFile = async (file: DriveFile) => {
    const destinationFolder = window.prompt("Destination folder (leave blank for root)", path);
    if (destinationFolder === null) return;
    const source = path ? `${path}/${file.name}` : file.name;
    const destination = destinationFolder
      ? `${destinationFolder}/${file.name}`
      : file.name;
    await movePath(source, destination);
  };

  const renameFolder = async (folder: string) => {
    const nextName = window.prompt("New folder name", folder);
    if (!nextName || nextName === folder) return;
    const source = path ? `${path}/${folder}` : folder;
    const destination = path ? `${path}/${nextName}` : nextName;
    await movePath(source, destination);
  };

  const moveFolder = async (folder: string) => {
    const destinationFolder = window.prompt("Destination folder (leave blank for root)", path);
    if (destinationFolder === null) return;
    const source = path ? `${path}/${folder}` : folder;
    const destination = destinationFolder
      ? `${destinationFolder}/${folder}`
      : folder;
    await movePath(source, destination);
  };

  return (
    <main className="min-h-screen bg-[#e8ebe6] text-[#0e0f0c]">
      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/95 px-5 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between">
          <button type="button" className="flex items-center gap-3" onClick={() => router.push("/drive")}>
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[#9fe870]">
              <Cloud size={20} strokeWidth={2.5} />
            </span>
            <span className="text-lg font-extrabold">MyFileDrive</span>
          </button>
          <label className="hidden w-full max-w-md items-center gap-2 rounded-2xl bg-[#f2f4ef] px-4 py-2.5 md:flex">
            <Search size={18} className="text-[#868685]" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search this folder"
              className="w-full bg-transparent text-sm outline-none"
            />
          </label>
          <div className="flex items-center gap-2">
            <div className="[&_[class*='cl-avatarBox']]:h-11 [&_[class*='cl-avatarBox']]:w-11">
              <UserButton />
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1400px] gap-6 px-5 py-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="hidden rounded-[24px] bg-white p-4 lg:block">
          <button type="button" onClick={() => router.push("/drive")} className="flex w-full items-center gap-3 rounded-2xl bg-[#e2f6d5] px-4 py-3 text-sm font-semibold">
            <Cloud size={18} /> My files
          </button>
          <button type="button" className="mt-2 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-[#868685]" onClick={() => void createFolder()}>
            <FolderPlus size={18} /> New folder
          </button>
        </aside>

        <section className="min-w-0">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#868685]">
                {path ? "My files" : "Personal storage"}
              </p>
              <h1 className="mt-1 text-3xl font-black tracking-tight">
                {path ? path.split("/").pop() : "My files"}
              </h1>
            </div>
            <button type="button" className="flex items-center gap-2 rounded-3xl bg-[#9fe870] px-5 py-3 text-sm font-semibold lg:hidden" onClick={() => void createFolder()}>
              <FolderPlus size={18} /> Folder
            </button>
          </div>

          <div className="mt-6">
            <UploadDropzone onFiles={uploadFiles} />
          </div>
        {isLoading ? (
          <div className="mt-6 h-32 animate-pulse rounded-lg bg-[#f2f4ef]" />
        ) : error ? (
          <div className="mt-6 rounded-lg border border-red-200 p-4 text-red-600">
            {error.message}
          </div>
        ) : (
          <FileList
            folders={(data?.folders ?? []).filter((folder) =>
              folder.toLowerCase().includes(search.toLowerCase()),
            )}
            files={(data?.files ?? []).filter((file) =>
              file.name.toLowerCase().includes(search.toLowerCase()),
            )}
            onOpenFolder={openFolder}
            onPreview={(file) => setPreview(file)}
            onDownload={(file) => void download(file)}
            onRename={(file) => void renameFile(file)}
            onMove={(file) => void moveFile(file)}
            onDeleteFile={(file) =>
              void deletePath(path ? `${path}/${file.name}` : file.name)
            }
            onDeleteFolder={(folder) =>
              void deletePath(path ? `${path}/${folder}` : folder)
            }
            onRenameFolder={(folder) => void renameFolder(folder)}
            onMoveFolder={(folder) => void moveFolder(folder)}
          />
        )}
        <UploadQueue items={items} onCancel={cancel} onRetry={retry} />
        {preview ? (
          <PreviewModal
            key={`${path}/${preview.name}`}
            path={path ? `${path}/${preview.name}` : preview.name}
            name={preview.name}
            onClose={() => setPreview(null)}
            onDownload={() => void download(preview)}
          />
        ) : null}
        </section>
      </div>
    </main>
  );
}
