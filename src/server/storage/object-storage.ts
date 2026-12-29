import "server-only";
import crypto from "node:crypto";
import { getEnv } from "@/server/env";

function hmacSha256(key: crypto.BinaryLike, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data: string): string {
  return crypto.createHash("sha256").update(data, "utf8").digest("hex");
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function encodeS3Path(pathStr: string): string {
  return pathStr
    .split("/")
    .map((segment) => encodeRfc3986(segment))
    .join("/");
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function getSigningKey(
  secretKey: string,
  dateStamp: string,
  region: string,
  service: string,
): Buffer {
  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, "aws4_request");
}

interface PresignParams {
  method: "GET" | "PUT";
  storageKey: string;
  expiresInSeconds: number;
  extraQueryParams?: Record<string, string>;
  extraSignedHeaders?: Record<string, string>;
}

function createPresignedS3Url(params: PresignParams): string {
  const env = getEnv();
  const region = env.OBJECT_STORAGE_REGION || "us-east-1";
  const bucket = env.OBJECT_STORAGE_BUCKET || "employee-hub";
  const accessKey = env.OBJECT_STORAGE_ACCESS_KEY || "minioadmin";
  const secretKey = env.OBJECT_STORAGE_SECRET_KEY || "minioadmin";
  const endpointRaw =
    env.OBJECT_STORAGE_ENDPOINT || `https://s3.${region}.amazonaws.com`;
  const forcePathStyle = env.OBJECT_STORAGE_FORCE_PATH_STYLE;

  const endpointUrl = new URL(endpointRaw);
  const cleanKey = params.storageKey.replace(/^\/+/, "");

  let host: string;
  let canonicalUri: string;

  if (forcePathStyle) {
    host = endpointUrl.host;
    const basePath = endpointUrl.pathname.replace(/\/+$/, "");
    canonicalUri = `${basePath}/${encodeRfc3986(bucket)}/${encodeS3Path(cleanKey)}`;
  } else {
    host = `${bucket}.${endpointUrl.host}`;
    const basePath = endpointUrl.pathname.replace(/\/+$/, "");
    canonicalUri = `${basePath}/${encodeS3Path(cleanKey)}`;
  }

  const now = new Date();
  const { amzDate, dateStamp } = formatAmzDate(now);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

  const headersToSign: Record<string, string> = {
    host,
    ...(params.extraSignedHeaders ?? {}),
  };

  const sortedHeaderKeys = Object.keys(headersToSign)
    .map((k) => k.toLowerCase())
    .sort();
  const canonicalHeaders = sortedHeaderKeys
    .map((k) => `${k}:${headersToSign[k]!.trim()}\n`)
    .join("");
  const signedHeaders = sortedHeaderKeys.join(";");

  const queryParams: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${accessKey}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(Math.max(1, Math.min(604800, params.expiresInSeconds))),
    "X-Amz-SignedHeaders": signedHeaders,
    ...(params.extraQueryParams ?? {}),
  };

  const canonicalQueryString = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(queryParams[k]!)}`)
    .join("&");

  const canonicalRequest = [
    params.method,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = getSigningKey(secretKey, dateStamp, region, "s3");
  const signature = crypto
    .createHmac("sha256", signingKey)
    .update(stringToSign, "utf8")
    .digest("hex");

  return `${endpointUrl.protocol}//${host}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
}

export interface CreatePresignedUploadUrlInput {
  storageKey: string;
  contentType: string;
  expiresInSeconds?: number;
}

export function createPresignedUploadUrl(
  input: CreatePresignedUploadUrlInput,
): string {
  return createPresignedS3Url({
    method: "PUT",
    storageKey: input.storageKey,
    expiresInSeconds: input.expiresInSeconds ?? 300,
    extraSignedHeaders: {
      "content-type": input.contentType,
    },
  });
}

export interface CreatePresignedDownloadUrlInput {
  storageKey: string;
  downloadFileName: string;
  expiresInSeconds?: number;
}

export function createPresignedDownloadUrl(
  input: CreatePresignedDownloadUrlInput,
): string {
  const safeName = input.downloadFileName.replace(/["\\\r\n]/g, "_");
  return createPresignedS3Url({
    method: "GET",
    storageKey: input.storageKey,
    expiresInSeconds: input.expiresInSeconds ?? 60,
    extraQueryParams: {
      "response-content-disposition": `attachment; filename="${safeName}"`,
    },
  });
}
