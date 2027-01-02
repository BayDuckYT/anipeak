import '../styles/reading-experience.css';
import '../styles/reader-page.css';
import { isLocalPreview } from '../lib/localPreview.js';
import { useState, useEffect, useRef, useMemo, useCallback, lazy, Suspense } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ChevronLeft, ChevronRight, Settings2, Sun,
  Maximize2, Minimize2, Home, Heart, MessageSquare, BookOpen, Bug,
  ChevronDown
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useApp } from '../context/AppContext.jsx';
import { supabase } from '../lib/supabaseClient';
import { useSEO } from '../hooks/useSEO';
import ViewportWindow from '../components/ViewportWindow.jsx';
import Loader from '../components/Loader.jsx';
import { useImagePreloader } from '../hooks/useImagePreloader';
import { getChapterNeighbors, parseChapterSlug } from '../lib/readerUtils.js';
import { READER_QUALITY_OPTIONS, normalizeReaderQuality, readerQualityFilter } from '../lib/readerImageQuality.js';
import { getReaderAi4kUrls, normalizeSampleQuality, AI4K_QUALITY_OPTION } from '../lib/readerSampleQuality.js';

// İlk ekranda görünmeyen etkileşim/alt bileşenler dinamik yüklenir (Mobil TBT & başlangıç JS yükünü düşürür)
const CommentSystem = lazy(() => import('../components/CommentSystem.jsx'));
const ChapterRating = lazy(() => import('../components/ChapterRating.jsx'));
const ReportIssueModal = lazy(() => import('../components/ReportIssueModal.jsx'));
const LiveChatPanel = lazy(() => import('../components/LiveChatPanel.jsx'));

const retryR2ImageUrl = (url, attempt) => {
  if (!url || attempt < 1) return url;
  try {
    const next = new URL(url);
    if (!next.hostname.endsWith('.r2.dev') && next.hostname !== 'media.mahorapeak.com.tr') return url;
    next.searchParams.set('mp-retry', String(attempt));
    return next.toString();
  } catch { return url; }
};

function ReaderQualityFilters() {
  return <svg className="reader-quality-filters" aria-hidden="true" focusable="false">
    <defs>
      <filter id="mahora-reader-balanced" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feConvolveMatrix order="3" kernelMatrix="0 -0.08 0 -0.08 1.32 -0.08 0 -0.08 0" edgeMode="duplicate" preserveAlpha="true"/>
      </filter>
      <filter id="mahora-reader-sharp" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feConvolveMatrix order="3" kernelMatrix="0 -0.16 0 -0.16 1.64 -0.16 0 -0.16 0" edgeMode="duplicate" preserveAlpha="true"/>
      </filter>
    </defs>
  </svg>;
}

function ReaderImage({ src, fallbackSrc, idx, quality, sampleColorBoost = false, readingMode = 'scroll', direction = 'rtl', onNavigate }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);
  const timer = useRef(null);
  const touchStart = useRef(null);

  useEffect(() => {
    setAttempt(0);
    setFailed(false);
    setLoaded(false);
    setUsingFallback(false);
    return () => clearTimeout(timer.current);
  }, [src]);

  const handleError = () => {
    clearTimeout(timer.current);
    if (attempt >= 2 && fallbackSrc && !usingFallback) {
      setUsingFallback(true);
      setAttempt(0);
      setLoaded(false);
      return;
    }
    if (attempt >= 3) {
      setFailed(true);
      return;
    }
    timer.current = setTimeout(() => setAttempt(n => n + 1), 500 * 2 ** attempt);
  };

  const handleTouchStart = event => { touchStart.current = event.touches[0]?.clientX ?? null; };
  const handleTouchEnd = event => {
    if (readingMode !== 'page' || touchStart.current == null) return;
    const distance = event.changedTouches[0]?.clientX - touchStart.current;
    touchStart.current = null;
    if (Math.abs(distance) < 48) return;
    onNavigate?.((distance < 0) === (direction === 'ltr') ? 1 : -1);
  };

  return (
    <div data-reader-page={idx} className={`reader-page-shell relative w-full bg-[#070511] ${loaded ? 'is-loaded' : ''}`} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}
      onClick={event => {
        if (event.target.closest('button')) return;
        onNavigate?.(1);
      }}>
      {!failed && !loaded && <div className="reader-image-loading" aria-label={`${idx + 1}. sayfa yükleniyor`}><span /><small>Sayfa {idx + 1} hazırlanıyor</small></div>}
      {failed ? (
        <div className="reader-image-failed min-h-64 flex flex-col items-center justify-center gap-3 p-6 text-slate-300">
          <p>{idx + 1}. sayfa yüklenemedi.</p>
          <button className="rounded-xl border border-white/20 px-5 py-2 hover:bg-white/10"
            onClick={() => { setAttempt(0); setFailed(false); }}>Tekrar dene</button>
        </div>
      ) : (
        <>
          {usingFallback && loaded && <small className="reader-quality-fallback" role="status">4K yüklenemedi, orijinal gösteriliyor.</small>}
          <img key={`${attempt}-${usingFallback}`} src={retryR2ImageUrl(usingFallback ? fallbackSrc : src, attempt)} alt={`Sayfa ${idx + 1}`} draggable="false" onDragStart={event => event.preventDefault()} onContextMenu={event => event.preventDefault()}
            style={{ filter: sampleColorBoost ? 'saturate(1.12) contrast(1.04)' : readerQualityFilter(quality) }}
            onError={handleError} onLoad={() => setLoaded(true)}
            loading={idx < 2 ? 'eager' : 'lazy'} fetchPriority={idx === 0 ? 'high' : 'auto'}
            decoding={idx === 0 ? 'sync' : 'async'} referrerPolicy="no-referrer" className={`reader-page-image w-full block ${loaded ? 'is-loaded' : ''}`} />
          <div className="reader-tap-zones" aria-label="Sayfa çevirme alanları">
            <button onClick={() => onNavigate?.(readingMode === 'page' && direction === 'rtl' ? 1 : -1)}
              aria-label={readingMode === 'page' && direction === 'rtl' ? 'Sonraki sayfa' : 'Önceki sayfa'}><ChevronLeft size={26} /></button>
            <button onClick={() => onNavigate?.(readingMode === 'page' && direction === 'rtl' ? -1 : 1)}
              aria-label={readingMode === 'page' && direction === 'rtl' ? 'Önceki sayfa' : 'Sonraki sayfa'}><ChevronRight size={26} /></button>
          </div>
        </>
      )}
    </div>
  );
}

export default function Reader() {
  const { slug, chapterSlug } = useParams();
  const chapterParam = chapterSlug?.replace('bolum-', '');
  const navigate = useNavigate();
  const { user, isPremium, addToHistory, updateReadingProgress } = useAuth();
  const { series, getChapters, loadSeriesChapters, loading: appLoading } = useApp();
  const readerRef = useRef(null);
  const progressRef = useRef(null);
  const commentsRef = useRef(null);
  
  const exitZenMode = () => {
    setZenMode(false);
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  };
  
  const manhwa = useMemo(() => series.find((m) => m.slug === slug), [series, slug]);

  useSEO({
    title: manhwa ? `${manhwa.title} - Bölüm ${chapterParam}` : 'Okuyucu',
    description: manhwa ? `${manhwa.title} Bölüm ${chapterParam} oku - MahoraPeak` : 'MahoraPeak okuyucu.',
    url: manhwa ? `https://mahorapeak.com.tr/manga/${manhwa.slug}/bolum-${chapterParam}` : 'https://mahorapeak.com.tr'
  });

  const chapter = parseChapterSlug(chapterSlug);
  const [zenMode, setZenMode] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [imageQuality, setImageQuality] = useState(() => {
    try { return normalizeReaderQuality(localStorage.getItem('mahora_reader_quality')); }
    catch { return 'balanced'; }
  });
  useEffect(() => {
    try { localStorage.setItem('mahora_reader_quality', imageQuality); } catch {}
  }, [imageQuality]);
  const [readerWidth, setReaderWidth] = useState(() => {
    try {
      const value = localStorage.getItem('mahora_reader_width');
      return ['normal', 'wide', 'cinema'].includes(value) ? value : 'normal';
    } catch { return 'normal'; }
  });
  useEffect(() => {
    try { localStorage.setItem('mahora_reader_width', readerWidth); } catch {}
  }, [readerWidth]);
  const [readingMode, setReadingMode] = useState(() => {
    try { return localStorage.getItem('mahora_reader_mode') === 'page' ? 'page' : 'scroll'; }
    catch { return 'scroll'; }
  });
  const [direction, setDirection] = useState(() => {
    try { return localStorage.getItem('mahora_reader_direction') === 'ltr' ? 'ltr' : 'rtl'; }
    catch { return 'rtl'; }
  });
  const [pageIndex, setPageIndex] = useState(0);
  const [currentScrollPage, setCurrentScrollPage] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem('mahora_reader_mode', readingMode);
      localStorage.setItem('mahora_reader_direction', direction);
    } catch {}
  }, [readingMode, direction]);
  useEffect(() => { setPageIndex(0); setCurrentScrollPage(0); }, [slug, chapterParam]);
  useEffect(() => {
    const update = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) setZenMode(false);
    };
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  const [showPanel, setShowPanel] = useState(false);
  const [showHeader, setShowHeader] = useState(true);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [liked, setLiked] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const endRef = useRef(null);
  const panelRef = useRef(null);
  const lastScrollY = useRef(0);
  const recorded = useRef(new Set());
  const contextChapters = useMemo(() => getChapters(manhwa?.id), [getChapters, manhwa?.id]);
  const [chapterData, setChapterData] = useState(null);
  const [sampleQuality, setSampleQuality] = useState(() => {
    try { return normalizeSampleQuality(localStorage.getItem('mahora_reader_ai4k_quality') || localStorage.getItem('mahora_one_piece_quality') || localStorage.getItem('mahora_one_piece_ch1_quality')); }
    catch { return 'ai4k'; }
  });
  useEffect(() => {
    try { localStorage.setItem('mahora_reader_ai4k_quality', sampleQuality); } catch {}
  }, [sampleQuality]);
  const sampleUrls = useMemo(() => getReaderAi4kUrls(manhwa?.slug, chapterData), [manhwa?.slug, chapterData]);
  const isAi4kSeries = ['one-piece', 'jujutsu-kaisen', 'initial_d_126668ef', 'solo-leveling'].includes(manhwa?.slug);
  const showQualityPicker = isAi4kSeries && (manhwa?.slug !== 'solo-leveling' || Boolean(sampleUrls));
  const activeQuality = sampleUrls ? sampleQuality : isAi4kSeries ? 'original' : imageQuality;
  const qualityOptions = isAi4kSeries ? [READER_QUALITY_OPTIONS[0], AI4K_QUALITY_OPTION] : READER_QUALITY_OPTIONS;
  const selectQuality = value => {
    if (sampleUrls) setSampleQuality(value);
    else if (!isAi4kSeries) setImageQuality(value);
  };
  const displayPages = activeQuality === 'ai4k' && sampleUrls ? sampleUrls : chapterData?.pages;
  const [pageError, setPageError] = useState('');
  const [retry, setRetry] = useState(0);
  const [loadingPages, setLoadingPages] = useState(true);

  useEffect(() => {
    if (manhwa?.id) loadSeriesChapters(manhwa.id);
  }, [manhwa?.id, loadSeriesChapters]);

  useImagePreloader(loadingPages ? null : displayPages, readerRef, `${readingMode}:${pageIndex}`);

  useEffect(() => {
    let active = true;
    setChapterData(null);
    setPageError('');
    if (!manhwa?.id) return () => { active = false; };
    if (chapter === null) {
      setPageError('Geçersiz bölüm adresi.');
      setLoadingPages(false);
      return () => { active = false; };
    }
    setLoadingPages(true);
    const load = async () => {
      const { data, error } = await supabase.from('chapters')
        .select('id, series_id, number, title, pages, is_premium')
        .eq('series_id', manhwa.id).eq('number', chapter).maybeSingle();
      if (!active) return;
      if (error) setPageError('Bölüm yüklenemedi. Lütfen tekrar dene.');
      else if (!data) setPageError('Bölüm bulunamadı veya bu bölüme erişim iznin yok.');
      else if (data.is_premium && !(isPremium || user?.premium || user?.is_elite)) {
        setPageError('Bu bölüm için Premium erişim gerekiyor.');
      } else setChapterData(data);
    };
    load().catch(() => { if (active) setPageError('Bölüm yüklenemedi. Lütfen tekrar dene.'); })
      .finally(() => { if (active) setLoadingPages(false); });
    return () => { active = false; };
  }, [manhwa?.id, chapter, chapterSlug, isPremium, user?.premium, user?.is_elite, retry]);

  useEffect(() => {
    if (!chapterData || !manhwa?.id || String(chapterData.series_id) !== String(manhwa.id) || Number(chapterData.number) !== chapter) return;
    const key = `${manhwa.id}:${chapter}`;
    if (!recorded.current.has(key)) {
      recorded.current.add(key);
      if (!isLocalPreview) supabase.rpc('increment_reads', { row_id: manhwa.id }).then(({ error }) => {
        if (error) console.warn('[Reader] Okunma sayısı güncellenemedi:', error.message);
      });
    }
    const historyKey = `${key}:${user?.id || 'guest'}`;
    if (user?.id && !recorded.current.has(historyKey)) {
      recorded.current.add(historyKey);
      addToHistory(manhwa.id, chapter);
      updateReadingProgress(manhwa.id, chapter, {
        genres: Array.isArray(manhwa.genre) ? manhwa.genre : (manhwa.genre ? [manhwa.genre] : []),
        pages: chapterData?.pages?.length || 0,
      });
    }
  }, [chapterData, manhwa?.id, chapter, user?.id, addToHistory, updateReadingProgress]);

  const pageCount = chapterData?.pages?.length || 0;
  const changePage = useCallback((delta) => {
    setPageIndex(index => Math.max(0, Math.min(pageCount - 1, index + delta)));
  }, [pageCount]);
  const navigateReader = useCallback((delta) => {
    if (readingMode === 'page') {
      changePage(delta);
      return;
    }
    const nextPage = readerRef.current?.querySelector(`[data-reader-page="${Math.max(0, Math.min(pageCount - 1, currentScrollPage + delta))}"]`);
    nextPage?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [readingMode, changePage, currentScrollPage, pageCount]);
  useEffect(() => {
    if (readingMode !== 'scroll' || !readerRef.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setCurrentScrollPage(Number(visible.target.dataset.readerPage) || 0);
    }, { rootMargin: '-18% 0px -55% 0px', threshold: [0, .2, .5, .8] });
    readerRef.current.querySelectorAll('[data-reader-page]').forEach(page => observer.observe(page));
    return () => observer.disconnect();
  }, [readingMode, pageCount, chapter, loadingPages]);
  useEffect(() => {
    if (readingMode !== 'page') return;
    const onKey = event => {
      if (event.target instanceof HTMLElement && (event.target.matches('input, textarea, select, button') || event.target.isContentEditable)) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      changePage((event.key === 'ArrowRight') === (direction === 'ltr') ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readingMode, direction, changePage]);

  const jumpToComments = () => {
    if (zenMode) setZenMode(false);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const target = commentsRef.current;
      if (!target) return;
      setShowHeader(true);
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
  };

  const { previous: previousChapter, next: nextChapter } = getChapterNeighbors(contextChapters, chapter);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${total > 0 ? Math.min(1, window.scrollY / total) : 0})`;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // ── Scroll Spy for Header ───────────────────────────────────────────
  useEffect(() => {
    const handleScroll = () => {
      const current = window.scrollY;
      if (current > 100) {
        setShowHeader(current < lastScrollY.current);
      } else {
        setShowHeader(true);
      }
      lastScrollY.current = current;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // ── Close Chapter Panel on Outside Click ─────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setShowPanel(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleChapterTab = (newCh) => {
    navigate(`/manga/${manhwa.slug}/bolum-${newCh}`);
    window.scrollTo(0,0);
    setShowPanel(false);
  };

  if (appLoading) {
    return (
      <div className="min-h-screen bg-[#070511] pt-24 pb-12 flex flex-col items-center justify-center text-white">
        <Loader fullScreen={false} text="Bölüm Hazırlanıyor..." />
      </div>
    );
  }

  if (!manhwa) {
    return (
      <div className="min-h-screen bg-[#070511] pt-24 pb-12 flex flex-col items-center justify-center text-white">
        <h2 className="text-2xl font-bold mb-4">404 - Seri Bulunamadı</h2>
        <p className="text-slate-400">Bu seri silinmiş veya adresi değişmiş olabilir.</p>
        <Link to="/" className="mt-6 px-6 py-2 bg-purple-600 rounded-lg hover:bg-purple-500 font-bold transition-all">Ana Sayfaya Dön</Link>
      </div>
    );
  }

  return (
    <>
      {/* ── REPORTS MODAL (MOVED OUTSIDE FILTER FOR CORRECT FIXED POSITIONING) ── */}
      {isReportOpen && (
        <Suspense fallback={null}>
          <ReportIssueModal 
            isOpen={isReportOpen} 
            onClose={() => setIsReportOpen(false)} 
            seriesId={manhwa.id} 
            chapterNum={chapter} 
          />
        </Suspense>
      )}

      <div 
        className="mp-reader min-h-screen bg-[#070511] pt-36 sm:pt-44 pb-12 overflow-x-hidden relative"
        style={{}}
      >

      <div ref={progressRef} aria-hidden="true" className="fixed top-0 left-0 right-0 h-0.5 bg-violet-400 z-[1100] origin-left" style={{ transform: 'scaleX(0)' }} />
      {/* ── TOP BAR ── */}
      {!zenMode && (
          <div
            className={`reader-topbar ${showHeader ? '' : 'reader-topbar--hidden'} fixed top-[72px] sm:top-24 left-0 right-0 z-[500] glass border-b border-white/10 px-4 py-3 flex items-center justify-between shadow-lg shadow-black/50`}
          >
            {/* Left */}
            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                to={`/manga/${manhwa.slug}`}
                className="flex items-center justify-center w-11 h-11 rounded-lg text-slate-400 hover:text-white transition-colors text-sm bg-white/5"
                aria-label="Seri detayına dön"
              >
                <ArrowLeft size={16} />
              </Link>
              <div className="w-px h-5 bg-white/10 hidden xs:block" />
              <div className="min-w-0">
                <p className="text-white font-bold text-xs sm:text-sm leading-tight truncate max-w-[120px] xs:max-w-[180px] sm:max-w-xs">
                  {manhwa.title}
                </p>
                <p className="text-purple-400 text-[9px] sm:text-xs text-uppercase font-black tracking-widest">Bölüm {chapter}</p>
              </div>
            </div>

            {/* Chapter selector */}
            <div className="reader-chapter-nav flex items-center gap-2">
              <button
                disabled={!previousChapter}
                onClick={() => previousChapter && handleChapterTab(previousChapter.number)}
                className="p-2.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 transition-all"
                aria-label="Önceki bölüm"
              >
                <ChevronLeft size={16} />
              </button>
              <button 
                onClick={() => setShowPanel(!showPanel)}
                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-white hover:border-purple-500/50 transition-all flex items-center gap-2"
              >
                Bölüm {chapter} <ChevronDown size={12} className={showPanel ? 'rotate-180' : ''} />
              </button>
              <button
                disabled={!nextChapter}
                onClick={() => nextChapter && handleChapterTab(nextChapter.number)}
                className="p-2.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 transition-all"
                aria-label="Sonraki bölüm"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* Right tools */}
            <div className="flex items-center gap-1" ref={panelRef}>
               <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsReportOpen(true);
                }}
                className="p-2.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all cursor-pointer relative z-[600]"
                title="Hata Bildir"
                aria-label="Hata bildir"
              >
                <Bug size={18} />
              </button>
              <button
                onClick={async () => {
                  setZenMode(true);
                  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); }
                  catch { setZenMode(false); }
                }}
                className="p-2.5 rounded-lg text-slate-400 hover:text-purple-400 hover:bg-purple-500/10 transition-all pointer-events-auto"
                title="Tam Ekran & Zen Modu"
                aria-label="Tam ekran ve zen modu"
              >
                <Maximize2 size={16} />
              </button>
              <button
                onClick={jumpToComments}
                className="p-2.5 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 transition-all"
                title="Yorumlara Git"
                aria-label="Yorumlara git"
              >
                <MessageSquare size={16} />
              </button>
              <button
                onClick={() => setShowPanel(!showPanel)}
                className="p-2.5 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 transition-all relative"
                title="Ayarlar & Bölümler"
                aria-label="Ayarlar ve bölüm seçimi"
              >
                <Settings2 size={16} />
              </button>
            </div>

            {/* Floating Panel */}
            {showPanel && (
                <div
                  className="absolute right-2 sm:right-4 top-full mt-2 w-[min(20rem,calc(100vw-1rem))] max-h-[calc(100dvh-9rem)] overflow-y-auto glass-strong border border-white/10 rounded-3xl p-5 sm:p-6 shadow-2xl z-[1000]"
                >
                  <div className="space-y-5">
                    <div className="reader-quality-setting">
                      <p className="text-xs font-semibold text-slate-300">Görüntü netliği</p>
                      <div className="reader-quality-options" role="group" aria-label="Görüntü netliği">
                        {qualityOptions.map(option => <button key={option.value} type="button"
                          disabled={isAi4kSeries && option.value === 'ai4k' && !sampleUrls}
                          title={isAi4kSeries && option.value === 'ai4k' && !sampleUrls ? 'Bu bölümün AI görselleri henüz hazırlanmadı.' : undefined}
                          aria-pressed={activeQuality === option.value} onClick={() => selectQuality(option.value)}>
                          {option.label}
                        </button>)}
                      </div>
                      <small>{isAi4kSeries && !sampleUrls ? 'Bu bölümün 4K AI görselleri henüz hazırlanmadı.' : qualityOptions.find(option => option.value === activeQuality)?.description}</small>
                    </div>
                    <div className="reader-quality-setting">
                      <p className="text-xs font-semibold text-slate-300">Okuma genişliği</p>
                      <div className="reader-quality-options" role="group" aria-label="Okuma genişliği">
                        {[['normal', 'Normal'], ['wide', 'Geniş'], ['cinema', 'Sinema']].map(([value, label]) =>
                          <button key={value} type="button" aria-pressed={readerWidth === value} onClick={() => setReaderWidth(value)}>{label}</button>)}
                      </div>
                      <small>Geniş ekranlarda görsel alanını büyütür.</small>
                    </div>
                    <div>
                      <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3">Parlaklık <span className="reader-brightness-value">{brightness}%</span></p>
                      <input 
                        type="range" min="30" max="100" value={brightness} 
                        onChange={(e) => setBrightness(e.target.value)}
                        aria-label="Okuma parlaklığı"
                        className="w-full accent-purple-500 h-2 bg-white/10 rounded-lg appearance-none cursor-pointer"
                      />
                    </div>
                    
                    <div className="border-t border-white/10 pt-4 space-y-3">
                      <p className="text-xs font-semibold text-slate-300">Okuma biçimi</p>
                      <div className="flex gap-2">
                        {[['scroll', 'Dikey'], ['page', 'Tek sayfa']].map(([mode, label]) => (
                          <button key={mode} aria-pressed={readingMode === mode} onClick={() => setReadingMode(mode)}
                            className={`flex-1 min-h-[44px] rounded-lg px-3 py-2 text-xs font-bold ${readingMode === mode ? 'bg-violet-600 text-white' : 'bg-white/5 text-slate-300'}`}>{label}</button>
                        ))}
                      </div>
                      {readingMode === 'page' && (
                        <button onClick={() => setDirection(value => value === 'rtl' ? 'ltr' : 'rtl')}
                          className="min-h-[44px] px-3 rounded-lg bg-white/5 text-xs text-violet-300">Yön: {direction === 'rtl' ? 'Sağdan sola' : 'Soldan sağa'}</button>
                      )}
                    </div>

                    <div className="sm:hidden border-t border-white/10 pt-4 flex gap-2">
                      <button
                        type="button"
                        onClick={() => { setShowPanel(false); jumpToComments(); }}
                        className="flex-1 min-h-[44px] rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5"
                      >
                        <MessageSquare size={14} /> Yorumlar
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowPanel(false); setIsReportOpen(true); }}
                        className="flex-1 min-h-[44px] rounded-xl bg-red-500/10 border border-red-500/25 text-xs font-bold text-red-300 flex items-center justify-center gap-1.5"
                      >
                        <Bug size={14} /> Hata Bildir
                      </button>
                    </div>

                    <div className="border-t border-white/5 pt-4">
                      <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3">Hızlı Bölüm Seç</p>
                      <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-2 no-scrollbar">
                        {[...contextChapters].sort((a,b) => b.number-a.number).map((ch) => (
                          <button
                            key={ch.id}
                            onClick={() => handleChapterTab(ch.number)}
                            className={`min-h-[44px] py-2 rounded-xl text-[11px] font-bold border transition-all ${chapter === ch.number ? 'bg-purple-600 border-purple-500 text-white' : 'glass border-white/10 text-slate-400 hover:border-white/20'}`}
                          >
                            {ch.number}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
          </div>
        )}

      {!zenMode && <div className="mp-reader-intro reader-intro">
        <div><span>MAHORA / OKUMA ALANI</span><h1>{manhwa.title}</h1></div>
        <p><BookOpen size={15} /> Bölüm {chapter} {pageCount > 0 && <small> · Sayfa {readingMode === 'page' ? pageIndex + 1 : currentScrollPage + 1}/{pageCount}</small>}</p>
      </div>}
      {!zenMode && showQualityPicker && <div className="reader-sample-quality">
        <span>Bu bölümde görüntü kalitesi</span>
        <div role="group" aria-label="Bu bölümde görüntü kalitesi">
          {[['original', 'Orijinal'], ['ai4k', '4K AI']].map(([value, label]) =>
            <button key={value} type="button" disabled={value === 'ai4k' && !sampleUrls}
              title={value === 'ai4k' && !sampleUrls ? 'Bu bölümün AI görselleri henüz hazırlanmadı.' : undefined}
              aria-pressed={activeQuality === value} onClick={() => selectQuality(value)}>{label}</button>)}
        </div>
        {!sampleUrls && <small>Bu bölümün 4K AI görselleri henüz hazırlanmadı.</small>}
      </div>}

      {/* ── READER CONTENT ── */}
      <div
        className={`mp-reader-stage reader-stage w-full mx-auto shadow-[0_0_100px_rgba(0,0,0,0.5)] transition-all duration-300 ${isChatOpen ? 'max-w-2xl sm:mr-96' : `max-w-3xl reader-stage--${readerWidth}`}`}
      >
        <ReaderQualityFilters/>
        <div ref={readerRef} className="flex flex-col" style={Number(brightness) === 100 ? undefined : { filter: `brightness(${brightness}%)` }}>
          {loadingPages ? (
            <Loader fullScreen={false} text="Sayfalar Mühürleniyor..." />
          ) : pageError ? (
            <div className="py-32 text-center px-6 text-slate-300">
              <p className="text-lg font-semibold">{pageError}</p>
              <button onClick={() => setRetry(n => n + 1)} className="mt-4 px-5 py-2 rounded-xl border border-white/20">Tekrar dene</button>
              <Link to={`/manga/${manhwa.slug}`} className="block mt-4 text-violet-300">Seriye dön</Link>
            </div>
          ) : !chapterData || !chapterData.pages || chapterData.pages.length === 0 ? (
            <div className="py-40 text-center px-6">
              <Sun size={64} className="text-slate-800 mx-auto mb-6 opacity-20" />
              <h2 className="text-2xl font-black text-white mb-2 uppercase tracking-tighter">BU BÖLÜMDE GÖRÜNTÜ YOK</h2>
              <p className="text-slate-500 max-w-sm mx-auto text-xs font-bold uppercase tracking-widest leading-relaxed">Henüz sayfalar yüklenmemiş veya beklenmeyen bir hata oluşmuş. Lütfen daha sonra tekrar deneyin.</p>
              <Link to={`/manga/${manhwa.slug}`} className="inline-flex items-center gap-2 mt-10 px-8 py-3 bg-white/5 border border-white/10 rounded-2xl text-purple-400 font-black text-[10px] uppercase tracking-widest hover:bg-white/10 transition-all">
                <ArrowLeft size={14} /> Seri Detayına Dön
              </Link>
            </div>
          ) : (
            chapterData.pages.map((p, idx) => {
              if (readingMode !== 'scroll' && idx !== Math.min(pageIndex, pageCount - 1)) return null;
              const imgNode = (
                <ReaderImage key={`${chapter}-${idx}`} src={activeQuality === 'ai4k' && sampleUrls ? sampleUrls[idx] : p}
                  fallbackSrc={activeQuality === 'ai4k' && sampleUrls ? p : undefined} idx={idx}
                  sampleColorBoost={activeQuality === 'ai4k' && Boolean(sampleUrls)}
                  quality={activeQuality === 'ai4k' ? 'original' : readingMode === 'page' || Math.abs(idx - currentScrollPage) <= 2 ? activeQuality : 'original'}
                  readingMode={readingMode} direction={direction} onNavigate={navigateReader} />
              );
              if (readingMode !== 'scroll') return imgNode;
              return (
                <ViewportWindow
                  key={`vp-${chapter}-${idx}`}
                  estimatedHeight={980}
                  rootMargin="1100px 0px 1400px 0px"
                  eager={idx < 3}
                  recycle={true}
                >
                  {imgNode}
                </ViewportWindow>
              );
            })
          )}
        </div>

        {readingMode === 'page' && pageCount > 0 && (
          <nav aria-label="Sayfa gezinmesi" className="reader-page-controls">
            <button disabled={pageIndex === 0} onClick={() => changePage(-1)} aria-label="Önceki sayfa"><ChevronLeft size={18} /><span>Önceki</span></button>
            <div className="reader-page-range"><span aria-live="polite">{Math.min(pageIndex + 1, pageCount)} <i>/</i> {pageCount}</span>
              <input type="range" min="0" max={Math.max(0, pageCount - 1)} value={pageIndex} onChange={event => setPageIndex(Number(event.target.value))} aria-label="Sayfaya git" />
            </div>
            <button disabled={pageIndex >= pageCount - 1} onClick={() => changePage(1)} aria-label="Sonraki sayfa"><span>Sonraki</span><ChevronRight size={18} /></button>
          </nav>
        )}
        {/* Visibility Pivot for XP reward */}
        <div ref={endRef} className="h-10 w-full" />

        {/* ── CHAPTER RATING SECTION ── */}
        <ViewportWindow estimatedHeight={150}>
          <Suspense fallback={null}>
            <ChapterRating seriesId={manhwa.id} chapterNum={chapter} />
          </Suspense>
        </ViewportWindow>

        {/* ── CHAPTER NAV BOTTOM ── */}
        <div className="w-full max-w-2xl mx-auto pt-10 pb-6 px-4">
          <div className="mp-reader-end glass border border-white/10 rounded-2xl p-6 text-center">
            <p className="text-slate-400 text-sm mb-4">
              Bölüm {chapter} tamamlandı. Devam etmek ister misin?
            </p>
            <div className="flex gap-3 justify-center flex-wrap">
              <button
                onClick={() => {
                  const prev = contextChapters.find(c => Number(c.number) < Number(chapter));
                  if (prev) handleChapterTab(prev.number);
                }}
                disabled={!contextChapters.some(c => Number(c.number) < Number(chapter))}
                className="min-h-[44px] flex items-center gap-2 px-5 py-2.5 rounded-xl glass border border-white/10 text-slate-300 hover:border-purple-500/40 hover:text-white transition-all text-sm font-medium disabled:opacity-20"
              >
                <ChevronLeft size={16} />
                Önceki Bölüm
              </button>
              
              <button
                onClick={() => {
                  const next = [...contextChapters].reverse().find(c => Number(c.number) > Number(chapter));
                  if (next) handleChapterTab(next.number);
                }}
                disabled={!contextChapters.some(c => Number(c.number) > Number(chapter))}
                className="min-h-[44px] flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-sm hover:from-purple-500 hover:to-blue-500 transition-all shadow-neon-purple disabled:opacity-20"
              >
                Sonraki Bölüm
                <ChevronRight size={16} />
              </button>
            </div>
            
            <div className="flex items-center justify-center gap-3 sm:gap-4 mt-6 pt-6 border-t border-white/10 flex-wrap">
              <button
                onClick={() => setLiked(!liked)}
                className={`min-h-[44px] flex items-center gap-2 px-4 py-2 rounded-xl transition-all text-sm font-bold ${liked ? 'text-pink-400 bg-pink-500/10' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
              >
                <Heart size={18} className={liked ? 'fill-pink-400' : ''} /> {liked ? 'Beğendin' : 'Bölümü Beğen'}
              </button>
              <Link to="/" className="min-h-[44px] flex items-center gap-2 px-4 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all text-sm font-bold">
                <Home size={18} /> Ana Sayfa
              </Link>
            </div>
          </div>
        </div>

        {/* ── REAL-TIME COMMENTS SECTION ── */}
        {!zenMode && (
          <div id="comments-section" ref={commentsRef} className="reader-comments w-full max-w-5xl mx-auto pb-20 px-4 scroll-mt-24">
             <ViewportWindow estimatedHeight={440} recycle={false}>
               <Suspense fallback={null}>
                 <CommentSystem seriesId={manhwa.id} chapterNum={chapter} />
               </Suspense>
             </ViewportWindow>
          </div>
        )}
      </div>

      {/* ── LIVE CHAT PANEL ── */}
      {isChatOpen && (
        <Suspense fallback={null}>
          <LiveChatPanel isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />
        </Suspense>
      )}
      {zenMode && (
        <div className="reader-zen-exit">
          <span>{isFullscreen ? 'Tam ekranda okuma' : 'Zen okuma modu'}</span>
          <button onClick={exitZenMode}><Minimize2 size={16} /> Görünümü geri getir</button>
        </div>
      )}
      </div>
    </>
  );
}
