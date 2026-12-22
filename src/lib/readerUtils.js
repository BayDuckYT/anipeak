export function getChapterNeighbors(chapters, number) {
  let previous = null;
  let next = null;
  for (const chapter of chapters || []) {
    const value = Number(chapter.number);
    if (!Number.isFinite(value)) continue;
    if (value < number && (!previous || value > Number(previous.number))) previous = chapter;
    if (value > number && (!next || value < Number(next.number))) next = chapter;
  }
  return { previous, next };
}

export function parseChapterSlug(slug) {
  if (!/^bolum-\d+(?:\.\d+)?$/.test(slug || '')) return null;
  const value = Number(slug.slice(6));
  return Number.isFinite(value) && value >= 0 ? value : null;
}
