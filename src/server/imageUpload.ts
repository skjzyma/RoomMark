import path from 'node:path';

export const MAX_ITEM_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB

export type AllowedImageExt = 'png' | 'jpg' | 'webp' | 'gif';

export function detectImageFormat(
  buf: Buffer,
): { mime: string; ext: AllowedImageExt } | null {
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }

  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }

  if (buf.length >= 6) {
    const header6 = buf.subarray(0, 6).toString('ascii');
    if (header6 === 'GIF87a' || header6 === 'GIF89a') {
      return { mime: 'image/gif', ext: 'gif' };
    }
  }

  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }

  return null;
}

export function parseImageDataUrl(
  dataUrl: unknown,
): { buffer: Buffer; mime: string; ext: AllowedImageExt } | { error: string } {
  if (typeof dataUrl !== 'string') {
    return { error: 'Image data is required.' };
  }
  const match = dataUrl
    .trim()
    .match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    return { error: 'Unsupported image format. Upload a PNG, JPG, WebP, or GIF image.' };
  }

  const base64Payload = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64Payload, 'base64');
  if (buffer.length === 0) {
    return { error: 'Uploaded image file is empty.' };
  }
  if (buffer.length > MAX_ITEM_IMAGE_BYTES) {
    return { error: 'Image size must be 3 MB or smaller.' };
  }

  const detected = detectImageFormat(buffer);
  if (!detected) {
    return { error: 'Invalid or corrupted image file. Please upload a valid PNG, JPG, WebP, or GIF.' };
  }

  return {
    buffer,
    mime: detected.mime,
    ext: detected.ext,
  };
}

export function resolveSafeUploadPath(uploadsDir: string, filename: string): string | null {
  if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|gif)$/i.test(filename)) {
    return null;
  }
  const baseDir = path.resolve(uploadsDir);
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

export function mimeTypeForUploadFilename(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'application/octet-stream';
}
