import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'public/welcome/quality');
const base = 'https://www.peppercarrot.com/0_sources/ep23_Take-a-Chance/hi-res';
const scenes = [
  { id: 'pepper-scene-1', page: '04', top: 1350 },
  { id: 'pepper-scene-2', page: '05', top: 1050 },
];

await mkdir(output, { recursive: true });
const staging = process.env.PEPPER_1080_DIR || path.join(os.tmpdir(), 'mahora-1080');
await mkdir(staging, { recursive: true });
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
  // Both the displayed baseline and the AI input come from this same 1080p frame.
  const frame = await sharp(input).extract(crop).resize(1920, 1080, { kernel: 'lanczos3' }).png().toBuffer();
  await (await import('node:fs/promises')).writeFile(path.join(staging, scene.id + '.png'), frame);
  await sharp(frame).webp({ quality: 95, effort: 6 }).toFile(path.join(output, scene.id + '-1080.webp'));
}
console.log('1080p inputs: ' + staging);
