const SOURCE_HOST = 'pub-56389f4fc14f4af4b80a25136a28126e.r2.dev';
export const SAMPLE_QUALITY_OPTION = {
  value: 'ai4k',
  label: '4K AI',
  description: 'Uzun kenarı 3840 piksele AI ile yükseltilmiş kopyalar. Ayrıntılar değişebilir.',
};

// Only enable the sample for the exact chapter and source pages that were processed.
export function getOnePieceSampleUrls(slug, chapter) {
  if (slug !== 'one-piece' || String(chapter?.id) !== '4187' ||
      Number(chapter.number) !== 1 || !Array.isArray(chapter.pages) || chapter.pages.length !== 51) return null;
  const urls = chapter.pages.map((source, index) => {
    try {
      const url = new URL(source);
      const file = String(index + 1).padStart(3, '0') + '.webp';
      if (url.protocol !== 'https:' || url.hostname !== SOURCE_HOST ||
          decodeURIComponent(url.pathname) !== '/manga/One Piece/ch_1/' + file) return null;
      return url.origin + '/manga/one-piece-ai-4k-v1/ch_1/' + file;
    } catch { return null; }
  });
  return urls.every(Boolean) ? urls : null;
}

export function normalizeSampleQuality(value) {
  return ['ai4k', 'original', 'balanced', 'sharp'].includes(value) ? value : 'ai4k';
}
