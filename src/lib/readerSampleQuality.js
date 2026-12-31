import readerAi4kManifest from './readerAi4kManifest.json' with { type: 'json' };

const SOURCE_HOST = 'pub-56389f4fc14f4af4b80a25136a28126e.r2.dev';
const MEDIA_ORIGIN = 'https://media.mahorapeak.com.tr';
const AI4K_SERIES = {
  'one-piece': { sourceTitle: 'One Piece', outputPrefix: 'one-piece-ai-4k-v1' },
  'jujutsu-kaisen': { sourceTitle: 'Jujutsu Kaisen', outputPrefix: 'jujutsu-kaisen-ai-4k-v1' },
  'initial_d_126668ef': { sourceTitle: 'initial_d_126668ef', outputPrefix: 'initial-d-ai-4k-v1' },
  'solo-leveling': { sourceTitle: 'Solo Leveling', outputPrefix: 'solo-leveling-ai-4k-v2' },
};

export const AI4K_QUALITY_OPTION = {
  value: 'ai4k',
  label: '4K AI',
  description: 'AI ile yüksek çözünürlüğe yükseltilmiş bölüm kopyaları.',
};

// Only offer AI 4K when the manifest covers the complete chapter.
export function getReaderAi4kUrls(slug, chapter) {
  const series = AI4K_SERIES[slug];
  const number = String(chapter?.number ?? '');
  if (!series || !number || !Array.isArray(chapter?.pages) ||
      readerAi4kManifest[slug]?.[number] !== chapter.pages.length) return null;
  const urls = chapter.pages.map(source => {
    try {
      const url = new URL(source);
      const sourcePath = decodeURIComponent(url.pathname);
      const sourcePrefix = `/manga/${series.sourceTitle}/`;
      const relativePath = sourcePath.slice(sourcePrefix.length);
      const chapterFolder = number.replace(/\./g, '_');
      if (url.protocol !== 'https:' || url.hostname !== SOURCE_HOST ||
          !sourcePath.startsWith(sourcePrefix) || !relativePath.startsWith(`ch_${chapterFolder}/`) ||
          relativePath.includes('..') || !relativePath.toLowerCase().endsWith('.webp')) return null;
      const encodedPath = relativePath.split('/').map(encodeURIComponent).join('/');
      return `${MEDIA_ORIGIN}/manga/${series.outputPrefix}/${encodedPath}`;
    } catch { return null; }
  });
  return urls.every(Boolean) ? urls : null;
}

export function normalizeSampleQuality(value) {
  return ['ai4k', 'original'].includes(value) ? value : 'ai4k';
}
