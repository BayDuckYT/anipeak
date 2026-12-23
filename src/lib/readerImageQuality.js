export const READER_QUALITY_OPTIONS = [
  { value: 'original', label: 'Orijinal', description: 'Kaynak görseli olduğu gibi gösterir.' },
  { value: 'balanced', label: 'Dengeli', description: 'Çizgilere hafif netlik uygular.' },
  { value: 'sharp', label: 'Keskin', description: 'Çizgi ve yazı kenarlarını daha belirgin gösterir.' },
];

export function normalizeReaderQuality(value) {
  return READER_QUALITY_OPTIONS.some(option => option.value === value) ? value : 'balanced';
}

export function readerQualityFilter(value) {
  if (value === 'balanced') return 'url(#mahora-reader-balanced)';
  if (value === 'sharp') return 'url(#mahora-reader-sharp)';
  return undefined;
}
