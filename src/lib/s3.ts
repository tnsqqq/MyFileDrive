import "server-only";

import { S3Client } from "@aws-sdk/client-s3";

const region = process.env.AWS_REGION;
export function getBucketName(): string {
  const bucketName = process.env.S3_BUCKET_NAME;
  if (!bucketName) {
    throw new Error("S3_BUCKET_NAME is not configured");
  }
  return bucketName;
}

export const s3Client = new S3Client({
  region: region || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});
