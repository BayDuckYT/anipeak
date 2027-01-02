/**
* Gelişmiş Resim Optimizasyon ve Fallback (Hata) Yöneticisi
*/

function isCompactMobileViewport() {
  return typeof window !== 'undefined' && window.innerWidth <= 767;
}

// Otomatik WebP çevirici ve boyutlandırıcı (Ücretsiz CDN: wsrv.nl)
export function getOptimizedImage(url, width = 300) {
  if (!url) return getFallbackImage();

  const mobile = isCompactMobileViewport();
  // Mobil ekranlarda kart kapaklarını gereksiz büyütmeden net ve hafif boyutta çek
  const baseWidth = mobile && width <= 400 ? Math.min(width, 240) : width;
  const targetWidth = baseWidth > 500 ? (mobile ? Math.min(baseWidth, 720) : baseWidth) : Math.round(baseWidth * (mobile ? 1.05 : 1.15));
  const quality = mobile ? 70 : 75;

  // Eğer url zaten wsrv.nl ise
  if (url.includes('wsrv.nl')) {
    let optUrl = url.replace(/&w=\d+/, `&w=${targetWidth}`).replace(/\?w=\d+&/, `?w=${targetWidth}&`).replace(/&q=\d+/, `&q=${quality}`);
    if (!optUrl.includes('output=webp')) optUrl += '&output=webp';
    return optUrl;
  }

  // URL'yi absolute yap
  let absoluteUrl = url;
  if (url.startsWith('/')) {
    absoluteUrl = `https://mahorapeak.com.tr${url}`;
  } else if (url.startsWith('data:')) {
    return url;
  }

  // GIF ve Avatarlar için animasyon destekli (n=-1)
  const isGif = absoluteUrl.toLowerCase().includes('.gif') || absoluteUrl.includes('/avatars/');
  if (isGif) {
    return `https://wsrv.nl/?url=${encodeURIComponent(absoluteUrl)}&w=${targetWidth}&af=1&n=-1&q=${mobile ? 60 : 65}&output=webp`;
  }

  return `https://wsrv.nl/?url=${encodeURIComponent(absoluteUrl)}&w=${targetWidth}&af=1&q=${quality}&output=webp`;
}

// Sadece tek bir kare (animasyonsuz) halini getiren fonksiyon
// page=5 ekleyerek, fade-in animasyonlarında ilk karenin boş/siyah çıkmasını engelliyoruz
export function getStaticImage(url, width = 300) {
  if (!url) return getFallbackImage();

  const targetWidth = Math.round(width * 1.5);

  if (url.includes('wsrv.nl')) {
    let staticUrl = url.replace(/&w=\d+/, `&w=${targetWidth}`).replace(/\?w=\d+&/, `?w=${targetWidth}&`).replace(/&q=\d+/, '&q=75');
    if (!staticUrl.includes('&n=')) {
      staticUrl += '&n=1&page=5';
    }
    if (!staticUrl.includes('output=webp')) staticUrl += '&output=webp';
    return staticUrl;
  }

  let absoluteUrl = url;
  if (url.startsWith('/')) {
    absoluteUrl = `https://mahorapeak.com.tr${url}`;
  } else if (url.startsWith('data:')) {
    return url;
  }

  // n=1 (sadece 1 kare) ve page=5 (5. kareyi al ki fade-in efekti boş çıkmasın)
  return `https://wsrv.nl/?url=${encodeURIComponent(absoluteUrl)}&w=${targetWidth}&af=1&q=75&n=1&page=5&output=webp`;
}

// Resim yüklenemezse gösterilecek güvenli (çökmeyen) siyah/mor yer tutucu
export function getFallbackImage() {
  return '/cover-fallback.svg';
}

// React <img onError={...} /> için güvenli handler (Sonsuz döngüyü engeller)
export function handleImageError(e) {
  if (e.target.dataset.fallbackApplied) return;
  e.target.dataset.fallbackApplied = 'true';
  e.target.removeAttribute('srcset');
  e.target.onerror = null; // Sonsuz döngüyü kır
  e.target.src = getFallbackImage();
}
