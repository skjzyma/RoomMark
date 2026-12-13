import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  detectImageFormat,
  mimeTypeForUploadFilename,
  parseImageDataUrl,
  resolveSafeUploadPath,
} from './imageUpload';

test('detectImageFormat validates PNG, JPEG, GIF, and WebP magic bytes and rejects SVG/text', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  assert.deepEqual(detectImageFormat(png), { mime: 'image/png', ext: 'png' });

  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  assert.deepEqual(detectImageFormat(jpg), { mime: 'image/jpeg', ext: 'jpg' });

  const gif = Buffer.from('GIF89a\x01\x00\x01\x00');
  assert.deepEqual(detectImageFormat(gif), { mime: 'image/gif', ext: 'gif' });

  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]);
  assert.deepEqual(detectImageFormat(webp), { mime: 'image/webp', ext: 'webp' });

  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  assert.equal(detectImageFormat(svg), null);
});

test('parseImageDataUrl accepts valid PNG base64 and rejects SVG or spoofed headers', () => {
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const valid = parseImageDataUrl(`data:image/png;base64,${pngBytes.toString('base64')}`);
  assert.ok('buffer' in valid);
  assert.equal(valid.ext, 'png');
  assert.equal(valid.mime, 'image/png');

  const svgPayload = Buffer.from('<svg></svg>').toString('base64');
  const rejectedSvg = parseImageDataUrl(`data:image/svg+xml;base64,${svgPayload}`);
  assert.ok('error' in rejectedSvg);

  const spoofedPng = parseImageDataUrl(`data:image/png;base64,${svgPayload}`);
  assert.ok('error' in spoofedPng);
});

test('resolveSafeUploadPath confines filenames strictly inside uploads directory', () => {
  const uploadsDir = '/tmp/roommark/uploads';
  const safe = resolveSafeUploadPath(uploadsDir, 'img-123_abc.png');
  assert.equal(safe, path.resolve(uploadsDir, 'img-123_abc.png'));

  assert.equal(resolveSafeUploadPath(uploadsDir, '../secret.png'), null);
  assert.equal(resolveSafeUploadPath(uploadsDir, 'sub/img.png'), null);
  assert.equal(resolveSafeUploadPath(uploadsDir, 'payload.svg'), null);
  assert.equal(resolveSafeUploadPath(uploadsDir, 'script.html'), null);
  assert.equal(mimeTypeForUploadFilename('photo.webp'), 'image/webp');
});
