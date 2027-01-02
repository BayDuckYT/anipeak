import { useEffect, useRef, useMemo, useState, useCallback, memo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Star, BookOpen, ChevronRight, ChevronLeft, Sparkles, ArrowRight,
  Info, History, Flame, Play, Compass, Layers, Zap, MoveHorizontal
} from 'lucide-react';

import { useAuth } from '../context/AuthContext.jsx';
import { useApp } from '../context/AppContext.jsx';
import { handleImageError, getOptimizedImage } from '../utils/imageOpt.js';
import { useSEO } from '../hooks/useSEO';
import ViewportWindow from '../components/ViewportWindow.jsx';
import '../styles/home.css';

const HERO_DURATION = 7500;

// Yüksek çözünürlüklü yatay (landscape) hero & spotlight görselleri (AGENTS.md)
// mobileSrc mobilde 38-76 KB hafif WebP sunarak LCP'yi hızlandırır (görüntü kalitesinden ödün vermeden)
const FEATURED_ART = {
  'one-piece': { src: '/featured/one-piece.webp', mobileSrc: '/welcome/one-piece-960.webp', pos: 'center 24%', posMobile: '58% 24%' },
  'jujutsu-kaisen': { src: '/featured/jujutsu-kaisen.webp', mobileSrc: '/welcome/jujutsu-kaisen-960.webp', pos: 'center 24%', posMobile: '62% 24%' },
  'solo-leveling': { src: '/featured/solo-leveling.webp', mobileSrc: '/welcome/solo-leveling-banner.webp', pos: 'center 22%', posMobile: '56% 22%' },
  'coffee-thief': { src: '/featured/coffee-thief.webp', mobileSrc: '/welcome/coffee-thief-banner.webp', pos: 'center 30%', posMobile: '55% 28%' },
};

const genresOf = (s) => (Array.isArray(s?.genre) ? s.genre : s?.genre ? [s.genre] : []);
const fmtRating = (r) => (r ? Number(r).toFixed(1) : null);

function fmtRelativeTime(iso) {
  if (!iso || iso === '1970-01-01') return 'Güncel';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Güncel';
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin} dk önce`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} saat önce`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Dün';
  if (diffDay < 30) return `${diffDay} gün önce`;
  return 'Yeni';
}

// ════════════════════════════════════════════════════════════════════════
// 1. FULL-VIEWPORT ANIZIUM-STYLE CINEMATIC HERO
// ════════════════════════════════════════════════════════════════════════
const CinemaHero = memo(function CinemaHero({ items, getChapterTotal }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [manualPause, setManualPause] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [failedSrc, setFailedSrc] = useState(null);

  const count = items.length;
  const active = items[index % count];

  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    if (count <= 1 || paused || manualPause || tabHidden) return undefined;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % count), HERO_DURATION);
    return () => clearTimeout(timer);
  }, [index, count, paused, manualPause, tabHidden]);

  const move = useCallback((dir) => {
    setIndex((i) => (i + dir + count) % count);
  }, [count]);

  const feat = FEATURED_ART[active.slug];
  const rawSrc = active.hero_bg || active.cover;
  const heroUrl = feat?.src || getOptimizedImage(rawSrc, 2400).replace(/([?&])w=\d+/, '$1w=2400').replace(/([?&])q=\d+/, '$1q=90');
  const fallbackCover = getOptimizedImage(active.cover, 1200);
  const chTotal = getChapterTotal(active.id);
  const uniqueGenres = [...new Set(genresOf(active))].slice(0, 3);
  const rating = fmtRating(active.rating);

  return (
    <section
      className="mpz-hero"
      aria-label="Öne çıkan seriler"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mpz-hero-media" aria-hidden="true">
        <picture>
          {feat?.mobileSrc && failedSrc !== heroUrl && (
            <source media="(max-width: 768px)" srcSet={feat.mobileSrc} />
          )}
          <img
            key={`${active.id}-${index}`}
            className="mpz-hero-img"
            src={failedSrc === heroUrl ? fallbackCover : heroUrl}
            alt=""
            width="1920"
            height="1080"
            loading="eager"
            fetchPriority="high"
            decoding="sync"
            style={{
              '--hero-pos': feat?.pos || 'center 25%',
              '--hero-pos-mobile': feat?.posMobile || '60% 24%',
            }}
            onError={(e) => {
              if (failedSrc !== heroUrl) setFailedSrc(heroUrl);
              else handleImageError(e);
            }}
          />
        </picture>
      </div>
      <div className="mpz-hero-shade" aria-hidden="true" />

      <div className="mpz-shell">
        <div className="mpz-hero-content" key={active.id}>
          <div className="mpz-hero-eyebrow mpz-reveal-1">
            <span className="mpz-live-dot" />
            <span>MahoraPeak Seçkisi</span>
            <span className="mpz-hero-counter">
              {String((index % count) + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </span>
          </div>

          <h1 className="mpz-hero-title mpz-text-shimmer mpz-reveal-2">
            {active.title}
          </h1>

          <div className="mpz-gold-row mpz-reveal-3">
            <span className="mpz-gold-chip">4K AI</span>
            <span className="mpz-gold-chip mpz-gold-chip--violet">TR ÇEVİRİ</span>
            {rating && (
              <span className="mpz-gold-chip">
                <Star size={12} fill="currentColor" /> {rating}
              </span>
            )}
            {chTotal > 0 && (
              <span className="mpz-gold-chip mpz-gold-chip--violet">
                {chTotal} BÖLÜM
              </span>
            )}
          </div>

          <p className="mpz-hero-desc mpz-reveal-4">
            {active.description || 'Bu serinin evrenine adım at ve yüksek çözünürlüklü 4K AI okuma deneyimini keşfet.'}
          </p>

          <div className="mpz-meta-row mpz-reveal-4">
            <span className="mpz-age-chip">+13</span>
            {uniqueGenres.map((g) => (
              <span className="mpz-genre-pill" key={g}>{g}</span>
            ))}
          </div>

          <div className="mpz-actions mpz-reveal-5">
            <Link className="mpz-btn-primary" to={`/manga/${active.slug}`}>
              <Play size={15} fill="currentColor" />
              Okumaya Başla
            </Link>
            <Link className="mpz-btn-secondary" to={`/manga/${active.slug}`}>
              <Info size={16} />
              Detaylar
            </Link>
          </div>
        </div>
      </div>

      <div className="mpz-hero-footer">
        <div className="mpz-shell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <a className="mpz-scroll-cue" href="#trendler">
            <span className="mpz-scroll-icon">↓</span>
            <span>Keşfetmek için kaydır</span>
          </a>

          {count > 1 && (
            <div className="mpz-hero-controls">
              <button
                type="button"
                className="mpz-hero-nav-btn"
                onClick={() => move(-1)}
                aria-label="Önceki seri"
              >
                <ChevronLeft size={18} />
              </button>
              <div className="mpz-hero-dots" role="tablist" aria-label="Öne çıkan slaytlar">
                {items.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    className="mpz-dot-btn"
                    aria-label={`${item.title} göster`}
                    aria-selected={i === index % count}
                    onClick={() => setIndex(i)}
                  >
                    <span className="mpz-dot-track">
                      {i === index % count && (
                        <span
                          key={`${index}-${paused}-${manualPause}`}
                          className="mpz-dot-fill"
                          style={{
                            '--mpz-hero-dur': `${HERO_DURATION}ms`,
                            animationPlayState: paused || manualPause || tabHidden ? 'paused' : 'running',
                          }}
                        />
                      )}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="mpz-hero-nav-btn"
                onClick={() => move(1)}
                aria-label="Sonraki seri"
              >
                <ChevronRight size={18} />
              </button>
              <button
                type="button"
                className="mpz-pause-btn"
                onClick={() => setManualPause((v) => !v)}
                aria-label={manualPause ? 'Slaytları oynat' : 'Slaytları duraklat'}
              >
                {manualPause ? 'Oynat' : 'Duraklat'}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
});

// ════════════════════════════════════════════════════════════════════════
// 2. SECTION HEADER & HORIZONTAL CAROUSEL WRAPPER
// ════════════════════════════════════════════════════════════════════════
function SectionHead({ title, accent, subtitle, to, onPrev, onNext }) {
  return (
    <div className="mpz-sec-head">
      <div className="mpz-sec-title-wrap">
        <span className="mpz-sec-bar" aria-hidden="true" />
        <div>
          <h2 className="mpz-sec-title">
            {title} {accent && <span className="mpz-accent-text">{accent}</span>}
          </h2>
          {subtitle && <p className="mpz-sec-sub">{subtitle}</p>}
        </div>
      </div>
      <div className="mpz-sec-right">
        {to && (
          <Link to={to} className="mpz-see-all">
            Tümünü Gör <ArrowRight size={15} />
          </Link>
        )}
        {onPrev && onNext && (
          <div className="mpz-row-nav">
            <button type="button" className="mpz-row-btn" onClick={onPrev} aria-label="Sola kaydır">
              <ChevronLeft size={16} />
            </button>
            <button type="button" className="mpz-row-btn" onClick={onNext} aria-label="Sağa kaydır">
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function CarouselRow({ title, accent, subtitle, to, children, railClass = '' }) {
  const railRef = useRef(null);
  const slide = useCallback((dir) => {
    const el = railRef.current;
    if (!el) return;
    const dist = Math.max(320, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: dir * dist, behavior: 'smooth' });
  }, []);

  return (
    <section className="mpz-section">
      <div className="mpz-shell">
        <SectionHead
          title={title}
          accent={accent}
          subtitle={subtitle}
          to={to}
          onPrev={() => slide(-1)}
          onNext={() => slide(1)}
        />
        <div className={`mpz-rail ${railClass}`} ref={railRef}>
          {children}
        </div>
      </div>
    </section>
  );
}

// ════════════════════════════════════════════════════════════════════════
// 3. CARDS (TOP-10, LATEST SPLIT-FADE, SHARP 2:3 POSTER)
// ════════════════════════════════════════════════════════════════════════
const TopTenCard = memo(function TopTenCard({ item, rank, chapterTotal }) {
  const rating = fmtRating(item.rating);
  return (
    <Link to={`/manga/${item.slug}`} className="mpz-top10-card">
      <div className="mpz-top10-poster">
        <img
          src={getOptimizedImage(item.cover, 360)}
          alt={item.title}
          width="240"
          height="360"
          loading="lazy"
          decoding="async"
          onError={handleImageError}
        />
        {rating ? (
          <span className="mpz-mini-gold">
            <Star size={10} fill="currentColor" /> {rating}
          </span>
        ) : (
          <span className="mpz-mini-gold">4K</span>
        )}
        <div className="mpz-top10-overlay">
          <h3 className="mpz-top10-title">{item.title}</h3>
          <span className="mpz-top10-meta">
            {chapterTotal > 0 ? `${chapterTotal} Bölüm` : (genresOf(item)[0] || 'Manga')}
          </span>
        </div>
      </div>
      <span className="mpz-top10-num" aria-hidden="true">{rank}</span>
    </Link>
  );
});

const LatestSplitCard = memo(function LatestSplitCard({ item, chapterNo, recency, progressPct, to }) {
  const bgSrc =
    FEATURED_ART[item.slug]?.mobileSrc ||
    getOptimizedImage(item.hero_bg || item.cover, 360);
  const subLabel = chapterNo > 0
    ? `Bölüm ${chapterNo}`
    : (genresOf(item)[0] || 'Seriyi Keşfet');

  return (
    <Link to={to || `/manga/${item.slug}`} className="mpz-latest-card">
      <div className="mpz-latest-bg" aria-hidden="true">
        <img
          src={bgSrc}
          alt=""
          width="320"
          height="180"
          loading="lazy"
          decoding="async"
          onError={handleImageError}
        />
      </div>
      <div className="mpz-latest-fade" aria-hidden="true" />
      <div className="mpz-latest-body">
        <div className="mpz-latest-text">
          <h3>{item.title}</h3>
          <div className="mpz-latest-sub">
            <BookOpen size={12} style={{ color: '#c4b5fd', flexShrink: 0 }} />
            <span>{subLabel}</span>
          </div>
        </div>
        {recency && <span className="mpz-latest-time">{recency}</span>}
      </div>
      {typeof progressPct === 'number' && (
        <div className="mpz-latest-progress" aria-hidden="true">
          <span style={{ width: `${Math.max(8, Math.min(100, progressPct))}%` }} />
        </div>
      )}
    </Link>
  );
});

const PosterCard = memo(function PosterCard({ item, chapterTotal, badgeText, grid = false }) {
  const rating = fmtRating(item.rating);
  const genre = genresOf(item)[0];

  return (
    <Link
      to={`/manga/${item.slug}`}
      className={`mpz-poster-card ${grid ? 'mpz-poster-card--grid' : ''}`}
    >
      <div className="mpz-poster-art">
        <img
          src={getOptimizedImage(item.cover, 360)}
          alt={item.title}
          width="240"
          height="360"
          loading="lazy"
          decoding="async"
          onError={handleImageError}
        />
        {(badgeText || rating) && (
          <span className="mpz-mini-gold">
            {badgeText ? badgeText : <><Star size={10} fill="currentColor" /> {rating}</>}
          </span>
        )}
        <div className="mpz-poster-cta" aria-hidden="true">
          <Play size={18} fill="currentColor" style={{ marginLeft: 2 }} />
        </div>
        <div className="mpz-poster-grad">
          <h3 className="mpz-poster-title">{item.title}</h3>
          <div className="mpz-poster-meta">
            <span>{genre || 'Manga'}</span>
            {chapterTotal > 0 && <span>{chapterTotal} Böl.</span>}
          </div>
        </div>
      </div>
    </Link>
  );
});

// ════════════════════════════════════════════════════════════════════════
// 4. FULL-BLEED PARALLAX SPOTLIGHT #1 (Editörün Seçimi)
// ════════════════════════════════════════════════════════════════════════
const EditorSpotlight = memo(function EditorSpotlight({ item, chapterTotal }) {
  if (!item) return null;
  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
  const featArt = FEATURED_ART[item.slug];
  const art = (isMobile ? featArt?.mobileSrc : null) || featArt?.src || getOptimizedImage(item.hero_bg || item.cover, isMobile ? 800 : 1600);
  const rating = fmtRating(item.rating);
  const uniqueGenres = [...new Set(genresOf(item))].slice(0, 3);

  return (
    <section className="mpz-spotlight" aria-label="Editörün seçimi">
      <div className="mpz-spotlight-bg" style={{ backgroundImage: `url(${art})` }} aria-hidden="true" />
      <div className="mpz-spotlight-scrim" aria-hidden="true" />
      <div className="mpz-shell">
        <div className="mpz-spotlight-grid">
          <div>
            <span className="mpz-spotlight-kicker">
              <Flame size={15} /> Editörün Seçimi • Öne Çıkan Evren
            </span>
            <h2 className="mpz-spotlight-title mpz-text-shimmer">{item.title}</h2>
            <div className="mpz-gold-row">
              <span className="mpz-gold-chip">4K AI</span>
              {rating && (
                <span className="mpz-gold-chip">
                  <Star size={12} fill="currentColor" /> {rating}
                </span>
              )}
              {chapterTotal > 0 && (
                <span className="mpz-gold-chip mpz-gold-chip--violet">{chapterTotal} BÖLÜM</span>
              )}
            </div>
            <p className="mpz-spotlight-desc">
              {item.description || 'Sürükleyici kurgusu, unutulmaz çizimleri ve yüksek tempolu hikâyesiyle MahoraPeak topluluğunun favorisi.'}
            </p>
            <div className="mpz-meta-row">
              {uniqueGenres.map((g) => (
                <span className="mpz-genre-pill" key={g}>{g}</span>
              ))}
            </div>
            <div className="mpz-actions">
              <Link to={`/manga/${item.slug}`} className="mpz-btn-primary">
                <Play size={15} fill="currentColor" />
                Hemen Oku
              </Link>
              <Link to="/popular" className="mpz-btn-secondary">
                Popüler Liste
              </Link>
            </div>
          </div>

          <Link to={`/manga/${item.slug}`} className="mpz-spotlight-frame" aria-label={`${item.title} görseli`}>
            <img src={art} alt={item.title} width="1280" height="720" loading="lazy" decoding="async" onError={handleImageError} />
          </Link>
        </div>
      </div>
    </section>
  );
});

// ════════════════════════════════════════════════════════════════════════
// 5. FULL-BLEED PARALLAX SPOTLIGHT #2 (4K AI & +387 Efekt İnteraktif Vitrini)
// ════════════════════════════════════════════════════════════════════════
const QualityExperienceSpotlight = memo(function QualityExperienceSpotlight({ seriesCount }) {
  const [split, setSplit] = useState(54);

  return (
    <section className="mpz-spotlight" aria-label="MahoraPeak 4K AI ve Efekt Deneyimi">
      <div
        className="mpz-spotlight-bg"
        style={{ backgroundImage: 'url(/welcome/quality/pepper-scene-1-4k-ai.webp)' }}
        aria-hidden="true"
      />
      <div className="mpz-spotlight-scrim" aria-hidden="true" />
      <div className="mpz-shell">
        <div className="mpz-spotlight-grid">
          <div>
            <span className="mpz-spotlight-kicker">
              <Sparkles size={15} /> MahoraPeak Yeni Nesil Deneyim
            </span>
            <h2 className="mpz-spotlight-title">
              Sadece Okuma, <span className="mpz-accent-text">Hisset.</span>
            </h2>
            <p className="mpz-spotlight-desc">
              Yapay zekâ destekli 4K panel netleştirme, +387 profil &amp; isim efekti ve ruh hâline göre kişisel keşif motoru Oracle ile manga deneyimini bir üst seviyeye taşı.
            </p>

            <div className="mpz-feature-list">
              <div className="mpz-feature-stat">
                <strong>4K AI</strong>
                <span>Ultra Net Paneller</span>
              </div>
              <div className="mpz-feature-stat">
                <strong>+387</strong>
                <span>Efekt &amp; Yazı Tipi</span>
              </div>
              <div className="mpz-feature-stat">
                <strong>{Math.max(127, seriesCount)}+</strong>
                <span>Güncel Seri</span>
              </div>
            </div>

            <div className="mpz-actions">
              <Link to="/4k-demo/one-piece-bolum-1" className="mpz-btn-primary">
                <Zap size={15} />
                4K AI Demo
              </Link>
              <Link to="/market" className="mpz-btn-secondary">
                <Layers size={15} />
                Efekt Marketi
              </Link>
              <Link to="/oracle" className="mpz-btn-secondary">
                <Compass size={15} />
                Oracle
              </Link>
            </div>
          </div>

          <div className="mpz-compare-frame">
            <img
              src="/welcome/quality/pepper-scene-1-4k-ai.webp"
              alt="4K AI Yükseltilmiş Manga Paneli"
              width="1280"
              height="720"
              className="mpz-compare-img"
              loading="lazy"
              decoding="async"
            />
            <img
              src="/welcome/quality/pepper-scene-1-1080.webp"
              alt="Standart 1080p Manga Paneli"
              width="1280"
              height="720"
              className="mpz-compare-img mpz-compare-img--low"
              style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              loading="lazy"
              decoding="async"
            />
            <span className="mpz-compare-badge mpz-compare-badge--left">Standart 1080p</span>
            <span className="mpz-compare-badge mpz-compare-badge--right">4K AI Yükseltme</span>
            <div className="mpz-compare-divider" style={{ left: `${split}%` }}>
              <span className="mpz-compare-handle">
                <MoveHorizontal size={17} />
              </span>
            </div>
            <input
              type="range"
              min="8"
              max="92"
              value={split}
              onChange={(e) => setSplit(Number(e.target.value))}
              className="mpz-compare-range"
              aria-label="Standart ve 4K AI karşılaştırma kaydırıcısı"
            />
          </div>
        </div>
      </div>
    </section>
  );
});

// ════════════════════════════════════════════════════════════════════════
// MAIN HOME COMPONENT
// ════════════════════════════════════════════════════════════════════════
export default function Home() {
  const trendRef = useRef(null);
  const location = useLocation();
  const { user, readingHistory } = useAuth();
  const { sortedSeries, chapters, chapterCounts, catalogError, retryCatalog, loading } = useApp();

  useSEO({
    title: 'Ana Sayfa',
    description: 'MahoraPeak - Yeni nesil 4K AI destekli manga, manhwa ve webtoon platformu. En popüler serileri keşfet ve hemen oku.',
    url: 'https://mahorapeak.com.tr/',
  });

  const validSeries = useMemo(() => {
    const arr = [];
    for (let i = 0; i < sortedSeries.length; i++) {
      if (!sortedSeries[i].is_deleted) {
        arr.push(sortedSeries[i]);
        if (arr.length >= 500) break;
      }
    }
    return arr;
  }, [sortedSeries]);

  // chapterCounts fallback ile "0 bölüm" hatasını tamamen önler
  const getChapterTotal = useCallback((id) => {
    const key = String(id);
    const list = chapters[key] || [];
    const latestNum = Number(list[0]?.number);
    const fromCount = Number(chapterCounts?.[key] || 0);
    return Math.max(Number.isFinite(latestNum) ? latestNum : 0, list.length, Number.isFinite(fromCount) ? fromCount : 0);
  }, [chapters, chapterCounts]);

// İlk milisaniyede LCP'yi anında boyamak için iyimser varsayılan hero (Supabase cevabı beklenmeden 0ms)
const OPTIMISTIC_HERO_FALLBACK = [
  {
    id: '__optimistic-one-piece',
    slug: 'one-piece',
    title: 'One Piece',
    description:
      'Gol D. Roger’ın bıraktığı efsanevi hazinenin peşinde Grand Line’a yelken açan Monkey D. Luffy ve Hasır Şapka tayfasının destansı macerası.',
    genre: ['Aksiyon', 'Macera', 'Fantastik'],
    rating: 9.2,
    cover: '/welcome/one-piece-960.webp',
    hero_bg: '/featured/one-piece.webp',
  },
];

// Hero slides: high-res landscape FEATURED_ART serileri öncelikli (index.html preload ile tam eşleşmesi için one-piece ilk sırada sabitlenir — geç LCP sıfırlanmasını önler)
  const heroItems = useMemo(() => {
    const featured = validSeries.filter((s) => FEATURED_ART[s.slug]);
    if (featured.length > 1) {
      const opIdx = featured.findIndex((s) => s.slug === 'one-piece');
      if (opIdx > 0) {
        return [featured[opIdx], ...featured.slice(0, opIdx), ...featured.slice(opIdx + 1)].slice(0, 6);
      }
      return featured.slice(0, 6);
    }
    const picked = validSeries.filter((s) => s.is_trending || (s.hero_bg && s.hero_bg.trim() !== ''));
    const list = (picked.length > 0 ? picked : validSeries.slice(0, 5)).slice(0, 6);
    return list.length > 0 ? list : (loading ? OPTIMISTIC_HERO_FALLBACK : []);
  }, [validSeries, loading]);

  // Kaldığın yerden devam et
  const continueItems = useMemo(() => {
    if (!user || !readingHistory?.length) return [];
    return readingHistory
      .slice(0, 8)
      .map((rh) => {
        const s = validSeries.find((x) => String(x.id) === String(rh.manhwaId));
        if (!s) return null;
        const total = getChapterTotal(s.id);
        const pct = total > 0 ? Math.round((Number(rh.lastChapter || 1) / total) * 100) : 35;
        return { ...s, lastReadChapter: rh.lastChapter, progressPct: pct };
      })
      .filter(Boolean);
  }, [user, readingHistory, validSeries, getChapterTotal]);

  // Haftanın En Çok Okunanları (Top 10)
  const popularTop10 = useMemo(
    () => [...validSeries].sort((a, b) => (b.reads_num || 0) - (a.reads_num || 0)).slice(0, 10),
    [validSeries]
  );

  // Son Eklenen Bölümler (4x2 -> 16 kart genişletilebilir + tür filtresi)
  const [activeGenre, setActiveGenre] = useState('TÜMÜ');
  const [showAllLatest, setShowAllLatest] = useState(false);

  const genreFilters = useMemo(() => {
    const counts = new Map();
    validSeries.forEach((s) => {
      [...new Set(genresOf(s))].forEach((g) => {
        if (typeof g === 'string' && g.trim()) counts.set(g, (counts.get(g) || 0) + 1);
      });
    });
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([g]) => g);
  }, [validSeries]);

  const latestSeries = useMemo(() => {
    let list = validSeries;
    if (activeGenre !== 'TÜMÜ') {
      list = list.filter((s) => genresOf(s).some((g) => String(g).toLowerCase() === activeGenre.toLowerCase()));
    }
    return list
      .map((s) => ({ ...s, ts: chapters[String(s.id)]?.[0]?.created_at || s.updated_at || '1970-01-01' }))
      .sort((a, b) => String(b.ts).localeCompare(String(a.ts)))
      .slice(0, 16);
  }, [validSeries, chapters, activeGenre]);

  // Ruh hâline göre keşif (#kesfet)
  const [mood, setMood] = useState('Aksiyon');
  const moods = useMemo(() => {
    const choices = [
      { name: 'Aksiyon', tags: ['aksiyon', 'action'] },
      { name: 'Fantastik', tags: ['fantastik', 'fantasy'] },
      { name: 'Romantik', tags: ['romantik', 'romance'] },
      { name: 'Gizem', tags: ['gizem', 'mystery', 'gerilim'] },
      { name: 'Macera', tags: ['macera', 'adventure'] },
      { name: 'Dram', tags: ['dram', 'drama'] },
    ];
    const pool = popularTop10.concat(validSeries.filter((s) => !popularTop10.some((p) => p.id === s.id)));
    return choices
      .map((choice) => ({
        ...choice,
        series: pool
          .filter((s) => genresOf(s).some((g) => choice.tags.some((t) => String(g).toLocaleLowerCase('tr-TR').includes(t))))
          .slice(0, 6),
      }))
      .filter((c) => c.series.length > 0);
  }, [validSeries, popularTop10]);
  const selectedMood = moods.find((m) => m.name === mood) || moods[0];

  // Editörün Seçimi (Parallax Spotlight #1: Hero 1'den farklı, yüksek çözünürlüklü artwork öncelikli)
  const editorPick = useMemo(() => {
    const firstId = heroItems[0]?.id;
    const altFeatured = heroItems.find((h) => h.id !== firstId && FEATURED_ART[h.slug]);
    if (altFeatured) return altFeatured;
    return popularTop10.find((s) => s.id !== firstId) || validSeries[0] || null;
  }, [heroItems, popularTop10, validSeries]);

  // En Yüksek Puanlılar
  const topRated = useMemo(
    () =>
      [...validSeries]
        .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reads_num || 0) - (a.reads_num || 0))
        .slice(0, 12),
    [validSeries]
  );

  // Az Bilinen Cevherler (En Yüksek Puanlılar & Top 10'dan farklı, daha az keşfedilmiş gizli hazineler)
  const hiddenGems = useMemo(() => {
    const excludeIds = new Set([
      ...popularTop10.slice(0, 8).map((s) => s.id),
      ...topRated.slice(0, 8).map((s) => s.id),
    ]);
    return [...validSeries]
      .filter((s) => !excludeIds.has(s.id))
      .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (a.reads_num || 0) - (b.reads_num || 0))
      .slice(0, 12);
  }, [validSeries, popularTop10, topRated]);

  // Tek Oturuşta Bitecek Seriler / Hızlı Akış
  const bingeSeries = useMemo(() => {
    return [...validSeries]
      .filter((s) => {
        const total = getChapterTotal(s.id);
        return total > 0 && total <= 85;
      })
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 12);
  }, [validSeries, getChapterTotal]);

  useEffect(() => {
    if (location.hash === '#trendler' && trendRef.current) {
      setTimeout(() => trendRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  }, [location.hash]);

  return (
    <main className="mpz-home" id="home-top">
      {/* 1. FULL-VIEWPORT CINEMATIC HERO */}
      {heroItems.length > 0 ? (
        <CinemaHero items={heroItems} getChapterTotal={getChapterTotal} />
      ) : loading ? (
        <div className="mpz-skeleton-hero" aria-busy="true" />
      ) : (
        <div className="mpz-empty">
          <div>
            <h1 className="mpz-spotlight-title">
              {catalogError ? 'Katalog yüklenemedi' : 'Henüz yayınlanmış seri yok'}
            </h1>
            {catalogError && (
              <button type="button" className="mpz-btn-primary" onClick={retryCatalog}>
                Tekrar Dene
              </button>
            )}
          </div>
        </div>
      )}

      {/* 2. HAFTANIN EN ÇOK OKUNANLARI — TOP 10 NUMARALI KARUSEL */}
      {popularTop10.length > 0 && (
        <ViewportWindow id="trendler" estimatedHeight={430}>
          <div ref={trendRef}>
            <CarouselRow
              title="Haftanın En Çok"
              accent="Okunanları"
              subtitle="Topluluğun zirveye taşıdığı ilk 10 seri."
              to="/popular"
              railClass="mpz-top10-rail"
            >
              {popularTop10.map((item, i) => (
                <TopTenCard
                  key={item.id}
                  item={item}
                  rank={i + 1}
                  chapterTotal={getChapterTotal(item.id)}
                />
              ))}
            </CarouselRow>
          </div>
        </ViewportWindow>
      )}

      {/* 3. KALDIĞIN YERDEN DEVAM ET (Giriş yapmış okurlar — #trendler aşağı itilmeden CLS=0) */}
      {continueItems.length > 0 && (
        <ViewportWindow estimatedHeight={240}>
          <section className="mpz-section">
            <div className="mpz-shell">
              <SectionHead
                title="Kaldığın Yerden"
                accent="Devam Et"
                subtitle="Son okuduğun bölüme tek tıkla geri dön."
              />
              <div className="mpz-latest-grid">
                {continueItems.slice(0, 4).map((item) => (
                  <LatestSplitCard
                    key={item.id}
                    item={item}
                    chapterNo={item.lastReadChapter}
                    recency={`%${item.progressPct}`}
                    progressPct={item.progressPct}
                    to={`/manga/${item.slug}/bolum-${item.lastReadChapter}`}
                  />
                ))}
              </div>
            </div>
          </section>
        </ViewportWindow>
      )}

      {/* 4. SON EKLENEN BÖLÜMLER — ANIZIUM 4x2 SPLIT-FADE GRID */}
      {validSeries.length > 0 && (
        <ViewportWindow estimatedHeight={440}>
          <section className="mpz-section">
            <div className="mpz-shell">
              <SectionHead
                title="Son Eklenen"
                accent="Bölümler"
                subtitle="Katalogdaki en güncel manga ve manhwa bölümleri."
                to="/all-series"
              />
              <div className="mpz-filter-bar" aria-label="Tür filtresi">
                {['TÜMÜ', ...genreFilters].map((genre) => (
                  <button
                    key={genre}
                    type="button"
                    className="mpz-filter-pill"
                    aria-pressed={activeGenre === genre}
                    onClick={() => {
                      setActiveGenre(genre);
                      setShowAllLatest(false);
                    }}
                  >
                    {genre}
                  </button>
                ))}
              </div>

              <div className="mpz-latest-grid">
                {latestSeries.slice(0, showAllLatest ? 16 : 8).map((item) => (
                  <LatestSplitCard
                    key={item.id}
                    item={item}
                    chapterNo={getChapterTotal(item.id)}
                    recency={fmtRelativeTime(item.ts)}
                  />
                ))}
              </div>

              {latestSeries.length > 8 && (
                <div className="mpz-more-wrap">
                  <button
                    type="button"
                    className="mpz-btn-secondary"
                    onClick={() => setShowAllLatest((v) => !v)}
                  >
                    {showAllLatest ? 'Daha Az Göster' : 'Daha Fazla Bölüm'}
                  </button>
                </div>
              )}
            </div>
          </section>
        </ViewportWindow>
      )}

      {/* 5. RUH HÂLİNE GÖRE KEŞFET (#kesfet) */}
      {selectedMood && (
        <ViewportWindow id="kesfet" estimatedHeight={540}>
          <section className="mpz-section">
            <div className="mpz-shell">
              <div className="mpz-mood-box">
                <SectionHead
                  title="Bugün Ne Okumak"
                  accent="İstersin?"
                  subtitle="Ruh hâlini seç, sana en uygun seriler anında sıralansın."
                  to="/oracle"
                />
                <div className="mpz-mood-tabs" aria-label="Ruh hâli seçimi">
                  {moods.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      className="mpz-mood-tab"
                      aria-pressed={selectedMood.name === item.name}
                      onClick={() => setMood(item.name)}
                    >
                      <span>{item.name}</span>
                      <small>{item.series.length} seçili seri</small>
                    </button>
                  ))}
                </div>
                <div className="mpz-mood-grid" aria-label={`${selectedMood.name} serileri`}>
                  {selectedMood.series.map((item) => (
                    <PosterCard
                      key={item.id}
                      item={item}
                      chapterTotal={getChapterTotal(item.id)}
                      grid
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>
        </ViewportWindow>
      )}

      {/* 6. FULL-BLEED PARALLAX SPOTLIGHT #1 — EDİTÖRÜN SEÇİMİ */}
      {validSeries.length > 0 && editorPick && (
        <ViewportWindow estimatedHeight={540}>
          <EditorSpotlight
            item={editorPick}
            chapterTotal={getChapterTotal(editorPick.id)}
          />
        </ViewportWindow>
      )}

      {/* 7. EN YÜKSEK PUANLILAR KARUSELİ */}
      {topRated.length > 0 && (
        <ViewportWindow estimatedHeight={410}>
          <CarouselRow
            title="En Yüksek"
            accent="Puanlılar"
            subtitle="Okurların en çok beğendiği başyapıtlar."
            to="/all-series"
          >
            {topRated.map((item) => (
              <PosterCard
                key={item.id}
                item={item}
                chapterTotal={getChapterTotal(item.id)}
              />
            ))}
          </CarouselRow>
        </ViewportWindow>
      )}

      {/* 8. AZ BİLİNEN CEVHERLER KARUSELİ */}
      {hiddenGems.length > 0 && (
        <ViewportWindow estimatedHeight={410}>
          <CarouselRow
            title="Az Bilinen"
            accent="Cevherler"
            subtitle="Henüz herkesin fark etmediği yüksek puanlı gizli hazineler."
            to="/all-series"
          >
            {hiddenGems.map((item) => (
              <PosterCard
                key={item.id}
                item={item}
                chapterTotal={getChapterTotal(item.id)}
                badgeText="CEVHER"
              />
            ))}
          </CarouselRow>
        </ViewportWindow>
      )}

      {/* 9. FULL-BLEED PARALLAX SPOTLIGHT #2 — 4K AI & +387 EFEKT VİTRİNİ */}
      {validSeries.length > 0 && (
        <ViewportWindow estimatedHeight={540}>
          <QualityExperienceSpotlight seriesCount={validSeries.length} />
        </ViewportWindow>
      )}

      {/* 10. TEK OTURUŞTA BİTECEK SERİLER */}
      {bingeSeries.length > 0 && (
        <ViewportWindow estimatedHeight={410}>
          <CarouselRow
            title="Tek Gecede"
            accent="Bitirin"
            subtitle="Kısa sürede soluksuz tamamlayabileceğin sürükleyici seriler."
            to="/all-series"
          >
            {bingeSeries.map((item) => (
              <PosterCard
                key={item.id}
                item={item}
                chapterTotal={getChapterTotal(item.id)}
              />
            ))}
          </CarouselRow>
        </ViewportWindow>
      )}
    </main>
  );
}
