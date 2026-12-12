import { getApiUrl } from '../../utils/api';

// Resize a chosen photo in the browser before upload: max 1400px, WebP.
export async function fileToWebp(file, max = 1400) {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPEG or WebP image.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  for (const q of [0.86, 0.75, 0.6]) {
    const dataUrl = canvas.toDataURL('image/webp', q);
    if (dataUrl.length < 1.9e6) return dataUrl;
  }
  throw new Error('That image is too large even after resizing.');
}

// Turn a stored image path into something the browser can load.
export const imgSrc = (url) => (url?.startsWith('/api/media/') ? `${getApiUrl().replace(/\/api$/, '')}${url}` : url || '');

// Pictures that ship with the website.
export const SITE_IMAGES = [
  '/packs/raw.webp', '/packs/raw-back.webp', '/packs/salted.webp', '/packs/periperi.webp', '/packs/cheese.webp', '/packs/mint.webp',
  '/farm/popped.webp', '/farm/roasting.webp', '/farm/grading.webp', '/farm/store.webp', '/farm/drying-1.webp',
];
