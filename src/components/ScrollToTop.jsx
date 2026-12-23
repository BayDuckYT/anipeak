import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * ScrollToTop — Sayfa değiştiğinde otomatik olarak en üste kaydırır.
 */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return undefined;
    }

    let frame = 0;
    let observer;
    let timeout;
    let cancelled = false;
    const targetId = decodeURIComponent(hash.slice(1));
    const scrollToTarget = () => {
      const target = document.getElementById(targetId);
      if (!target || cancelled) return false;
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      observer?.disconnect();
      clearTimeout(timeout);
      return true;
    };

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (scrollToTarget()) return;
        observer = new MutationObserver(scrollToTarget);
        observer.observe(document.body, { childList: true, subtree: true });
        timeout = setTimeout(() => observer?.disconnect(), 5000);
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      clearTimeout(timeout);
    };
  }, [pathname, hash]);

  return null;
}
