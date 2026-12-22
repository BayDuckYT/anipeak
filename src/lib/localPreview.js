export const isLocalPreview = import.meta.env.MODE === 'local-preview'
  && typeof window !== 'undefined'
  && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

const activeMixKey = userId => `mahora-local-preview-active-mix:v1:${userId}`;

export function readLocalPreviewActiveMix(userId) {
  if (!isLocalPreview || !userId) return null;
  try {
    const value = window.localStorage.getItem(activeMixKey(userId));
    const mix = value ? JSON.parse(value) : null;
    return mix && typeof mix === 'object' && !Array.isArray(mix) ? mix : null;
  } catch {
    return null;
  }
}

export function saveLocalPreviewActiveMix(userId, mix) {
  if (!isLocalPreview || !userId || !mix || typeof mix !== 'object' || Array.isArray(mix)) return false;
  try {
    window.localStorage.setItem(activeMixKey(userId), JSON.stringify(mix));
    return true;
  } catch {
    return false;
  }
}
