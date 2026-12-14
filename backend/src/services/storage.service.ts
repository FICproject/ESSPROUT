import crypto from 'crypto';
import { env } from '../config/env.js';

export interface SignedUrlResult {
  key: string;
  url: string;
  expiresInSeconds: number;
  method: 'GET' | 'PUT';
  provider: 's3' | 'local-signed';
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: string): string {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

function hasRealS3Config(): boolean {
  return Boolean(
    env.AWS_ACCESS_KEY_ID &&
      env.AWS_SECRET_ACCESS_KEY &&
      !env.AWS_ACCESS_KEY_ID.startsWith('your-') &&
      !env.AWS_SECRET_ACCESS_KEY.startsWith('your-')
  );
}

/**
 * Generates an expiring pre-signed URL for private S3-compatible object storage.
 * Falls back to a HMAC-signed local token URL in development when S3 credentials are not configured.
 */
export function createSignedObjectUrl(
  key: string,
  method: 'GET' | 'PUT',
  expiresInSeconds = 300
): SignedUrlResult {
  const sanitizedKey = key.replace(/^\/+/, '').replace(/\.\./g, '');
  const boundedExpiry = Math.min(3600, Math.max(60, expiresInSeconds));

  if (!hasRealS3Config()) {
    const expiresAt = Math.floor(Date.now() / 1000) + boundedExpiry;
    const sig = crypto
      .createHmac('sha256', env.JWT_ACCESS_SECRET)
      .update(`${method}:${sanitizedKey}:${expiresAt}`)
      .digest('hex');
    const url = `/api/v1/storage/local-object?key=${encodeURIComponent(sanitizedKey)}&method=${method}&expires=${expiresAt}&sig=${sig}`;
    return {
      key: sanitizedKey,
      url,
      expiresInSeconds: boundedExpiry,
      method,
      provider: 'local-signed',
    };
  }

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const host = env.AWS_S3_ENDPOINT
    ? new URL(env.AWS_S3_ENDPOINT).host
    : `${env.AWS_S3_BUCKET}.s3.${env.AWS_REGION}.amazonaws.com`;
  const credentialScope = `${dateStamp}/${env.AWS_REGION}/s3/aws4_request`;

  const queryParams = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${env.AWS_ACCESS_KEY_ID}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(boundedExpiry),
    'X-Amz-SignedHeaders': 'host',
  });

  const canonicalUri = `/${sanitizedKey
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')}`;
  const canonicalQuery = queryParams.toString();
  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    `host:${host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${env.AWS_SECRET_ACCESS_KEY}`, dateStamp);
  const kRegion = hmacSha256(kDate, env.AWS_REGION);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = hmacSha256(kSigning, stringToSign).toString('hex');

  const base = env.AWS_S3_ENDPOINT
    ? `${env.AWS_S3_ENDPOINT.replace(/\/$/, '')}/${env.AWS_S3_BUCKET}`
    : `https://${host}`;

  return {
    key: sanitizedKey,
    url: `${base}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`,
    expiresInSeconds: boundedExpiry,
    method,
    provider: 's3',
  };
}

export function verifyLocalSignedToken(
  key: string,
  method: string,
  expires: string,
  sig: string
): boolean {
  const expNum = Number(expires);
  if (!Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(`${method}:${key}:${expNum}`)
    .digest('hex');
  const expectedBuf = Buffer.from(expected);
  const sigBuf = Buffer.from(sig);
  if (expectedBuf.length !== sigBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
}
