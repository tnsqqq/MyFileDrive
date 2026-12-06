"use client";

import { useCallback, useRef, useState } from "react";

export type UploadItem = {
  id: string;
  file: File;
  progress: number;
  status: "queued" | "uploading" | "success" | "error" | "cancelled";
  error?: string;
};

export function useUpload(path = "") {
  const [items, setItems] = useState<UploadItem[]>([]);
  const requests = useRef(new Map<string, XMLHttpRequest>());
  const multipartSessions = useRef(
    new Map<string, { path: string; uploadId: string }>(),
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<UploadItem>) => {
      setItems((current) =>
        current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      );
    },
    [],
  );

  const uploadMultipart = useCallback(
    async (id: string, file: File) => {
      const startResponse = await fetch("/api/files/multipart/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path,
          filename: file.name,
          contentType: file.type || "application/octet-stream",
        }),
      });
      const start = (await startResponse.json()) as {
        path?: string;
        key?: string;
        uploadId?: string;
        error?: string;
      };
      if (!startResponse.ok || !start.uploadId || !start.path) {
        throw new Error(start.error || "Could not start multipart upload");
      }
      multipartSessions.current.set(id, {
        path: start.path,
        uploadId: start.uploadId,
      });

      const partSize = 10 * 1024 * 1024;
      const partCount = Math.ceil(file.size / partSize);
      const partNumbers = Array.from({ length: partCount }, (_, index) => index + 1);
      const urlsResponse = await fetch("/api/files/multipart/part-urls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: start.path,
          uploadId: start.uploadId,
          partNumbers,
        }),
      });
      const urlsPayload = (await urlsResponse.json()) as {
        urls?: Array<{ partNumber: number; url: string }>;
        error?: string;
      };
      if (!urlsResponse.ok || !urlsPayload.urls) {
        throw new Error(urlsPayload.error || "Could not create multipart URLs");
      }

      const completed: Array<{ ETag: string; PartNumber: number }> = [];
      let nextPart = 0;
      const uploadOne = async () => {
        while (nextPart < urlsPayload.urls!.length) {
          const index = nextPart++;
          const presigned = urlsPayload.urls![index];
          const blob = file.slice(
            (presigned.partNumber - 1) * partSize,
            presigned.partNumber * partSize,
          );
          const etag = await new Promise<string>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            requests.current.set(`${id}:${presigned.partNumber}`, xhr);
            xhr.open("PUT", presigned.url);
            xhr.upload.onprogress = (event) => {
              if (event.lengthComputable) {
                const uploaded =
                  (presigned.partNumber - 1) * partSize + event.loaded;
                updateItem(id, {
                  progress: Math.min(
                    100,
                    Math.round((uploaded / file.size) * 100),
                  ),
                });
              }
            };
            xhr.onload = () => {
              requests.current.delete(`${id}:${presigned.partNumber}`);
              if (xhr.status >= 200 && xhr.status < 300) {
                resolve(xhr.getResponseHeader("ETag")?.trim() ?? "");
              } else {
                reject(new Error(`Part ${presigned.partNumber} failed (${xhr.status})`));
              }
            };
            xhr.onerror = () =>
              reject(new Error(`Part ${presigned.partNumber} network error`));
            xhr.send(blob);
          });
          if (!etag) throw new Error(`Part ${presigned.partNumber} has no ETag`);
          completed.push({ ETag: etag, PartNumber: presigned.partNumber });
        }
      };

      await Promise.all([uploadOne(), uploadOne(), uploadOne()]);
      completed.sort((a, b) => a.PartNumber - b.PartNumber);
      const completeResponse = await fetch("/api/files/multipart/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: start.path,
          uploadId: start.uploadId,
          parts: completed,
        }),
      });
      if (!completeResponse.ok) {
        throw new Error("Could not complete multipart upload");
      }
      await fetch("/api/files/metadata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          s3Key: start.key,
          size: file.size,
          mimeType: file.type || "application/octet-stream",
          folderId: null,
        }),
      });
      multipartSessions.current.delete(id);
    },
    [path, updateItem],
  );

  const upload = useCallback(
    async (file: File) => {
      const id = `${file.name}-${file.size}-${crypto.randomUUID()}`;
      setItems((current) => [
        ...current,
        { id, file, progress: 0, status: "queued" },
      ]);

      updateItem(id, { status: "uploading" });
      try {
        if (file.size > 100 * 1024 * 1024) {
          await uploadMultipart(id, file);
          updateItem(id, { progress: 100, status: "success" });
          window.dispatchEvent(new CustomEvent("myfiledrive:refresh"));
          return;
        }
        const response = await fetch("/api/files/upload-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            path,
            filename: file.name,
            contentType: file.type || "application/octet-stream",
            size: file.size,
          }),
        });
        const payload = (await response.json()) as {
          url?: string;
          fields?: Record<string, string>;
          key?: string;
          error?: string;
          name?: string;
          code?: string;
          message?: string;
        };
        if (!response.ok || !payload.url || !payload.fields) {
          const detail = [payload.error, payload.name, payload.code, payload.message]
            .filter((value): value is string => Boolean(value))
            .join(" — ");
          throw new Error(detail || "Upload could not be started");
        }

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          requests.current.set(id, xhr);
          xhr.open("POST", payload.url as string);
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              updateItem(id, {
                progress: Math.round((event.loaded / event.total) * 100),
              });
            }
          };
          xhr.onload = () => {
            requests.current.delete(id);
            if (xhr.status >= 200 && xhr.status < 300) resolve();
            else {
              const detail = xhr.responseText
                .replace(/<[^>]+>/g, " ")
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 240);
              reject(
                new Error(
                  detail
                    ? `Upload failed (${xhr.status}): ${detail}`
                    : `Upload failed (${xhr.status})`,
                ),
              );
            }
          };
          xhr.onerror = () => {
            requests.current.delete(id);
            reject(
              new Error(
                "Network error during upload. Confirm the S3 bucket CORS allows this app origin.",
              ),
            );
          };

          const form = new FormData();
          Object.entries(payload.fields as Record<string, string>).forEach(
            ([name, value]) => form.append(name, value),
          );
          form.append("file", file);
          xhr.send(form);
        });

        if (payload.key) {
          await fetch("/api/files/metadata", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: file.name,
              s3Key: payload.key,
              size: file.size,
              mimeType: file.type || "application/octet-stream",
              folderId: null,
            }),
          });
        }

        updateItem(id, { progress: 100, status: "success" });
        window.dispatchEvent(new CustomEvent("myfiledrive:refresh"));
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Upload failed";
        updateItem(id, { status: "error", error: message });
      }
    },
    [path, updateItem, uploadMultipart],
  );

  const uploadFiles = useCallback(
    (files: FileList | File[]) => {
      void Promise.all(Array.from(files).map((file) => upload(file)));
    },
    [upload],
  );

  const cancel = useCallback((id: string) => {
    const xhr = requests.current.get(id);
    xhr?.abort();
    requests.current.delete(id);
    for (const [requestId, request] of requests.current) {
      if (requestId.startsWith(`${id}:`)) {
        request.abort();
        requests.current.delete(requestId);
      }
    }
    const session = multipartSessions.current.get(id);
    if (session) {
      void fetch("/api/files/multipart/abort", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(session),
      });
      multipartSessions.current.delete(id);
    }
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, status: "cancelled", error: "Cancelled" }
          : item,
      ),
    );
  }, []);

  const retry = useCallback(
    (id: string) => {
      const item = items.find((entry) => entry.id === id);
      if (item) void upload(item.file);
      setItems((current) => current.filter((entry) => entry.id !== id));
    },
    [items, upload],
  );

  return { items, uploadFiles, cancel, retry };
}
