import { describe, expect, it } from "vitest";

import { isAllowedUploadType } from "./limits";

describe("upload MIME rules", () => {
  it("allows normal file types", () => {
    expect(isAllowedUploadType("application/pdf")).toBe(true);
    expect(isAllowedUploadType("text/plain")).toBe(true);
  });

  it("rejects active HTML and SVG content", () => {
    expect(isAllowedUploadType("text/html")).toBe(false);
    expect(isAllowedUploadType("image/svg+xml")).toBe(false);
  });

  it("rejects executable types", () => {
    expect(isAllowedUploadType("application/x-msdownload")).toBe(false);
  });
});
