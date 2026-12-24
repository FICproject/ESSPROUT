import crypto from 'crypto';
import { env } from '../config/env.js';

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
  );
}

export function createCloudinaryUploadSignature(
  folder?: string,
  resourceType: 'auto' | 'image' | 'raw' = 'auto'
) {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env.'
    );
  }

  const timestamp = Math.round(Date.now() / 1000);
  const targetFolder = (folder || env.CLOUDINARY_FOLDER || 'essprout').replace(
    /[^a-zA-Z0-9/_-]/g,
    ''
  );
  const paramsToSign = `folder=${targetFolder}&timestamp=${timestamp}`;
  const signature = crypto
    .createHash('sha1')
    .update(paramsToSign + env.CLOUDINARY_API_SECRET)
    .digest('hex');

  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    folder: targetFolder,
    timestamp,
    signature,
    resourceType,
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`,
  };
}

export interface CloudinaryUploadResult {
  secure_url: string;
  public_id: string;
  format?: string;
  bytes?: number;
  resource_type: string;
}

export async function uploadToCloudinary(
  fileData: string,
  folder?: string,
  resourceType: 'auto' | 'image' | 'raw' = 'auto'
): Promise<CloudinaryUploadResult> {
  const sig = createCloudinaryUploadSignature(folder, resourceType);
  const form = new FormData();
  form.append('file', fileData);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);

  const response = await fetch(sig.uploadUrl, {
    method: 'POST',
    body: form,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Cloudinary upload failed (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as CloudinaryUploadResult;
  return data;
}
