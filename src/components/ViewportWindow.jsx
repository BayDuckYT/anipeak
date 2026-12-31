import { useEffect, useRef, useState } from 'react';

/**
 * ViewportWindow — Sıfır CLS, Çift Yönlü Görünür Alan Sanallaştırması
 *
 * - Eleman ekrana yaklaşırken (rootMargin dahilinde) içeriği sessizce mount eder.
 * - Kullanıcı aşağı veya yukarı kaydırıp elemanı görünür alanın dışına çıkardığında
 *   gerçek piksel yüksekliğini kilitler ve içerideki ağır DOM/görsel/video düğümlerini
 *   bellekten temizler (recycle = true).
 * - Böylece kaydırma konumu asla sıçramaz (CLS = 0), DOM boyutu küçük kalır ve
 *   mobil RAM/GPU dokusu minimumda tutulur.
 */
export default function ViewportWindow({
  children,
  estimatedHeight = 420,
  rootMargin,
  id,
  className = '',
  recycle = true,
  eager = false,
}) {
  const hostRef = useRef(null);
  const measuredHeightRef = useRef(estimatedHeight);

  const hashMatches =
    Boolean(id) &&
    typeof window !== 'undefined' &&
    window.location.hash === `#${id}`;

  const [inView, setInView] = useState(() => Boolean(eager || hashMatches));
  const [lockedHeight, setLockedHeight] = useState(estimatedHeight);

  // Hash değişiminde (ör. #trendler, #plans-section tıklandığında) hemen mount et
  useEffect(() => {
    if (!id) return undefined;
    const onHash = () => {
      if (window.location.hash === `#${id}`) {
        setInView(true);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [id]);

  // Görünürken gerçek yüksekliği ölç ki unmount olduğunda kaydırma konumu 1px bile oynamasın
  useEffect(() => {
    if (!inView || !hostRef.current) return undefined;
    const el = hostRef.current;

    const recordHeight = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      if (h > 40) {
        measuredHeightRef.current = h;
      }
    };

    recordHeight();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(recordHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [inView]);

  // Çift yönlü IntersectionObserver: yaklaşınca aç, uzaklaşınca temizle
  useEffect(() => {
    if (eager) {
      setInView(true);
      return undefined;
    }
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }

    const isMobile = window.innerWidth <= 768;
    const margin = rootMargin || (isMobile ? '340px 0px 380px 0px' : '480px 0px 520px 0px');

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setInView(true);
        } else if (recycle) {
          // Unmount etmeden önce son gerçek yüksekliği kilitle
          const h = Math.round(el.getBoundingClientRect().height);
          if (h > 40) {
            measuredHeightRef.current = h;
            setLockedHeight(h);
          } else {
            setLockedHeight(measuredHeightRef.current);
          }
          setInView(false);
        }
      },
      { rootMargin: margin, threshold: 0 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [eager, recycle, rootMargin]);

  return (
    <div
      ref={hostRef}
      id={id}
      className={className}
      style={
        inView
          ? undefined
          : {
              minHeight: `${lockedHeight}px`,
              contain: 'layout style',
            }
      }
    >
      {inView ? children : null}
    </div>
  );
}

