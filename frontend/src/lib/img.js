// Phone-size copies of the shop's own pictures sit next to the originals
// (raw.webp -> raw-560.webp, drying-1.webp -> drying-1-800.webp), so phones download less.
// Spread the result on an <img>. Pictures without a small copy, such as admin uploads, are used as they are.
const PACK = /^(\/packs\/(?:raw|raw-back|salted|periperi|cheese|mint))\.webp$/;
const FARM = /^(\/farm\/(?:drying-[1-5]|grading|store|popped|roasting))\.webp$/;

export function pic(src, sizes) {
  const pack = PACK.exec(src);
  if (pack) return { src, srcSet: `${pack[1]}-560.webp 560w, ${src} 820w`, sizes };
  const farm = FARM.exec(src);
  if (farm) return { src, srcSet: `${farm[1]}-800.webp 800w, ${src} ${/popped|roasting/.test(src) ? 1000 : 1200}w`, sizes };
  return { src };
}
