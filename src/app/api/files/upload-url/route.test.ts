import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { mockClient } from "aws-sdk-client-mock";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { s3Client } from "@/lib/s3";
import { POST } from "./route";

vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(),
}));

vi.mock("@aws-sdk/s3-presigned-post", () => ({
  createPresignedPost: vi.fn(),
}));

import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { requireUser } from "@/lib/auth";

describe("POST /api/files/upload-url", () => {
  const s3Mock = mockClient(s3Client);

  beforeEach(() => {
    s3Mock.reset();
    process.env.S3_BUCKET_NAME = "test-bucket";
    process.env.AWS_REGION = "us-east-1";
    process.env.MAX_UPLOAD_BYTES = "104857600";
  });

  it("returns 401 without authentication", async () => {
    vi.mocked(requireUser).mockRejectedValue(
      Response.json({ error: "Unauthorized" }, { status: 401 }),
    );
    const response = await POST(
      new NextRequest("http://localhost:3000/api/files/upload-url", {
        method: "POST",
        body: JSON.stringify({
          filename: "file.txt",
          contentType: "text/plain",
          size: 10,
        }),
      }),
    );
    expect(response.status).toBe(401);
  });

  it("rejects oversized files", async () => {
    vi.mocked(requireUser).mockResolvedValue("user_a");
    const response = await POST(
      new NextRequest("http://localhost:3000/api/files/upload-url", {
        method: "POST",
        body: JSON.stringify({
          filename: "large.bin",
          contentType: "application/octet-stream",
          size: 104857601,
        }),
      }),
    );
    expect(response.status).toBe(413);
  });

  it("rejects traversal paths", async () => {
    vi.mocked(requireUser).mockResolvedValue("user_a");
    const response = await POST(
      new NextRequest("http://localhost:3000/api/files/upload-url", {
        method: "POST",
        body: JSON.stringify({
          path: "../secret",
          filename: "file.txt",
          contentType: "text/plain",
          size: 10,
        }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("rejects denied MIME types", async () => {
    vi.mocked(requireUser).mockResolvedValue("user_a");
    const response = await POST(
      new NextRequest("http://localhost:3000/api/files/upload-url", {
        method: "POST",
        body: JSON.stringify({
          filename: "page.html",
          contentType: "text/html",
          size: 10,
        }),
      }),
    );
    expect(response.status).toBe(415);
  });

  it("creates a presigned POST for an available key", async () => {
    vi.mocked(requireUser).mockResolvedValue("user_a");
    s3Mock.on(HeadObjectCommand).rejects({
      name: "NotFound",
      $metadata: { httpStatusCode: 404 },
    });
    vi.mocked(createPresignedPost).mockResolvedValue({
      url: "https://s3.example.com/test-bucket",
      fields: { key: "users/user_a/file.txt" },
    });

    const response = await POST(
      new NextRequest("http://localhost:3000/api/files/upload-url", {
        method: "POST",
        body: JSON.stringify({
          filename: "file.txt",
          contentType: "text/plain",
          size: 10,
        }),
      }),
    );
    expect(response.status).toBe(200);
  });
});
