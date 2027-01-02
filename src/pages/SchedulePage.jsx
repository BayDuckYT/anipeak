import '../styles/calendar-agenda.css';
import { useState, useEffect, useMemo, useCallback, memo } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar, Clock, Star, Bell, BellRing, Sparkles, Search,
  AlertTriangle, Play, Layers, ArrowRight, X, Flame, BookOpen
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useSEO } from '../hooks/useSEO';
import { playNotificationSound } from '../lib/notifications';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';
import Loader from '../components/Loader';
import ViewportWindow from '../components/ViewportWindow.jsx';

const FEATURED_BG = {
  'one-piece': '/featured/one-piece.webp',
  'jujutsu-kaisen': '/featured/jujutsu-kaisen.webp',
  'solo-leveling': '/featured/solo-leveling.webp',
  'coffee-thief': '/featured/coffee-thief.webp',
};

function getLocalDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCountdownLabel(dateStr, timeStr, now) {
  if (!dateStr || !timeStr) return null;
  const target = new Date(`${dateStr}T${timeStr.slice(0, 5)}:00`);
  if (Number.isNaN(target.getTime())) return null;
  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) return 'Yayında';
  const totalMin = Math.ceil(diffMs / 60000);
  const days = Math.floor(totalMin / 1440);
  const hrs = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}g ${hrs}sa kaldı`;
  if (hrs > 0) return `${hrs}sa ${mins}dk kaldı`;
  return `${mins} dk kaldı`;
}

const fmtRating = (r) => (r && Number(r) > 0 ? Number(r).toFixed(1) : null);
const genresOf = (s) => (Array.isArray(s?.genre) ? s.genre : s?.genre ? [s.genre] : []);

// ════════════════════════════════════════════════════════════════════════
// 1. ANIZIUM SPLIT-FADE BROADCAST SCHEDULE CARD (Memoized)
// ════════════════════════════════════════════════════════════════════════
const ScheduleEntryCard = memo(function ScheduleEntryCard({ item, matchedSeries, tracked, onTrack, now }) {
  const time = item.release_time?.slice(0, 5) || '—';
  const statusKey = item.status || 'planned';
  const statusLabel =
    statusKey === 'delayed'
      ? 'Gecikti'
      : statusKey === 'published'
        ? 'Yayında'
        : statusKey === 'new_series'
          ? 'Yeni Seri'
          : 'Planlandı';

  const cover = item.poster_url || (matchedSeries?.cover ? getOptimizedImage(matchedSeries.cover, 280) : null);
  const bgArt =
    (matchedSeries?.slug && FEATURED_BG[matchedSeries.slug]) ||
    item.poster_url ||
    (matchedSeries?.cover ? getOptimizedImage(matchedSeries.cover, 480) : null);

  const countdown = statusKey !== 'published' ? getCountdownLabel(item.release_date, item.release_time, now) : null;

  return (
    <article className="mpt-entry">
      {bgArt && (
        <div className="mpt-entry-bg" aria-hidden="true">
          <img src={bgArt} alt="" loading="lazy" decoding="async" onError={handleImageError} />
        </div>
      )}
      <div className="mpt-entry-fade" aria-hidden="true" />

      <div className="mpt-entry-time">
        <strong>{time}</strong>
        <span>{countdown || 'TR Saati'}</span>
      </div>

      <div className="mpt-entry-cover">
        {cover && (
          <img src={cover} alt={item.series_name} loading="lazy" decoding="async" onError={handleImageError} />
        )}
      </div>

      <div className="mpt-entry-info">
        <div className="mpt-entry-badges">
          <span className={`mpt-status mpt-status--${statusKey}`}>{statusLabel}</span>
          {item.category && <span className="mpt-cat-tag">{item.category}</span>}
        </div>
        <h3 className="mpt-entry-title">
          {matchedSeries?.slug ? (
            <Link to={`/manga/${matchedSeries.slug}`}>{item.series_name}</Link>
          ) : (
            item.series_name
          )}
        </h3>
        <p className="mpt-entry-chapter">{item.chapter_info || 'Yeni bölüm yayını'}</p>
        {statusKey === 'delayed' && item.delay_reason && (
          <p className="mpt-entry-delay">{item.delay_reason}</p>
        )}
      </div>

      <button
        type="button"
        className="mpt-follow-btn"
        aria-pressed={tracked}
        aria-label={`${item.series_name} ${tracked ? 'takibini kaldır' : 'takip et'}`}
        onClick={() => onTrack(item)}
      >
        {tracked ? <BellRing size={15} /> : <Bell size={15} />}
        <span>{tracked ? 'Takipte' : 'Takip Et'}</span>
      </button>
    </article>
  );
});

// ════════════════════════════════════════════════════════════════════════
// 2. RECENT CATALOG POSTER CARD (Keeps Takvim alive on quiet days)
// ════════════════════════════════════════════════════════════════════════
const RecentSeriesCard = memo(function RecentSeriesCard({ item, chapterCount }) {
  const rating = fmtRating(item.rating);
  return (
    <Link to={`/manga/${item.slug}`} className="mpt-recent-card">
      <div className="mpt-recent-art">
        <img
          src={getOptimizedImage(item.cover, 360)}
          alt={item.title}
          loading="lazy"
          decoding="async"
          onError={handleImageError}
        />
        <span className="mpt-recent-badge">
          {rating ? <><Star size={10} fill="currentColor" /> {rating}</> : '4K'}
        </span>
        <div className="mpt-recent-grad">
          <h3 className="mpt-recent-title">{item.title}</h3>
          <span className="mpt-recent-meta">
            {chapterCount > 0 ? `${chapterCount} Bölüm` : (genresOf(item)[0] || 'Manga')}
          </span>
        </div>
      </div>
    </Link>
  );
});

// ════════════════════════════════════════════════════════════════════════
// MAIN TAKVİM COMPONENT
// ════════════════════════════════════════════════════════════════════════
export default function SchedulePage() {
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [viewMode, setViewMode] = useState('daily'); // 'daily' | 'weekly'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [filterTrackedOnly, setFilterTrackedOnly] = useState(false);
  const [followMessage, setFollowMessage] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const { user, toggleTrackSeries, trackedSeriesIds = [] } = useAuth();
  const { series = [], sortedSeries = [], chapters = {}, chapterCounts = {} } = useApp();
  const navigate = useNavigate();

  const allSeriesList = useMemo(
    () => (sortedSeries.length ? sortedSeries : series).filter((s) => !s.is_deleted),
    [sortedSeries, series]
  );

  useSEO({
    title: 'Yayın Takvimi — Günlük & Haftalık Bölüm Saatleri',
    description: 'MahoraPeak haftalık yayın takvimi. Favori manga, manhwa ve webtoon bölümlerinin yayın saatlerini takip et, bildirimleri kaçırma!',
    url: 'https://mahorapeak.com.tr/takvim',
  });

  useEffect(() => {
    window.scrollTo(0, 0);
    let cancelled = false;
    async function fetchSchedule() {
      try {
        const { data, error } = await supabase
          .from('publishing_schedule')
          .select('*')
          .order('release_time', { ascending: true });

        if (!cancelled) {
          if (error) setLoadError(true);
          if (!error && data) setSchedules(data);
        }
      } catch (err) {
        if (!cancelled) setLoadError(true);
        console.error('[SchedulePage] Fetch error:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchSchedule();
    return () => { cancelled = true; };
  }, []);

  const getChapterTotal = useCallback((id) => {
    const key = String(id);
    const fromCount = Number(chapterCounts?.[key] || 0);
    const list = chapters?.[key] || [];
    const latestNum = Number(list[0]?.number || 0);
    return Math.max(Number.isFinite(fromCount) ? fromCount : 0, list.length, Number.isFinite(latestNum) ? latestNum : 0);
  }, [chapterCounts, chapters]);

  const resolveSeries = useCallback((item) => {
    if (item.series_id) {
      const byId = allSeriesList.find((s) => String(s.id) === String(item.series_id));
      if (byId) return byId;
    }
    const norm = (v) => String(v || '').trim().toLocaleLowerCase('tr-TR');
    return allSeriesList.find((s) => norm(s.title) === norm(item.series_name)) || null;
  }, [allSeriesList]);

  const isTracked = useCallback((item) => {
    const matched = resolveSeries(item);
    return Boolean(matched?.id && trackedSeriesIds.includes(String(matched.id)));
  }, [resolveSeries, trackedSeriesIds]);

  const handleToggleTrack = useCallback(async (item) => {
    if (!user) {
      window.dispatchEvent(new CustomEvent('open-auth', { detail: 'login' }));
      return;
    }
    const matched = resolveSeries(item);
    if (!matched?.id) {
      setFollowMessage('Bu seri doğrudan katalogla eşleştirilemedi.');
      window.setTimeout(() => setFollowMessage(''), 3000);
      return;
    }

    try {
      const nowTracked = await toggleTrackSeries(matched.id);
      playNotificationSound('normal');
      setFollowMessage(
        nowTracked
          ? `⭐ "${item.series_name}" takibe alındı! Yeni bölüm çıktığında anlık bildirim alacaksın.`
          : `🔕 "${item.series_name}" takibi kaldırıldı.`
      );
      window.setTimeout(() => setFollowMessage(''), 3500);
    } catch (err) {
      console.error('[SchedulePage] Follow error:', err);
      setFollowMessage('Takip işlemi başarısız oldu. Tekrar deneyin.');
      window.setTimeout(() => setFollowMessage(''), 3000);
    }
  }, [user, resolveSeries, toggleTrackSeries]);

  const upcomingWeek = useMemo(() => {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(clock);
      d.setDate(clock.getDate() + i);
      const dateStr = getLocalDateString(d);

      let title = d.toLocaleDateString('tr-TR', { weekday: 'long' });
      title = title.charAt(0).toLocaleUpperCase('tr-TR') + title.slice(1);
      if (i === 0) title = 'Bugün';
      else if (i === 1) title = 'Yarın';

      const displayDate = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

      let items = schedules.filter((s) => s.release_date === dateStr);
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
        items = items.filter((s) => s.series_name?.toLocaleLowerCase('tr-TR').includes(q));
      }
      if (selectedCategory !== 'all') {
        items = items.filter((s) => s.category?.toLowerCase() === selectedCategory.toLowerCase());
      }
      if (filterTrackedOnly) {
        items = items.filter(isTracked);
      }

      days.push({
        id: dateStr,
        index: i,
        title,
        displayDate,
        dateStr,
        isToday: i === 0,
        items,
      });
    }
    return days;
  }, [schedules, searchQuery, selectedCategory, filterTrackedOnly, isTracked, clock]);

  const availableCategories = useMemo(() => {
    const cats = new Set(schedules.map((s) => s.category).filter(Boolean));
    return ['all', ...Array.from(cats)];
  }, [schedules]);

  const totalThisWeekCount = useMemo(
    () => upcomingWeek.reduce((sum, d) => sum + d.items.length, 0),
    [upcomingWeek]
  );

  // Son güncellenen seriler (Takvimde boş gün olduğunda veya keşif amaçlı alt vitrin)
  const recentlyUpdated = useMemo(() => {
    return [...allSeriesList]
      .map((s) => ({ ...s, ts: chapters[String(s.id)]?.[0]?.created_at || s.updated_at || '1970-01-01' }))
      .sort((a, b) => String(b.ts).localeCompare(String(a.ts)))
      .slice(0, 6);
  }, [allSeriesList, chapters]);

  // Hero Spotlight: sıradaki planlı yayın varsa onu, yoksa son güncellenen seriyi öne çıkar
  const nextScheduled = useMemo(() => {
    for (const day of upcomingWeek) {
      if (day.items.length > 0) return { entry: day.items[0], dayTitle: day.title };
    }
    return null;
  }, [upcomingWeek]);

  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth <= 768;
  const spotlightSeries = nextScheduled ? resolveSeries(nextScheduled.entry) : (recentlyUpdated[0] || allSeriesList[0] || null);
  const heroBgUrl =
    (spotlightSeries?.slug && FEATURED_BG[spotlightSeries.slug]
      ? (isMobileViewport && spotlightSeries.slug === 'one-piece' ? '/welcome/one-piece-960.webp'
        : isMobileViewport && spotlightSeries.slug === 'jujutsu-kaisen' ? '/welcome/jujutsu-kaisen-960.webp'
        : FEATURED_BG[spotlightSeries.slug])
      : null) ||
    nextScheduled?.entry?.poster_url ||
    (spotlightSeries?.cover ? getOptimizedImage(spotlightSeries.cover, isMobileViewport ? 640 : 1600) : (isMobileViewport ? '/welcome/jujutsu-kaisen-960.webp' : '/featured/jujutsu-kaisen.webp'));

  const nowTimeStr = clock.toLocaleTimeString('tr-TR', { hour12: false, hour: '2-digit', minute: '2-digit' });
  const activeDay = upcomingWeek[selectedDayIndex] || upcomingWeek[0];
  const todayCount = upcomingWeek[0]?.items.length || 0;
  const hasFilters = Boolean(searchQuery.trim() || selectedCategory !== 'all' || filterTrackedOnly);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setFilterTrackedOnly(false);
  };

  const renderDayEntries = (day) =>
    loading ? (
      <div className="mpt-entry-grid" aria-busy="true" aria-label="Yayın akışı yükleniyor">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="mpt-entry"
            style={{ minHeight: 112, opacity: 0.45, pointerEvents: 'none' }}
            aria-hidden="true"
          />
        ))}
      </div>
    ) : day.items.length > 0 ? (
      <div className="mpt-entry-grid">
        {day.items.map((item) => (
          <ScheduleEntryCard
            key={item.id}
            item={item}
            matchedSeries={resolveSeries(item)}
            tracked={isTracked(item)}
            onTrack={handleToggleTrack}
            now={clock}
          />
        ))}
      </div>
    ) : (
      <div className="mpt-empty-box">
        <div className="mpt-empty-left">
          <div className="mpt-empty-icon"><Calendar size={22} /></div>
          <div>
            <h3>{day.title} ({day.displayDate}) için planlı yayın görünmüyor</h3>
            <p>
              {hasFilters
                ? 'Filtreleri temizleyerek diğer yayınları görebilir veya aşağıdaki güncel serilere göz atabilirsin.'
                : 'Yeni bölüm saatleri eklendikçe burada canlı geri sayımla listelenecek. Aşağıdaki son güncellenen serilerle devam edebilirsin.'}
            </p>
          </div>
        </div>
        {hasFilters ? (
          <button type="button" className="mpt-btn-primary" onClick={clearFilters}>
            Filtreleri Temizle
          </button>
        ) : (
          <Link to="/kutuphane" className="mpt-btn-secondary">
            <BookOpen size={14} /> Kütüphaneye Git
          </Link>
        )}
      </div>
    );

  return (
    <main className="mpt-page" id="schedule-top">
      {/* 1. FULL-BLEED CINEMA HERO + LIVE NEXT DROP CARD */}
      <section className="mpt-hero" aria-label="Yayın takvimi özeti" style={{ minHeight: 'clamp(360px, 52vh, 520px)' }}>
        <div className="mpt-hero-bg" aria-hidden="true">
          <img
            src={heroBgUrl}
            alt=""
            width="960"
            height="540"
            loading="eager"
            fetchPriority="high"
            decoding="sync"
            onError={handleImageError}
          />
        </div>
        <div className="mpt-hero-shade" aria-hidden="true" />

        <div className="mpt-shell">
          <div className="mpt-hero-grid">
            <div>
              <div className="mpt-eyebrow">
                <span className="mpt-live-dot" />
                <span>Canlı Yayın Akışı</span>
                <span className="mpt-clock-pill">TR {nowTimeStr}</span>
              </div>
              <h1 className="mpt-hero-title">
                <span className="mpt-text-shimmer">Haftalık</span>{' '}
                <span className="mpt-accent-text">Yayın Takvimi</span>
              </h1>
              <p className="mpt-hero-desc">
                Favori manga ve manhwa serilerinin bölüm saatlerini anlık takip et, zilini aç ve yeni bölüm düştüğü saniye haberdar ol.
              </p>

              <div className="mpt-stats-row">
                <span className="mpt-gold-chip">
                  <Clock size={12} /> Bugün: {todayCount} Yayın
                </span>
                <span className="mpt-gold-chip mpt-gold-chip--violet">
                  <Calendar size={12} /> Bu Hafta: {totalThisWeekCount} Yayın
                </span>
                <span className="mpt-gold-chip mpt-gold-chip--violet">
                  <BellRing size={12} /> Takipte: {trackedSeriesIds.length} Seri
                </span>
              </div>
            </div>

            {/* Right Spotlight Card: Sıradaki Yayın veya Son Güncellenen Seri */}
            {nextScheduled ? (
              <div className="mpt-next-card">
                <div className="mpt-next-cover">
                  <img
                    src={nextScheduled.entry.poster_url || (spotlightSeries?.cover ? getOptimizedImage(spotlightSeries.cover, 300) : '')}
                    alt={nextScheduled.entry.series_name}
                    decoding="async"
                    onError={handleImageError}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <span className="mpt-next-kicker">
                    <Flame size={12} /> Sıradaki Yayın • {nextScheduled.dayTitle}
                  </span>
                  <h2 className="mpt-next-title">{nextScheduled.entry.series_name}</h2>
                  <div className="mpt-next-meta">
                    <span>{nextScheduled.entry.chapter_info || 'Yeni Bölüm'}</span>
                    {nextScheduled.entry.release_time && (
                      <span className="mpt-countdown-pill">
                        <Clock size={11} />
                        {getCountdownLabel(nextScheduled.entry.release_date, nextScheduled.entry.release_time, clock) || nextScheduled.entry.release_time.slice(0, 5)}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {spotlightSeries?.slug && (
                      <Link to={`/manga/${spotlightSeries.slug}`} className="mpt-btn-primary">
                        <Play size={13} fill="currentColor" /> Seriye Git
                      </Link>
                    )}
                    <button
                      type="button"
                      className="mpt-btn-secondary"
                      onClick={() => handleToggleTrack(nextScheduled.entry)}
                    >
                      {isTracked(nextScheduled.entry) ? <BellRing size={14} /> : <Bell size={14} />}
                      {isTracked(nextScheduled.entry) ? 'Takipte' : 'Hatırlat'}
                    </button>
                  </div>
                </div>
              </div>
            ) : spotlightSeries ? (
              <div className="mpt-next-card">
                <Link to={`/manga/${spotlightSeries.slug}`} className="mpt-next-cover">
                  <img
                    src={getOptimizedImage(spotlightSeries.cover, 300)}
                    alt={spotlightSeries.title}
                    decoding="async"
                    onError={handleImageError}
                  />
                </Link>
                <div style={{ minWidth: 0 }}>
                  <span className="mpt-next-kicker">
                    <Sparkles size={12} /> Son Güncellenen Seri
                  </span>
                  <h2 className="mpt-next-title">{spotlightSeries.title}</h2>
                  <div className="mpt-next-meta">
                    {fmtRating(spotlightSeries.rating) && (
                      <span style={{ color: '#f4d671', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Star size={12} fill="currentColor" /> {fmtRating(spotlightSeries.rating)}
                      </span>
                    )}
                    {getChapterTotal(spotlightSeries.id) > 0 && (
                      <span>{getChapterTotal(spotlightSeries.id)} Bölüm</span>
                    )}
                    {genresOf(spotlightSeries)[0] && <span>• {genresOf(spotlightSeries)[0]}</span>}
                  </div>
                  <Link to={`/manga/${spotlightSeries.slug}`} className="mpt-btn-primary">
                    <Play size={13} fill="currentColor" /> Hemen Oku
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mpt-next-card" aria-hidden="true" style={{ minHeight: 204, opacity: 0.4 }} />
            )}
          </div>
        </div>
      </section>

      <div className="mpt-shell">
        {/* 2. COMMAND DOCK + 7-DAY CINEMA STRIP */}
        <section className="mpt-dock" aria-label="Takvim kontrolleri">
          <div className="mpt-toolbar">
            <div className="mpt-view-switch" role="group" aria-label="Görünüm">
              <button
                type="button"
                className="mpt-view-btn"
                aria-pressed={viewMode === 'daily'}
                onClick={() => setViewMode('daily')}
              >
                <Clock size={14} /> Günlük
              </button>
              <button
                type="button"
                className="mpt-view-btn"
                aria-pressed={viewMode === 'weekly'}
                onClick={() => setViewMode('weekly')}
              >
                <Layers size={14} /> Haftalık
              </button>
            </div>

            <label className="mpt-search">
              <Search size={16} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Takvimde seri ara..."
                aria-label="Takvimde seri ara"
              />
              {searchQuery && (
                <button type="button" className="mpt-clear-x" onClick={() => setSearchQuery('')} aria-label="Aramayı temizle">
                  <X size={12} />
                </button>
              )}
            </label>

            <button
              type="button"
              className="mpt-tracked-btn"
              aria-pressed={filterTrackedOnly}
              onClick={() => {
                if (!user) {
                  window.dispatchEvent(new CustomEvent('open-auth', { detail: 'login' }));
                  return;
                }
                setFilterTrackedOnly((v) => !v);
              }}
            >
              <BellRing size={15} /> Takip Ettiklerim
            </button>
          </div>

          {availableCategories.length > 1 && (
            <div className="mpt-cat-row" aria-label="Kategori filtresi">
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="mpt-cat-pill"
                  aria-pressed={selectedCategory === cat}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat === 'all' ? 'Tüm Kategoriler' : cat}
                </button>
              ))}
            </div>
          )}

          {viewMode === 'daily' && (
            <div className="mpt-days-grid" role="tablist" aria-label="Gün seçimi">
              {upcomingWeek.map((day) => (
                <button
                  key={day.id}
                  type="button"
                  className="mpt-day-btn"
                  aria-pressed={selectedDayIndex === day.index}
                  onClick={() => setSelectedDayIndex(day.index)}
                >
                  <div className="mpt-day-top">
                    <strong>{day.title}</strong>
                    {day.isToday && <span className="mpt-today-dot" aria-hidden="true" />}
                  </div>
                  <span className="mpt-day-date">{day.displayDate}</span>
                  <span className="mpt-day-count">{day.items.length} yayın</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 3. SCHEDULE CONTENT */}
        {loadError ? (
          <div className="mpt-empty-box" role="alert">
            <div className="mpt-empty-left">
              <div className="mpt-empty-icon"><AlertTriangle size={22} /></div>
              <div>
                <h3>Takvim verileri yüklenemedi</h3>
                <p>Bağlantını kontrol edip sayfayı yeniden deneyebilirsin.</p>
              </div>
            </div>
            <button type="button" className="mpt-btn-primary" onClick={() => window.location.reload()}>
              Tekrar Dene
            </button>
          </div>
        ) : viewMode === 'daily' ? (
          <section className="mpt-day-section" key={activeDay.id}>
            <div className="mpt-sec-head">
              <div className="mpt-sec-title-wrap">
                <span className="mpt-sec-bar" aria-hidden="true" />
                <div>
                  <h2 className="mpt-sec-title">
                    {activeDay.title} <span className="mpt-accent-text">Akışı</span>
                  </h2>
                  <p className="mpt-sec-sub">{activeDay.displayDate} tarihli bölüm saatleri</p>
                </div>
              </div>
              <span className="mpt-count-badge">{activeDay.items.length} yayın</span>
            </div>
            {renderDayEntries(activeDay)}
          </section>
        ) : totalThisWeekCount > 0 ? (
          upcomingWeek
            .filter((d) => d.items.length > 0)
            .map((day) => (
              <section key={day.id} className="mpt-day-section">
                <div className="mpt-sec-head">
                  <div className="mpt-sec-title-wrap">
                    <span className="mpt-sec-bar" aria-hidden="true" />
                    <div>
                      <h2 className="mpt-sec-title">
                        {day.title} <span className="mpt-accent-text">{day.displayDate}</span>
                      </h2>
                    </div>
                  </div>
                  <span className="mpt-count-badge">{day.items.length} yayın</span>
                </div>
                {renderDayEntries(day)}
              </section>
            ))
        ) : (
          <div className="mpt-empty-box">
            <div className="mpt-empty-left">
              <div className="mpt-empty-icon"><Calendar size={22} /></div>
              <div>
                <h3>Bu hafta için planlı yayın bulunamadı</h3>
                <p>
                  {hasFilters
                    ? 'Seçili filtreleri temizleyerek haftanın tüm akışını görebilirsin.'
                    : 'Yeni haftalık bölüm saatleri eklendiğinde burada görünecek.'}
                </p>
              </div>
            </div>
            {hasFilters ? (
              <button type="button" className="mpt-btn-primary" onClick={clearFilters}>
                Filtreleri Temizle
              </button>
            ) : (
              <Link to="/kutuphane" className="mpt-btn-secondary">
                <BookOpen size={14} /> Kütüphaneyi Aç
              </Link>
            )}
          </div>
        )}

        {/* 4. SMART DISCOVERY STRIP — SON GÜNCELLENEN SERİLER */}
        {recentlyUpdated.length > 0 && (
          <ViewportWindow estimatedHeight={380}>
            <section className="mpt-recent-section" aria-label="Son güncellenen seriler">
              <div className="mpt-sec-head">
                <div className="mpt-sec-title-wrap">
                  <span className="mpt-sec-bar" aria-hidden="true" />
                  <div>
                    <h2 className="mpt-sec-title">
                      Son Güncellenen <span className="mpt-accent-text">Seriler</span>
                    </h2>
                    <p className="mpt-sec-sub">Yeni bölümleri beklerken en güncel serilere göz at.</p>
                  </div>
                </div>
                <Link to="/kutuphane" className="mpt-btn-secondary">
                  Tüm Katalog <ArrowRight size={14} />
                </Link>
              </div>
              <div className="mpt-recent-grid">
                {recentlyUpdated.map((item) => (
                  <RecentSeriesCard
                    key={item.id}
                    item={item}
                    chapterCount={getChapterTotal(item.id)}
                  />
                ))}
              </div>
            </section>
          </ViewportWindow>
        )}

        {/* 5. NOTIFICATION SETTINGS CALLOUT BAR */}
        <ViewportWindow estimatedHeight={100}>
          <aside className="mpt-help-bar">
            <div className="mpt-help-left">
              <div className="mpt-help-icon"><Bell size={20} /></div>
              <div>
                <strong>Yeni bölümleri anlık yakala</strong>
                <p>Takip ettiğin serilerin zilini açarak bölüm yayınlandığı anda bildirim alabilirsin.</p>
              </div>
            </div>
            <button type="button" className="mpt-btn-primary" onClick={() => navigate('/ayarlar')}>
              Bildirim Ayarları <ArrowRight size={14} />
            </button>
          </aside>
        </ViewportWindow>
      </div>

      {followMessage && createPortal(
        <div role="status" className="mpt-toast">{followMessage}</div>,
        document.body
      )}
    </main>
  );
}
