import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import {
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
dotenv.config({ path: path.join(SCRIPT_DIR, '.env') });
dotenv.config({ path: path.join(ROOT, '.env'), override: false });

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const seriesSlug = args.find((arg) => arg.startsWith('--series-slug='))?.split('=').slice(1).join('=') || 'one-piece';
const sourceFolderArg = args.find((arg) => arg.startsWith('--source-folder='))?.split('=').slice(1).join('=');
const outputPrefixArg = args.find((arg) => arg.startsWith('--output-prefix='))?.split('=').slice(1).join('=');
const chapterFilter = args.find((arg) => arg.startsWith('--chapter='))?.split('=').slice(1).join('=');
const forceExisting = args.includes('--force-existing');
const scaleMode = args.find((arg) => arg.startsWith('--scale-mode='))?.split('=').slice(1).join('=') || 'long-edge-3840';
const limitPages = Number(args.find((arg) => arg.startsWith('--limit-pages='))?.split('=')[1]) || 0;
const batchSize = Math.max(1, Math.min(256, Number(args.find((arg) => arg.startsWith('--batch-size='))?.split('=')[1]) || 8));
const tileSize = Math.max(128, Math.min(768, Number(args.find((arg) => arg.startsWith('--tile='))?.split('=')[1]) || 256));
const weightsPath = path.resolve(args.find((arg) => arg.startsWith('--weights='))?.split('=').slice(1).join('=') || path.join(os.tmpdir(), 'mahora-RealESRGAN_x4plus_anime_6B.pth'));
const SERIES_PATHS = {
  'one-piece': { sourceFolder: 'One Piece', outputPrefix: 'one-piece-ai-4k-v1' },
  'jujutsu-kaisen': { sourceFolder: 'Jujutsu Kaisen', outputPrefix: 'jujutsu-kaisen-ai-4k-v1' },
  'initial_d_126668ef': { sourceFolder: 'initial_d_126668ef', outputPrefix: 'initial-d-ai-4k-v1' },
  'solo-leveling': { sourceFolder: 'Solo Leveling', outputPrefix: 'solo-leveling-ai-4k-v2' },
};
const seriesPaths = SERIES_PATHS[seriesSlug] || {};
const sourceFolder = sourceFolderArg || seriesPaths.sourceFolder || seriesSlug;
const outputPrefix = outputPrefixArg || seriesPaths.outputPrefix || `${seriesSlug}-ai-4k-v1`;
if (!['long-edge-3840', 'four-x'].includes(scaleMode)) throw new Error(`Unsupported scale mode: ${scaleMode}`);
if (forceExisting && !chapterFilter) throw new Error('--force-existing requires an explicit --chapter');

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const bucket = process.env.R2_BUCKET_NAME || process.env.R2_BUCKET;
const publicUrl = (process.env.R2_PUBLIC_URL || 'https://pub-56389f4fc14f4af4b80a25136a28126e.r2.dev').replace(/\/$/, '');
const publicHost = new URL(publicUrl).hostname;

for (const [name, value] of Object.entries({
  'Supabase URL': supabaseUrl,
  'Supabase anon key': supabaseKey,
  'R2 endpoint': process.env.R2_ENDPOINT,
  'R2 access key': process.env.R2_ACCESS_KEY_ID,
  'R2 secret key': process.env.R2_SECRET_ACCESS_KEY,
  'R2 bucket': bucket,
})) {
  if (!value) throw new Error(`Missing configuration: ${name}`);
}

const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
const r2 = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

async function listKeys(prefix) {
  const keys = new Set();
  let continuationToken;
  do {
    const page = await r2.send(new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix,
      ContinuationToken: continuationToken,
    }));
    for (const item of page.Contents || []) keys.add(item.Key);
    continuationToken = page.NextContinuationToken;
  } while (continuationToken);
  return keys;
}

function sourceAndTargetKeys(sourceUrl, chapterNumber) {
  const url = new URL(sourceUrl);
  const pathname = decodeURIComponent(url.pathname);
  const sourcePrefix = `/manga/${sourceFolder}/`;
  const relativePath = pathname.slice(sourcePrefix.length);
  if (url.protocol !== 'https:' || url.hostname !== publicHost || !pathname.startsWith(sourcePrefix)) {
    throw new Error(`Unexpected source page host or path in ${seriesSlug} chapter ${chapterNumber}`);
  }
  const chapterFolder = String(chapterNumber).replace(/\./g, '_');
  if (!relativePath.startsWith(`ch_${chapterFolder}/`) || relativePath.includes('..') || !relativePath.toLowerCase().endsWith('.webp')) {
    throw new Error(`Unexpected ${seriesSlug} page key in chapter ${chapterNumber}`);
  }
  return {
    sourceKey: `manga/${sourceFolder}/${relativePath}`,
    targetKey: `manga/${outputPrefix}/${relativePath}`,
  };
}

async function mapLimit(items, concurrency, callback) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      await callback(items[index], index);
    }
  });
  await Promise.all(workers);
}

const { data: series, error: seriesError } = await supabase
  .from('series').select('id').eq('slug', seriesSlug).maybeSingle();
if (seriesError || !series) throw new Error(`${seriesSlug} series lookup failed: ${seriesError?.message || 'not found'}`);

const allChapters = [];
for (let offset = 0; ; offset += 1000) {
  const { data, error } = await supabase.from('chapters')
    .select('number,pages').eq('series_id', series.id).order('number', { ascending: true })
    .range(offset, offset + 999);
  if (error) throw new Error(`Chapter list failed: ${error.message}`);
  allChapters.push(...data);
  if (data.length < 1000) break;
}
const chapters = chapterFilter
  ? allChapters.filter((chapter) => String(chapter.number) === chapterFilter)
  : allChapters;
if (chapterFilter && chapters.length === 0) throw new Error(`Chapter ${chapterFilter} was not found in ${seriesSlug}`);

const pages = chapters.flatMap((chapter) => {
  if (!Array.isArray(chapter.pages) || chapter.pages.length === 0) {
    throw new Error(`${seriesSlug} chapter ${chapter.number} has no source pages`);
  }
  return chapter.pages.map((sourceUrl) => ({
    chapterNumber: String(chapter.number),
    ...sourceAndTargetKeys(sourceUrl, chapter.number),
  }));
});
const targets = new Set(pages.map((page) => page.targetKey));
if (targets.size !== pages.length) throw new Error(`Duplicate AI output keys found in ${seriesSlug} chapter data`);

const targetRoot = `manga/${outputPrefix}/`;
const existing = await listKeys(targetRoot);
const pending = forceExisting ? pages : pages.filter((page) => !existing.has(page.targetKey));
console.log(JSON.stringify({
  mode: apply ? 'apply' : 'dry-run',
  series: seriesSlug,
  chapters: chapters.length,
  pages: pages.length,
  alreadyUploaded: pages.length - pending.length,
  pending: pending.length,
  batchSize,
}));
if (!apply) process.exit(0);

if (!await fs.stat(weightsPath).then(() => true).catch(() => false)) {
  throw new Error(`AI model weights not found at ${weightsPath}`);
}

const tempRoot = path.resolve(os.tmpdir());
const jobDir = await fs.mkdtemp(path.join(tempRoot, 'mahora-one-piece-ai4k-'));
const tempPrefix = `${tempRoot}${path.sep}`;
if (!path.resolve(jobDir).startsWith(tempPrefix)) throw new Error('Temporary work directory is outside the system temp folder');

try {
  const totalBatches = Math.ceil(Math.min(limitPages || pending.length, pending.length) / batchSize);
  const work = limitPages ? pending.slice(0, limitPages) : pending;
  for (let start = 0; start < work.length; start += batchSize) {
    const batch = work.slice(start, start + batchSize);
    const inputDir = path.join(jobDir, 'input');
    const outputDir = path.join(jobDir, 'output');
    await fs.mkdir(inputDir, { recursive: true });
    await fs.mkdir(outputDir, { recursive: true });
    const outputMap = new Map();

    await mapLimit(batch, 8, async (page, index) => {
      const id = String(index + 1).padStart(5, '0');
      const object = await r2.send(new GetObjectCommand({ Bucket: bucket, Key: page.sourceKey }));
      const bytes = await object.Body.transformToByteArray();
      await fs.writeFile(path.join(inputDir, `${id}.img`), bytes);
      outputMap.set(`${id}.webp`, page.targetKey);
    });

    execFileSync(process.env.PYTHON || 'python', [
      path.join(ROOT, 'scripts', 'upscale-reader-sample.py'),
      '--weights', weightsPath,
      '--input-dir', inputDir,
      '--output-dir', outputDir,
      '--tile', String(tileSize),
      '--scale-mode', scaleMode,
    ], { cwd: ROOT, stdio: 'inherit', windowsHide: true });

    await mapLimit([...outputMap.entries()], 6, async ([filename, key]) => {
      const body = await fs.readFile(path.join(outputDir, filename));
      await r2.send(new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: 'image/webp',
        CacheControl: 'public, max-age=31536000, immutable',
      }));
    });

    await fs.rm(inputDir, { recursive: true, force: true });
    await fs.rm(outputDir, { recursive: true, force: true });
    console.log(`Uploaded ${Math.min(start + batch.length, work.length)}/${work.length} missing pages (${Math.floor(start / batchSize) + 1}/${totalBatches} batches)`);
  }

  if (!limitPages) {
    const uploaded = await listKeys(targetRoot);
    const missing = pages.filter((page) => !uploaded.has(page.targetKey));
    if (missing.length) throw new Error(`R2 is missing ${missing.length} generated AI pages; manifest was not written`);
    const manifestPath = path.join(ROOT, 'src', 'lib', 'readerAi4kManifest.json');
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
    manifest[seriesSlug] = {
      ...(manifest[seriesSlug] || {}),
      ...Object.fromEntries(chapters.map((chapter) => [String(chapter.number), chapter.pages.length])),
    };
    await fs.writeFile(
      manifestPath,
      `${JSON.stringify(manifest, null, 2)}\n`,
      'utf8',
    );
    console.log(`All ${pages.length} ${seriesSlug} AI pages verified. Chapter manifest written.`);
  } else {
    console.log('Limited run complete; the full chapter manifest was left unchanged.');
  }
} finally {
  if (path.resolve(jobDir).startsWith(tempPrefix)) await fs.rm(jobDir, { recursive: true, force: true });
}
