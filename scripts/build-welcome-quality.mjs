import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'public/welcome/quality');
const base = 'https://www.peppercarrot.com/0_sources/ep23_Take-a-Chance/hi-res';
const scenes = [
  { id: 'pepper-scene-1', page: '04', top: 1350 },
  { id: 'pepper-scene-2', page: '05', top: 1050 },
];

await mkdir(output, { recursive: true });
for (const scene of scenes) {
  const filename = 'en_Pepper-and-Carrot_by-David-Revoy_E23P' + scene.page + '.jpg';
  // A local directory can be supplied for reproducible offline builds.
  let input;
  if (process.env.PEPPER_SOURCE_DIR) {
    input = await (await import('node:fs/promises')).readFile(path.join(process.env.PEPPER_SOURCE_DIR, 'pepper-' + scene.page + '.jpg'));
  } else {
    const response = await fetch(base + '/' + filename);
    if (!response.ok) throw new Error('Source download failed: ' + response.status);
    input = Buffer.from(await response.arrayBuffer());
  }
  const { width, height } = await sharp(input).metadata();
  if (width !== 2481 || height !== 3503) throw new Error('Unexpected source dimensions');
  const crop = { left: 120, top: scene.top, width: 2240, height: 1260 };
  await sharp(input).extract(crop).webp({ quality: 91, effort: 6 })
    .toFile(path.join(output, scene.id + '-high.webp'));
  // Simulate a page rendered at 1080 pixels tall, then crop the same area.
  const page = await sharp(input).resize(765, 1080, { fit: 'fill' }).png().toBuffer();
  const sx = 765 / width, sy = 1080 / height;
  const lowCrop = {
    left: Math.round(crop.left * sx), top: Math.round(crop.top * sy),
    width: Math.round(crop.width * sx), height: Math.round(crop.height * sy),
  };
  await sharp(page).extract(lowCrop).resize(800, 450, { fit: 'fill' })
    .webp({ quality: 91, effort: 6 }).toFile(path.join(output, scene.id + '-1080.webp'));
}
