import { useEffect, useState } from 'react';

const STARTUP_LIMIT_MS = 7000;

export default function Loader({ text = 'Sayfa yükleniyor…', fullScreen = true }) {
  const [delayed, setDelayed] = useState(false);

  useEffect(() => {
    if (!fullScreen) return undefined;
    const timer = window.setTimeout(() => setDelayed(true), STARTUP_LIMIT_MS);
    return () => window.clearTimeout(timer);
  }, [fullScreen]);

  const retry = () => window.location.reload();
  const goHome = () => window.location.assign('/');

  return (
    <div
      className={`mp-loader${fullScreen ? '' : ' mp-loader--inline'}${delayed ? ' is-delayed' : ''}`}
      role="status"
      aria-live="polite"
      aria-busy={!delayed}
      aria-label={delayed ? 'Yükleme uzadı, seçenekler hazır' : text}
    >
      <span className="mp-loader__spark" aria-hidden="true" />
      <section className="mp-loader__card" aria-label="MahoraPeak yükleniyor">
        <div className="mp-loader__logo-window">
          <img
            className="mp-loader__logo"
            src="/mahorapeak-noel-wordmark-480.webp?v=1"
            width="360"
            height="120"
            alt="MahoraPeak"
            onError={(event) => {
              event.currentTarget.style.display = 'none';
              event.currentTarget.nextElementSibling.style.display = 'flex';
            }}
          />
          <div className="mp-loader__fallback-logo" aria-hidden="true">
            MAHORA<span>PEAK</span>
          </div>
        </div>

        <p className="mp-loader__eyebrow">Manga · Anime · Keşif</p>
        <div className="mp-loader__progress" role="progressbar" aria-label="MahoraPeak açılıyor">
          <span />
        </div>
        <p className="mp-loader__title">{delayed ? 'Yükleme biraz uzadı' : text}</p>
        <p className="mp-loader__subtitle">
          {delayed ? 'Sayfa yanıt bekliyor; istersen biraz daha bekleyebilirsin.' : 'Hikâyelerin dünyası hazırlanıyor'}
        </p>

        {delayed && fullScreen && (
          <div className="mp-loader__recovery" style={{ display: 'block' }}>
            <p className="mp-loader__recovery-copy">
              Bağlantıyı kontrol edebilir veya sayfayı yeniden deneyebilirsin.
            </p>
            <p className="mp-loader__status">
              <span className="mp-loader__status-dot" />
              {typeof navigator !== 'undefined' && navigator.onLine
                ? 'Bağlantı var · sayfa yanıtı bekleniyor'
                : 'İnternet bağlantısı görünmüyor'}
            </p>
            <div className="mp-loader__actions">
              <button type="button" className="mp-loader__button mp-loader__button--primary" onClick={retry}>
                Yeniden dene
              </button>
              <button type="button" className="mp-loader__button" onClick={goHome}>
                Ana sayfaya dön
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
