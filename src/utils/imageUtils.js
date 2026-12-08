import { generateId } from './storage';

const MAX_DIMENSION = 1200;
const QUALITY = 0.82;
export const MAX_PHOTOS_PER_MEMORY = 4;

/**
 * Compresses an uploaded image File into a crisp, lightweight WebP (or JPEG fallback) data URL.
 */
export function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, WebP, or GIF).'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          if (width >= height) {
            height = Math.round((height * MAX_DIMENSION) / width);
            width = MAX_DIMENSION;
          } else {
            width = Math.round((width * MAX_DIMENSION) / height);
            height = MAX_DIMENSION;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          throw new Error('Could not initialize image canvas.');
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let dataUrl = canvas.toDataURL('image/webp', QUALITY);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', QUALITY);
        }

        resolve({
          id: generateId('photo'),
          name: file.name || 'Memory Photo',
          dataUrl,
        });
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Could not load "${file.name}". Please try another image.`));
    };

    img.src = objectUrl;
  });
}

export async function processSelectedPhotos(fileList, existingCount = 0) {
  const files = Array.from(fileList || []);
  const remainingSlots = Math.max(0, MAX_PHOTOS_PER_MEMORY - existingCount);

  if (remainingSlots === 0) {
    throw new Error(`You can attach up to ${MAX_PHOTOS_PER_MEMORY} photos per memory.`);
  }

  const sliced = files.slice(0, remainingSlots);
  const results = [];

  for (const file of sliced) {
    const compressed = await compressImageFile(file);
    results.push(compressed);
  }

  return {
    photos: results,
    skipped: files.length - sliced.length,
  };
}
