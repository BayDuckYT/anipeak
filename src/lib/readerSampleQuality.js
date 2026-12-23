import onePieceAi4kManifest from './onePieceAi4kManifest.json';

const SOURCE_HOST = 'pub-56389f4fc14f4af4b80a25136a28126e.r2.dev';
export const SAMPLE_QUALITY_OPTION = {
  value: 'ai4k',
  label: '4K AI',
  description: 'AI ile 3840 piksel uzun kenara yükseltilmiş bölüm kopyaları.',
};

// Only offer AI pages for chapters whose complete output set is in R2.
export function getOnePieceSampleUrls(slug, chapter) {
  const number = String(chapter?.number ?? '');
  if (slug !== 'one-piece' || !number || !Array.isArray(chapter.pages) ||
      onePieceAi4kManifest[number] !== chapter.pages.length) return null;
  const urls = chapter.pages.map(source => {
    try {
      const url = new URL(source);
      const sourcePath = decodeURIComponent(url.pathname);
      const sourcePrefix = '/manga/One Piece/';
      const relativePath = sourcePath.slice(sourcePrefix.length);
      if (url.protocol !== 'https:' || url.hostname !== SOURCE_HOST ||
          !sourcePath.startsWith(sourcePrefix) || !relativePath.startsWith(`ch_${number}/`) ||
          relativePath.includes('..') || !relativePath.toLowerCase().endsWith('.webp')) return null;
      const encodedPath = relativePath.split('/').map(encodeURIComponent).join('/');
      return `${url.origin}/manga/one-piece-ai-4k-v1/${encodedPath}`;
    } catch { return null; }
  });
  return urls.every(Boolean) ? urls : null;
}

export function normalizeSampleQuality(value) {
  return ['ai4k', 'original'].includes(value) ? value : 'ai4k';
}
