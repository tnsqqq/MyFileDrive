import { describe, expect, it } from "vitest";

import { assertOwnedKey, buildKey, sanitizePath } from "./keys";

describe("sanitizePath", () => {
  it.each([
    "../secret",
    "a/../../b",
    "/absolute",
    "a\\b",
    "a\u0000b",
    "%2e%2e/secret",
  ])("rejects unsafe path %j", (path) => {
    expect(() => sanitizePath(path)).toThrow();
  });

  it("normalizes safe paths", () => {
    expect(sanitizePath("Documents/report.pdf")).toBe("Documents/report.pdf");
  });

  it("rejects long and unpaired-surrogate names", () => {
    expect(() => sanitizePath("a".repeat(1025))).toThrow();
    expect(() => sanitizePath("bad\uD800name")).toThrow();
  });
});

describe("key ownership", () => {
  it("builds and accepts only owned keys", () => {
    expect(buildKey("user_123", "Documents/resume.pdf")).toBe(
      "users/user_123/Documents/resume.pdf",
    );
    expect(() =>
      assertOwnedKey("user_123", "users/user_456/resume.pdf"),
    ).toThrow();
  });
});
