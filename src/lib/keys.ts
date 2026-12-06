import "server-only";

const MAX_PATH_BYTES = 1024;
const MAX_SEGMENT_BYTES = 255;

function containsControlCharacters(value: string): boolean {
  return /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value);
}

function hasUnpairedSurrogate(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next < 0xdc00 || next > 0xdfff) return true;
      index += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

export function sanitizePath(path: string): string {
  if (typeof path !== "string") throw new Error("Invalid path");
  if (
    path.includes("\\") ||
    path.startsWith("/") ||
    path.includes("..") ||
    containsControlCharacters(path) ||
    hasUnpairedSurrogate(path) ||
    /%(?:2e|2f|5c)/iu.test(path)
  ) {
    throw new Error("Invalid path");
  }

  const normalized = path.normalize("NFC");
  if (normalized !== path) throw new Error("Invalid path");
  if (Buffer.byteLength(normalized, "utf8") > MAX_PATH_BYTES) {
    throw new Error("Path is too long");
  }

  const segments = normalized.split("/").filter(Boolean);
  if (segments.length === 0) return "";

  for (const segment of segments) {
    if (
      segment === "." ||
      segment === ".." ||
      segment.includes("\\") ||
      segment.includes("..") ||
      containsControlCharacters(segment) ||
      Buffer.byteLength(segment, "utf8") > MAX_SEGMENT_BYTES
    ) {
      throw new Error("Invalid path segment");
    }
  }
  return segments.join("/");
}

export function buildKey(userId: string, path: string): string {
  if (!userId || userId.includes("/") || containsControlCharacters(userId)) {
    throw new Error("Invalid user ID");
  }
  const cleanPath = sanitizePath(path);
  return cleanPath ? `users/${userId}/${cleanPath}` : `users/${userId}/`;
}

export function assertOwnedKey(userId: string, key: string): string {
  if (
    !userId ||
    key.includes("\\") ||
    containsControlCharacters(key) ||
    key.includes("..")
  ) {
    throw new Error("Invalid key");
  }
  const prefix = `users/${userId}/`;
  if (!key.startsWith(prefix)) {
    throw new Error("Key is outside the user's folder");
  }
  sanitizePath(key.slice(prefix.length));
  return key;
}
