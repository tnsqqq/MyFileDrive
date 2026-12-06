import { describe, expect, it } from "vitest";

import { assertOwnedKey, buildKey } from "./keys";

describe("two-user S3 isolation", () => {
  it("never builds or accepts another user's key", () => {
    const userAKey = buildKey("user_a", "private/resume.pdf");
    const userBKey = buildKey("user_b", "private/resume.pdf");

    expect(userAKey).toBe("users/user_a/private/resume.pdf");
    expect(userBKey).toBe("users/user_b/private/resume.pdf");
    expect(() => assertOwnedKey("user_a", userBKey)).toThrow();
  });

  it("rejects prefix-prefix confusion across neighboring user IDs", () => {
    expect(() =>
      assertOwnedKey("user", "users/user_else/private.txt"),
    ).toThrow();
  });
});
