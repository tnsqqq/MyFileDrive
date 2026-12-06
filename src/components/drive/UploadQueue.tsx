"use client";

import type { UploadItem } from "@/hooks/useUpload";
import { X } from "lucide-react";

type UploadQueueProps = {
  items: UploadItem[];
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
};

export function UploadQueue({
  items,
  onCancel,
  onRetry,
}: UploadQueueProps) {
  if (items.length === 0) return null;

  return (
    <aside className="fixed bottom-5 right-5 z-40 w-[340px] rounded-[24px] bg-[#0e0f0c] p-5 text-white shadow-2xl">
      <h2 className="text-lg font-bold">Uploads</h2>
      <div className="mt-3 space-y-3">
        {items.map((item) => (
          <div key={item.id}>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate">{item.file.name}</span>
              {item.status === "uploading" ? (
                <button type="button" aria-label={`Cancel ${item.file.name}`} onClick={() => onCancel(item.id)}>
                  <X size={18} />
                </button>
              ) : item.status === "error" ? (
                <button type="button" onClick={() => onRetry(item.id)}>
                  Retry
                </button>
              ) : (
                <span>{item.status}</span>
              )}
            </div>
            <div className="mt-1 h-2 rounded bg-zinc-200">
              <div
                className="h-2 rounded bg-black"
                style={{ width: `${item.progress}%` }}
              />
            </div>
            {item.error ? (
              <p className="mt-1 text-xs text-red-600">{item.error}</p>
            ) : null}
          </div>
        ))}
      </div>
    </aside>
  );
}
