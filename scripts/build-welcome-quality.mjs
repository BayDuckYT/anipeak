import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'public/welcome');
const output = path.join(source, 'quality');
const scenes = [
  { name: 'one-piece', file: 'one-piece-2400.webp', crop: { left: 72, top: 27, width: 2304, height: 1296 } },
  { name: 'jujutsu-kaisen', file: 'jujutsu-kaisen-2400.webp', crop: { left: 56, top: 32, width: 2048, height: 1152 } },
];

await mkdir(output, { recursive: true });
for (const scene of scenes) {
  const input = path.join(source, scene.file);
  await sharp(input).extract(scene.crop).resize(1920, 1080, { kernel: 'lanczos3' })
    .webp({ quality: 88, effort: 6 }).toFile(path.join(output, scene.name + '-1080.webp'));
  await sharp(input).extract(scene.crop).resize(3840, 2160, { kernel: 'lanczos3' })
    .sharpen({ sigma: 0.8, m1: 0, m2: 1.8 })
    .webp({ quality: 88, effort: 6 }).toFile(path.join(output, scene.name + '-4k-detail.webp'));
}
