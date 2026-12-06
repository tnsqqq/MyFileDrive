export const DEFAULT_MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

export const DENIED_MIME_TYPES = new Set([
  "text/html",
  "image/svg+xml",
  "application/x-msdownload",
  "application/x-dosexec",
]);

export function isAllowedUploadType(contentType: string): boolean {
  if (!contentType) return false;
  const normalized = contentType.toLowerCase().split(";")[0].trim();
  return !DENIED_MIME_TYPES.has(normalized);
}

export function getMaxUploadBytes(): number {
  const value = Number(process.env.MAX_UPLOAD_BYTES);
  return Number.isFinite(value) && value > 0
    ? value
    : DEFAULT_MAX_UPLOAD_BYTES;
}

