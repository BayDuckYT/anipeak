import '../styles/popular-charts.css';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ViewportWindow from '../components/ViewportWindow.jsx';
import {
  ArrowRight, BookOpen, Clock, Crown, Eye, Flame, LayoutGrid,
  List, Search, Sparkles, Star, TrendingUp, Trophy, X
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';
import { useSEO } from '../hooks/useSEO';

const CHART_MODES = [
  { id: 'prestige', label: 'Zirve (Karma)', icon: Trophy },
  { id: 'reads', label: 'En Çok Okunan', icon: Flame },
  { id: 'rating', label: 'En Yüksek Puan', icon: Star },
  { id: 'trending', label: 'Güncel Trend', icon: TrendingUp },
];

const STATUS_FILTERS = [
  { id: 'all', label: 'Tümü' },
  { id: 'ongoing', label: 'Devam Ediyor' },
  { id: 'completed', label: 'Tamamlandı' },
];

function formatCompactReads(value) {
  const num = Number(value) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace('.', ',')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace('.', ',')}B`;
  return num.toLocaleString('tr-TR');
}

function parseGenres(raw) {
  if (Array.isArray(raw)) return raw.map(g => String(g || '').trim()).filter(Boolean);
  if (typeof raw === 'string') return raw.split(',').map(g => g.trim()).filter(Boolean);
  return [];
}

function computePrestigeScore(item) {
  const rating = parseFloat(item.rating) || 0;
  const reads = Number(item.reads_num) || 0;
  // Puan + logaritmik okuma momentumu (tek oylu 10 puanlık seriler zirveyi domine etmesin)
  return rating * 10 + Math.log10(reads + 10) * 6.5;
}

function computeTrendScore(item) {
  const reads = Number(item.reads_num) || 0;
  const rating = parseFloat(item.rating) || 7.5;
  const updatedMs = item.updated_at ? new Date(item.updated_at).getTime() : 0;
  const daysAgo = updatedMs ? Math.max(0, (Date.now() - updatedMs) / 86_400_000) : 120;
  const recencyBoost = Math.max(0, 30 - daysAgo) * 1.4;
  return recencyBoost + Math.log10(reads + 10) * 8 + rating * 3;
}

export default function PopularityPage() {
  const { sortedSeries = [] } = useApp();

  const [chartMode, setChartMode] = useState('prestige');
  const [selectedGenre, setSelectedGenre] = useState('Tümü');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'grid'

  useSEO({
    title: 'Popüler Seriler | MahoraPeak Zirve Listesi',
    description: 'MahoraPeak üzerindeki en popüler, en çok okunan ve en yüksek puanlı manhwa ve manga serileri.',
    url: 'https://mahorapeak.com.tr/popular',
  });

  const activeCatalog = useMemo(() => {
    return sortedSeries
      .filter(s => s && !s.is_deleted)
      .map(s => ({
        ...s,
        _genres: parseGenres(s.genre),
        _rating: parseFloat(s.rating) || 0,
        _reads: Number(s.reads_num) || 0,
      }));
  }, [sortedSeries]);

  // Katalogdaki en popüler 10 tür
  const topGenres = useMemo(() => {
    const counts = new Map();
    for (const s of activeCatalog) {
      for (const g of s._genres) {
        counts.set(g, (counts.get(g) || 0) + 1);
      }
    }
    return [
      'Tümü',
      ...Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([name]) => name),
    ];
  }, [activeCatalog]);

  const rankedSeries = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase('tr-TR');

    const filtered = activeCatalog.filter((item) => {
      if (selectedGenre !== 'Tümü' && !item._genres.includes(selectedGenre)) return false;
      if (statusFilter === 'ongoing' && item.status !== 'Devam Ediyor') return false;
      if (statusFilter === 'completed' && item.status !== 'Tamamlandı') return false;
      if (query) {
        const hay = `${item.title || ''} ${item._genres.join(' ')}`.toLocaleLowerCase('tr-TR');
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (chartMode === 'reads') {
        if (b._reads !== a._reads) return b._reads - a._reads;
        return b._rating - a._rating;
      }
      if (chartMode === 'rating') {
        if (b._rating !== a._rating) return b._rating - a._rating;
        return b._reads - a._reads;
      }
      if (chartMode === 'trending') {
        return computeTrendScore(b) - computeTrendScore(a);
      }
      return computePrestigeScore(b) - computePrestigeScore(a);
    });

    return sorted.slice(0, 100);
  }, [activeCatalog, chartMode, selectedGenre, statusFilter, searchTerm]);

  const maxReads = useMemo(
    () => Math.max(1, ...rankedSeries.map(s => s._reads)),
    [rankedSeries]
  );

  const hasFilter = selectedGenre !== 'Tümü' || statusFilter !== 'all' || Boolean(searchTerm.trim());
  const champion = !hasFilter ? rankedSeries[0] : null;
  const podium = !hasFilter ? rankedSeries.slice(1, 3) : [];
  const restList = !hasFilter ? rankedSeries.slice(3) : rankedSeries;
  const startRank = !hasFilter ? 4 : 1;

  const chunks = useMemo(() => {
    const size = viewMode === 'grid' ? 15 : 12;
    const out = [];
    for (let i = 0; i < restList.length; i += size) {
      out.push({ startIdx: i, items: restList.slice(i, i + size) });
    }
    return out;
  }, [restList, viewMode]);

  const clearFilters = () => {
    setSelectedGenre('Tümü');
    setStatusFilter('all');
    setSearchTerm('');
  };

  return (
    <main className="pop-page">
      <div className="pop-shell">
        {/* ══ PAGE HEADER & CHART MODE SWITCHER ══ */}
        <header className="pop-head">
          <div>
            <div className="pop-kicker">
              <Trophy size={13} />
              MahoraPeak · Top 100 Zirve
            </div>
            <h1 className="pop-title">
              Popüler <span className="pop-title-accent">Seriler.</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm text-slate-400">
              Okur puanları, okuma yoğunluğu ve güncel ivmeye göre sıralanan en güçlü seriler.
            </p>
          </div>

          <div className="pop-mode-bar" role="tablist" aria-label="Sıralama ölçütü">
            {CHART_MODES.map(({ id, label, icon: Icon }) => {
              const active = chartMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setChartMode(id)}
                  className={`pop-mode-btn ${active ? 'is-active' : ''}`}
                >
                  <Icon size={14} />
                  {label}
                </button>
              );
            })}
          </div>
        </header>

        {/* ══ #1 CROWN CHAMPION SPOTLIGHT ══ */}
        {champion && (
          <section aria-label="Birinci sıradaki seri">
            <div className="pop-crown">
              <img
                src={getOptimizedImage(champion.hero_bg || champion.cover, 1080)}
                alt=""
                aria-hidden="true"
                className="pop-crown-bg"
                loading="eager"
                fetchPriority="high"
                decoding="async"
                onError={handleImageError}
              />
              <div className="pop-crown-shade" aria-hidden="true" />

              <div className="relative z-10 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="pop-crown-rank">
                    <Crown size={13} /> #01 Zirvedeki Seri
                  </span>
                  {champion.status && (
                    <span className="rounded-full border border-white/15 bg-black/50 px-3 py-1 text-[11px] font-bold text-slate-200">
                      {champion.status}
                    </span>
                  )}
                </div>

                <h2 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-[1.06]">
                  {champion.title}
                </h2>

                {(champion.description || champion.summary) && (
                  <p className="mt-3 max-w-2xl line-clamp-2 text-sm leading-relaxed text-slate-300">
                    {champion.description || champion.summary}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/12 px-3 py-1.5 text-sm font-black text-amber-300">
                    <Star size={14} fill="currentColor" />
                    {champion._rating > 0 ? champion._rating.toFixed(1) : '—'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-black/45 px-3 py-1.5 text-xs font-bold text-slate-200">
                    <Eye size={14} className="text-sky-400" />
                    {formatCompactReads(champion._reads)} okuma
                  </span>
                  {champion._genres.slice(0, 3).map((g) => (
                    <span
                      key={g}
                      className="rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-[11px] font-bold text-slate-300"
                    >
                      {g}
                    </span>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link to={`/manga/${champion.slug}`} className="pop-crown-cta">
                    <BookOpen size={15} />
                    Seriyi İncele
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </div>

              <Link to={`/manga/${champion.slug}`} className="pop-crown-poster mx-auto md:mx-0">
                <img
                  src={getOptimizedImage(champion.cover, 420)}
                  alt={champion.title}
                  className="h-full w-full object-cover"
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  width={235}
                  height={352}
                  onError={handleImageError}
                />
              </Link>
            </div>
          </section>
        )}

        {/* ══ #2 & #3 PODIUM ══ */}
        {podium.length > 0 && (
          <section className="pop-podium-grid" aria-label="İkinci ve üçüncü sıradaki seriler">
            {podium.map((item, idx) => {
              const rank = idx + 2;
              const isSilver = rank === 2;
              return (
                <Link
                  key={item.id}
                  to={`/manga/${item.slug}`}
                  className={`pop-podium-card group ${isSilver ? 'is-silver' : 'is-bronze'}`}
                >
                  <img
                    src={getOptimizedImage(item.hero_bg || item.cover, 480)}
                    alt=""
                    aria-hidden="true"
                    className="pop-podium-bg"
                    loading="eager"
                    decoding="async"
                    onError={handleImageError}
                  />
                  <span
                    className="pop-podium-num"
                    style={{ color: isSilver ? '#e2e8f0' : '#f59e6c' }}
                    aria-hidden="true"
                  >
                    0{rank}
                  </span>

                  <div className="relative z-10 h-28 w-20 sm:h-32 sm:w-24 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/50 shadow-lg">
                    <img
                      src={getOptimizedImage(item.cover, 200)}
                      alt={item.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="eager"
                      decoding="async"
                      width={96}
                      height={128}
                      onError={handleImageError}
                    />
                  </div>

                  <div className="relative z-10 min-w-0 flex-1">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                        isSilver
                          ? 'border-slate-300/35 bg-slate-200/12 text-slate-200'
                          : 'border-orange-400/35 bg-orange-400/12 text-orange-200'
                      }`}
                    >
                      #{`0${rank}`} · {isSilver ? 'Gümüş Kürsü' : 'Bronz Kürsü'}
                    </span>

                    <h3 className="mt-2 line-clamp-1 text-lg sm:text-xl font-black text-white group-hover:text-[#fde09b] transition-colors">
                      {item.title}
                    </h3>

                    <div className="mt-2 flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="inline-flex items-center gap-1 font-black text-amber-300">
                        <Star size={12} fill="currentColor" />
                        {item._rating > 0 ? item._rating.toFixed(1) : '—'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-300">
                        <Eye size={12} className="text-sky-400" />
                        {formatCompactReads(item._reads)}
                      </span>
                      {item._genres.slice(0, 2).map((g) => (
                        <span key={g} className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold text-slate-300">
                          {g}
                        </span>
                      ))}
                    </div>
                  </div>
                </Link>
              );
            })}
          </section>
        )}

        {/* ══ FILTER & VIEW TOOLBAR ══ */}
        <section className="pop-toolbar" aria-label="Sıralama filtreleri">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <label className="relative flex min-w-0 flex-1 items-center">
              <Search size={16} className="pointer-events-none absolute left-3.5 text-slate-400" />
              <input
                type="search"
                aria-label="Popüler serilerde ara"
                placeholder="Top 100 içinde seri veya tür ara…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pop-input pl-10 pr-10"
              />
              {searchTerm && (
                <button
                  type="button"
                  aria-label="Aramayı temizle"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
              <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-black/40 p-1" role="group" aria-label="Durum filtresi">
                {STATUS_FILTERS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={statusFilter === st.id}
                    onClick={() => setStatusFilter(st.id)}
                    className={`min-h-[44px] sm:min-h-0 rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                      statusFilter === st.id
                        ? 'bg-white/12 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-black/40 p-1" role="group" aria-label="Görünüm biçimi">
                <button
                  type="button"
                  aria-label="Liste görünümü"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                  className={`grid h-11 w-11 sm:h-8 sm:w-8 place-items-center rounded-lg transition ${viewMode === 'list' ? 'bg-[#f5b942]/20 text-[#fde09b]' : 'text-slate-400 hover:text-white'}`}
                >
                  <List size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Kart görünümü"
                  aria-pressed={viewMode === 'grid'}
                  onClick={() => setViewMode('grid')}
                  className={`grid h-11 w-11 sm:h-8 sm:w-8 place-items-center rounded-lg transition ${viewMode === 'grid' ? 'bg-[#f5b942]/20 text-[#fde09b]' : 'text-slate-400 hover:text-white'}`}
                >
                  <LayoutGrid size={15} />
                </button>
              </div>
            </div>
          </div>

          {/* Genre Chips */}
          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Tür filtresi">
            {topGenres.map((genre) => (
              <button
                key={genre}
                type="button"
                aria-pressed={selectedGenre === genre}
                onClick={() => setSelectedGenre(genre)}
                className={`pop-chip ${selectedGenre === genre ? 'is-active' : ''}`}
              >
                {genre}
              </button>
            ))}
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-xs text-slate-400">
            <span className="font-semibold">
              <strong className="text-white">{rankedSeries.length}</strong> seri sıralanıyor
            </span>
            {hasFilter && (
              <button
                type="button"
                onClick={clearFilters}
                className="font-bold text-[#fde09b] hover:underline"
              >
                Filtreleri sıfırla
              </button>
            )}
          </div>
        </section>

        {/* ══ VIRTUALIZED CHART LIST / GRID ══ */}
        {restList.length > 0 ? (
          <section className="mt-5 space-y-3" aria-label="Sıralama listesi">
            {chunks.map((chunk, chunkIdx) => (
              <ViewportWindow
                key={`pop-${chartMode}-${viewMode}-${selectedGenre}-${statusFilter}-${chunkIdx}`}
                estimatedHeight={viewMode === 'grid' ? 760 : 620}
                eager={chunkIdx === 0}
                recycle={true}
              >
                {viewMode === 'list' ? (
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {chunk.items.map((item, idx) => {
                      const rank = startRank + chunk.startIdx + idx;
                      const isTop10 = rank <= 10;
                      const readPct = Math.max(6, Math.round((item._reads / maxReads) * 100));

                      return (
                        <Link
                          key={item.id}
                          to={`/manga/${item.slug}`}
                          className={`pop-row group ${isTop10 ? 'is-top10' : ''}`}
                        >
                          <div className="pop-row-rank">
                            {rank < 10 ? `0${rank}` : rank}
                          </div>

                          <div className="h-20 w-14 sm:h-24 sm:w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/50">
                            <img
                              src={getOptimizedImage(item.cover, 140)}
                              alt={item.title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              loading="lazy"
                              decoding="async"
                              width={64}
                              height={96}
                              onError={handleImageError}
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="truncate text-sm sm:text-base font-extrabold text-white group-hover:text-[#fde09b] transition-colors">
                                {item.title}
                              </h3>
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-xs font-black text-amber-300 tabular-nums">
                                <Star size={11} fill="currentColor" />
                                {item._rating > 0 ? item._rating.toFixed(1) : '—'}
                              </span>
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-300 tabular-nums">
                                <Eye size={12} className="text-sky-400" />
                                {formatCompactReads(item._reads)}
                              </span>
                              {item.status && (
                                <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${item.status === 'Tamamlandı' ? 'bg-emerald-500/12 text-emerald-300' : 'bg-white/[0.06] text-slate-300'}`}>
                                  {item.status}
                                </span>
                              )}
                              {item._genres.slice(0, 2).map((g) => (
                                <span key={g} className="hidden sm:inline rounded-md bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                                  {g}
                                </span>
                              ))}
                            </div>

                            <div className="pop-meter-track mt-2.5">
                              <div className="pop-meter-fill" style={{ width: `${readPct}%` }} />
                            </div>
                          </div>

                          <ArrowRight size={15} className="hidden sm:block shrink-0 text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-[#fde09b]" />
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {chunk.items.map((item, idx) => {
                      const rank = startRank + chunk.startIdx + idx;
                      const isTop10 = rank <= 10;

                      return (
                        <Link key={item.id} to={`/manga/${item.slug}`} className="pop-poster-card group">
                          <div className="relative aspect-[2/3] w-full overflow-hidden bg-black/50">
                            <span className={`pop-poster-rank ${isTop10 ? 'is-top10' : ''}`}>
                              #{rank < 10 ? `0${rank}` : rank}
                            </span>
                            <img
                              src={getOptimizedImage(item.cover, 280)}
                              alt={item.title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              loading="lazy"
                              decoding="async"
                              width={240}
                              height={360}
                              onError={handleImageError}
                            />
                            <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                            <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-bold">
                              <span className="inline-flex items-center gap-1 text-amber-300">
                                <Star size={11} fill="currentColor" />
                                {item._rating > 0 ? item._rating.toFixed(1) : '—'}
                              </span>
                              <span className="inline-flex items-center gap-1 text-slate-200 tabular-nums">
                                <Eye size={11} className="text-sky-400" />
                                {formatCompactReads(item._reads)}
                              </span>
                            </div>
                          </div>

                          <div className="p-3">
                            <h3 className="line-clamp-1 text-xs sm:text-sm font-extrabold text-white group-hover:text-[#fde09b] transition-colors">
                              {item.title}
                            </h3>
                            <div className="mt-1 truncate text-[10px] font-semibold text-slate-400">
                              {item._genres.slice(0, 2).join(' · ') || item.status || 'Seri'}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </ViewportWindow>
            ))}
          </section>
        ) : activeCatalog.length === 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-2" aria-label="Seriler yükleniyor">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-3xl border border-white/[0.08] bg-[#0f0d15] px-5 py-14 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-amber-400/25 bg-amber-400/10 text-amber-300">
              <Sparkles size={20} />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-white">Bu filtreyle eşleşen seri yok</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
              Tür veya arama filtresini temizleyerek Top 100 listesini yeniden görebilirsin.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 rounded-xl border border-amber-400/35 bg-amber-400/15 px-5 py-2.5 text-xs font-extrabold text-amber-200 hover:bg-amber-400/25 transition"
            >
              Tüm Top 100&apos;ü Göster
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
