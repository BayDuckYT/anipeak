import '../styles/library-page.css';
import { useState, useMemo, useCallback, useEffect, useRef, memo } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search, Star, BookOpen, Play, Flame, Grid3X3, List, ChevronDown,
  Sparkles, SlidersHorizontal, X, Clock, RefreshCw, Check, Shuffle,
  Ghost, ArrowRight, Layers, Users, Tag
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';
import { useSEO } from '../hooks/useSEO';
import ViewportWindow from '../components/ViewportWindow.jsx';

// ── Kategori & Filtre Tanımları ──
const FORMATS = ['Manhwa', 'Manga', 'Manhua', 'Webtoon', 'One-shot'];
const DEMOGRAPHICS = ['Shounen', 'Seinen', 'Shoujo', 'Josei'];
const QUICK_GENRES = ['Aksiyon', 'Fantastik', 'Macera', 'Romantik', 'Gizem', 'Dram', 'Korku', 'Psikolojik', 'Bilim Kurgu'];
const GENRES = [
  'Aksiyon', 'Macera', 'Komedi', 'Dram', 'Fantastik', 'Korku', 'Gizem',
  'Psikolojik', 'Bilim Kurgu', 'Doğaüstü', 'Gerilim', 'Tarihi', 'Okul Hayatı',
  'Romantik', 'Spor', 'Yaşamdan Kesitler', 'Ecchi', 'Mecha'
];
const THEMES = [
  'Büyü', 'Dövüş Sanatları', 'İntikam', 'Post-Apokaliptik', 'Reenkarnasyon',
  'Sistem / Seviye Atlama', 'Zindan / Kule', 'Sanal Gerçeklik', 'Simya',
  'Kötü Adam/Kadın', 'İblisler', 'Vampirler', 'Zombiler', 'Hayatta Kalma',
  'Zorbalık', 'Isekai', 'Canavarlar', 'Oyun', 'Mafya'
];

const SORT_OPTIONS = [
  { value: 'popular', label: 'Popüler', icon: Flame },
  { value: 'rating', label: 'Puan', icon: Star },
  { value: 'newest', label: 'En Yeni', icon: Clock },
  { value: 'chapters', label: 'Çok Bölüm', icon: BookOpen },
  { value: 'az', label: 'A-Z', icon: null },
];

const FEATURED_BG = {
  'one-piece': '/featured/one-piece.webp',
  'jujutsu-kaisen': '/featured/jujutsu-kaisen.webp',
  'solo-leveling': '/featured/solo-leveling.webp',
  'coffee-thief': '/featured/coffee-thief.webp',
};

const genresOf = (s) => [...new Set((Array.isArray(s?.genre) ? s.genre : s?.genre ? [s.genre] : []).filter(Boolean))];
const fmtRating = (r) => (r && Number(r) > 0 ? Number(r).toFixed(1) : null);

// ════════════════════════════════════════════════════════════════════════
// 1. SHARP 2:3 CINEMA POSTER CARD (Memoized, Zero Layout Thrash)
// ════════════════════════════════════════════════════════════════════════
const LibraryPosterCard = memo(function LibraryPosterCard({ item, idx, chapterCount }) {
  const genres = genresOf(item);
  const rating = fmtRating(item.rating);
  const isDone = item.status === 'Tamamlandı';

  return (
    <Link to={`/manga/${item.slug}`} className="mpl-card">
      <div className="mpl-card-art">
        <img
          src={getOptimizedImage(item.cover, 240)}
          alt={item.title}
          width="240"
          height="360"
          loading={idx < 4 ? 'eager' : 'lazy'}
          decoding="async"
          onError={handleImageError}
        />
        {item.status && (
          <span className={`mpl-card-status ${isDone ? 'mpl-card-status--done' : ''}`}>
            <i />
            {isDone ? 'Bitti' : 'Güncel'}
          </span>
        )}
        <span className="mpl-card-rating">
          {rating ? <><Star size={10} fill="currentColor" /> {rating}</> : '4K'}
        </span>
        <div className="mpl-card-play" aria-hidden="true">
          <Play size={18} fill="currentColor" style={{ marginLeft: 2 }} />
        </div>
        <div className="mpl-card-grad">
          <h3 className="mpl-card-title">{item.title}</h3>
          <div className="mpl-card-meta">
            <span>{genres[0] || 'Manga'}</span>
            {chapterCount > 0 && <span className="mpl-card-ch">{chapterCount} Böl.</span>}
          </div>
        </div>
      </div>
    </Link>
  );
});

// ════════════════════════════════════════════════════════════════════════
// 2. ANIZIUM SPLIT-FADE HORIZONTAL LIST CARD (Memoized)
// ════════════════════════════════════════════════════════════════════════
const LibrarySplitCard = memo(function LibrarySplitCard({ item, idx, chapterCount }) {
  const genres = genresOf(item);
  const rating = fmtRating(item.rating);
  const bgSrc = FEATURED_BG[item.slug] || getOptimizedImage(item.hero_bg || item.cover, 360);

  return (
    <Link to={`/manga/${item.slug}`} className="mpl-split-card">
      <div className="mpl-split-bg" aria-hidden="true">
        <img
          src={bgSrc}
          alt=""
          width="320"
          height="180"
          loading={idx < 4 ? 'eager' : 'lazy'}
          decoding="async"
          onError={handleImageError}
        />
      </div>
      <div className="mpl-split-fade" aria-hidden="true" />
      <div className="mpl-split-body">
        <div className="mpl-split-head">
          <h3 className="mpl-split-title">{item.title}</h3>
          {rating && (
            <span className="mpl-split-rating">
              <Star size={12} fill="currentColor" /> {rating}
            </span>
          )}
        </div>
        <p className="mpl-split-desc">
          {item.description || 'Bu serinin evrenini keşfet ve yüksek çözünürlüklü 4K AI deneyimiyle okumaya başla.'}
        </p>
        <div className="mpl-split-foot">
          {chapterCount > 0 && <span className="mpl-split-ch">{chapterCount} Bölüm</span>}
          {genres.slice(0, 2).map((g) => (
            <span key={g} className="mpl-split-pill">{g}</span>
          ))}
          {item.status && <span className="mpl-split-pill">{item.status}</span>}
        </div>
      </div>
    </Link>
  );
});

// ════════════════════════════════════════════════════════════════════════
// MAIN KÜTÜPHANE COMPONENT
// ════════════════════════════════════════════════════════════════════════
export default function AllSeries() {
  const { series, chapters, chapterCounts } = useApp();
  const [searchParams] = useSearchParams();
  const urlGenre = searchParams.get('genre');
  const searchInputRef = useRef(null);

  useSEO({
    title: 'Kütüphane — Tüm Seriler',
    description: 'MahoraPeak üzerindeki tüm manga, manhwa ve webtoon serilerini keşfet. Gelişmiş kategori, tema ve bölüm sayısı filtresiyle aradığını anında bul.',
    url: 'https://mahorapeak.com.tr/kutuphane',
  });

  const [search, setSearch] = useState('');
  const [activeFilters, setActiveFilters] = useState(() => (urlGenre ? [urlGenre] : []));
  const [activeStatus, setActiveStatus] = useState('Tümü');
  const [sortBy, setSortBy] = useState('popular');
  const [visibleCount, setVisibleCount] = useState(() => (typeof window !== 'undefined' && window.innerWidth <= 768 ? 18 : 36));
  const [viewMode, setViewMode] = useState('grid');
  const loadMoreRef = useRef(null);
  const [maxChapters, setMaxChapters] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [randomPickId, setRandomPickId] = useState(null);

  const validSeries = useMemo(() => series.filter((s) => !s.is_deleted), [series]);

  const getChapterTotal = useCallback((id) => {
    const key = String(id);
    const fromCount = Number(chapterCounts?.[key] || 0);
    const list = chapters?.[key] || [];
    const latestNum = Number(list[0]?.number || 0);
    return Math.max(Number.isFinite(fromCount) ? fromCount : 0, list.length, Number.isFinite(latestNum) ? latestNum : 0);
  }, [chapterCounts, chapters]);

  const totalChaptersSum = useMemo(
    () => validSeries.reduce((acc, s) => acc + getChapterTotal(s.id), 0),
    [validSeries, getChapterTotal]
  );

  // Keyboard shortcuts: '/' focuses search, 'Escape' closes filters
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setFilterOpen(false);
        setMobileFilterOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeFilterCount = useMemo(() => {
    let c = activeFilters.length;
    if (activeStatus !== 'Tümü') c += 1;
    if (maxChapters !== '' && parseInt(maxChapters, 10) > 0) c += 1;
    return c;
  }, [activeFilters, activeStatus, maxChapters]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    const maxVal = parseInt(maxChapters, 10);

    const result = validSeries.filter((m) => {
      const mGenres = genresOf(m).map((g) => g.toLocaleLowerCase('tr-TR'));
      const matchSearch =
        !q ||
        String(m.title || '').toLocaleLowerCase('tr-TR').includes(q) ||
        mGenres.some((g) => g.includes(q));

      const matchFilters =
        activeFilters.length === 0 ||
        activeFilters.some((af) => mGenres.some((g) => g.includes(af.toLocaleLowerCase('tr-TR'))));

      const matchStatus = activeStatus === 'Tümü' || m.status === activeStatus;
      const currentCh = getChapterTotal(m.id);
      const matchChapters = Number.isNaN(maxVal) || maxVal <= 0 || currentCh <= maxVal;

      return matchSearch && matchFilters && matchStatus && matchChapters;
    });

    switch (sortBy) {
      case 'rating':
        result.sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reads_num || 0) - (a.reads_num || 0));
        break;
      case 'newest':
        result.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
        break;
      case 'az':
        result.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'tr'));
        break;
      case 'chapters':
        result.sort((a, b) => getChapterTotal(b.id) - getChapterTotal(a.id));
        break;
      default:
        result.sort((a, b) => (b.reads_num || 0) - (a.reads_num || 0));
    }
    return result;
  }, [validSeries, search, activeFilters, activeStatus, sortBy, maxChapters, getChapterTotal]);

  // Chunked Virtualization: her 6'lı/12'li blok ayrı ViewportWindow içinde çalışır;
  // aşağı kaydırdıkça yukarıda kalan eski bloklar belleği boşaltır, aşağısı yaklaşınca sessizce açılır
  const chunkedSeries = useMemo(() => {
    const slice = filtered.slice(0, visibleCount);
    const size = viewMode === 'grid' ? 6 : 4;
    const chunks = [];
    for (let i = 0; i < slice.length; i += size) {
      chunks.push({ start: i, items: slice.slice(i, i + size) });
    }
    return chunks;
  }, [filtered, visibleCount, viewMode]);

  // Sonsuz kaydırma gözlemcisi: kullanıcı alta yaklaştıkça sıradaki serileri sessizce ekler
  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || filtered.length <= visibleCount || typeof IntersectionObserver === 'undefined') return undefined;
    const step = window.innerWidth <= 768 ? 18 : 36;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((n) => Math.min(filtered.length, n + step));
        }
      },
      { rootMargin: '420px 0px' }
    );
    io.observe(sentinel);
    return () => io.disconnect();
  }, [filtered.length, visibleCount]);

  // Hero Spotlight Pick: seçilen rastgele seri veya filtredeki ilk yüksek kaliteli seri
  const spotlightItem = useMemo(() => {
    if (randomPickId) {
      const picked = validSeries.find((s) => String(s.id) === String(randomPickId));
      if (picked) return picked;
    }
    return filtered[0] || validSeries[0] || null;
  }, [randomPickId, filtered, validSeries]);

  const pickRandomSeries = useCallback(() => {
    const pool = filtered.length > 1 ? filtered : validSeries;
    if (!pool.length) return;
    const candidates = pool.filter((s) => String(s.id) !== String(spotlightItem?.id));
    const list = candidates.length ? candidates : pool;
    const chosen = list[Math.floor(Math.random() * list.length)];
    if (chosen) setRandomPickId(chosen.id);
  }, [filtered, validSeries, spotlightItem]);

  const toggleFilter = useCallback((label) => {
    setVisibleCount(48);
    setActiveFilters((prev) => (prev.includes(label) ? prev.filter((f) => f !== label) : [...prev, label]));
  }, []);

  const clearAllFilters = useCallback(() => {
    setActiveFilters([]);
    setActiveStatus('Tümü');
    setMaxChapters('');
    setSearch('');
    setVisibleCount(48);
  }, []);

  const handleFilterToggle = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileFilterOpen((v) => !v);
    } else {
      setFilterOpen((v) => !v);
    }
  }, []);

  // Lock body scroll while mobile drawer is open
  useEffect(() => {
    if (!mobileFilterOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [mobileFilterOpen]);

  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth <= 768;
  const mobileHeroArt =
    spotlightItem?.slug === 'one-piece'
      ? '/welcome/one-piece-960.webp'
      : spotlightItem?.slug === 'jujutsu-kaisen'
        ? '/welcome/jujutsu-kaisen-960.webp'
        : spotlightItem?.slug === 'solo-leveling'
          ? '/welcome/solo-leveling-banner.webp'
          : spotlightItem?.slug === 'coffee-thief'
            ? '/welcome/coffee-thief-banner.webp'
            : spotlightItem
              ? getOptimizedImage(spotlightItem.hero_bg || spotlightItem.cover, 640)
              : '/welcome/one-piece-960.webp';

  const heroBgUrl =
    (spotlightItem && (FEATURED_BG[spotlightItem.slug] || getOptimizedImage(spotlightItem.hero_bg || spotlightItem.cover, 1600))) ||
    '/featured/one-piece.webp';

  const renderFilterGroups = () => (
    <>
      <div className="mpl-filter-top-grid">
        <div>
          <h4 className="mpl-filter-heading"><RefreshCw size={12} /> Yayın Durumu</h4>
          <div className="mpl-pill-cloud">
            {['Tümü', 'Devam Ediyor', 'Tamamlandı'].map((st) => (
              <button
                key={st}
                type="button"
                className="mpl-filter-chip"
                aria-pressed={activeStatus === st}
                onClick={() => { setActiveStatus(st); setVisibleCount(48); }}
              >
                {activeStatus === st && <Check size={12} />} {st}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h4 className="mpl-filter-heading"><BookOpen size={12} /> Maksimum Bölüm</h4>
          <div className="mpl-chapter-presets">
            {['', '30', '60', '120'].map((val) => (
              <button
                key={val || 'all'}
                type="button"
                className="mpl-filter-chip"
                aria-pressed={maxChapters === val}
                onClick={() => { setMaxChapters(val); setVisibleCount(48); }}
              >
                {val ? `≤ ${val} Böl.` : 'Sınırsız'}
              </button>
            ))}
            <input
              type="number"
              min="1"
              value={maxChapters}
              onChange={(e) => { setMaxChapters(e.target.value); setVisibleCount(48); }}
              placeholder="Özel..."
              className="mpl-chapter-input"
              aria-label="Özel maksimum bölüm sayısı"
            />
          </div>
        </div>
      </div>

      <div className="mpl-filter-group">
        <h4 className="mpl-filter-heading"><Layers size={12} /> Format</h4>
        <div className="mpl-pill-cloud">
          {FORMATS.map((f) => (
            <button key={f} type="button" className="mpl-filter-chip" aria-pressed={activeFilters.includes(f)} onClick={() => toggleFilter(f)}>
              {activeFilters.includes(f) && <Check size={12} />} {f}
            </button>
          ))}
        </div>
      </div>

      <div className="mpl-filter-group">
        <h4 className="mpl-filter-heading"><Users size={12} /> Hedef Kitle</h4>
        <div className="mpl-pill-cloud">
          {DEMOGRAPHICS.map((d) => (
            <button key={d} type="button" className="mpl-filter-chip" aria-pressed={activeFilters.includes(d)} onClick={() => toggleFilter(d)}>
              {activeFilters.includes(d) && <Check size={12} />} {d}
            </button>
          ))}
        </div>
      </div>

      <div className="mpl-filter-group">
        <h4 className="mpl-filter-heading"><Tag size={12} /> Türler</h4>
        <div className="mpl-pill-cloud">
          {GENRES.map((g) => (
            <button key={g} type="button" className="mpl-filter-chip" aria-pressed={activeFilters.includes(g)} onClick={() => toggleFilter(g)}>
              {activeFilters.includes(g) && <Check size={12} />} {g}
            </button>
          ))}
        </div>
      </div>

      <div className="mpl-filter-group">
        <h4 className="mpl-filter-heading"><Sparkles size={12} /> Temalar</h4>
        <div className="mpl-pill-cloud">
          {THEMES.map((t) => (
            <button key={t} type="button" className="mpl-filter-chip" aria-pressed={activeFilters.includes(t)} onClick={() => toggleFilter(t)}>
              {activeFilters.includes(t) && <Check size={12} />} {t}
            </button>
          ))}
        </div>
      </div>
    </>
  );

  return (
    <main className="mpl-page" id="library-top">
      {/* 1. FULL-BLEED CINEMA HERO + LIVE RANDOM SPOTLIGHT */}
      <section className="mpl-hero" aria-labelledby="library-heading">
        <div className="mpl-hero-bg" aria-hidden="true">
          <picture>
            <source media="(max-width: 768px)" srcSet={mobileHeroArt} />
            <img
              src={isMobileViewport ? mobileHeroArt : heroBgUrl}
              alt=""
              width="960"
              height="540"
              loading="eager"
              fetchPriority="high"
              decoding="sync"
              onError={handleImageError}
            />
          </picture>
        </div>
        <div className="mpl-hero-shade" aria-hidden="true" />

        <div className="mpl-shell">
          <div className="mpl-hero-grid">
            <div>
              <div className="mpl-eyebrow">
                <span className="mpl-live-dot" />
                <span>MahoraPeak Arşivi • 4K AI Katalog</span>
              </div>
              <h1 id="library-heading" className="mpl-hero-title">
                <span className="mpl-text-shimmer">Bir sonraki favorin</span>{' '}
                <span className="mpl-accent-text">burada.</span>
              </h1>
              <p className="mpl-hero-desc">
                Yüzlerce manga, manhwa ve webtoon tek bir sinematik arşivde. Türüne, ruh hâline veya bölüm uzunluğuna göre filtrele ve anında okumaya başla.
              </p>

              <div className="mpl-hero-stats">
                <span className="mpl-gold-chip">
                  <BookOpen size={12} /> {validSeries.length.toLocaleString('tr-TR')} SERİ
                </span>
                {totalChaptersSum > 0 && (
                  <span className="mpl-gold-chip mpl-gold-chip--violet">
                    {totalChaptersSum.toLocaleString('tr-TR')}+ BÖLÜM
                  </span>
                )}
                <span className="mpl-gold-chip">4K AI DESTEKLİ</span>
              </div>

              <div className="mpl-hero-actions">
                <a href="#library-browser" className="mpl-btn-primary">
                  <Search size={15} />
                  Arşivi Keşfet
                </a>
                <button type="button" className="mpl-btn-secondary" onClick={pickRandomSeries}>
                  <Shuffle size={15} />
                  Rastgele Seri Öner
                </button>
              </div>
            </div>

            {spotlightItem ? (
              <div className="mpl-pick-card" key={spotlightItem.id}>
                <Link to={`/manga/${spotlightItem.slug}`} className="mpl-pick-cover">
                  <img
                    src={getOptimizedImage(spotlightItem.cover, 240)}
                    alt={spotlightItem.title}
                    width="112"
                    height="168"
                    decoding="async"
                    onError={handleImageError}
                  />
                </Link>
                <div style={{ minWidth: 0 }}>
                  <span className="mpl-pick-kicker">
                    <Sparkles size={12} /> {randomPickId ? 'Senin İçin Seçildi' : 'Öne Çıkan Seri'}
                  </span>
                  <h2 className="mpl-pick-title">{spotlightItem.title}</h2>
                  <p className="mpl-pick-desc">
                    {spotlightItem.description || 'Bu serinin evrenine adım at ve yüksek çözünürlüklü 4K AI deneyimini keşfet.'}
                  </p>
                  <div className="mpl-pick-meta">
                    {fmtRating(spotlightItem.rating) && (
                      <span className="mpl-pick-rating">
                        <Star size={12} fill="currentColor" /> {fmtRating(spotlightItem.rating)}
                      </span>
                    )}
                    {getChapterTotal(spotlightItem.id) > 0 && (
                      <span>{getChapterTotal(spotlightItem.id)} Bölüm</span>
                    )}
                    {genresOf(spotlightItem)[0] && <span>• {genresOf(spotlightItem)[0]}</span>}
                  </div>
                  <Link to={`/manga/${spotlightItem.slug}`} className="mpl-pick-link">
                    <Play size={13} fill="currentColor" /> Hemen Oku <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mpl-pick-card" aria-hidden="true" style={{ minHeight: 196, opacity: 0.35 }} />
            )}
          </div>
        </div>
      </section>

      <div className="mpl-shell">
        {/* 2. STICKY GLASS COMMAND DOCK */}
        <section id="library-browser" className="mpl-dock-wrap" aria-label="Arama ve filtreleme">
          <div className="mpl-dock">
            <div className="mpl-dock-top">
              <label className="mpl-search">
                <Search size={17} />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setVisibleCount(48); }}
                  placeholder="Seri adı, tür veya tema ara..."
                  aria-label="Seri arama"
                />
                {search ? (
                  <button type="button" className="mpl-search-clear" onClick={() => setSearch('')} aria-label="Aramayı temizle">
                    <X size={13} />
                  </button>
                ) : (
                  <kbd className="mpl-search-kbd">/</kbd>
                )}
              </label>

              {/* Desktop inline sort pills */}
              <div className="mpl-sort-pills" role="group" aria-label="Sıralama">
                {SORT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className="mpl-sort-pill"
                      aria-pressed={sortBy === opt.value}
                      onClick={() => setSortBy(opt.value)}
                    >
                      {Icon && <Icon size={13} />} {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Compact sort dropdown (<1120px) */}
              <label className="mpl-sort-select-wrap">
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sıralama">
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                <ChevronDown size={14} />
              </label>

              {/* Grid / Split-Fade List Toggle */}
              <div className="mpl-view-switch" role="group" aria-label="Görünüm">
                <button
                  type="button"
                  className="mpl-view-btn"
                  aria-label="Poster ızgarası"
                  aria-pressed={viewMode === 'grid'}
                  onClick={() => setViewMode('grid')}
                >
                  <Grid3X3 size={16} />
                </button>
                <button
                  type="button"
                  className="mpl-view-btn"
                  aria-label="Sinematik liste"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                >
                  <List size={17} />
                </button>
              </div>

              {/* Single Unified Filter Trigger (Desktop inline panel / Mobile viewport drawer) */}
              <button
                type="button"
                className="mpl-filter-trigger"
                aria-expanded={filterOpen || mobileFilterOpen}
                onClick={handleFilterToggle}
              >
                <SlidersHorizontal size={15} />
                Filtrele
                {activeFilterCount > 0 && <span className="mpl-filter-count">{activeFilterCount}</span>}
              </button>
            </div>

            {/* Quick Genre & Status Discovery Row */}
            <div className="mpl-quick-strip" aria-label="Hızlı tür keşfi">
              <span className="mpl-quick-label">Hızlı Keşif</span>
              {QUICK_GENRES.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  className="mpl-chip"
                  aria-pressed={activeFilters.includes(genre)}
                  onClick={() => toggleFilter(genre)}
                >
                  {genre}
                </button>
              ))}
              <button
                type="button"
                className="mpl-chip mpl-chip--gold"
                aria-pressed={activeStatus === 'Tamamlandı'}
                onClick={() => setActiveStatus((s) => (s === 'Tamamlandı' ? 'Tümü' : 'Tamamlandı'))}
              >
                Tamamlandı
              </button>
              {search && activeFilterCount === 0 && (
                <button type="button" className="mpl-chip-clear" onClick={clearAllFilters}>
                  <X size={13} /> Temizle
                </button>
              )}
            </div>
          </div>
        </section>

        {/* 3. DESKTOP EXPANDABLE PILL FILTER PANEL */}
        {filterOpen && (
          <section className="mpl-filter-panel hidden lg:block" aria-label="Detaylı filtreler">
            {renderFilterGroups()}
          </section>
        )}

        {/* Active Filter Tags Summary */}
        {activeFilterCount > 0 && (
          <div className="mpl-active-bar" aria-label="Aktif filtreler">
            <span className="mpl-quick-label">Aktif:</span>
            {activeFilters.map((f) => (
              <span key={f} className="mpl-active-tag">
                {f}
                <button type="button" onClick={() => toggleFilter(f)} aria-label={`${f} filtresini kaldır`}>
                  <X size={12} />
                </button>
              </span>
            ))}
            {activeStatus !== 'Tümü' && (
              <span className="mpl-active-tag">
                {activeStatus}
                <button type="button" onClick={() => setActiveStatus('Tümü')} aria-label="Durum filtresini kaldır">
                  <X size={12} />
                </button>
              </span>
            )}
            {maxChapters !== '' && parseInt(maxChapters, 10) > 0 && (
              <span className="mpl-active-tag">
                ≤ {maxChapters} Bölüm
                <button type="button" onClick={() => setMaxChapters('')} aria-label="Bölüm filtresini kaldır">
                  <X size={12} />
                </button>
              </span>
            )}
            <button type="button" className="mpl-chip-clear" onClick={clearAllFilters}>
              <X size={12} /> Tümünü Temizle
            </button>
          </div>
        )}

        {/* 4. RESULTS HEADER */}
        <div className="mpl-results-bar">
          <div className="mpl-results-title-wrap">
            <span className="mpl-sec-bar" aria-hidden="true" />
            <div>
              <h2 className="mpl-results-title">
                Tüm <span className="mpl-accent-text">Seriler</span>
              </h2>
            </div>
          </div>
          <span className="mpl-results-count">
            <strong>{filtered.length.toLocaleString('tr-TR')}</strong> sonuç listeleniyor
          </span>
        </div>

        {/* 5. RESULTS GRID OR SPLIT-FADE LIST (Çift yönlü ViewportWindow bloklarıyla sanallaştırılmış) */}
        {filtered.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: viewMode === 'grid' ? 16 : 14 }}>
            {chunkedSeries.map((chunk, chunkIdx) => (
              <ViewportWindow
                key={`${viewMode}-${chunk.start}`}
                eager={chunkIdx === 0}
                estimatedHeight={viewMode === 'grid' ? 320 : 300}
              >
                {viewMode === 'grid' ? (
                  <div className="mpl-grid">
                    {chunk.items.map((item, i) => (
                      <LibraryPosterCard
                        key={item.id}
                        item={item}
                        idx={chunk.start + i}
                        chapterCount={getChapterTotal(item.id)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="mpl-list-grid">
                    {chunk.items.map((item, i) => (
                      <LibrarySplitCard
                        key={item.id}
                        item={item}
                        idx={chunk.start + i}
                        chapterCount={getChapterTotal(item.id)}
                      />
                    ))}
                  </div>
                )}
              </ViewportWindow>
            ))}
          </div>
        ) : (
          <div className="mpl-empty">
            <div className="mpl-empty-icon"><Ghost size={30} /></div>
            <h3 className="mpl-results-title" style={{ marginBottom: 8 }}>Eşleşen seri bulunamadı</h3>
            <p className="mpl-hero-desc" style={{ margin: '0 auto 22px', maxWidth: '28rem' }}>
              Seçili filtrelere uygun bir seri yok. Filtreleri gevşeterek tüm arşivi yeniden keşfedebilirsin.
            </p>
            <button type="button" className="mpl-btn-primary" onClick={clearAllFilters}>
              Filtreleri Temizle
            </button>
          </div>
        )}

        {filtered.length > visibleCount && (
          <div className="mpl-more-wrap" ref={loadMoreRef}>
            <button type="button" className="mpl-btn-secondary" onClick={() => setVisibleCount((n) => n + 36)}>
              Daha Fazla Seri Göster ({filtered.length - visibleCount} kaldı)
            </button>
          </div>
        )}
      </div>

      {/* Mobile Filter Drawer (Portaled to document.body so fixed positioning ignores route transforms) */}
      {mobileFilterOpen && createPortal(
        <div className="mpl-drawer-backdrop" onClick={() => setMobileFilterOpen(false)}>
          <div className="mpl-drawer-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Filtreler">
            <div className="mpl-drawer-head">
              <h3 className="mpl-results-title" style={{ fontSize: 18, color: '#fff' }}>Filtreler</h3>
              <button
                type="button"
                className="mpl-search-clear"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Filtreleri kapat"
              >
                <X size={16} />
              </button>
            </div>
            {renderFilterGroups()}
            <div style={{ marginTop: 20, display: 'flex', gap: 10 }}>
              {activeFilterCount > 0 && (
                <button type="button" className="mpl-btn-secondary" style={{ flex: 1 }} onClick={clearAllFilters}>
                  Temizle
                </button>
              )}
              <button type="button" className="mpl-btn-primary" style={{ flex: 2 }} onClick={() => setMobileFilterOpen(false)}>
                {filtered.length} Sonucu Göster
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </main>
  );
}
