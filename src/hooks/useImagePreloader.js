import { useEffect } from 'react';

// Keep a small forward buffer ready without flooding the network with the whole chapter.
export function useImagePreloader(imageUrls, containerRef, viewKey) {
  useEffect(() => {
    if (!imageUrls?.length || !containerRef?.current || !('IntersectionObserver' in window)) return;
    if (navigator.connection?.saveData || ['slow-2g', '2g'].includes(navigator.connection?.effectiveType)) return;
    const requested = new Set();
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting);
      if (!visible.length) return;
      const index = Math.max(...visible.map(entry => Number(entry.target.dataset.readerPage) || 0));
      for (let i = index + 1; i <= Math.min(index + 2, imageUrls.length - 1); i++) {
        if (requested.has(i)) continue;
        requested.add(i);
        const image = new Image();
        image.decoding = 'async';
        image.fetchPriority = 'low';
        image.referrerPolicy = 'no-referrer';
        image.src = imageUrls[i];
      }
      visible.forEach(entry => observer.unobserve(entry.target));
    }, { rootMargin: '600px 0px' });
    containerRef.current.querySelectorAll('[data-reader-page]').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [imageUrls, containerRef, viewKey]);
}
