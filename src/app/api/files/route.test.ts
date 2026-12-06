import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { mockClient } from "aws-sdk-client-mock";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { s3Client } from "@/lib/s3";
import { GET } from "./route";

vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(),
}));

import { requireUser } from "@/lib/auth";

describe("GET /api/files", () => {
  const s3Mock = mockClient(s3Client);

  beforeEach(() => {
    s3Mock.reset();
    process.env.S3_BUCKET_NAME = "test-bucket";
    process.env.AWS_REGION = "us-east-1";
  });

  it("returns 401 without authentication", async () => {
    vi.mocked(requireUser).mockRejectedValue(
      Response.json({ error: "Unauthorized" }, { status: 401 }),
    );
    const response = await GET(
      new NextRequest("http://localhost:3000/api/files"),
    );
    expect(response.status).toBe(401);
  });

  it("lists only the authenticated user's prefix", async () => {
    vi.mocked(requireUser).mockResolvedValue("user_a");
    s3Mock.on(ListObjectsV2Command).resolves({
      CommonPrefixes: [{ Prefix: "users/user_a/Documents/" }],
      Contents: [
        {
          Key: "users/user_a/Documents/resume.pdf",
          Size: 42,
          LastModified: new Date("2026-01-01T00:00:00Z"),
        },
      ],
    });
    const response = await GET(
      new NextRequest("http://localhost:3000/api/files?path=Documents"),
    );
    expect(response.status).toBe(200);
    const input = s3Mock.commandCalls(ListObjectsV2Command)[0].args[0].input;
    expect(input.Prefix).toBe("users/user_a/Documents/");
  });
});
