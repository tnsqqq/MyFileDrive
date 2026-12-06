"use client";

import { useRef } from "react";
import { Upload } from "lucide-react";

type UploadDropzoneProps = {
  onFiles: (files: FileList) => void;
};

export function UploadDropzone({ onFiles }: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className="relative flex items-center justify-between gap-4 rounded-[24px] border border-[#163300]/15 bg-white px-5 py-4"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        if (event.dataTransfer.files.length) onFiles(event.dataTransfer.files);
      }}
    >
      <input
        ref={inputRef}
        className="hidden"
        type="file"
        multiple
        onChange={(event) => {
          if (event.target.files) onFiles(event.target.files);
        }}
      />
      <div>
        <p className="font-semibold">Drop files here</p>
        <p className="mt-1 text-sm text-[#868685]">or choose files from your device</p>
      </div>
      <button
        type="button"
        className="flex shrink-0 items-center gap-2 rounded-3xl bg-[#9fe870] px-5 py-3 font-semibold text-[#0e0f0c] transition hover:bg-[#cdffad]"
        onClick={() => inputRef.current?.click()}
      >
        <Upload size={18} />
        Upload
      </button>
    </div>
  );
}
