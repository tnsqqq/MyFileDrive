"use client";

import type { DriveFile, DriveFolder } from "@/hooks/useFiles";
import { Download, Ellipsis, FileText, Folder, Pencil, Trash2 } from "lucide-react";

type FileListProps = {
  folders: DriveFolder[];
  files: DriveFile[];
  onOpenFolder: (folder: string) => void;
  onPreview: (file: DriveFile) => void;
  onDownload: (file: DriveFile) => void;
  onRename: (file: DriveFile) => void;
  onMove: (file: DriveFile) => void;
  onDeleteFile: (file: DriveFile) => void;
  onDeleteFolder: (folder: string) => void;
  onRenameFolder: (folder: string) => void;
  onMoveFolder: (folder: string) => void;
};

function formatSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileList({
  folders,
  files,
  onOpenFolder,
  onPreview,
  onDownload,
  onRename,
  onMove,
  onDeleteFile,
  onDeleteFolder,
  onRenameFolder,
  onMoveFolder,
}: FileListProps) {
  if (folders.length === 0 && files.length === 0) {
    return (
      <div className="mt-6 rounded-[24px] bg-white p-12 text-center">
        <p className="font-semibold">This folder is empty</p>
        <p className="mt-2 text-sm text-[#868685]">Upload a file or create a new folder to get started.</p>
      </div>
    );
  }

  return (
    <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {folders.map((folder) => (
        <article key={folder} className="group rounded-[24px] bg-white p-5 transition hover:-translate-y-0.5">
          <button
            type="button"
            className="flex w-full items-start text-left"
            onClick={() => onOpenFolder(folder)}
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#e2f6d5]">
              <Folder size={22} />
            </span>
            <span className="ml-3 min-w-0 pt-1">
              <span className="block truncate font-semibold">{folder}</span>
              <span className="mt-1 block text-sm text-[#868685]">Folder</span>
            </span>
          </button>
          <div className="mt-5 flex justify-end gap-1">
            <button
              type="button"
              aria-label={`Rename folder ${folder}`}
              className="grid h-9 w-9 place-items-center rounded-full text-[#868685] hover:bg-[#e2f6d5] hover:text-[#0e0f0c]"
              onClick={() => onRenameFolder(folder)}
            >
              <Pencil size={16} />
            </button>
            <button
              type="button"
              aria-label={`Move folder ${folder}`}
              className="grid h-9 w-9 place-items-center rounded-full text-[#868685] hover:bg-[#e2f6d5] hover:text-[#0e0f0c]"
              onClick={() => onMoveFolder(folder)}
            >
              <Ellipsis size={18} />
            </button>
            <button
              type="button"
              aria-label={`Delete folder ${folder}`}
              className="grid h-9 w-9 place-items-center rounded-full text-[#868685] hover:bg-[#fff0ef] hover:text-[#a72027]"
              onClick={() => onDeleteFolder(folder)}
            >
              <Trash2 size={16} />
            </button>
          </div>
        </article>
      ))}
      {files.map((file) => (
        <article key={file.name} className="group rounded-[24px] bg-white p-5 transition hover:-translate-y-0.5">
          <button
            type="button"
            className="flex w-full items-start text-left"
            onClick={() => onPreview(file)}
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#f2f4ef]">
              <FileText size={22} />
            </span>
            <span className="ml-3 min-w-0 pt-1">
              <span className="block truncate font-semibold">{file.name}</span>
              <span className="mt-1 block text-sm text-[#868685]">
                {formatSize(file.size)}
                {file.lastModified
                  ? ` · ${new Date(file.lastModified).toLocaleDateString()}`
                  : ""}
              </span>
            </span>
          </button>
          <div className="mt-5 flex items-center justify-end gap-1">
            <button type="button" aria-label={`Rename ${file.name}`} className="grid h-9 w-9 place-items-center rounded-full text-[#868685] hover:bg-[#e2f6d5] hover:text-[#0e0f0c]" onClick={() => onRename(file)}>
              <Pencil size={16} />
            </button>
            <button type="button" aria-label={`Download ${file.name}`} className="grid h-9 w-9 place-items-center rounded-full text-[#868685] hover:bg-[#e2f6d5] hover:text-[#0e0f0c]" onClick={() => onDownload(file)}>
              <Download size={16} />
            </button>
            <button type="button" aria-label={`More actions for ${file.name}`} className="grid h-9 w-9 place-items-center rounded-full text-[#868685] hover:bg-[#e2f6d5] hover:text-[#0e0f0c]" onClick={() => onMove(file)}>
              <Ellipsis size={18} />
            </button>
            <button type="button" aria-label={`Delete ${file.name}`} className="grid h-9 w-9 place-items-center rounded-full text-[#868685] hover:bg-[#fff0ef] hover:text-[#a72027]" onClick={() => onDeleteFile(file)}>
              <Trash2 size={16} />
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
