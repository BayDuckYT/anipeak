import '../styles/series-detail-page.css';
import { useState, useMemo, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Eye, EyeOff, BookOpen, ArrowLeft, Heart,
  CheckCircle, Play, ChevronRight, Calendar, User,
  Lock, Sparkles, Search, ArrowUpDown, Star, Plus, X,
  Share2, MessageCircle, ChevronDown, ChevronUp, Flame, Check
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useApp } from '../context/AppContext.jsx';
import { supabase } from '../lib/supabaseClient';
import StarRating from '../components/StarRating.jsx';
import ViewportWindow from '../components/ViewportWindow.jsx';
import { useSEO } from '../hooks/useSEO.js';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';

// CommentSystem (26 KB + framer-motion 114 KB) yalnızca yorumlara inildiğinde yüklenir (0ms başlangıç TBT)
const CommentSystem = lazy(() => import('../components/CommentSystem.jsx'));

const FEATURED_ART = {
  'one-piece': { src: '/featured/one-piece.webp', mobileSrc: '/welcome/one-piece-960.webp' },
  'jujutsu-kaisen': { src: '/featured/jujutsu-kaisen.webp', mobileSrc: '/welcome/jujutsu-kaisen-960.webp' },
  'solo-leveling': { src: '/featured/solo-leveling.webp', mobileSrc: '/welcome/solo-leveling-banner.webp' },
  'coffee-thief': { src: '/featured/coffee-thief.webp', mobileSrc: '/welcome/coffee-thief-banner.webp' },
};

const CHAPTER_CHUNK_SIZE = 12;

function formatNum(n) {
  const num = Number(n) || 0;
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(0)}K`;
  return String(num);
}

function formatChapterDate(iso) {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffDays = Math.floor((Date.now() - ts) / 86400000);
  if (diffDays <= 0) return 'Bugün';
  if (diffDays === 1) return 'Dün';
  if (diffDays < 30) return `${diffDays} gün önce`;
  return new Date(ts).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
}

export default function ManhwaDetail({ onAuthOpen }) {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, readingHistory } = useAuth();
  const { sortedSeries, getChapters, loadSeriesChapters, chapterCounts, loading: appLoading } = useApp();

  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;

  const manhwa = useMemo(
    () => sortedSeries.find((m) => m.slug === slug),
    [sortedSeries, slug]
  );

  const genres = useMemo(() => {
    if (!manhwa) return [];
    const values = Array.isArray(manhwa.genre) ? manhwa.genre : manhwa.genre ? [manhwa.genre] : [];
    return [...new Set(values.filter(Boolean))];
  }, [manhwa]);

  useSEO({
    title: manhwa ? `${manhwa.title} Oku` : 'Seri Detayı',
    description: manhwa?.description || 'MahoraPeak - 4K AI destekli manga, manhwa ve webtoon okuma platformu.',
    image: manhwa?.cover || '',
    url: typeof window !== 'undefined' ? window.location.href : '',
  });

  const allChapters = useMemo(
    () => getChapters(manhwa?.id) || [],
    [getChapters, manhwa?.id]
  );

  useEffect(() => {
    if (manhwa?.id) {
      loadSeriesChapters(manhwa.id);
    }
  }, [manhwa?.id, loadSeriesChapters]);

  const [liked, setLiked] = useState(false);
  const [search, setSearch] = useState('');
  const [sortDesc, setSortDesc] = useState(true); // En yeni bölümler üstte (okuyucu dostu)
  const [activeRange, setActiveRange] = useState('all');
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [visibleChapters, setVisibleChapters] = useState(() => (isMobile ? 24 : 48));
  const [toastMsg, setToastMsg] = useState('');

  const [showListModal, setShowListModal] = useState(false);
  const [userLists, setUserLists] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListIsPublic, setNewListIsPublic] = useState(true);
  const [showCreateInput, setShowCreateInput] = useState(false);
  const [ratingsMap, setRatingsMap] = useState({});

  const loadMoreRef = useRef(null);

  const flashToast = useCallback((msg) => {
    setToastMsg(msg);
    window.clearTimeout(flashToast._t);
    flashToast._t = window.setTimeout(() => setToastMsg(''), 2600);
  }, []);

  // Reset per-series UI state on slug switch
  useEffect(() => {
    setSearch('');
    setActiveRange('all');
    setShowFullDesc(false);
    setVisibleChapters(window.innerWidth <= 768 ? 24 : 48);
  }, [slug]);

  const history = readingHistory?.find((h) => String(h.manhwaId) === String(manhwa?.id));
  const continueChapter = history?.lastChapter ?? null;

  const { firstChapter, latestChapter } = useMemo(() => {
    let first = null;
    let latest = null;
    for (const ch of allChapters) {
      const n = Number(ch.number);
      if (!Number.isFinite(n)) continue;
      if (!first || n < Number(first.number)) first = ch;
      if (!latest || n > Number(latest.number)) latest = ch;
    }
    return { firstChapter: first, latestChapter: latest };
  }, [allChapters]);

  const totalChapterCount = Math.max(
    allChapters.length,
    Number(chapterCounts?.[String(manhwa?.id)] || 0)
  );

  const progressPct = useMemo(() => {
    if (continueChapter == null || totalChapterCount <= 0) return 0;
    return Math.max(4, Math.min(100, Math.round((Number(continueChapter) / totalChapterCount) * 100)));
  }, [continueChapter, totalChapterCount]);

  // Quick range tabs for long series (> 80 chapters, e.g., One Piece)
  const rangeBuckets = useMemo(() => {
    if (allChapters.length <= 80) return [];
    const maxNum = Number(latestChapter?.number || allChapters.length);
    const step = maxNum > 400 ? 200 : 100;
    const buckets = [{ id: 'all', label: 'Tümü' }];
    for (let start = 1; start <= maxNum; start += step) {
      const end = Math.min(maxNum, start + step - 1);
      buckets.push({ id: `${start}-${end}`, label: `${start}–${end}`, min: start, max: end });
    }
    return buckets;
  }, [allChapters.length, latestChapter]);

  // Filtered + sorted chapters
  const filteredChapters = useMemo(() => {
    let list = allChapters;
    if (activeRange !== 'all') {
      const bucket = rangeBuckets.find((b) => b.id === activeRange);
      if (bucket) {
        list = list.filter((ch) => {
          const n = Number(ch.number);
          return n >= bucket.min && n <= bucket.max;
        });
      }
    }
    if (search.trim()) {
      const q = search.trim().toLocaleLowerCase('tr-TR');
      list = list.filter(
        (ch) =>
          String(ch.number).includes(q) ||
          (ch.title && String(ch.title).toLocaleLowerCase('tr-TR').includes(q))
      );
    }
    return [...list].sort((a, b) => (sortDesc ? Number(b.number) - Number(a.number) : Number(a.number) - Number(b.number)));
  }, [allChapters, activeRange, rangeBuckets, search, sortDesc]);

  // Chunked chapters for bidirectional ViewportWindow virtualization
  const chapterChunks = useMemo(() => {
    const slice = filteredChapters.slice(0, visibleChapters);
    const chunks = [];
    for (let i = 0; i < slice.length; i += CHAPTER_CHUNK_SIZE) {
      chunks.push(slice.slice(i, i + CHAPTER_CHUNK_SIZE));
    }
    return chunks;
  }, [filteredChapters, visibleChapters]);

  // Auto infinite-load chapters as user scrolls near bottom of chapter list
  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || visibleChapters >= filteredChapters.length || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleChapters((prev) => Math.min(filteredChapters.length, prev + (window.innerWidth <= 768 ? 24 : 48)));
        }
      },
      { rootMargin: '320px 0px' }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [visibleChapters, filteredChapters.length]);

  // Related series by shared genres
  const relatedSeries = useMemo(() => {
    if (!manhwa || !sortedSeries.length) return [];
    const baseGenres = new Set(genres.map((g) => g.toLocaleLowerCase('tr-TR')));
    return sortedSeries
      .filter((s) => !s.is_deleted && s.id !== manhwa.id)
      .map((s) => {
        const sGenres = Array.isArray(s.genre) ? s.genre : s.genre ? [s.genre] : [];
        const overlap = sGenres.reduce((acc, g) => acc + (baseGenres.has(String(g).toLocaleLowerCase('tr-TR')) ? 1 : 0), 0);
        return { series: s, score: overlap * 10 + (Number(s.rating) || 0) };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((x) => x.series);
  }, [manhwa, sortedSeries, genres]);

  // Deferred chapter ratings fetch (after initial paint so LCP isn't blocked)
  useEffect(() => {
    if (!manhwa?.id) return undefined;
    let alive = true;
    const timer = window.setTimeout(async () => {
      try {
        const { data } = await supabase
          .from('chapter_ratings')
          .select('chapter_num, value')
          .eq('series_id', manhwa.id);
        if (!alive || !data?.length) return;
        const sums = {};
        const counts = {};
        for (const r of data) {
          sums[r.chapter_num] = (sums[r.chapter_num] || 0) + Number(r.value || 0);
          counts[r.chapter_num] = (counts[r.chapter_num] || 0) + 1;
        }
        const map = {};
        for (const num of Object.keys(sums)) {
          map[num] = ((sums[num] / counts[num]) * 2).toFixed(1);
        }
        setRatingsMap(map);
      } catch {
        // optional telemetry
      }
    }, 600);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [manhwa?.id]);

  const handleReadChapter = useCallback(
    (chNum) => {
      if (chNum == null || !manhwa?.slug) return;
      navigate(`/manga/${manhwa.slug}/bolum-${chNum}`);
    },
    [navigate, manhwa?.slug]
  );

  const fetchUserLists = useCallback(async () => {
    if (!user?.id) return;
    setListLoading(true);
    try {
      const { data } = await supabase
        .from('custom_lists')
        .select('*, custom_list_items(series_id)')
        .eq('user_id', user.id);
      setUserLists(data || []);
    } catch (err) {
      console.error('Fetch lists error:', err);
    } finally {
      setListLoading(false);
    }
  }, [user?.id]);

  const handleAddToList = async (listId) => {
    try {
      const { error } = await supabase
        .from('custom_list_items')
        .insert({ list_id: listId, series_id: manhwa.id });
      if (error) throw error;
      setUserLists((prev) =>
        prev.map((l) =>
          l.id === listId
            ? { ...l, custom_list_items: [...(l.custom_list_items || []), { series_id: manhwa.id }] }
            : l
        )
      );
      flashToast('Seri listeye eklendi ✓');
    } catch {
      flashToast('Bu seri seçilen listede zaten var.');
    }
  };

  const handleCreateList = async () => {
    if (!newListName.trim() || !user?.id) return;
    try {
      const { data, error } = await supabase
        .from('custom_lists')
        .insert({ user_id: user.id, name: newListName.trim(), is_public: newListIsPublic })
        .select()
        .single();
      if (error) throw error;
      setUserLists((prev) => [...prev, { ...data, custom_list_items: [] }]);
      setNewListName('');
      setNewListIsPublic(true);
      setShowCreateInput(false);
      flashToast('Yeni liste oluşturuldu ✓');
    } catch (err) {
      console.error('Create list error:', err);
    }
  };

  useEffect(() => {
    if (showListModal) fetchUserLists();
  }, [showListModal, fetchUserLists]);

  useEffect(() => {
    if (!showListModal) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') setShowListModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [showListModal]);

  // Zero-CLS skeleton while catalogue boots
  if (appLoading && sortedSeries.length === 0) {
    return (
      <main className="mpd-page" aria-busy="true">
        <section className="mpd-hero">
          <div className="mpd-hero-scrim" aria-hidden="true" />
          <div className="mpd-shell">
            <div className="mpd-hero-grid">
              <div className="mpd-poster-wrap">
                <div className="mpd-poster-frame mpd-skeleton-block" />
              </div>
              <div className="mpd-dossier" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="mpd-skeleton-block" style={{ width: 220, height: 24 }} />
                <div className="mpd-skeleton-block" style={{ width: '78%', height: 54 }} />
                <div className="mpd-skeleton-block" style={{ width: '92%', height: 68 }} />
                <div className="mpd-skeleton-block" style={{ width: 260, height: 48 }} />
              </div>
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (!manhwa) {
    return (
      <main className="mpd-page" style={{ display: 'grid', placeItems: 'center', paddingTop: 120, textAlign: 'center' }}>
        <div className="mpd-shell" style={{ maxWidth: 460 }}>
          <h1 className="mpd-title" style={{ fontSize: 34 }}>Seri Bulunamadı</h1>
          <p className="mpd-synopsis" style={{ marginInline: 'auto' }}>
            Aradığın seri silinmiş veya adresi değişmiş olabilir.
          </p>
          <div style={{ marginTop: 22 }}>
            <Link to="/kutuphane" className="mpd-btn-primary" style={{ textDecoration: 'none' }}>
              <ArrowLeft size={16} /> Kütüphaneye Dön
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const featArt = FEATURED_ART[manhwa.slug];
  const hasDedicatedHero = Boolean(featArt || manhwa.hero_bg);
  const desktopHeroSrc = featArt?.src || getOptimizedImage(manhwa.hero_bg || manhwa.cover, 1400);
  const mobileHeroSrc = featArt?.mobileSrc || getOptimizedImage(manhwa.hero_bg || manhwa.cover, 640);
  const posterSrc = getOptimizedImage(manhwa.cover, isMobile ? 320 : 520);
  const primaryChapterNum = continueChapter ?? firstChapter?.number ?? latestChapter?.number;
  const descText = manhwa.description || 'Bu serinin evrenine adım at ve yüksek çözünürlüklü 4K AI okuma deneyimini keşfet.';
  const isLongDesc = descText.length > 210;

  return (
    <main className="mpd-page" id="series-top">
      {/* ── 1. FULL-BLEED OLED CINEMA HERO ── */}
      <section className="mpd-hero" aria-label={`${manhwa.title} özeti`}>
        <div className="mpd-hero-media" aria-hidden="true">
          <picture>
            <source media="(max-width: 768px)" srcSet={mobileHeroSrc} />
            <img
              src={desktopHeroSrc}
              alt=""
              width="1280"
              height="720"
              loading="eager"
              decoding="async"
              onError={handleImageError}
              className={`mpd-hero-bg-img ${hasDedicatedHero ? '' : 'mpd-hero-bg-img--blur'}`}
            />
          </picture>
        </div>
        <div className="mpd-hero-scrim" aria-hidden="true" />
        <div className="mpd-hero-glow" aria-hidden="true" />

        <div className="mpd-shell">
          <div className="mpd-crumb-row">
            <Link to="/kutuphane" className="mpd-back-btn">
              <ArrowLeft size={15} />
              <span>Kütüphane</span>
            </Link>
            <span className="mpd-crumb-tag">
              <span className="mpd-live-dot" aria-hidden="true" />
              4K AI Arşiv
            </span>
          </div>

          <div className="mpd-hero-grid">
            {/* Sculpted Collector Poster */}
            <div className="mpd-poster-wrap">
              <div className="mpd-poster-aura" aria-hidden="true" />
              <div className="mpd-poster-frame">
                <span className="mpd-poster-badge">4K AI</span>
                <img
                  src={posterSrc}
                  alt={manhwa.title}
                  width="260"
                  height="390"
                  loading="eager"
                  fetchPriority="high"
                  decoding="sync"
                  onError={handleImageError}
                  className="mpd-poster-img"
                />
                {primaryChapterNum != null && (
                  <button
                    type="button"
                    className="mpd-poster-play"
                    onClick={() => handleReadChapter(primaryChapterNum)}
                    aria-label={`${manhwa.title} okumaya başla`}
                  >
                    <span className="mpd-poster-play-circle">
                      <Play size={24} fill="currentColor" style={{ marginLeft: 2 }} />
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Right Editorial Dossier */}
            <div className="mpd-dossier">
              <div className="mpd-meta-chips">
                <span className="mpd-chip mpd-chip--gold">
                  <Star size={12} fill="currentColor" /> {manhwa.rating ? Number(manhwa.rating).toFixed(1) : 'Yeni'}
                </span>
                <span className={`mpd-chip ${manhwa.status === 'Devam Ediyor' ? 'mpd-chip--live' : 'mpd-chip--done'}`}>
                  {manhwa.status || 'Devam Ediyor'}
                </span>
                {totalChapterCount > 0 && (
                  <span className="mpd-chip">{totalChapterCount} Bölüm</span>
                )}
                {manhwa.year && <span className="mpd-chip">{manhwa.year}</span>}
                {genres.slice(0, 3).map((g) => (
                  <span key={g} className="mpd-chip mpd-chip--genre">{g}</span>
                ))}
              </div>

              <h1 className="mpd-title">{manhwa.title}</h1>

              <p className="mpd-synopsis">
                {showFullDesc || !isLongDesc ? descText : `${descText.slice(0, 210).trim()}…`}
                {isLongDesc && (
                  <button
                    type="button"
                    className="mpd-synopsis-toggle"
                    onClick={() => setShowFullDesc((v) => !v)}
                  >
                    {showFullDesc ? 'Kısalt' : 'Devamını oku'}
                  </button>
                )}
              </p>

              <div className="mpd-actions">
                <button
                  type="button"
                  disabled={primaryChapterNum == null}
                  onClick={() => handleReadChapter(primaryChapterNum)}
                  className="mpd-btn-primary"
                >
                  <Play size={17} fill="currentColor" />
                  {continueChapter != null ? (
                    <span className="mpd-btn-primary-text">
                      <span>Kaldığın Yerden Devam Et</span>
                      <small>Bölüm {continueChapter} · %{progressPct}</small>
                    </span>
                  ) : (
                    <span>Okumaya Başla {firstChapter ? `· Böl. ${firstChapter.number}` : ''}</span>
                  )}
                </button>

                {latestChapter && Number(latestChapter.number) !== Number(primaryChapterNum) && (
                  <button
                    type="button"
                    onClick={() => handleReadChapter(latestChapter.number)}
                    className="mpd-btn-secondary"
                  >
                    <Flame size={15} />
                    <span>Son Bölüm · {latestChapter.number}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => (user ? setShowListModal(true) : onAuthOpen('login'))}
                  className="mpd-btn-icon"
                >
                  <Plus size={16} />
                  <span>Listeye Ekle</span>
                </button>

                <button
                  type="button"
                  aria-pressed={liked}
                  onClick={() => {
                    if (!user) return onAuthOpen('login');
                    setLiked((v) => {
                      const next = !v;
                      flashToast(next ? 'Favorilerine işaretlendi ♥' : 'Beğeni kaldırıldı');
                      return next;
                    });
                  }}
                  className={`mpd-btn-icon ${liked ? 'is-active' : ''}`}
                >
                  <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
                  <span>{liked ? 'Beğenildi' : 'Beğen'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.href).catch(() => {});
                    flashToast('Seri bağlantısı kopyalandı ✓');
                  }}
                  className="mpd-btn-icon"
                >
                  <Share2 size={15} />
                  <span>Paylaş</span>
                </button>

                <button
                  type="button"
                  onClick={() => document.getElementById('comments-section')?.scrollIntoView({ behavior: 'smooth' })}
                  className="mpd-btn-icon"
                >
                  <MessageCircle size={15} />
                  <span>Yorumlar</span>
                </button>
              </div>

              {toastMsg && (
                <div className="mpd-toast" role="status" aria-live="polite">
                  <Check size={14} />
                  <span>{toastMsg}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mpd-shell">
        {/* ── 2. STICKY NAVIGATION PILL ── */}
        <div className="mpd-subnav-wrap">
          <nav className="mpd-subnav" aria-label="Seri bölümleri">
            <a href="#seri-bilgileri">Seri Künyesi</a>
            <a href="#bolumler">Bölümler ({totalChapterCount})</a>
            {relatedSeries.length > 0 && <a href="#benzer-seriler">Benzer Seriler</a>}
            <a href="#comments-section">Yorumlar</a>
          </nav>
        </div>

        {/* ── 3. TELEMETRY FACTS BAR ── */}
        <section id="seri-bilgileri" className="mpd-facts-grid" aria-label="Seri künyesi">
          <div className="mpd-fact-card mpd-fact-card--rating">
            <div className="mpd-fact-label">
              <span>Okur Puanı</span>
              <span style={{ color: '#f4d671', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Star size={12} fill="currentColor" /> {manhwa.rating ? Number(manhwa.rating).toFixed(1) : '0.0'}
              </span>
            </div>
            <StarRating seriesId={manhwa.id} initialRating={manhwa.rating} />
          </div>

          <div className="mpd-fact-card">
            <span className="mpd-fact-label">Toplam Bölüm</span>
            <div className="mpd-fact-val">
              <BookOpen size={16} style={{ color: '#60a5fa', flexShrink: 0 }} />
              <span>{totalChapterCount} Bölüm</span>
            </div>
          </div>

          <div className="mpd-fact-card">
            <span className="mpd-fact-label">Yayın Durumu</span>
            <div className="mpd-fact-val">
              <Sparkles size={16} style={{ color: manhwa.status === 'Devam Ediyor' ? '#34d399' : '#93c5fd', flexShrink: 0 }} />
              <span>{manhwa.status || 'Devam Ediyor'}</span>
            </div>
          </div>

          <div className="mpd-fact-card">
            <span className="mpd-fact-label">Yazar / Stüdyo</span>
            <div className="mpd-fact-val">
              <User size={16} style={{ color: '#c4b5fd', flexShrink: 0 }} />
              <span>{manhwa.author || 'Belirtilmedi'}</span>
            </div>
          </div>

          <div className="mpd-fact-card">
            <span className="mpd-fact-label">{manhwa.reads_num ? 'Okunma' : 'Yayın Yılı'}</span>
            <div className="mpd-fact-val">
              <Calendar size={16} style={{ color: '#f4d671', flexShrink: 0 }} />
              <span>{manhwa.reads_num ? formatNum(manhwa.reads_num) : (manhwa.year || 'Güncel')}</span>
            </div>
          </div>
        </section>

        {/* ── 4. RESUME READING CARD ── */}
        {continueChapter != null && (
          <section className="mpd-resume-card" aria-label="Okumaya devam et">
            <span className="mpd-resume-icon" aria-hidden="true">
              <BookOpen size={20} />
            </span>
            <div className="mpd-resume-body">
              <div className="mpd-resume-kicker">
                <span>Okuma Geçmişin</span>
                <span>•</span>
                <span>%{progressPct} Tamamlandı</span>
              </div>
              <div className="mpd-resume-title">
                {manhwa.title} — Bölüm {continueChapter}
              </div>
              <div className="mpd-resume-bar" aria-hidden="true">
                <span style={{ width: `${progressPct}%` }} />
              </div>
            </div>
            <button
              type="button"
              className="mpd-resume-btn"
              onClick={() => handleReadChapter(continueChapter)}
            >
              <span>Bölüm {continueChapter}’e Dön</span>
              <ChevronRight size={16} />
            </button>
          </section>
        )}

        {/* ── 5. VIRTUALIZED CHAPTER BROWSER ── */}
        <section id="bolumler" className="mpd-chapters-box" aria-label="Bölüm listesi">
          <div className="mpd-chapters-head">
            <div className="mpd-sec-title-row">
              <span className="mpd-sec-bar" aria-hidden="true" />
              <h2 className="mpd-sec-title">Bölümler</h2>
              <span className="mpd-count-pill">{filteredChapters.length}</span>
            </div>

            <div className="mpd-chapters-controls">
              <div className="mpd-search-box">
                <Search size={14} aria-hidden="true" />
                <input
                  id="chapter-search"
                  name="chapter-search"
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setVisibleChapters(isMobile ? 24 : 48);
                  }}
                  placeholder="Bölüm no veya başlık..."
                  aria-label="Bölüm ara"
                  className="mpd-search-input"
                />
              </div>

              <button
                type="button"
                className="mpd-sort-btn"
                onClick={() => setSortDesc((v) => !v)}
              >
                <ArrowUpDown size={14} aria-hidden="true" />
                <span>{sortDesc ? 'En Yeni' : 'İlk Bölümden'}</span>
              </button>
            </div>
          </div>

          {rangeBuckets.length > 0 && !search.trim() && (
            <div className="mpd-range-bar" role="group" aria-label="Bölüm aralığı">
              {rangeBuckets.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className="mpd-range-chip"
                  aria-pressed={activeRange === b.id}
                  onClick={() => {
                    setActiveRange(b.id);
                    setVisibleChapters(isMobile ? 24 : 48);
                  }}
                >
                  {b.label}
                </button>
              ))}
            </div>
          )}

          {chapterChunks.length > 0 ? (
            <div className="mpd-chapters-chunks">
              {chapterChunks.map((chunk, chunkIdx) => (
                <ViewportWindow
                  key={`ch-chunk-${chunkIdx}-${chunk[0]?.id ?? chunkIdx}-${sortDesc ? 'd' : 'a'}-${activeRange}`}
                  estimatedHeight={isMobile ? 420 : 250}
                  eager={chunkIdx === 0}
                  recycle={true}
                >
                  <div className="mpd-chapter-grid">
                    {chunk.map((ch) => {
                      const num = Number(ch.number);
                      const isCurrent = continueChapter != null && num === Number(continueChapter);
                      const isRead = continueChapter != null && num < Number(continueChapter);
                      const chScore = ratingsMap[ch.number];
                      const relDate = formatChapterDate(ch.created_at);

                      return (
                        <Link
                          key={ch.id}
                          to={`/manga/${manhwa.slug}/bolum-${ch.number}`}
                          className={`mpd-chapter-card ${isCurrent ? 'is-current' : ''} ${isRead ? 'is-read' : ''}`}
                        >
                          <span className="mpd-chapter-num">#{ch.number}</span>
                          <span className="mpd-chapter-info">
                            <span className="mpd-chapter-head">
                              <strong>Bölüm {ch.number}</strong>
                              {isCurrent && <span className="mpd-chapter-tag mpd-chapter-tag--now">Buradasın</span>}
                              {ch.is_premium && (
                                <span className="mpd-chapter-tag mpd-chapter-tag--pro">
                                  <Lock size={9} /> Erken
                                </span>
                              )}
                            </span>
                            <span className="mpd-chapter-sub">
                              <span>{ch.title || relDate || '4K AI Okuma'}</span>
                              {chScore && (
                                <span className="mpd-chapter-rating">
                                  <Star size={10} fill="currentColor" /> {chScore}
                                </span>
                              )}
                            </span>
                          </span>
                          <ChevronRight size={15} className="mpd-chapter-arrow" aria-hidden="true" />
                        </Link>
                      );
                    })}
                  </div>
                </ViewportWindow>
              ))}
            </div>
          ) : (
            <div className="mpd-chapters-empty">
              <BookOpen size={24} style={{ color: '#c4b5fd' }} />
              <strong>{search ? 'Bu aramayla eşleşen bölüm yok' : 'Bölümler hazırlanıyor'}</strong>
              <span>
                {search
                  ? 'Bölüm numarasını veya arama ifadesini temizleyip tekrar deneyebilirsin.'
                  : 'Yeni bölümler eklendiğinde burada anında listelenecek.'}
              </span>
            </div>
          )}

          {/* Auto infinite-load sentinel + manual fallback */}
          <div ref={loadMoreRef} style={{ height: 1 }} aria-hidden="true" />
          {(filteredChapters.length > visibleChapters || visibleChapters > (isMobile ? 24 : 48)) && (
            <div className="mpd-load-more-wrap">
              {filteredChapters.length > visibleChapters && (
                <button
                  type="button"
                  className="mpd-load-more-btn"
                  onClick={() => setVisibleChapters((prev) => prev + (isMobile ? 24 : 48))}
                >
                  <span>Daha Fazla Bölüm ({filteredChapters.length - visibleChapters} kaldı)</span>
                  <ChevronDown size={15} />
                </button>
              )}
              {visibleChapters > (isMobile ? 24 : 48) && (
                <button
                  type="button"
                  className="mpd-sort-btn"
                  onClick={() => setVisibleChapters(isMobile ? 24 : 48)}
                >
                  <span>Listeyi Daralt</span>
                  <ChevronUp size={15} />
                </button>
              )}
            </div>
          )}
        </section>

        {/* ── 6. RELATED SERIES DISCOVERY RAIL (VIRTUALIZED) ── */}
        {relatedSeries.length > 0 && (
          <ViewportWindow id="benzer-seriler" estimatedHeight={320} recycle={true}>
            <section className="mpd-related-sec" aria-label="Benzer seriler">
              <div className="mpd-related-head">
                <div className="mpd-sec-title-row">
                  <span className="mpd-sec-bar" aria-hidden="true" />
                  <h2 className="mpd-sec-title">Benzer Seriler</h2>
                </div>
                <Link to="/kutuphane" className="mpd-back-btn">
                  <span>Tüm Kütüphane</span>
                  <ChevronRight size={14} />
                </Link>
              </div>
              <div className="mpd-related-rail">
                {relatedSeries.map((rel) => {
                  const relGenre = Array.isArray(rel.genre) ? rel.genre[0] : rel.genre;
                  return (
                    <Link key={rel.id} to={`/manga/${rel.slug}`} className="mpd-rel-card">
                      <div className="mpd-rel-poster">
                        <img
                          src={getOptimizedImage(rel.cover, 240)}
                          alt={rel.title}
                          width="162"
                          height="243"
                          loading="lazy"
                          decoding="async"
                          onError={handleImageError}
                        />
                        {rel.rating && (
                          <span className="mpd-rel-score">
                            <Star size={10} fill="currentColor" /> {Number(rel.rating).toFixed(1)}
                          </span>
                        )}
                      </div>
                      <h3 className="mpd-rel-title">{rel.title}</h3>
                      <span className="mpd-rel-genre">{relGenre || 'Manga'}</span>
                    </Link>
                  );
                })}
              </div>
            </section>
          </ViewportWindow>
        )}

        {/* ── 7. LAZY-LOADED VIRTUALIZED COMMENTS (0 KB ON INITIAL LOAD) ── */}
        <ViewportWindow id="comments-section" estimatedHeight={480} recycle={false}>
          <section className="mpd-comments-wrap" aria-label="Okur yorumları">
            <div className="mpd-comments-inner">
              <Suspense
                fallback={
                  <div className="mpd-chapters-empty" style={{ minHeight: 140 }}>
                    <span>Yorumlar yükleniyor…</span>
                  </div>
                }
              >
                <CommentSystem seriesId={manhwa.id} />
              </Suspense>
            </div>
          </section>
        </ViewportWindow>
      </div>

      {/* ── 8. PORTALED PURE-CSS ADD-TO-LIST MODAL ── */}
      {showListModal &&
        createPortal(
          <div
            className="mpd-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mpd-list-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowListModal(false);
            }}
          >
            <div className="mpd-modal">
              <div className="mpd-modal-head">
                <h3 id="mpd-list-modal-title">Listeye Ekle</h3>
                <button
                  type="button"
                  className="mpd-modal-close"
                  onClick={() => setShowListModal(false)}
                  aria-label="Kapat"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mpd-list-stack">
                {listLoading ? (
                  <div style={{ padding: '24px 0', textAlign: 'center', color: '#9b97ad', fontSize: 12 }}>
                    Listeler yükleniyor…
                  </div>
                ) : userLists.length > 0 ? (
                  userLists.map((list) => {
                    const isInList = list.custom_list_items?.some((i) => String(i.series_id) === String(manhwa.id));
                    return (
                      <button
                        key={list.id}
                        type="button"
                        disabled={isInList}
                        onClick={() => handleAddToList(list.id)}
                        className={`mpd-list-row ${isInList ? 'is-added' : ''}`}
                      >
                        <span>{list.name}</span>
                        {isInList ? <CheckCircle size={17} /> : <Plus size={17} />}
                      </button>
                    );
                  })
                ) : (
                  <div style={{ padding: '20px 0', textAlign: 'center', color: '#9b97ad', fontSize: 13 }}>
                    Henüz bir listen yok. Aşağıdan hemen oluşturabilirsin.
                  </div>
                )}
              </div>

              {showCreateInput ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <input
                    type="text"
                    placeholder="Liste adı…"
                    autoFocus
                    value={newListName}
                    onChange={(e) => setNewListName(e.target.value)}
                    className="mpd-search-input"
                    style={{ paddingLeft: 14 }}
                  />
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: 12,
                      border: '1px solid rgba(255,255,255,0.08)',
                      background: 'rgba(255,255,255,0.03)',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 12,
                        fontWeight: 750,
                        color: newListIsPublic ? '#34d399' : '#f87171',
                      }}
                    >
                      {newListIsPublic ? <Eye size={14} /> : <EyeOff size={14} />}
                      {newListIsPublic ? 'Herkese Açık' : 'Gizli Liste'}
                    </span>
                    <button
                      type="button"
                      className="mpd-sort-btn"
                      style={{ minHeight: 32, padding: '0 10px' }}
                      onClick={() => setNewListIsPublic((v) => !v)}
                    >
                      Değiştir
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="mpd-sort-btn"
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() => setShowCreateInput(false)}
                    >
                      İptal
                    </button>
                    <button
                      type="button"
                      className="mpd-resume-btn"
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={handleCreateList}
                    >
                      Oluştur
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCreateInput(true)}
                  className="mpd-load-more-btn"
                  style={{ width: '100%', justifyContent: 'center', borderStyle: 'dashed' }}
                >
                  <Plus size={15} /> Yeni Liste Oluştur
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </main>
  );
}
