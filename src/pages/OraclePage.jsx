import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Eye,
  Flame,
  Heart,
  Info,
  Layers,
  Moon,
  RefreshCw,
  Shield,
  Sparkles,
  Star,
  Telescope,
  WandSparkles,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { getLevelInfo, useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabaseClient';
import { MetricBox, NebulaBackground, SoulDNA } from '../components/NebulaOracle.jsx';
import NetflixRow from '../components/NetflixRow.jsx';
import { useSEO } from '../hooks/useSEO';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';
import Loader from '../components/Loader.jsx';
import '../styles/oracle-page.css';

const SOUL_TYPES = [
  { name: 'Shadow Wanderer', title: 'Gölge Gezgini', desc: 'Karanlık ve gizemin derinliklerinde yürüyen bir ruh.', color: 'purple', genres: ['Horror', 'Korku', 'Dark Fantasy', 'Karanlık Fantezi', 'Gerilim', 'Thriller', 'Psikolojik'] },
  { name: 'Celestial Knight', title: 'Gök Şövalyesi', desc: 'Adalet ve ışığın peşinde, aksiyon dolu bir kader.', color: 'cyan', genres: ['Aksiyon', 'Action', 'Shounen', 'Macera', 'Adventure', 'Dövüş Sanatları'] },
  { name: 'Nebula Dreamer', title: 'Nebula Hayalperesti', desc: 'Gerçekliğin ötesindeki dünyalarda kaybolan bir zihin.', color: 'pink', genres: ['Fantezi', 'Fantasy', 'Isekai', 'Bilim Kurgu', 'Sci-Fi'] },
  { name: 'Silent Reaper', title: 'Sessiz Azrail', desc: 'Sessizliğin içindeki kaosu ve dramı hisseden bir bilinç.', color: 'indigo', genres: ['Drama', 'Romantik', 'Romance', 'Seinen', 'Slice of Life', 'Günlük Yaşam'] },
  { name: 'Void Hunter', title: 'Boşluk Avcısı', desc: 'Kaybolmuş serilerin ve gizli kalmış hikâyelerin kaşifi.', color: 'blue', genres: ['Gizem', 'Mystery', 'Dedektif', 'Suç', 'Crime'] },
];

const MOODS = [
  { value: 'Bana seveceğim yeni bir seri bul', title: 'Bana göre', detail: 'Okuma geçmişimle uyumlu', icon: Sparkles, genres: [] },
  { value: 'Karanlık ve gizemli bir dünya', title: 'Gizemli', detail: 'Karanlık, gerilim, sırlar', icon: Moon, genres: ['horror', 'korku', 'dark fantasy', 'karanlık fantezi', 'gerilim', 'thriller', 'gizem', 'mystery', 'psikolojik'] },
  { value: 'Hızlı tempolu, aksiyon dolu bir macera', title: 'Hareketli', detail: 'Aksiyon ve macera', icon: Flame, genres: ['aksiyon', 'action', 'shounen', 'macera', 'adventure', 'dövüş sanatları'] },
  { value: 'Duygusal ve karakter odaklı bir hikâye', title: 'Duygusal', detail: 'Drama ve karakterler', icon: Heart, genres: ['drama', 'romantik', 'romance', 'seinen', 'slice of life', 'günlük yaşam'] },
  { value: 'Fantastik, büyük dünyalı bir seri', title: 'Fantastik', detail: 'Büyülü ve geniş evrenler', icon: WandSparkles, genres: ['fantasy', 'fantezi', 'isekai', 'bilim kurgu', 'sci-fi', 'macera'] },
  { value: 'Popüler olmayan gizli bir cevher', title: 'Gizli cevher', detail: 'Az bilinen, yüksek puanlı', icon: Eye, genres: [], hidden: true },
];

const normalize = (value) => String(value || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

function getSeriesGenres(series) {
  const value = series?.genres ?? series?.genre;
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  if (typeof value === 'string') return value.split(/[·,]/).map((genre) => genre.trim()).filter(Boolean);
  return [];
}

function calculateMatchScore(series, userTopGenres = []) {
  const genres = getSeriesGenres(series).map(normalize);
  if (!genres.length || !userTopGenres.length) return Number(series?.rating) ? Math.round(55 + Number(series.rating) * 3) : 68;
  const preferred = userTopGenres.map(normalize);
  const matches = genres.reduce((score, genre) => {
    const index = preferred.findIndex((item) => genre.includes(item) || item.includes(genre));
    return score + (index >= 0 ? Math.max(1, 6 - index) : 0);
  }, 0);
  const genreFit = Math.min(matches * 9, 62);
  const rating = Math.min((Number(series?.rating) || 6) * 2.4, 24);
  return Math.min(Math.round(genreFit + rating + 12), 98);
}

function localRecommendations(pool, mood, topGenres, readingHistory, limit = 10) {
  const readIds = new Set((readingHistory || []).map((item) => String(item.manhwaId)));
  const unread = pool.filter((series) => !readIds.has(String(series.id)));
  const candidates = unread.length ? unread : pool;
  const moodGenres = (mood?.genres || []).map(normalize);
  const popularityValues = candidates.map((series) => Number(series.reads_num) || 0).sort((a, b) => a - b);
  const popularityCeiling = popularityValues[Math.max(0, Math.floor(popularityValues.length * 0.6))] || 1;

  return candidates
    .map((series) => {
      const genres = getSeriesGenres(series).map(normalize);
      const moodHits = moodGenres.filter((moodGenre) => genres.some((genre) => genre.includes(moodGenre) || moodGenre.includes(genre))).length;
      const personalScore = calculateMatchScore(series, topGenres);
      const hiddenScore = mood?.hidden ? Math.max(0, 22 - ((Number(series.reads_num) || 0) / popularityCeiling) * 22) : 0;
      const moodScore = moodGenres.length ? Math.min(moodHits / 2, 1) * 28 : 0;
      const score = Math.round(personalScore * (moodGenres.length || mood?.hidden ? 0.68 : 1) + moodScore + hiddenScore);
      return {
        ...series,
        matchScore: Math.min(score, 99),
        oracleReason: mood?.hidden
          ? 'Okuma tercihlerinle uyumlu, daha az kişinin keşfettiği bir seri.'
          : moodGenres.length
            ? moodHits ? `Seçtiğin ${mood.title.toLocaleLowerCase('tr')} havasına ve okuma tercihlerine yakın.` : 'Puanı ve genel okuma tercihlerinle eşleştiği için seçildi.'
            : 'Okuma geçmişindeki türler ve seri puanı birlikte değerlendirildi.',
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore || (Number(b.rating) || 0) - (Number(a.rating) || 0))
    .slice(0, limit);
}

function MoodOption({ mood, selected, onSelect, disabled = false }) {
  const Icon = mood.icon;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(mood.value)}
      disabled={disabled}
      className={`group flex min-h-[86px] items-center gap-3 rounded-2xl border p-3 text-left transition-all duration-200 disabled:cursor-wait disabled:opacity-60 sm:p-4 ${selected
        ? 'border-violet-300/60 bg-violet-400/15 shadow-[0_10px_30px_rgba(139,92,246,0.14)]'
        : 'border-white/[0.08] bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.055]'}`}
    >
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors ${selected ? 'bg-violet-300 text-[#171021]' : 'bg-white/[0.06] text-violet-200 group-hover:bg-violet-300/15'}`}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-white">{mood.title}</span>
        <span className="mt-1 block text-xs leading-4 text-slate-400">{mood.detail}</span>
      </span>
      {selected && <Check className="shrink-0 text-violet-200" size={17} aria-hidden="true" />}
    </button>
  );
}

export default function OraclePage() {
  const { sortedSeries = [] } = useApp();
  const { user, readingHistory = [] } = useAuth();
  const [oracleMood, setOracleMood] = useState(() => {
    try {
      const storedMood = window.localStorage.getItem('mahorapeak:oracle-mood');
      return MOODS.some((mood) => mood.value === storedMood) ? storedMood : MOODS[0].value;
    } catch { return MOODS[0].value; }
  });
  const [aiRecommendations, setAiRecommendations] = useState([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessage, setAiMessage] = useState('');
  const [recommendationMode, setRecommendationMode] = useState('local');
  const resultsRef = useRef(null);
  const moodRef = useRef(null);

  useEffect(() => {
    try { window.localStorage.setItem('mahorapeak:oracle-mood', oracleMood); } catch { /* Storage can be disabled in private browsing. */ }
  }, [oracleMood]);

  useSEO({
    title: 'Oracle',
    description: 'MahoraPeak Oracle ile okuma zevkine ve ruh hâline uygun yeni manhwa ve webtoon serileri keşfet.',
    url: 'https://mahorapeak.com.tr/oracle',
  });

  const { soulProfile, userStats } = useMemo(() => {
    const uniqueHistory = new Map();
    readingHistory.forEach((item) => uniqueHistory.set(String(item.manhwaId), item));
    const readSeries = sortedSeries.filter((series) => uniqueHistory.has(String(series.id)));
    const progressCount = [...uniqueHistory.values()].reduce((sum, item) => sum + Math.max(0, Number(item.lastChapter) || 0), 0);
    const genreCount = {};

    readSeries.forEach((series) => {
      const historyItem = uniqueHistory.get(String(series.id));
      const weight = Math.min(1 + ((Number(historyItem?.lastChapter) || 1) / 20), 5);
      getSeriesGenres(series).forEach((genre) => { genreCount[genre] = (genreCount[genre] || 0) + weight; });
    });

    const sortedGenres = Object.entries(genreCount).sort((a, b) => b[1] - a[1]);
    const topGenres = sortedGenres.slice(0, 5);
    const totalGenrePoints = topGenres.reduce((sum, [, value]) => sum + value, 0) || 1;
    const cosmicDistribution = topGenres.slice(0, 3).map(([label, value]) => ({ label, value: Math.round((value / totalGenrePoints) * 100) }));
    const userTopGenreNames = topGenres.map(([name]) => normalize(name));

    let bestSoulMatch = SOUL_TYPES[2];
    let bestScore = 0;
    for (const soul of SOUL_TYPES) {
      const matchCount = soul.genres.filter((genre) => userTopGenreNames.some((preferred) => normalize(genre).includes(preferred) || preferred.includes(normalize(genre)))).length;
      if (matchCount > bestScore) { bestScore = matchCount; bestSoulMatch = soul; }
    }

    const xp = Number(user?.xp) || 0;
    const levelInfo = getLevelInfo(xp, user?.is_elite);
    const totalSeries = sortedSeries.length;
    const readingRhythm = xp > 10000 ? 'Yoğun' : xp > 5000 ? 'Düzenli' : xp > 1000 ? 'Aktif' : xp > 100 ? 'Başlangıç' : 'Keşfedici';
    const dnaScore = Math.min(50 + (xp > 0 ? 15 : 0) + (readSeries.length ? 15 : 0) + (progressCount > 100 ? 10 : progressCount / 10) + (bestScore > 0 ? 10 : 0), 99.9).toFixed(1);

    return {
      soulProfile: {
        ...bestSoulMatch,
        dnaScore,
        readingRhythm,
        cosmicDistribution: cosmicDistribution.length ? cosmicDistribution : [{ label: 'Keşif bekliyor', value: 100 }],
      },
      userStats: { progressCount, readSeriesCount: readSeries.length, totalSeries, xp, levelInfo, topGenres: topGenres.map(([name]) => name) },
    };
  }, [user, sortedSeries, readingHistory]);

  const recommendedSeries = useMemo(() => {
    const readIds = new Set(readingHistory.map((item) => String(item.manhwaId)));
    const unread = sortedSeries.filter((series) => !readIds.has(String(series.id)));
    const pool = unread.length >= 8 ? unread : sortedSeries;
    return [...pool]
      .map((series) => ({ ...series, matchScore: calculateMatchScore(series, userStats.topGenres) }))
      .sort((a, b) => b.matchScore - a.matchScore || (Number(b.rating) || 0) - (Number(a.rating) || 0))
      .slice(0, 20);
  }, [sortedSeries, userStats.topGenres, readingHistory]);

  const handleMoodSelect = (nextMood) => {
    if (aiBusy || nextMood === oracleMood) return;
    setOracleMood(nextMood);
    setAiRecommendations([]);
    setAiMessage('');
    setRecommendationMode('local');
  };

  const requestOracleRecommendations = async () => {
    const selectedMood = MOODS.find((mood) => mood.value === oracleMood) || MOODS[0];
    setAiBusy(true);
    setAiMessage('Oracle okuma zevkini ve seçtiğin havayı eşleştiriyor…');

    if (!user) {
      const matches = localRecommendations(sortedSeries, selectedMood, userStats.topGenres, readingHistory);
      setAiRecommendations(matches);
      setRecommendationMode('local');
      setAiMessage('Kişisel eşleştirme hazır. Hesabına giriş yaptığında Oracle AI açıklamalı seçimler de yapabilir.');
      setAiBusy(false);
      return;
    }

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (!accessToken) throw new Error('Oturumun sona ermiş. Yeniden giriş yapıp deneyebilirsin.');

      const response = await fetch('/api/oracle/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          mood: oracleMood,
          genres: userStats.topGenres,
          candidates: localRecommendations(sortedSeries, selectedMood, userStats.topGenres, readingHistory, 40).map((series) => ({
            id: series.id,
            title: series.title,
            summary: series.summary,
            genres: getSeriesGenres(series),
            rating: series.rating,
          })),
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const localPreview = ['localhost', '127.0.0.1'].includes(window.location.hostname);
        throw new Error(localPreview
          ? 'Yerel önizlemede AI servisi kapalı; kişisel eşleştirme kullanıldı.'
          : `Oracle servisi beklenmeyen bir yanıt verdi (HTTP ${response.status}).`);
      }
      const result = await response.json().catch(() => null);
      if (!result || typeof result !== 'object') throw new Error('Oracle geçerli bir yanıt vermedi.');
      if (!response.ok) throw new Error(result?.error || 'Oracle servisi şu anda yanıt veremiyor.');

      const seriesById = new Map(sortedSeries.map((series) => [String(series.id), series]));
      const readIds = new Set(readingHistory.map((item) => String(item.manhwaId)));
      const hasUnreadSeries = sortedSeries.some((series) => !readIds.has(String(series.id)));
      const matches = (result.recommendations || []).flatMap((item) => {
        const series = seriesById.get(String(item.id));
        if (hasUnreadSeries && readIds.has(String(item.id))) return [];
        return series ? [{ ...series, oracleReason: item.reason, isOraclePick: true, matchScore: calculateMatchScore(series, userStats.topGenres) }] : [];
      }).filter((item, index, all) => all.findIndex((candidate) => String(candidate.id) === String(item.id)) === index);
      if (!matches.length) throw new Error('Bu seçim için uygun AI önerisi bulunamadı.');
      setAiRecommendations(matches);
      setRecommendationMode('ai');
      setAiMessage(`${matches.length} seri, seçimin ve okuma tercihlerine göre Oracle AI tarafından seçildi.`);
    } catch (error) {
      const matches = localRecommendations(sortedSeries, selectedMood, userStats.topGenres, readingHistory);
      setAiRecommendations(matches);
      setRecommendationMode('local');
      const detail = error.message || 'Oracle servisine ulaşılamadı.';
      setAiMessage(`${detail} Bu arada kişisel eşleştirme sonuçlarını hazırladım.`);
    } finally {
      setAiBusy(false);
    }
  };

  useEffect(() => {
    if (!aiBusy && aiRecommendations.length && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [aiRecommendations, aiBusy]);

  const systemRank = useMemo(() => {
    if (!user) return { value: 'Misafir', subtext: 'Giriş yapınca okuma profilin kaydedilir.' };
    const levelInfo = getLevelInfo(user.xp || 0, user.is_elite);
    return { value: levelInfo.rank, subtext: user.discord_id ? `Discord bağlı · Lv.${levelInfo.level}` : `Lv.${levelInfo.level} · Discord bağlantısı bekleniyor` };
  }, [user]);

  if (!sortedSeries.length) return <Loader fullScreen={false} text="Oracle keşif alanı hazırlanıyor…" />;

  const topMatch = aiRecommendations[0] || recommendedSeries[0];
  const row1 = aiRecommendations.length > 1 ? aiRecommendations.slice(1, 10) : recommendedSeries.slice(1, 10);
  const featuredIds = new Set(aiRecommendations.length ? aiRecommendations.map((series) => String(series.id)) : [String(recommendedSeries[0]?.id || '')]);
  const row1Ids = new Set(row1.map((series) => String(series.id)));
  const discoveryShelfIds = new Set([...featuredIds, ...row1Ids]);
  const hiddenGems = [...sortedSeries]
    .filter((series) => !featuredIds.has(String(series.id)) && !row1Ids.has(String(series.id)) && !readingHistory.some((item) => String(item.manhwaId) === String(series.id)))
    .filter((series) => !Number(series.rating) || Number(series.rating) >= 6.5)
    .sort((a, b) => (Number(a.reads_num) || 0) - (Number(b.reads_num) || 0) || (Number(b.rating) || 0) - (Number(a.rating) || 0))
    .slice(0, 10);
  const boundaryPicks = [...sortedSeries]
    .map((series) => ({ ...series, matchScore: calculateMatchScore(series, userStats.topGenres) }))
    .filter((series) => !discoveryShelfIds.has(String(series.id)) && Number(series.rating) >= 8.5 && (userStats.topGenres.length ? series.matchScore < 55 : Number(series.reads_num) < 5000))
    .sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0))
    .slice(0, 10);
  const heroImage = getOptimizedImage(topMatch?.cover, 560);

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#090812] pb-20 text-white selection:bg-violet-300/30">
      <NebulaBackground />
      <div className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(ellipse_at_top_left,rgba(124,58,237,.11),transparent_42%),radial-gradient(ellipse_at_70%_25%,rgba(14,165,233,.07),transparent_34%)]" />

      {/* Featured discovery */}
      <section className="oracle-hero relative z-10 border-b border-white/[0.07]">
        <img src="/yayinarkaplan.jpg" alt="" aria-hidden="true" className="oracle-hero__background" decoding="async" />
        <div className="oracle-hero__overlay" />
        <div className="oracle-hero__glow" />

        <div className="oracle-hero__inner">
          <div className="oracle-hero__copy">
              <div className="mb-7 flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-violet-200/25 bg-[#181322]/75 px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.18em] text-violet-100 backdrop-blur-md"><Sparkles size={14} className="text-violet-200" /> MahoraPeak Oracle</span>
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200/80"><Compass size={14} className="text-cyan-200" /> Kişisel seri keşfi</span>
              </div>

              <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
                <p className="mb-3 text-xs font-black uppercase tracking-[0.24em] text-violet-200">Bir sonraki favorinle tanış</p>
                <h1 className="oracle-hero__title">
                  Hikâyen <span className="oracle-hero__title-accent">buradan</span><br className="hidden sm:block" /> devam etsin.
                </h1>
                <p className="mt-5 max-w-[560px] text-base leading-7 text-slate-100/80 sm:text-lg">
                  {userStats.topGenres.length
                    ? `Okuma geçmişindeki ${userStats.topGenres.slice(0, 2).join(' ve ')} türlerini bugünkü ruh hâlinle eşleştir.`
                    : 'Ruh hâlini seç; Oracle seri türlerini ve puanlarını eşleştirip sana yeni bir hikâye bulsun.'}
                </p>
              </motion.div>

              <div className="mt-7 flex flex-wrap gap-3">
                <button type="button" onClick={() => moodRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-200 to-fuchsia-200 px-5 text-sm font-black text-[#171020] shadow-[0_12px_34px_rgba(167,139,250,.24)] transition hover:-translate-y-0.5 hover:brightness-110">
                  <Sparkles size={17} /> Hikâyemi bul <ArrowDown size={16} />
                </button>
                {topMatch?.slug && <Link to={`/manga/${topMatch.slug}`} className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/15 bg-black/25 px-4 text-sm font-bold text-white backdrop-blur-md transition hover:border-white/30 hover:bg-white/[0.09]"><BookOpen size={17} /> Bugünün keşfine bak</Link>}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t border-white/10 pt-4 text-xs font-semibold text-slate-200/75">
                <span className="inline-flex items-center gap-2"><Layers size={15} className="text-violet-200" /> {userStats.totalSeries.toLocaleString('tr-TR')} seri</span>
                <span className="inline-flex items-center gap-2"><BookOpen size={15} className="text-cyan-200" /> {userStats.readSeriesCount} okunan</span>
                <span className="inline-flex items-center gap-2"><Star size={15} className="text-amber-200" /> {userStats.topGenres.length ? 'Profilin hazır' : 'Keşfin burada başlar'}</span>
              </div>
            </div>

            {topMatch && (
              <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12, duration: 0.45 }} className="oracle-hero__feature">
                <Link to={`/manga/${topMatch.slug}`} className="group block overflow-hidden rounded-[24px] border border-white/15 bg-[#15121f]/80 p-2.5 shadow-[0_24px_90px_rgba(0,0,0,.42)] backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:border-violet-200/45">
                  <div className="oracle-hero__poster relative overflow-hidden rounded-[17px] bg-[#211b30]">
                    <img src={heroImage} alt={topMatch.title} onError={handleImageError} className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.045]" loading="eager" decoding="async" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#100d19] via-[#100d19]/15 to-transparent" />
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-white backdrop-blur-md"><Sparkles size={12} className="text-violet-200" /> Bugünün keşfi</span>
                    <div className="absolute inset-x-0 bottom-0 p-4">
                      <div className="mb-2 flex items-center gap-2 text-xs font-bold text-amber-200"><Star size={14} fill="currentColor" /> {Number(topMatch.rating) ? Number(topMatch.rating).toFixed(1) : '—'} <span className="text-white/40">·</span> %{topMatch.matchScore || calculateMatchScore(topMatch, userStats.topGenres)} uyum</div>
                      <h2 className="line-clamp-2 text-xl font-black leading-tight text-white">{topMatch.title}</h2>
                      <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-200/75">{topMatch.oracleReason || topMatch.summary || 'Tercihlerine göre sıradaki keşfin olabilir.'}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-2 pb-1 pt-3 text-xs font-bold text-slate-300">
                    <span>{recommendationMode === 'ai' ? 'Oracle AI seçimi' : 'Kişisel eşleştirme'}</span>
                    <span className="inline-flex items-center gap-1.5 text-violet-200 group-hover:text-white">Seriyi aç <ArrowRight size={14} /></span>
                  </div>
                </Link>
              </motion.div>
            )}
        </div>
      </section>

      {/* Mood selector */}
      <section ref={moodRef} className="relative z-10 mx-auto -mt-1 max-w-[1440px] scroll-mt-24 px-4 pt-8 sm:px-8 lg:px-12 lg:pt-12">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)]">
          <div className="relative overflow-hidden rounded-[26px] border border-white/[0.09] bg-[linear-gradient(135deg,rgba(27,22,42,.96),rgba(15,14,25,.96)_55%,rgba(22,17,35,.96))] p-5 shadow-[0_22px_70px_rgba(0,0,0,.25)] sm:p-7">
            <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-violet-500/[0.11] blur-3xl" />
            <div className="relative">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="mb-2 inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-violet-200"><Telescope size={15} /> Keşif ayarları</p>
                  <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Bugün nasıl bir hikâye arıyorsun?</h2>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">Bir ruh hâli seç. Oracle, seri türlerini ve okuma profilini eşleştirip sonuçların neden uyduğunu gösterecek.</p>
                </div>
                <span className="hidden rounded-full border border-white/10 bg-white/[0.035] px-3 py-1.5 text-[11px] font-bold text-slate-400 sm:inline-flex">1 · Ruh hâlini seç</span>
              </div>

              <div className="mt-6 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {MOODS.map((mood) => <MoodOption key={mood.value} mood={mood} selected={oracleMood === mood.value} onSelect={handleMoodSelect} disabled={aiBusy} />)}
              </div>

              <div className="mt-5 flex flex-col gap-3 border-t border-white/[0.07] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-400">Seçimin: <span className="font-bold text-slate-200">{MOODS.find((mood) => mood.value === oracleMood)?.title}</span></p>
                <button type="button" onClick={requestOracleRecommendations} disabled={aiBusy || !sortedSeries.length} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-300 via-fuchsia-300 to-cyan-200 px-5 text-sm font-black text-[#171020] shadow-[0_12px_34px_rgba(168,85,247,.2)] transition duration-200 hover:brightness-110 disabled:cursor-wait disabled:opacity-60">
                  {aiBusy ? <RefreshCw size={17} className="animate-spin" /> : <Sparkles size={17} />}
                  {aiBusy ? 'Eşleştiriliyor…' : 'Bana seri öner'}
                </button>
              </div>

              <AnimatePresence initial={false}>
                {aiMessage && (
                  <motion.div key={aiMessage} initial={{ opacity: 0, height: 0, marginTop: 0 }} animate={{ opacity: 1, height: 'auto', marginTop: 16 }} exit={{ opacity: 0, height: 0, marginTop: 0 }} role="status" aria-live="polite" className={`overflow-hidden rounded-xl border px-4 py-3 text-sm ${recommendationMode === 'ai' ? 'border-emerald-300/20 bg-emerald-300/[0.06] text-emerald-100' : 'border-violet-200/15 bg-violet-200/[0.05] text-slate-200'}`}>
                    <span className="inline-flex items-start gap-2"><Info size={16} className="mt-0.5 shrink-0 text-violet-200" />{aiMessage}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <aside className="relative overflow-hidden rounded-[26px] border border-violet-200/10 bg-[#13111d] p-5 sm:p-6">
            <div className="absolute -bottom-16 -right-12 h-48 w-48 rounded-full bg-cyan-400/[0.08] blur-3xl" />
            <div className="relative flex h-full flex-col">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Senin okuma izi</p>
                  <h2 className="mt-2 text-xl font-black">{soulProfile.title}</h2>
                  <p className="mt-1 text-xs text-slate-400">{userStats.topGenres.length ? userStats.topGenres.slice(0, 3).join(' · ') : 'Okudukça burada şekillenir'}</p>
                </div>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-violet-200/15 bg-violet-200/[0.07] text-violet-100"><Activity size={18} /></span>
              </div>
              <div className="my-3 flex flex-1 items-center justify-center overflow-hidden"><SoulDNA profile={soulProfile} /></div>
              <div className="grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-4">
                <div className="rounded-xl bg-white/[0.035] p-3"><span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Seri geçmişi</span><strong className="mt-1 block text-lg">{userStats.readSeriesCount}</strong></div>
                <div className="rounded-xl bg-white/[0.035] p-3"><span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Profil seviyesi</span><strong className="mt-1 block truncate text-sm text-violet-100">{systemRank.value}</strong></div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Curated shelves */}
      <section ref={resultsRef} className="relative z-10 scroll-mt-24 pt-12 sm:pt-16">
        <div className="mx-auto mb-7 flex max-w-[1440px] flex-col gap-4 px-4 sm:flex-row sm:items-end sm:justify-between sm:px-8 lg:px-12">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-violet-200"><Compass size={15} /> Sana göre seçildi</p>
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Keşif rafların</h2>
            <p className="mt-1 text-sm text-slate-400">Her raf, farklı bir okuma isteği için hazırlandı.</p>
          </div>
          <span className="w-fit rounded-full border border-white/[0.08] bg-white/[0.035] px-3 py-1.5 text-xs font-semibold text-slate-400">{aiRecommendations.length ? `${aiRecommendations.length} kişisel sonuç` : `${recommendedSeries.length} eşleşme`}</span>
        </div>

        {aiRecommendations.length > 0 && (
          <div className="mx-4 mb-8 grid max-w-[1360px] overflow-hidden rounded-2xl border border-violet-200/15 bg-gradient-to-r from-violet-500/[0.11] via-fuchsia-400/[0.06] to-cyan-300/[0.07] sm:mx-8 sm:grid-cols-[1fr_auto] lg:mx-auto lg:px-1">
            <div className="p-5 sm:p-6">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-violet-200">{recommendationMode === 'ai' ? 'Oracle AI seçkisi' : 'Kişisel eşleştirme'}</p>
              <h3 className="mt-2 text-lg font-black">{aiRecommendations[0]?.title}</h3>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-300/80">{aiRecommendations[0]?.oracleReason || aiRecommendations[0]?.summary || 'Bu seçim, okuma tercihlerin ve verdiğin ruh hâliyle eşleştirildi.'}</p>
            </div>
            {aiRecommendations[0]?.slug && <Link to={`/manga/${aiRecommendations[0].slug}`} className="m-4 inline-flex min-h-11 items-center justify-center gap-2 self-center rounded-xl border border-violet-200/20 bg-violet-200/[0.1] px-4 text-sm font-bold text-violet-100 transition hover:bg-violet-200/[0.18] sm:m-5"><BookOpen size={16} /> Seriyi aç <ArrowRight size={15} /></Link>}
          </div>
        )}

        <div className="relative z-10">
          <NetflixRow title={aiRecommendations.length ? 'Seçimine uyanlar' : 'Okuma zevkine yakın'} subtitle={aiRecommendations.length ? 'Oracle eşleştirmesinin devamı' : `${soulProfile.title} profiline göre`} items={row1} />
          <div className="mt-8"><NetflixRow title="Gözden kaçan cevherler" subtitle="Daha az keşfedilmiş seriler" items={hiddenGems} /></div>
          {boundaryPicks.length > 0 && <div className="mt-8"><NetflixRow title="Yeni bir tarafa geç" subtitle="Tercih alanının dışından, yüksek puanlı seçimler" items={boundaryPicks} /></div>}
        </div>
      </section>

      {/* Reading profile */}
      <section className="relative z-10 mx-auto mt-16 max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-cyan-200"><Activity size={15} /> Okuma profilin</p>
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Tercihlerin nasıl şekilleniyor?</h2>
            <p className="mt-1 text-sm text-slate-400">Bu özet, hesabındaki okuma geçmişi ve seviye bilgisinden oluşturulur.</p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.035] px-3 py-1.5 text-xs font-semibold text-slate-400"><Shield size={14} className="text-cyan-200" /> Hesap verilerine dayalı</span>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,.7fr)]">
          <div className="relative overflow-hidden rounded-[26px] border border-white/[0.09] bg-[linear-gradient(135deg,rgba(24,21,37,.96),rgba(14,13,22,.95))] p-5 sm:p-7">
            <div className="absolute -right-20 -top-20 h-60 w-60 rounded-full bg-violet-500/[0.08] blur-3xl" />
            <div className="relative grid items-center gap-6 md:grid-cols-[165px_minmax(0,1fr)]">
              <div className="mx-auto rounded-full border border-violet-200/10 bg-violet-200/[0.035] p-1"><SoulDNA profile={soulProfile} /></div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-violet-200/15 bg-violet-200/[0.07] px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-violet-100">Ruh profili</span>
                  <span className="text-xs font-semibold text-slate-500">DNA %{soulProfile.dnaScore}</span>
                </div>
                <h3 className="mt-3 text-3xl font-black tracking-tight">{soulProfile.title}</h3>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">{soulProfile.desc} Oracle bu özeti okuduğun serilerdeki tür dağılımına göre günceller.</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {soulProfile.cosmicDistribution.map((item) => <div key={item.label} className="min-w-[105px] rounded-xl border border-white/[0.07] bg-white/[0.035] px-3 py-2"><span className="block max-w-[145px] truncate text-[10px] font-bold uppercase tracking-wider text-slate-500">{item.label}</span><strong className="mt-1 block text-lg text-violet-100">%{item.value}</strong></div>)}
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <MetricBox icon={Activity} label="Aktivite düzeyi" value={soulProfile.readingRhythm} subtext={`${userStats.xp.toLocaleString('tr-TR')} XP`} color="purple" />
            <MetricBox icon={BookOpen} label="Bölüm ilerlemesi" value={userStats.progressCount.toLocaleString('tr-TR')} subtext={`${userStats.readSeriesCount} seride kayıtlı ilerleme`} color="cyan" />
            <MetricBox icon={Shield} label="Sistem rütbesi" value={systemRank.value} subtext={systemRank.subtext} color="pink" />
          </div>
        </div>
      </section>

      <footer className="relative z-10 mx-auto mt-16 max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-5 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-2"><Sparkles size={14} className="text-violet-200" /> Oracle keşif motoru</span>
          <span>Öneriler ruh hâli, tür eşleşmesi, puan ve okuma geçmişinden beslenir.</span>
        </div>
      </footer>
    </main>
  );
}
