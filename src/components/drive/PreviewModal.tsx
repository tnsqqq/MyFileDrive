"use client";

import * as mammoth from "mammoth";
import { useEffect, useRef, useState } from "react";

type PreviewModalProps = {
  path: string;
  name: string;
  onClose: () => void;
  onDownload: () => void;
};

export function PreviewModal({
  path,
  name,
  onClose,
  onDownload,
}: PreviewModalProps) {
  const lower = name.toLowerCase();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState("");
  const [contentType, setContentType] = useState("");
  const [text, setText] = useState("");
  const [docxHtml, setDocxHtml] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      previous?.focus();
    };
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const params = new URLSearchParams({ path, mode: "preview" });
        const response = await fetch(`/api/files/url?${params}`);
        const payload = (await response.json()) as {
          url?: string;
          contentType?: string;
          error?: string;
        };
        if (!response.ok || !payload.url) {
          throw new Error(payload.error || "Preview unavailable");
        }
        if (cancelled) return;
        setUrl(payload.url);
        setContentType(payload.contentType ?? "");

        const isDocx =
          (payload.contentType ?? "").includes("wordprocessingml") ||
          lower.endsWith(".docx");
        if (isDocx) {
          const docxResponse = await fetch(payload.url);
          if (!docxResponse.ok) throw new Error("Could not load DOCX preview");
          const result = await mammoth.convertToHtml(
            { arrayBuffer: await docxResponse.arrayBuffer() },
            { convertImage: mammoth.images.dataUri },
          );
          if (!cancelled) setDocxHtml(result.value);
        } else if (/^(text\/|application\/(?:json|javascript|xml))/u.test(payload.contentType ?? "")) {
          const textResponse = await fetch(payload.url);
          if (!textResponse.ok) throw new Error("Could not load text preview");
          setText(await textResponse.text());
        }
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "Preview unavailable");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lower, path]);

  const canTextPreview =
    /^(text\/|application\/(?:json|javascript|xml))/u.test(contentType) ||
    /\.(txt|md|js|ts|tsx|jsx|json|css|csv|xml|yaml|yml)$/u.test(lower);
  const isImage = contentType.startsWith("image/");
  const isPdf = contentType === "application/pdf" || lower.endsWith(".pdf");
  const isVideo = contentType.startsWith("video/");
  const isAudio = contentType.startsWith("audio/");
  const isDocx =
    contentType.includes("wordprocessingml") ||
    lower.endsWith(".docx");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Preview ${name}`}
        tabIndex={-1}
        className="flex max-h-[85vh] w-full max-w-5xl flex-col rounded-[24px] bg-white p-4 text-[#0e0f0c] shadow-xl"
      >
        <div className="flex items-center justify-between border-b pb-3">
          <h2 className="truncate font-semibold">{name}</h2>
          <button type="button" aria-label="Close preview" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="mt-4 min-h-64 flex-1 overflow-auto">
          {error ? (
            <div className="rounded border p-6 text-center">
              <p>{error}</p>
            </div>
          ) : !url ? (
            <p className="text-center text-[#868685]">Loading preview...</p>
          ) : isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt={name}
              className="mx-auto max-h-[70vh] max-w-full object-contain"
            />
          ) : isPdf ? (
            <iframe
              src={url}
              title={`Preview ${name}`}
              className="h-[70vh] w-full"
            />
          ) : isVideo ? (
            <video src={url} controls className="mx-auto max-h-[70vh] max-w-full" />
          ) : isAudio ? (
            <audio src={url} controls className="w-full" />
          ) : isDocx ? (
            docxHtml ? (
              <article
                className="mx-auto max-w-3xl rounded bg-white p-8 text-sm leading-7 text-black [&_table]:border-collapse [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:p-2"
                dangerouslySetInnerHTML={{ __html: docxHtml }}
              />
            ) : (
              <p className="text-center text-[#868685]">Loading DOCX preview...</p>
            )
          ) : canTextPreview ? (
            <pre className="whitespace-pre-wrap rounded bg-[#f2f4ef] p-4 text-sm">
              {text}
            </pre>
          ) : (
            <div className="rounded border p-6 text-center">
              <p>This file type cannot be previewed in the browser.</p>
              <button
                type="button"
                className="mt-4 rounded-md bg-black px-4 py-2 text-white"
                onClick={onDownload}
              >
                Download file
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
