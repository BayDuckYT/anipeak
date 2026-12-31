import axios from 'axios';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import pLimit from 'p-limit';
import puppeteer from 'puppeteer';
import sharp from 'sharp';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(ROOT, '.env') });
const ARTWORK_OVERRIDES_FILE = path.join(ROOT, 'artwork_overrides.json');

const args = process.argv.slice(2);
const APPLY = args.includes('--apply') && !args.includes('--dry-run');
const HELP = args.includes('--help') || args.includes('-h');
const ARTWORK_ONLY = args.includes('--artwork-only');
const positional = args.filter((arg) => !arg.startsWith('--'));
const BASE_URL = (process.env.SCRAPER_BASE_URL || 'https://mangaokutr.co').replace(/\/$/, '');
const INPUT_FILE = process.env.SCRAPER_URL_FILE || path.join(ROOT, 'url.txt');
const REQUEST_DELAY_MS = boundedNumber(process.env.SCRAPER_DELAY_MS, 900, 250, 10000);
const PAGE_CONCURRENCY = boundedNumber(process.env.SCRAPER_PAGE_CONCURRENCY, 3, 1, 5);
const SERIES_CONCURRENCY = boundedNumber(process.env.SCRAPER_SERIES_CONCURRENCY, 2, 1, 5);
const MIN_PAGES = boundedNumber(process.env.SCRAPER_MIN_PAGES, 3, 1, 100);
const USE_MAL_COVERS = !['0', 'false', 'no', 'off'].includes((process.env.SCRAPER_MAL_COVERS || 'true').toLowerCase());
const USE_MAL_HERO = !['0', 'false', 'no', 'off'].includes((process.env.SCRAPER_MAL_HERO || 'true').toLowerCase());
const SERIES_LIMIT = boundedNumber(args.find((arg) => arg.startsWith('--limit='))?.split('=')[1], 0, 0, 10000);
const PREVIEW_CHAPTER_LIMIT = boundedNumber(args.find((arg) => arg.startsWith('--preview-chapters='))?.split('=')[1], 5, 1, 100);
const APPLY_CHAPTER_LIMIT = boundedNumber(args.find((arg) => arg.startsWith('--chapter-limit='))?.split('=')[1], 0, 0, 1000);
const REPAIR_PAGE_COUNTS = args.includes('--repair-page-counts');
const SOURCE_HOST = new URL(BASE_URL).hostname.toLowerCase();

let supabase;
let objectStore;
let publicImagesUrl;
let bucket;
let artworkOverrides = {};

function boundedNumber(raw, fallback, min, max) {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

function log(level, message) {
  const stamp = new Date().toISOString();
  console[level === 'error' ? 'error' : 'log'](`[${stamp}] [${level.toUpperCase()}] ${message}`);
}

function usage() {
  console.log(`MahoraPeak Scraper v65\n\nUsage:\n  npm start -- [--dry-run] [--limit=1] [URL ...]\n  npm run v65 -- --apply [--limit=1] [--chapter-limit=1] [URL ...]\n  npm run v65 -- --apply --repair-page-counts [URL ...]\n  npm run v65 -- --apply --artwork-only [URL ...]\n\nDefault mode only reads source pages and the database. --apply enables database and image-store writes.\n--chapter-limit bounds live chapter imports. --repair-page-counts compares stored pages against the source. --artwork-only updates series artwork without importing chapters.\nIf no URL is supplied, URLs are read from url.txt.`);
}

async function loadArtworkOverrides() {
  try {
    artworkOverrides = JSON.parse(await fs.readFile(ARTWORK_OVERRIDES_FILE, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw new Error(`Artwork override dosyası okunamadı: ${error.message}`);
  }
}

function requireSafeSourceUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`Geçersiz seri adresi: ${raw}`);
  }
  if (url.protocol !== 'https:' || url.hostname.toLowerCase() !== SOURCE_HOST) {
    throw new Error(`Yalnızca yapılandırılmış HTTPS kaynak alan adı kullanılabilir: ${SOURCE_HOST}`);
  }
  return url.href;
}

async function loadTargets() {
  const lines = positional.length
    ? positional
    : (await fs.readFile(INPUT_FILE, 'utf8')).split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  const targets = [...new Set(lines.map(requireSafeSourceUrl))];
  if (!targets.length) throw new Error(`İşlenecek adres bulunamadı. ${INPUT_FILE} dosyasına seri adresleri ekle.`);
  return SERIES_LIMIT > 0 ? targets.slice(0, SERIES_LIMIT) : targets;
}

function configureServices() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    if (APPLY) throw new Error('Canlı kayıt için scraper/.env içinde SUPABASE_URL ve SUPABASE_SERVICE_KEY gerekli.');
    log('warn', 'Supabase ayarları yok; deneme modu kaynak verilerini tarayıp kayıt önizlemesi yapacak.');
  } else {
    supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
  }

  if (!APPLY) return;

  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  bucket = process.env.R2_BUCKET || process.env.R2_BUCKET_NAME;
  // The legacy bucket has a public development hostname. It is not a secret;
  // deployments can override it with R2_PUBLIC_URL for a custom domain.
  publicImagesUrl = (process.env.R2_PUBLIC_URL || 'https://pub-56389f4fc14f4af4b80a25136a28126e.r2.dev').replace(/\/$/, '');
  const endpoint = process.env.R2_ENDPOINT || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');
  const missing = [
    ['R2_ACCOUNT_ID or R2_ENDPOINT', endpoint],
    ['R2_ACCESS_KEY_ID', accessKeyId],
    ['R2_SECRET_ACCESS_KEY', secretAccessKey],
    ['R2_BUCKET or R2_BUCKET_NAME', bucket],
    ['R2_PUBLIC_URL', publicImagesUrl],
  ].filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) throw new Error(`R2 yapılandırması eksik: ${missing.join(', ')}`);

  objectStore = new S3Client({
    region: 'auto',
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });
}

async function scrapeSeries(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('h1', { timeout: 20000 });
  const data = await page.evaluate(async (sourceHost) => {
    const readImage = (img) => img?.getAttribute('data-src') || img?.getAttribute('data-lazy-src') || img?.getAttribute('data-litespeed-src') || img?.currentSrc || img?.src || '';
    const isTRManga = location.hostname === 'trmanga.com';
    const isOkutoon = location.hostname === 'okutoon.social' || location.hostname.endsWith('.okutoon.social');
    const title = (isTRManga || isOkutoon ? document.querySelector('h1') : document.querySelector('.post-title h1, h1'))?.textContent?.trim() || '';
    const cover = (isTRManga || isOkutoon)
      ? document.querySelector('meta[property="og:image"]')?.content || readImage(document.querySelector('.wt-cover'))
      : readImage(document.querySelector('.summary_image img, .poster img, .wp-post-image, .ts-post-image'));
    const heroCandidates = [];
    const addHero = (value) => {
      const match = String(value || '').match(/url\(["']?(.*?)["']?\)/i);
      const candidate = match ? match[1] : value;
      if (candidate && /^https:\/\//i.test(candidate) && !heroCandidates.includes(candidate)) heroCandidates.push(candidate);
    };
    for (const selector of ['.bigbanner', '.big-banner', '.manga-banner', '.series-banner', '.detail-banner', '[data-background]']) {
      const node = document.querySelector(selector);
      if (!node) continue;
      addHero(getComputedStyle(node).backgroundImage || node.getAttribute('data-background'));
    }
    addHero(document.querySelector('meta[property="og:image"]')?.content);
    const description = ((isTRManga || isOkutoon) ? document.querySelector('meta[property="og:description"]')?.content : '') ||
      document.querySelector('.description-summary, .summary__content, .entry-content p, .summary')?.textContent?.trim() || '';
    const genres = [...document.querySelectorAll(isOkutoon ? '.sd-g a[href*="/tur/"]' : isTRManga ? 'a[href*="/tur/"]' : 'a[href*="manga-genre"], .genres-content a, .mgen a')]
      .map((node) => node.textContent.trim()).filter(Boolean);
    const altTitles = [...document.querySelectorAll('.post-content_item')].flatMap((item) => {
      const label = item.querySelector('.summary-heading')?.textContent?.trim() || '';
      if (!/other names|alternative titles|also known as|diğer isim|alternatif isim/i.test(label)) return [];
      return (item.querySelector('.summary-content')?.textContent || '').split(/[\n,;|]+/).map((value) => value.trim()).filter(Boolean);
    });
    const body = document.body.innerText.toLocaleLowerCase();
    const status = /completed|tamamlandı|bitti/.test(body) ? 'Tamamlandı' : /ongoing|devam ediyor|güncel/.test(body) ? 'Devam Ediyor' : 'Bilinmiyor';
    const parseChapters = (root) => [...root.querySelectorAll('.wp-manga-chapter a, .listing-chapters_wrap a, #chapterlist a, .cl_list a, .chl .chs a[href*="/bolum-"]')]
      .map((link) => {
        let chapterUrl;
        try {
          chapterUrl = new URL(link.href, location.href);
          const ampPrefix = `/c/s/${sourceHost}/`;
          if (chapterUrl.hostname.endsWith('.cdn.ampproject.org') && chapterUrl.pathname.startsWith(ampPrefix)) {
            chapterUrl = new URL(`https://${sourceHost}/${chapterUrl.pathname.slice(ampPrefix.length)}`);
          }
        } catch { return null; }
        const href = chapterUrl.href;
        const text = link.textContent.trim();
        if (chapterUrl.hostname.toLowerCase() !== sourceHost) return null;
        const match = text.match(/^\s*(\d+(?:[.,]\d+)?)/) ||
          `${text} ${href}`.match(/(?:bolum|chapter)[\s\-_]*(\d+(?:[.-]\d+)?)/i) || text.match(/(\d+(?:[.,]\d+)?)/);
        const number = match ? Number(match[1].replace(',', '.').replace(/-(\d+)$/, '.$1')) : 0;
        return number > 0 ? { href, number, title: text } : null;
      }).filter(Boolean);
    let chapters = isTRManga
      ? [...document.querySelectorAll('a[href*="/webtoon/"]')].map((link) => {
        const href = link.href;
        const text = link.textContent.trim();
        let number = 0;
        try {
          const chapterUrl = new URL(href);
          const currentPath = location.pathname.replace(/\/+$/, '');
          if (chapterUrl.hostname.toLowerCase() !== sourceHost || !chapterUrl.pathname.startsWith(`${currentPath}/`)) return null;
          const lastSegment = chapterUrl.pathname.split('/').filter(Boolean).at(-1);
          number = Number(lastSegment);
        } catch { return null; }
        return number > 0 ? { href, number, title: text } : null;
      }).filter(Boolean)
      : parseChapters(document);

    // Madara temalı siteler bölüm listesini ilk HTML yerine bu uç noktadan POST ile getirir.
    if (!chapters.length && document.querySelector('#manga-chapters-holder')) {
      const response = await fetch(new URL('ajax/chapters/', location.href), {
        method: 'POST',
        credentials: 'same-origin',
      });
      if (response.ok) {
        const html = await response.text();
        const chapterDocument = new DOMParser().parseFromString(html, 'text/html');
        chapters = parseChapters(chapterDocument);
      }
    }
    const unique = [...new Map(chapters.map((chapter) => [chapter.number, chapter])).values()]
      .sort((a, b) => a.number - b.number);
    return { title, altTitles, cover, heroCandidates, description, genres: [...new Set(genres)], status, chapters: unique };
  }, SOURCE_HOST);

  if (!data.title || data.title.length < 2) throw new Error('Seri başlığı bulunamadı; sayfa yapısı değişmiş olabilir.');
  if (!data.chapters.length) throw new Error('Bölüm listesi bulunamadı; kayıt güvenlik için durduruldu.');

  const sourceTitle = data.title;
  data.sourceTitle = sourceTitle;
  // Prefer a high-confidence MAL result for the English/original title and
  // cover. Keep the source title and cover as safe fallbacks.
  if (USE_MAL_COVERS) {
    const malCover = await findMalCover([...(data.altTitles || []), data.title]);
    if (malCover) {
      data.cover = malCover.url;
      data.coverReferer = 'https://myanimelist.net/';
      data.malId = malCover.id;
      data.coverSource = 'mal';
      if (malCover.englishTitle) data.title = malCover.englishTitle;
    } else {
      data.coverReferer = new URL(url).origin + '/';
      data.coverSource = 'source';
      log('warn', `${data.title}: MyAnimeList için güvenilir başlık eşleşmesi bulunamadı; kaynak afişi kullanılacak.`);
    }
  } else {
    data.coverReferer = new URL(url).origin + '/';
    data.coverSource = 'source';
  }
  if (data.coverSource === 'source') {
    const naverCover = await findNaverCover([...(data.altTitles || []), sourceTitle]);
    if (naverCover) {
      data.cover = naverCover.cover;
      data.coverReferer = 'https://comic.naver.com/';
      data.coverSource = 'naver';
      data.naverId = naverCover.id;
      log('info', `${sourceTitle}: Naver Webtoon özgün kapağı eşleşti (#${naverCover.id}).`);
    }
  }
  const artworkOverride = findArtworkOverride(sourceTitle);
  if (artworkOverride) {
    const officialArtwork = await fetchOfficialArtwork(artworkOverride, data.title);
    if (officialArtwork) {
      const overrideCover = artworkOverride.coverUrl || officialArtwork.cover;
      if (data.coverSource !== 'mal' && overrideCover) {
        data.cover = overrideCover;
        data.coverReferer = artworkOverride.coverReferer || officialArtwork.referer;
        data.coverSource = 'official';
      }
      data.heroCandidates = [
        ...officialArtwork.heroCandidates.map((candidate) => ({ url: candidate, referer: officialArtwork.referer })),
        ...(data.heroCandidates || []).map((candidate) => ({ url: candidate, referer: data.sourceReferer })),
      ];
      log('info', `${data.title}: onaylı ${artworkOverride.provider} görsel kaynağı kullanılıyor.`);
    }
    if (!data.malId && artworkOverride.englishTitle) data.title = artworkOverride.englishTitle;
  }
  if (!data.cover || !/^https:\/\//i.test(data.cover)) throw new Error('MAL veya kaynak üzerinde güvenli bir kapak görseli bulunamadı; kayıt durduruldu.');
  data.sourceUrl = url;
  data.sourceReferer = new URL(url).origin + '/';
  data.heroBg = await findHeroBackground(data);
  return data;
}

function normalizeTitle(value) {
  return String(value || '').replace(/ı/g, 'i').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('en').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function titleSimilarity(left, right) {
  const a = normalizeTitle(left);
  const b = normalizeTitle(right);
  if (!a || !b) return 0;
  if (a === b) return 1;
  // Dice similarity over character bigrams tolerates punctuation and small
  // spelling differences without accepting weak substring matches.
  const grams = (text) => {
    const out = new Set();
    for (let i = 0; i < text.length - 1; i += 1) out.add(text.slice(i, i + 2));
    return out;
  };
  const leftGrams = grams(a);
  const rightGrams = grams(b);
  let common = 0;
  for (const gram of leftGrams) if (rightGrams.has(gram)) common += 1;
  return (2 * common) / (leftGrams.size + rightGrams.size);
}

async function findMalCover(titles) {
  for (const title of [...new Set(titles.map((value) => String(value || '').trim()).filter(Boolean))]) {
    const response = await axios.get('https://api.jikan.moe/v4/manga', {
      params: { q: title, limit: 10, sfw: true },
      timeout: 7000,
      headers: { 'User-Agent': 'MahoraPeakScraper/1.2 (MAL cover metadata lookup)' },
      validateStatus: (status) => status === 200 || status === 429,
    }).catch((error) => {
      log('warn', `MyAnimeList afiş araması zaman aşımına uğradı/başarısız (${title}): ${error.message}`);
      return null;
    });
    if (!response || response.status !== 200) continue;

    const matches = (response.data?.data || []).map((entry) => {
      const entryTitles = [entry.title, entry.title_english, entry.title_japanese, ...(entry.title_synonyms || [])].filter(Boolean);
      const similarity = Math.max(...entryTitles.map((candidate) => titleSimilarity(title, candidate)), 0);
      const image = entry.images?.webp?.large_image_url || entry.images?.jpg?.large_image_url ||
        entry.images?.webp?.image_url || entry.images?.jpg?.image_url;
      return { id: entry.mal_id, similarity, image, englishTitle: entry.title_english || '' };
    }).filter((entry) => entry.id && entry.image && /^https:\/\/(?:\w+\.)?myanimelist\.net\//i.test(entry.image))
      .sort((a, b) => b.similarity - a.similarity);

    const best = matches[0];
    const runnerUp = matches[1];
    if (best && best.similarity >= 0.92 && (!runnerUp || best.similarity - runnerUp.similarity >= 0.04)) {
      log('info', `${title}: MAL manga #${best.id} afişi eşleşti (${best.similarity.toFixed(2)}).`);
      return { id: best.id, url: best.image, englishTitle: best.englishTitle };
    }
  }
  return null;
}

async function findNaverCover(titles) {
  for (const title of [...new Set(titles.map((value) => String(value || '').trim()).filter(Boolean))]) {
    try {
      const response = await axios.get('https://comic.naver.com/api/search/webtoon', {
        params: { keyword: title },
        timeout: 7000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36',
          'Accept-Language': 'ko',
          Referer: 'https://comic.naver.com/',
        },
      });
      const matches = (response.data?.searchList || []).map((entry) => ({
        id: Number(entry.titleId),
        title: String(entry.titleName || '').trim(),
        cover: entry.thumbnailUrl || entry.posterThumbnailUrl || '',
        similarity: titleSimilarity(title, entry.titleName),
      })).filter((entry) => entry.id && entry.title && /^https:\/\/image-comic\.pstatic\.net\//i.test(entry.cover))
        .sort((a, b) => b.similarity - a.similarity);
      const best = matches[0];
      const runnerUp = matches[1];
      if (best && best.similarity >= 0.96 && (!runnerUp || best.similarity - runnerUp.similarity >= 0.04)) {
        return best;
      }
    } catch (error) {
      log('warn', `${title}: Naver Webtoon özgün kapak araması başarısız (${error.message}).`);
    }
  }
  return null;
}

function findArtworkOverride(title) {
  const override = artworkOverrides[normalizeTitle(title)];
  if (!override || override.provider !== 'webtoon') return null;
  try {
    const url = new URL(override.url);
    if (url.protocol !== 'https:' || !/(^|\.)webtoons\.com$/i.test(url.hostname)) return null;
    let coverUrl = '';
    if (override.coverUrl) {
      const cover = new URL(override.coverUrl);
      if (cover.protocol !== 'https:' || !/(^|\.)image-comic\.pstatic\.net$/i.test(cover.hostname)) return null;
      coverUrl = cover.href;
    }
    return { ...override, url: url.href, coverUrl };
  } catch {
    return null;
  }
}

async function fetchOfficialArtwork(override, title) {
  try {
    const response = await axios.get(override.url, {
      timeout: 15000,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MahoraPeakScraper/1.2)' },
    });
    const html = String(response.data || '');
    const urls = [...new Set((html.match(/https?:\\?\/\\?\/(?:s?webtoon-phinf)\.pstatic\.net[^\"'<>\s]+/gi) || [])
      .map((url) => url.replace(/\\\//g, '/').replace(/&amp;/g, '&'))
      .filter((url) => /^https:\/\/(?:s?webtoon-phinf)\.pstatic\.net\//i.test(url)))];
    const cover = urls.find((url) => /Thumb_Poster\.jpg/i.test(url))?.split('?')[0] ||
      html.match(/<meta[^>]+property=[\"']og:image[\"'][^>]+content=[\"']([^\"']+)/i)?.[1] || null;
    const heroCandidates = urls.filter((url) => /EpisodeList_PC_(?:BG\.jpg|Character\.(?:png|jpg))/i.test(url));
    if (!cover && !heroCandidates.length) return null;
    log('info', `${title}: resmi WEBTOON sayfasından poster ${cover ? 've' : 'ya da'} ${heroCandidates.length} yatay görsel bulundu.`);
    return { cover, heroCandidates, referer: 'https://www.webtoons.com/' };
  } catch (error) {
    log('warn', `${title}: onaylı görsel sayfası okunamadı (${error.message}).`);
    return null;
  }
}

async function downloadRawImage(url, referer) {
  if (!/^https:\/\//i.test(url)) throw new Error('Güvensiz görsel adresi.');
  const response = await axios.get(url, {
    responseType: 'arraybuffer', timeout: 20000, maxContentLength: 30 * 1024 * 1024,
    maxBodyLength: 30 * 1024 * 1024,
    headers: {
      Referer: referer,
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36',
    },
  });
  const contentType = String(response.headers['content-type'] || '').toLowerCase();
  if (!contentType.startsWith('image/')) throw new Error('Görsel adresi bir resim döndürmedi.');
  return Buffer.from(response.data);
}

async function findHeroBackground(series) {
  const sourceReferer = series.sourceReferer || new URL(series.sourceUrl).origin + '/';
  const candidates = (series.heroCandidates || []).slice(0, 6).map((candidate) => typeof candidate === 'string'
    ? { url: candidate, referer: sourceReferer }
    : candidate);
  if (series.malId && USE_MAL_HERO) {
    try {
      await delay(450);
      const response = await axios.get(`https://api.jikan.moe/v4/manga/${series.malId}/pictures`, { timeout: 12000 });
      const pictures = (response.data?.data || []).slice(0, 8);
      for (const picture of pictures) {
        const image = picture.webp?.large_image_url || picture.jpg?.large_image_url || picture.webp?.image_url || picture.jpg?.image_url;
        if (image && /^https:\/\/(?:\w+\.)?myanimelist\.net\//i.test(image)) candidates.push({ url: image, referer: 'https://myanimelist.net/' });
      }
    } catch (error) {
      log('warn', `${series.title}: MAL arka plan görselleri alınamadı; sayfadaki görseller deneniyor (${error.message}).`);
    }
  }

  let best = null;
  for (const candidate of candidates.slice(0, 7)) {
    try {
      const buffer = await downloadRawImage(candidate.url, candidate.referer);
      const metadata = await sharp(buffer, { limitInputPixels: 80_000_000 }).metadata();
      const width = metadata.width || 0;
      const height = metadata.height || 0;
      const ratio = width / Math.max(1, height);
      if (width < 960 || height < 240 || ratio < 1.4 || ratio > 7) continue;
      const score = width * height / (1 + Math.abs(ratio - (16 / 9)));
      if (!best || score > best.score) best = { buffer, width, height, score, url: candidate.url };
    } catch (error) {
      log('warn', `${series.title}: arka plan adayı atlandı (${error.message}).`);
    }
  }
  if (!best) {
    try {
      const buffer = await downloadRawImage(series.cover, series.coverReferer || sourceReferer);
      const metadata = await sharp(buffer, { limitInputPixels: 80_000_000 }).metadata();
      log('warn', `${series.title}: yatay banner bulunamadı; internetten alınan seri kapağından yumuşak arka plan üretilecek.`);
      return { buffer, width: metadata.width || 0, height: metadata.height || 0, sourceUrl: series.cover, coverFallback: true };
    } catch (error) {
      log('warn', `${series.title}: yatay banner ve kapak yedeği alınamadı (${error.message}).`);
      return null;
    }
  }
  log('info', `${series.title}: arka plan seçildi (${best.width}×${best.height}); 3840×2160 WebP hazırlanacak.`);
  return { buffer: best.buffer, width: best.width, height: best.height, sourceUrl: best.url };
}

async function make4kHero(buffer, blurAsCoverFallback = false) {
  const source = sharp(buffer, { limitInputPixels: 80_000_000 }).rotate();
  const metadata = await source.metadata();
  const ratio = (metadata.width || 1) / Math.max(1, metadata.height || 1);
  if (blurAsCoverFallback && ratio < 1.4) {
    return sharp(buffer, { limitInputPixels: 80_000_000 }).rotate()
      .resize(3840, 2160, { fit: 'cover', position: 'attention', kernel: 'lanczos3' })
      .blur(42).modulate({ brightness: 0.48, saturation: 0.82 })
      .webp({ quality: 88, effort: 5 }).toBuffer();
  }
  if (ratio > 2.6) {
    const background = await sharp(buffer, { limitInputPixels: 80_000_000 }).rotate()
      .resize(3840, 2160, { fit: 'cover', position: 'attention', kernel: 'lanczos3' })
      .blur(36).modulate({ brightness: 0.58 }).png().toBuffer();
    const foreground = await sharp(buffer, { limitInputPixels: 80_000_000 }).rotate()
      .resize({ width: 3840, fit: 'inside', kernel: 'lanczos3' }).png().toBuffer();
    const foregroundMeta = await sharp(foreground).metadata();
    const top = Math.max(0, Math.round((2160 - (foregroundMeta.height || 0)) / 2));
    return sharp(background).composite([{ input: foreground, left: 0, top }])
      .webp({ quality: 90, effort: 5 }).toBuffer();
  }
  return source.resize(3840, 2160, { fit: 'cover', position: 'attention', kernel: 'lanczos3' })
    .webp({ quality: 90, effort: 5 }).toBuffer();
}

async function scrapeChapterPages(page, chapterUrl) {
  await page.goto(chapterUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await delay(350);
  await page.evaluate(async () => {
    for (let index = 0; index < 8; index += 1) {
      window.scrollBy(0, Math.max(window.innerHeight, 700));
      await new Promise((resolve) => setTimeout(resolve, 180));
    }
    window.scrollTo(0, 0);
  });
  return page.evaluate(() => {
    if (location.hostname === 'okutoon.social' || location.hostname.endsWith('.okutoon.social')) {
      const urls = [...document.querySelectorAll('amp-img[src]')]
        .map((image) => image.getAttribute('src')?.trim() || '')
        .filter((url) => /^https:\/\/[^/]+\.okutoon\.social\/v1\//i.test(url));
      return [...new Set(urls)];
    }
    if (location.hostname === 'trmanga.com') {
      const urls = [...document.querySelectorAll('img[src*="cdn.trmanga.com/images/"]')]
        .map((img) => (img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || img.currentSrc || img.src || '').trim())
        .filter((url) => /^https:\/\/cdn\.trmanga\.com\/images\//i.test(url));
      return [...new Set(urls)];
    }
    const selectors = ['#readerarea img', '.reading-content img', '#imgs img', '.page-break img', '#reader-area img', '.wp-manga-chapter-img'];
    let nodes = [];
    for (const selector of selectors) {
      nodes = [...document.querySelectorAll(selector)];
      if (nodes.length) break;
    }
    const urls = nodes.map((img) => (img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || img.getAttribute('data-litespeed-src') || img.currentSrc || img.src || '').trim())
      .filter((url) => /^https:\/\//i.test(url) && !/logo|loading|avatar|data:image/i.test(url));
    return [...new Set(urls)];
  });
}

async function fetchImage(url, referer) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 30000,
        maxContentLength: 25 * 1024 * 1024,
        maxBodyLength: 25 * 1024 * 1024,
        headers: {
          Referer: referer,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36',
        },
      });
      const output = await sharp(response.data, { limitInputPixels: 50_000_000 })
        .rotate().webp({ quality: 90, effort: 4 }).toBuffer();
      if (output.length < 1024) throw new Error('Görsel dosyası beklenenden küçük.');
      return output;
    } catch (error) {
      lastError = error;
      if (attempt < 2) await delay(700 * (2 ** attempt));
    }
  }
  throw lastError;
}

function safePathPart(value) {
  const safe = value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80);
  const stem = safe || 'mahorapeak_series';
  const suffix = createHash('sha256').update(value).digest('hex').slice(0, 8);
  return `${stem.slice(0, 70)}_${suffix}`;
}

async function putImage(key, buffer) {
  await objectStore.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: buffer,
    ContentType: 'image/webp',
    CacheControl: 'public, max-age=31536000, immutable',
  }));
  return `${publicImagesUrl}/${key.split('/').map(encodeURIComponent).join('/')}`;
}

async function findSeries(title) {
  const { data, error } = await supabase.from('series').select('id,title,slug,cover,hero_bg,description,genre,status')
    .eq('title', title).limit(1);
  if (error) throw new Error(`Seri veritabanında aranamadı: ${error.message}`);
  return data?.[0] || null;
}

async function findChapters(seriesId) {
  const { data, error } = await supabase.from('chapters').select('id,number,pages').eq('series_id', seriesId).order('number');
  if (error) throw new Error(`Bölümler veritabanından okunamadı: ${error.message}`);
  return data || [];
}

async function ensureSeries(series, coverUrl) {
  const existing = await findSeries(series.title) || (series.sourceTitle ? await findSeries(series.sourceTitle) : null);
  if (existing) {
    const patch = {};
    if (existing.title !== series.title) {
      patch.title = series.title;
      patch.slug = safePathPart(series.title);
    }
    if (!existing.cover && coverUrl && !['mal', 'official'].includes(series.coverSource)) patch.cover = coverUrl;
    if (!existing.description && series.description) patch.description = series.description;
    if ((!existing.genre || existing.genre.length === 0) && series.genres.length) patch.genre = series.genres;
    if ((!existing.status || existing.status === 'Bilinmiyor') && series.status !== 'Bilinmiyor') patch.status = series.status;
    if (Object.keys(patch).length) {
      const { error } = await supabase.from('series').update(patch).eq('id', existing.id);
      if (error) throw new Error(`Seri metaverisi güncellenemedi: ${error.message}`);
    }
    return existing.id;
  }

  const { data, error } = await supabase.from('series').insert({
    title: series.title,
    slug: safePathPart(series.title),
    cover: ['mal', 'official'].includes(series.coverSource) ? '' : coverUrl,
    hero_bg: series.heroBg?.url || '',
    description: series.description || '',
    genre: series.genres.length ? series.genres : [],
    status: series.status,
    reads_num: 0,
    rating: 0,
  }).select('id').single();
  if (error) throw new Error(`Seri eklenemedi: ${error.message}`);
  return data.id;
}

async function updateSeriesCover(seriesId, coverUrl) {
  const { error } = await supabase.from('series').update({ cover: coverUrl }).eq('id', seriesId);
  if (error) throw new Error(`Seri kapağı güncellenemedi: ${error.message}`);
}

async function updateSeriesHero(seriesId, heroUrl) {
  const { error } = await supabase.from('series').update({ hero_bg: heroUrl }).eq('id', seriesId);
  if (error) throw new Error(`Seri arka planı güncellenemedi: ${error.message}`);
}

async function saveChapter(seriesId, chapter, existing, pageUrls, seriesTitle, chapterPage) {
  const keyTitle = safePathPart(seriesTitle);
  const keyNumber = String(chapter.number).replace('.', '_');
  const limit = pLimit(PAGE_CONCURRENCY);
  const results = await Promise.allSettled(pageUrls.map((url, index) => limit(async () => {
    const buffer = await fetchImage(url, new URL(chapterPage).origin + '/');
    return { index, key: `manga/${keyTitle}/ch_${keyNumber}/${String(index + 1).padStart(3, '0')}.webp`, buffer };
  })));
  const ready = results.filter((result) => result.status === 'fulfilled').map((result) => result.value);
  const failedPages = results.flatMap((result, index) => result.status === 'rejected'
    ? [{ url: pageUrls[index], reason: result.reason?.message || 'bilinmeyen hata' }]
    : []);
  if (failedPages.length) {
    log('warn', `Bölüm ${chapter.number}: ${failedPages.length} görsel indirilemedi. İlk örnekler: ${failedPages.slice(0, 5).map(({ url, reason }) => `${url} (${reason})`).join(' | ')}`);
  }
  if (ready.length < pageUrls.length) {
    throw new Error(`Yalnızca ${ready.length}/${pageUrls.length} sayfa hazırlanabildi; eksik bölüm kaydı önlenerek mevcut kayıt korundu.`);
  }
  const uploaded = await Promise.allSettled(ready.map(async ({ index, key, buffer }) => ({ index, key, url: await putImage(key, buffer) })));
  const good = uploaded.filter((result) => result.status === 'fulfilled').map((result) => result.value);
  if (good.length < pageUrls.length) {
    await Promise.allSettled(good.map(({ key }) => objectStore.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))));
    throw new Error(`Yalnızca ${good.length}/${pageUrls.length} sayfa depoya kaydedilebildi; eksik bölüm kaydı önlenerek mevcut kayıt korundu.`);
  }
  const pages = good.sort((a, b) => a.index - b.index).map((item) => item.url);

  if (existing) {
    const { error } = await supabase.from('chapters').update({ pages }).eq('id', existing.id);
    if (error) throw new Error(`Bozuk bölüm onarılamadı: ${error.message}`);
    return 'repaired';
  }
  const { error } = await supabase.from('chapters').insert({
    series_id: seriesId,
    number: chapter.number,
    title: chapter.title || `${seriesTitle} - Bölüm ${chapter.number}`,
    pages,
    is_premium: false,
  });
  if (error) throw new Error(`Bölüm eklenemedi: ${error.message}`);
  return 'created';
}

async function processSeries(browser, url, index, total) {
  const page = await browser.newPage();
  page.setDefaultNavigationTimeout(60000);
  try {
    log('info', `(${index}/${total}) Kaynak taranıyor: ${url}`);
    const series = await scrapeSeries(page, url);
    log('info', `${series.title}: ${series.chapters.length} bölüm bulundu; ${series.genres.length} tür.`);

    let existingSeries = null;
    let knownChapters = [];
    if (supabase) {
      try {
        series.sourceTitle = series.sourceTitle || series.title;
        existingSeries = await findSeries(series.title) || await findSeries(series.sourceTitle);
        if (existingSeries) knownChapters = await findChapters(existingSeries.id);
      } catch (error) {
        if (APPLY) throw error;
        log('warn', `Veritabanı denetimi atlandı: ${error.message}`);
      }
    }
    const knownMap = new Map(knownChapters.map((chapter) => [Number(chapter.number), chapter]));
    let candidates = series.chapters.filter((chapter) => {
      const current = knownMap.get(chapter.number);
      return !current || !Array.isArray(current.pages) || current.pages.length < MIN_PAGES || (REPAIR_PAGE_COUNTS && Array.isArray(current.pages));
    });
    if (ARTWORK_ONLY) candidates = [];
    else if (APPLY && APPLY_CHAPTER_LIMIT > 0) candidates = candidates.slice(0, APPLY_CHAPTER_LIMIT);
    log('info', `${existingSeries ? 'Mevcut seri' : 'Yeni seri'}; ${candidates.length} yeni/eksik bölüm adayı.`);

    if (!APPLY) {
      let previewPages = 0;
      const previewChapters = candidates.slice(0, PREVIEW_CHAPTER_LIMIT);
      for (const chapter of previewChapters) {
        await delay(REQUEST_DELAY_MS);
        const urls = await scrapeChapterPages(page, chapter.href);
        previewPages += urls.length;
        const savedPages = knownMap.get(chapter.number)?.pages?.length;
        const stored = Number.isFinite(savedPages) ? `; kayıtlı ${savedPages}${savedPages < urls.length ? `, ${urls.length - savedPages} eksik` : ''}` : '';
        log(urls.length >= MIN_PAGES ? 'info' : 'warn', `Önizleme: Bölüm ${chapter.number}, kaynakta ${urls.length} sayfa${stored}${urls.length < MIN_PAGES ? ' — yetersiz, kayda uygun değil' : ''}.`);
      }
      log('info', `Deneme tamamlandı: ${series.title}; ${previewPages} sayfa bulundu, ${Math.max(0, candidates.length - previewChapters.length)} aday bölüm önizleme sınırı nedeniyle taranmadı. Hiçbir görsel veya veritabanı kaydı değiştirilmedi.`);
      return;
    }

    // Insert the database row before uploading. A rejected database write must
    // not leave a new, unreferenced cover image in object storage.
    let coverUrl = existingSeries?.cover || series.cover;
    const seriesId = await ensureSeries(series, coverUrl);
    const hasStoredCover = Boolean(existingSeries?.cover && existingSeries.cover.startsWith(`${publicImagesUrl}/`));
    if (['mal', 'official'].includes(series.coverSource) || !hasStoredCover) {
      const coverBuffer = await fetchImage(series.cover, series.coverReferer || new URL(url).origin + '/');
      const coverHash = createHash('sha256').update(coverBuffer).digest('hex').slice(0, 12);
      const coverPath = `manga/${safePathPart(series.title)}/cover-${coverHash}.webp`;
      coverUrl = await putImage(coverPath, coverBuffer);
      await updateSeriesCover(seriesId, coverUrl);
    }
    if (series.heroBg && !existingSeries?.hero_bg) {
      const heroBuffer = await make4kHero(series.heroBg.buffer, series.heroBg.coverFallback);
      const heroHash = createHash('sha256').update(heroBuffer).digest('hex').slice(0, 12);
      const heroPath = `manga/${safePathPart(series.title)}/hero-4k-${heroHash}.webp`;
      const heroUrl = await putImage(heroPath, heroBuffer);
      await updateSeriesHero(seriesId, heroUrl);
    }
    if (ARTWORK_ONLY) {
      log('info', `${series.title}: artwork-only tamamlandı; bölüm aktarımı yapılmadı.`);
      return;
    }
    const chapterMap = new Map(knownChapters.map((chapter) => [Number(chapter.number), chapter]));

    for (const chapter of candidates) {
      await delay(REQUEST_DELAY_MS);
      try {
        const pageUrls = await scrapeChapterPages(page, chapter.href);
        if (pageUrls.length < MIN_PAGES) {
          log('warn', `Bölüm ${chapter.number} atlandı: ${pageUrls.length} sayfa bulundu.`);
          continue;
        }
        const existing = chapterMap.get(chapter.number);
        if (REPAIR_PAGE_COUNTS && Array.isArray(existing?.pages) && existing.pages.length >= pageUrls.length) {
          log('info', `Bölüm ${chapter.number}: kayıt tam (${existing.pages.length}/${pageUrls.length}), atlandı.`);
          continue;
        }
        const result = await saveChapter(seriesId, chapter, existing, pageUrls, series.title, chapter.href);
        log('info', `Bölüm ${chapter.number}: ${result === 'repaired' ? 'onarım tamamlandı' : 'eklendi'} (${pageUrls.length} sayfa).`);
      } catch (error) {
        log('error', `${series.title} / Bölüm ${chapter.number}: ${error.message}`);
      }
    }
  } finally {
    await page.close().catch(() => {});
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  if (HELP) return usage();
  await loadArtworkOverrides();
  const targets = await loadTargets();
  configureServices();
  if (APPLY && !supabase) throw new Error('Canlı kayıt için Supabase bağlantısı kurulamadı.');

  log('info', `MahoraPeak Scraper v65 başladı — mod: ${APPLY ? 'CANLI YAZMA' : 'DENEME (yalnızca okuma)'}`);
  log('info', `${targets.length} seri kuyruğa alındı; seri paralelliği ${SERIES_CONCURRENCY}, bölüm paralelliği ${PAGE_CONCURRENCY}, istek aralığı ${REQUEST_DELAY_MS} ms.`);
  if (!APPLY) log('warn', 'Veritabanı ve görsel deposuna yazma kapalı. Canlı kayıt yalnızca --apply ile açılır.');

  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] });
  let failed = 0;
  try {
    const seriesLimit = pLimit(SERIES_CONCURRENCY);
    await Promise.all(targets.map((url, index) => seriesLimit(async () => {
      try {
        await processSeries(browser, url, index + 1, targets.length);
      } catch (error) {
        failed += 1;
        log('error', `${url}: ${error.message}`);
      }
    })));
  } finally {
    await browser.close();
    await objectStore?.destroy();
  }
  log(failed ? 'warn' : 'info', `İşlem bitti. ${targets.length - failed}/${targets.length} seri tarandı; ${failed} seri hata aldı.`);
  if (failed) process.exitCode = 1;
}

main().catch((error) => {
  log('error', error.message);
  process.exitCode = 1;
});
