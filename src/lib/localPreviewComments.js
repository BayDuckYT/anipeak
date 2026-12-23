const storageKey = (seriesId, chapterNum) => {
  const hasChapterScope = chapterNum !== undefined && chapterNum !== null && String(chapterNum).trim() !== '' && Number.isFinite(Number(chapterNum));
  return `mahora-local-comments:v1:${Number(seriesId)}:${hasChapterScope ? Number(chapterNum) : 'all'}`;
};

const likesKey = (seriesId, chapterNum, userId) =>
  `${storageKey(seriesId, chapterNum)}:likes:${userId || 'guest'}`;

function readJson(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readLocalPreviewComments(seriesId, chapterNum) {
  const result = readJson(storageKey(seriesId, chapterNum), []);
  return Array.isArray(result) ? result : [];
}

export function saveLocalPreviewComment(seriesId, chapterNum, comment) {
  const comments = readLocalPreviewComments(seriesId, chapterNum);
  if (!writeJson(storageKey(seriesId, chapterNum), [comment, ...comments])) {
    throw new Error('Tarayıcı depolaması kullanılamıyor.');
  }
}

export function removeLocalPreviewComment(seriesId, chapterNum, commentId) {
  const comments = readLocalPreviewComments(seriesId, chapterNum);
  const idsToRemove = new Set([commentId]);
  comments.forEach(comment => {
    if (comment.parent_id === commentId) idsToRemove.add(comment.id);
  });
  if (!writeJson(storageKey(seriesId, chapterNum), comments.filter(comment => !idsToRemove.has(comment.id)))) {
    throw new Error('Tarayıcı depolaması kullanılamıyor.');
  }
  return idsToRemove;
}

export function readLocalPreviewLikes(seriesId, chapterNum, userId) {
  const result = readJson(likesKey(seriesId, chapterNum, userId), []);
  return Array.isArray(result) ? result : [];
}

export function toggleLocalPreviewLike(seriesId, chapterNum, userId, commentId) {
  const key = likesKey(seriesId, chapterNum, userId);
  const likes = new Set(readLocalPreviewLikes(seriesId, chapterNum, userId));
  const wasLiked = likes.has(commentId);
  wasLiked ? likes.delete(commentId) : likes.add(commentId);
  if (!writeJson(key, [...likes])) throw new Error('Tarayıcı depolaması kullanılamıyor.');
  return !wasLiked;
}
