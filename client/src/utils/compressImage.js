/**
 * Client-side image compress before Cloudinary upload.
 * Uses Canvas only (no extra dependency).
 *
 * Goal: store one reasonably sized original so we avoid:
 * - huge storage from phone photos
 * - Cloudinary on-the-fly transformation credits (display with CSS instead)
 */

const DEFAULTS = {
  maxWidth: 1080,
  maxHeight: 1080,
  quality: 0.78,
  mimeType: 'image/jpeg',
};

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Image compression failed'));
        else resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

/**
 * @param {File} file
 * @param {{ maxWidth?: number, maxHeight?: number, quality?: number, mimeType?: string }} [options]
 * @returns {Promise<File>}
 */
export async function compressImageFile(file, options = {}) {
  if (!file || !(file instanceof File)) return file;
  if (!file.type?.startsWith('image/')) return file;
  // GIFs can be animated — leave alone
  if (file.type === 'image/gif') return file;

  const { maxWidth, maxHeight, quality, mimeType } = { ...DEFAULTS, ...options };

  // Already small enough — skip work
  if (file.size <= 350 * 1024) {
    return file;
  }

  const img = await loadImage(file);
  let { width, height } = img;

  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  width = Math.max(1, Math.round(width * scale));
  height = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await canvasToBlob(canvas, mimeType, quality);
  // If compression somehow grew the file, keep original
  if (blob.size >= file.size) return file;

  const baseName = (file.name || 'image').replace(/\.[^.]+$/, '') || 'image';
  const ext = mimeType === 'image/png' ? 'png' : 'jpg';
  return new File([blob], `${baseName}.${ext}`, {
    type: mimeType,
    lastModified: Date.now(),
  });
}

/** Headshots: square-ish, smaller is fine */
export function compressHeadshot(file) {
  return compressImageFile(file, {
    maxWidth: 1080,
    maxHeight: 1080,
    quality: 0.8,
  });
}

/** Payment / payout screenshots: keep readable text, still capped */
export function compressProofImage(file) {
  return compressImageFile(file, {
    maxWidth: 1080,
    maxHeight: 1920,
    quality: 0.76,
  });
}
