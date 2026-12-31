import { useEffect, useMemo, useRef, useState, useCallback, memo } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  Flame,
  Heart,
  Info,
  Moon,
  RefreshCw,
  Shield,
  Sparkles,
  Star,
  Telescope,
  WandSparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { getLevelInfo, useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabaseClient';
import { useSEO } from '../hooks/useSEO';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';
import Loader from '../components/Loader.jsx';
import ViewportWindow from '../components/ViewportWindow.jsx';
import '../styles/oracle-page.css';

const SOUL_TYPES = [
  { name: 'Shadow Wanderer', title: 'Gölge Gezgini', desc: 'Karanlık ve gizemin derinliklerinde yürüyen sezgi odaklı bir ruh.', genres: ['Horror', 'Korku', 'Dark Fantasy', 'Karanlık Fantezi', 'Gerilim', 'Thriller', 'Psikolojik'] },
  { name: 'Celestial Knight', title: 'Gök Şövalyesi', desc: 'Adalet, tempo ve ışığın peşinde yürüyen aksiyon dolu bir kader.', genres: ['Aksiyon', 'Action', 'Shounen', 'Macera', 'Adventure', 'Dövüş Sanatları'] },
  { name: 'Nebula Dreamer', title: 'Nebula Hayalperesti', desc: 'Gerçekliğin ötesindeki büyülü dünyalarda yol alan bir zihin.', genres: ['Fantezi', 'Fantasy', 'Isekai', 'Bilim Kurgu', 'Sci-Fi'] },
  { name: 'Silent Reaper', title: 'Sessiz Azrail', desc: 'Sessizliğin içindeki derin dramı ve karakter bağlarını hisseden bir bilinç.', genres: ['Drama', 'Romantik', 'Romance', 'Seinen', 'Slice of Life', 'Günlük Yaşam'] },
  { name: 'Void Hunter', title: 'Boşluk Avcısı', desc: 'Gözden kaçan serilerin ve saklı kalmış hikâyelerin keskin kaşifi.', genres: ['Gizem', 'Mystery', 'Dedektif', 'Suç', 'Crime'] },
];

const MOODS = [
  { roman: 'I', value: 'Bana seveceğim yeni bir seri bul', title: 'Bana Göre', detail: 'Okuma geçmişinle doğrudan uyumlu', icon: Sparkles, genres: [] },
  { roman: 'II', value: 'Karanlık ve gizemli bir dünya', title: 'Gizemli', detail: 'Karanlık, gerilim ve saklı sırlar', icon: Moon, genres: ['horror', 'korku', 'dark fantasy', 'karanlık fantezi', 'gerilim', 'thriller', 'gizem', 'mystery', 'psikolojik'] },
  { roman: 'III', value: 'Hızlı tempolu, aksiyon dolu bir macera', title: 'Hareketli', detail: 'Yüksek tempo, dövüş ve macera', icon: Flame, genres: ['aksiyon', 'action', 'shounen', 'macera', 'adventure', 'dövüş sanatları'] },
  { roman: 'IV', value: 'Duygusal ve karakter odaklı bir hikâye', title: 'Duygusal', detail: 'Derin bağlar, dram ve iz bırakan anlar', icon: Heart, genres: ['drama', 'romantik', 'romance', 'seinen', 'slice of life', 'günlük yaşam'] },
  { roman: 'V', value: 'Fantastik, büyük dünyalı bir seri', title: 'Fantastik', detail: 'Büyülü sistemler ve destansı evrenler', icon: WandSparkles, genres: ['fantasy', 'fantezi', 'isekai', 'bilim kurgu', 'sci-fi', 'macera'] },
  { roman: 'VI', value: 'Popüler olmayan gizli bir cevher', title: 'Gizli Cevher', detail: 'Az bilinen ama yüksek puanlı hazineler', icon: Eye, genres: [], hidden: true },
];

const normalize = (value) =>
  String(value || '')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

function getSeriesGenres(series) {
  const value = series?.genres ?? series?.genre;
  const list = Array.isArray(value)
    ? value.filter(Boolean).map(String)
    : typeof value === 'string'
      ? value.split(/[·,]/).map((g) => g.trim()).filter(Boolean)
      : [];
  const seen = new Set();
  return list.filter((g) => {
    const key = normalize(g);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function calculateMatchScore(series, userTopGenres = []) {
  const genres = getSeriesGenres(series).map(normalize);
  if (!genres.length || !userTopGenres.length) {
    return Number(series?.rating) ? Math.min(97, Math.round(58 + Number(series.rating) * 3.2)) : 74;
  }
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
      const moodHits = moodGenres.filter((mg) => genres.some((g) => g.includes(mg) || mg.includes(g))).length;
      const personalScore = calculateMatchScore(series, topGenres);
      const hiddenScore = mood?.hidden ? Math.max(0, 22 - ((Number(series.reads_num) || 0) / popularityCeiling) * 22) : 0;
      const moodScore = moodGenres.length ? Math.min(moodHits / 2, 1) * 28 : 0;
      const score = Math.round(personalScore * (moodGenres.length || mood?.hidden ? 0.68 : 1) + moodScore + hiddenScore);
      return {
        ...series,
        matchScore: Math.min(score, 99),
        oracleReason: mood?.hidden
          ? 'Okuma zevkinle örtüşen ama henüz kalabalıklar tarafından keşfedilmemiş özel bir seri.'
          : moodGenres.length
            ? moodHits
              ? `Seçtiğin ${mood.title.toLocaleLowerCase('tr')} atmosferine ve okuma profiline birebir yaklaşıyor.`
              : 'Yüksek okur puanı ve genel hikâye dengesiyle yıldız haritana girdi.'
            : 'Okuma geçmişindeki tür ağırlıkları ve seri puanı birlikte harmanlandı.',
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore || (Number(b.rating) || 0) - (Number(a.rating) || 0))
    .slice(0, limit);
}

// ════════════════════════════════════════════════════════════════════════
// TAROT CARD (Hero 3-Card Fan) & DESTINY RAIL SHELF
// ════════════════════════════════════════════════════════════════════════
const TarotCard = memo(function TarotCard({ item, roman, slot, matchScore }) {
  if (!item) {
    return (
      <div className={`mpo-tarot-card mpo-tarot-card--${slot}`} aria-hidden="true" style={{ opacity: 0.45 }}>
        <div className="mpo-tarot-head">
          <span>{roman}</span>
          <span className="mpo-tarot-match">•••</span>
        </div>
        <div className="mpo-tarot-art" style={{ background: 'rgba(45,212,191,0.06)' }} />
        <div className="mpo-tarot-foot">
          <div className="mpo-tarot-title">Yıldızlar hizalanıyor…</div>
          <div className="mpo-tarot-meta"><span>Oracle</span></div>
        </div>
      </div>
    );
  }
  const rating = Number(item.rating) ? Number(item.rating).toFixed(1) : null;
  const genre = getSeriesGenres(item)[0] || 'Manga';
  const isCenter = slot === 'center';
  return (
    <Link to={`/manga/${item.slug}`} className={`mpo-tarot-card mpo-tarot-card--${slot}`}>
      <div className="mpo-tarot-head">
        <span>{roman}</span>
        <span className="mpo-tarot-match">%{matchScore} UYUM</span>
      </div>
      <div className="mpo-tarot-art">
        <img
          src={getOptimizedImage(item.cover, isCenter ? 320 : 260)}
          alt={item.title}
          width="260"
          height="390"
          loading={isCenter ? 'eager' : 'lazy'}
          fetchPriority={isCenter ? 'high' : undefined}
          decoding="async"
          onError={handleImageError}
        />
      </div>
      <div className="mpo-tarot-foot">
        <h3 className="mpo-tarot-title">{item.title}</h3>
        <div className="mpo-tarot-meta">
          <span>{genre}</span>
          {rating && (
            <span className="mpo-tarot-rating">
              <Star size={11} fill="currentColor" /> {rating}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
});

const DestinyCard = memo(function DestinyCard({ item, matchScore }) {
  const rating = Number(item.rating) ? Number(item.rating).toFixed(1) : null;
  const genres = getSeriesGenres(item);
  return (
    <Link to={`/manga/${item.slug}`} className="mpo-destiny-card">
      <div className="mpo-destiny-art">
        <img
          src={getOptimizedImage(item.cover, 360)}
          alt={item.title}
          width="220"
          height="330"
          loading="lazy"
          decoding="async"
          onError={handleImageError}
        />
        <span className="mpo-match-chip">%{matchScore}</span>
        {rating && (
          <span className="mpo-star-chip">
            <Star size={10} fill="currentColor" /> {rating}
          </span>
        )}
      </div>
      <div className="mpo-destiny-info">
        <h3>{item.title}</h3>
        <p>{genres.slice(0, 2).join(' · ') || 'Keşfedilmeyi bekliyor'}</p>
      </div>
    </Link>
  );
});

function OracleShelf({ roman, title, subtitle, items, userTopGenres }) {
  const railRef = useRef(null);
  const slide = useCallback((dir) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(300, Math.round(el.clientWidth * 0.76)), behavior: 'smooth' });
  }, []);

  if (!items.length) return null;

  return (
    <section className="mpo-shelf">
      <div className="mpo-shelf-head">
        <div>
          <span className="mpo-shelf-roman">{roman}</span>
          <h2 className="mpo-sec-heading">{title}</h2>
          {subtitle && <p className="mpo-sec-desc">{subtitle}</p>}
        </div>
        <div className="mpo-shelf-nav">
          <button type="button" className="mpo-brass-circle" onClick={() => slide(-1)} aria-label="Sola kaydır">
            <ChevronLeft size={16} />
          </button>
          <button type="button" className="mpo-brass-circle" onClick={() => slide(1)} aria-label="Sağa kaydır">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="mpo-rail" ref={railRef}>
        {items.map((item) => (
          <DestinyCard
            key={item.id}
            item={item}
            matchScore={item.matchScore || calculateMatchScore(item, userTopGenres)}
          />
        ))}
      </div>
    </section>
  );
}

// ════════════════════════════════════════════════════════════════════════
// MAIN ORACLE PAGE
// ════════════════════════════════════════════════════════════════════════
export default function OraclePage() {
  const { sortedSeries = [] } = useApp();
  const { user, readingHistory = [] } = useAuth();
  const [oracleMood, setOracleMood] = useState(() => {
    try {
      const stored = window.localStorage.getItem('mahorapeak:oracle-mood');
      return MOODS.some((m) => m.value === stored) ? stored : MOODS[0].value;
    } catch {
      return MOODS[0].value;
    }
  });
  const [aiRecommendations, setAiRecommendations] = useState([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessage, setAiMessage] = useState('');
  const [recommendationMode, setRecommendationMode] = useState('local');
  const resultsRef = useRef(null);
  const altarRef = useRef(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('mahorapeak:oracle-mood', oracleMood);
    } catch {
      // ignore storage restrictions
    }
  }, [oracleMood]);

  useSEO({
    title: 'Oracle — Kişisel Keşif & Kehânet',
    description: 'MahoraPeak Oracle ile okuma ruhuna ve anlık havana göre kaderindeki yeni manga ve manhwa serilerini keşfet.',
    url: 'https://mahorapeak.com.tr/oracle',
  });

  const validSeries = useMemo(() => sortedSeries.filter((s) => !s.is_deleted), [sortedSeries]);

  const { soulProfile, userStats } = useMemo(() => {
    const uniqueHistory = new Map();
    readingHistory.forEach((item) => uniqueHistory.set(String(item.manhwaId), item));
    const readSeries = validSeries.filter((series) => uniqueHistory.has(String(series.id)));
    const progressCount = [...uniqueHistory.values()].reduce((sum, item) => sum + Math.max(0, Number(item.lastChapter) || 0), 0);
    const genreCount = {};

    readSeries.forEach((series) => {
      const h = uniqueHistory.get(String(series.id));
      const weight = Math.min(1 + ((Number(h?.lastChapter) || 1) / 20), 5);
      getSeriesGenres(series).forEach((genre) => {
        genreCount[genre] = (genreCount[genre] || 0) + weight;
      });
    });

    const sortedGenres = Object.entries(genreCount).sort((a, b) => b[1] - a[1]);
    const topGenres = sortedGenres.slice(0, 5);
    const totalPoints = topGenres.reduce((sum, [, val]) => sum + val, 0) || 1;
    const cosmicDistribution = topGenres.slice(0, 3).map(([label, val]) => ({
      label,
      value: Math.round((val / totalPoints) * 100),
    }));
    const userTopGenreNames = topGenres.map(([name]) => normalize(name));

    let bestSoulMatch = SOUL_TYPES[2];
    let bestScore = 0;
    for (const soul of SOUL_TYPES) {
      const matchCount = soul.genres.filter((g) =>
        userTopGenreNames.some((pref) => normalize(g).includes(pref) || pref.includes(normalize(g)))
      ).length;
      if (matchCount > bestScore) {
        bestScore = matchCount;
        bestSoulMatch = soul;
      }
    }

    const xp = Number(user?.xp) || 0;
    const levelInfo = getLevelInfo(xp, user?.is_elite);
    const readingRhythm = xp > 10000 ? 'Yoğun' : xp > 5000 ? 'Düzenli' : xp > 1000 ? 'Aktif' : xp > 100 ? 'Başlangıç' : 'Keşfedici';
    const dnaScoreNum = Math.min(
      52 + (xp > 0 ? 15 : 0) + (readSeries.length ? 14 : 0) + (progressCount > 100 ? 10 : progressCount / 10) + (bestScore > 0 ? 9 : 0),
      99.5
    );

    return {
      soulProfile: {
        ...bestSoulMatch,
        dnaScore: dnaScoreNum.toFixed(1),
        dnaNum: dnaScoreNum,
        readingRhythm,
        cosmicDistribution: cosmicDistribution.length ? cosmicDistribution : [{ label: 'Keşif Bekliyor', value: 100 }],
      },
      userStats: {
        progressCount,
        readSeriesCount: readSeries.length,
        totalSeries: validSeries.length,
        xp,
        levelInfo,
        topGenres: topGenres.map(([name]) => name),
      },
    };
  }, [user, validSeries, readingHistory]);

  const recommendedSeries = useMemo(() => {
    const readIds = new Set(readingHistory.map((item) => String(item.manhwaId)));
    const unread = validSeries.filter((series) => !readIds.has(String(series.id)));
    const pool = unread.length >= 8 ? unread : validSeries;
    return [...pool]
      .map((series) => ({ ...series, matchScore: calculateMatchScore(series, userStats.topGenres) }))
      .sort((a, b) => b.matchScore - a.matchScore || (Number(b.rating) || 0) - (Number(a.rating) || 0))
      .slice(0, 20);
  }, [validSeries, userStats.topGenres, readingHistory]);

  const handleMoodSelect = useCallback((nextMood) => {
    if (aiBusy || nextMood === oracleMood) return;
    setOracleMood(nextMood);
    setAiRecommendations([]);
    setAiMessage('');
    setRecommendationMode('local');
  }, [aiBusy, oracleMood]);

  const requestOracleRecommendations = async () => {
    const selectedMood = MOODS.find((m) => m.value === oracleMood) || MOODS[0];
    setAiBusy(true);
    setAiMessage('Yıldız haritan ve seçtiğin atmosfer hizalanıyor…');

    if (!user) {
      const matches = localRecommendations(validSeries, selectedMood, userStats.topGenres, readingHistory);
      setAiRecommendations(matches);
      setRecommendationMode('local');
      setAiMessage('Kehânetin hazır. Giriş yaptığında Oracle AI her seri için özel açıklamalar da yazar.');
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
          candidates: localRecommendations(validSeries, selectedMood, userStats.topGenres, readingHistory, 40).map((s) => ({
            id: s.id,
            title: s.title,
            summary: s.summary,
            genres: getSeriesGenres(s),
            rating: s.rating,
          })),
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const localPreview = ['localhost', '127.0.0.1'].includes(window.location.hostname);
        throw new Error(
          localPreview
            ? 'Yerel önizlemede AI servisi kapalı; kişisel yıldız eşleştirmesi kullanıldı.'
            : `Oracle servisi beklenmeyen bir yanıt verdi (HTTP ${response.status}).`
        );
      }

      const result = await response.json().catch(() => null);
      if (!result || typeof result !== 'object') throw new Error('Oracle geçerli bir yanıt vermedi.');
      if (!response.ok) throw new Error(result?.error || 'Oracle servisi şu anda yanıt veremiyor.');

      const seriesById = new Map(validSeries.map((s) => [String(s.id), s]));
      const readIds = new Set(readingHistory.map((item) => String(item.manhwaId)));
      const hasUnread = validSeries.some((s) => !readIds.has(String(s.id)));
      const matches = (result.recommendations || [])
        .flatMap((item) => {
          const s = seriesById.get(String(item.id));
          if (hasUnread && readIds.has(String(item.id))) return [];
          return s ? [{ ...s, oracleReason: item.reason, isOraclePick: true, matchScore: calculateMatchScore(s, userStats.topGenres) }] : [];
        })
        .filter((item, idx, all) => all.findIndex((c) => String(c.id) === String(item.id)) === idx);

      if (!matches.length) throw new Error('Bu seçim için uygun AI önerisi bulunamadı.');
      setAiRecommendations(matches);
      setRecommendationMode('ai');
      setAiMessage(`${matches.length} seri, ruh hâline ve okuma profiline göre Oracle AI tarafından mühürlendi.`);
    } catch (error) {
      const matches = localRecommendations(validSeries, selectedMood, userStats.topGenres, readingHistory);
      setAiRecommendations(matches);
      setRecommendationMode('local');
      setAiMessage(`${error.message || 'Oracle servisine ulaşılamadı.'} Kişisel eşleştirme sonuçlarını hemen hazırladım.`);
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
    if (!user) return { value: 'Misafir Gezgin', subtext: 'Giriş yapınca okuma profilin kaydedilir.' };
    const levelInfo = getLevelInfo(user.xp || 0, user.is_elite);
    return {
      value: levelInfo.rank,
      subtext: user.discord_id ? `Discord bağlı · Lv.${levelInfo.level}` : `Lv.${levelInfo.level} · Okur Profili`,
    };
  }, [user]);

  // Katalog yüklenirken de Oracle Hero iskeletini hemen çiz (CLS = 0, anlık LCP)
  const deckSource = aiRecommendations.length >= 3 ? aiRecommendations : recommendedSeries;
  const centerCard = deckSource[0];
  const leftCard = deckSource[1];
  const rightCard = deckSource[2];

  const row1 = aiRecommendations.length > 1 ? aiRecommendations.slice(1, 11) : recommendedSeries.slice(3, 13);
  const usedIds = new Set([centerCard, leftCard, rightCard, ...row1].filter(Boolean).map((s) => String(s.id)));

  const hiddenGems = [...validSeries]
    .filter((s) => !usedIds.has(String(s.id)) && !readingHistory.some((item) => String(item.manhwaId) === String(s.id)))
    .filter((s) => !Number(s.rating) || Number(s.rating) >= 6.5)
    .sort((a, b) => (Number(a.reads_num) || 0) - (Number(b.reads_num) || 0) || (Number(b.rating) || 0) - (Number(a.rating) || 0))
    .slice(0, 10);

  const hiddenIds = new Set(hiddenGems.map((s) => String(s.id)));
  const boundaryPicks = [...validSeries]
    .map((s) => ({ ...s, matchScore: calculateMatchScore(s, userStats.topGenres) }))
    .filter((s) => !usedIds.has(String(s.id)) && !hiddenIds.has(String(s.id)) && Number(s.rating) >= 7.5)
    .sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0))
    .slice(0, 10);

  const activeMoodObj = MOODS.find((m) => m.value === oracleMood) || MOODS[0];
  const circumference = 2 * Math.PI * 66;
  const dashOffset = circumference * (1 - soulProfile.dnaNum / 100);

  return (
    <main className="mpo-page" id="oracle-top">
      <div className="mpo-cosmos-grid" aria-hidden="true" />

      {/* 1. CENTERED CELESTIAL OBSERVATORY HERO + 3-CARD TAROT FAN */}
      <section className="mpo-hero" aria-label="MahoraPeak Oracle">
        <div className="mpo-astrolabe" aria-hidden="true">
          <div className="mpo-ring-outer" />
          <div className="mpo-ring-mid" />
          <div className="mpo-ring-inner" />
        </div>

        <div className="mpo-shell">
          <div className="mpo-hero-header">
            <div className="mpo-celestial-pill">
              <Compass size={14} />
              <span>MahoraPeak Oracle • Astral Keşif</span>
            </div>

            <h1 className="mpo-hero-title">
              Kaderindeki Hikâye <span className="mpo-gold-shimmer">Seni Çağırıyor</span>
            </h1>

            <p className="mpo-hero-whisper">
              “{soulProfile.title} izleri yıldızlarda parlıyor — sıradaki evrenini seç.”
            </p>

            <p className="mpo-hero-sub">
              {userStats.topGenres.length
                ? `Okuma geçmişindeki ${userStats.topGenres.slice(0, 2).join(' ve ')} çizgisini anlık ruh hâlinle birleştirip sana özel seriler çıkarıyoruz.`
                : 'Ruh hâlini aşağıdan seç; Oracle seri türlerini, puanlarını ve okuma ritmini harmanlayıp sana en uygun hikâyeyi işaret etsin.'}
            </p>

            <div className="mpo-hero-cta-row">
              <button
                type="button"
                className="mpo-btn-ritual"
                onClick={() => altarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              >
                <Sparkles size={16} />
                Kehâneti Başlat
                <ArrowDown size={15} />
              </button>
              {centerCard?.slug && (
                <Link to={`/manga/${centerCard.slug}`} className="mpo-btn-brass">
                  <BookOpen size={15} />
                  Ana Kartı Aç
                </Link>
              )}
            </div>
          </div>

          {/* 3-Card Tarot Destiny Fan */}
          <div className="mpo-tarot-deck" aria-label="Öne çıkan kader kartları">
            <TarotCard
              item={leftCard}
              roman="II · İZ"
              slot="left"
              matchScore={leftCard?.matchScore || calculateMatchScore(leftCard, userStats.topGenres)}
            />
            <TarotCard
              item={centerCard}
              roman="I · ANA KEHÂNET"
              slot="center"
              matchScore={centerCard?.matchScore || calculateMatchScore(centerCard, userStats.topGenres)}
            />
            <TarotCard
              item={rightCard}
              roman="III · YANKI"
              slot="right"
              matchScore={rightCard?.matchScore || calculateMatchScore(rightCard, userStats.topGenres)}
            />
          </div>
        </div>
      </section>

      <div className="mpo-shell">
        {/* 2. RITUAL MOOD ALTAR + SOUL CONSTELLATION SIDEBAR */}
        <section ref={altarRef} className="mpo-altar-section" aria-label="Ruh hâli seçimi ve okuma profili">
          <div className="mpo-altar-layout">
            <div className="mpo-sanctuary-card">
              <span className="mpo-kicker">
                <Telescope size={14} /> Kehânet Sunak Alanı
              </span>
              <h2 className="mpo-sec-heading">Bugün nasıl bir hikâye arıyorsun?</h2>
              <p className="mpo-sec-desc">
                Altı arkaik ruh hâlinden birini seç. Oracle seçtiğin atmosferi katalogdaki tüm serilerle eşleştirsin.
              </p>

              <div className="mpo-arcana-grid" role="group" aria-label="Ruh hâli kartları">
                {MOODS.map((mood) => {
                  const Icon = mood.icon;
                  const selected = oracleMood === mood.value;
                  return (
                    <button
                      key={mood.value}
                      type="button"
                      className="mpo-arcana"
                      aria-pressed={selected}
                      disabled={aiBusy}
                      onClick={() => handleMoodSelect(mood.value)}
                    >
                      <div className="mpo-arcana-top">
                        <span className="mpo-arcana-roman">ARCANA {mood.roman}</span>
                        <span className="mpo-arcana-icon" aria-hidden="true">
                          <Icon size={16} />
                        </span>
                      </div>
                      <span className="mpo-arcana-title">{mood.title}</span>
                      <span className="mpo-arcana-detail">{mood.detail}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mpo-altar-footer">
                <div className="mpo-selected-readout">
                  Seçili Kart: <strong>{activeMoodObj.roman} · {activeMoodObj.title}</strong>
                </div>
                <button
                  type="button"
                  className="mpo-btn-ritual"
                  onClick={requestOracleRecommendations}
                  disabled={aiBusy || !validSeries.length}
                >
                  {aiBusy ? <RefreshCw size={15} className="animate-spin" /> : <Sparkles size={15} />}
                  {aiBusy ? 'Harita Okunuyor…' : 'Kehâneti Oluştur'}
                </button>
              </div>

              {aiMessage && (
                <div role="status" aria-live="polite" className="mpo-status-scroll">
                  <Info size={16} style={{ color: '#5eead4', flexShrink: 0, marginTop: 2 }} />
                  <span>{aiMessage}</span>
                </div>
              )}
            </div>

            {/* Soul Constellation Astrolabe Sidebar */}
            <aside className="mpo-soul-panel" aria-label="Okuma ruhu profili">
              <div>
                <span className="mpo-kicker">
                  <Activity size={13} /> Senin Okuma İzin
                </span>
                <h2 className="mpo-soul-archetype">{soulProfile.title}</h2>
                <p className="mpo-sec-desc" style={{ fontSize: 13 }}>{soulProfile.desc}</p>
              </div>

              <div className="mpo-astrolabe-gauge" aria-label={`Uyum DNA oranı yüzde ${soulProfile.dnaScore}`}>
                <svg className="mpo-gauge-svg" viewBox="0 0 160 160">
                  <defs>
                    <linearGradient id="mpoGaugeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#2dd4bf" />
                      <stop offset="100%" stopColor="#e5c37a" />
                    </linearGradient>
                  </defs>
                  <circle cx="80" cy="80" r="66" fill="none" stroke="rgba(229,195,122,0.16)" strokeWidth="6" />
                  <circle cx="80" cy="80" r="54" fill="none" stroke="rgba(45,212,191,0.22)" strokeWidth="1" strokeDasharray="3 5" />
                  <circle
                    cx="80"
                    cy="80"
                    r="66"
                    fill="none"
                    stroke="url(#mpoGaugeGrad)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="mpo-gauge-center">
                  <span className="mpo-gauge-score">%{soulProfile.dnaScore}</span>
                  <span className="mpo-gauge-label">Ruh İzi</span>
                </div>
              </div>

              <div className="mpo-soul-bars">
                {soulProfile.cosmicDistribution.map((item) => (
                  <div key={item.label} className="mpo-bar-row">
                    <div className="mpo-bar-head">
                      <span>{item.label}</span>
                      <strong>%{item.value}</strong>
                    </div>
                    <div className="mpo-bar-track">
                      <div className="mpo-bar-fill" style={{ width: `${Math.max(8, item.value)}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mpo-soul-metrics">
                <div className="mpo-mini-metric">
                  <span>Okunan Seri</span>
                  <strong>{userStats.readSeriesCount}</strong>
                </div>
                <div className="mpo-mini-metric">
                  <span>Rütbe</span>
                  <strong>{systemRank.value}</strong>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* 3. PROPHECY VERDICT BANNER (Shown when user runs Oracle recommendation) */}
        <div ref={resultsRef} style={{ scrollMarginTop: 100 }}>
          {aiRecommendations.length > 0 && (
            <section className="mpo-prophecy-banner" aria-label="Oracle kehânet sonucu">
              <div style={{ maxWidth: 780 }}>
                <span className="mpo-kicker">
                  <Sparkles size={13} /> {recommendationMode === 'ai' ? 'Oracle AI Mühürlü Seçim' : 'Kişisel Yıldız Eşleştirmesi'}
                </span>
                <h2 className="mpo-sec-heading">{aiRecommendations[0]?.title}</h2>
                <p className="mpo-prophecy-quote">
                  “{aiRecommendations[0]?.oracleReason || 'Bu seri seçtiğin atmosfer ve okuma ritminle tam örtüşüyor.'}”
                </p>
              </div>
              {aiRecommendations[0]?.slug && (
                <Link to={`/manga/${aiRecommendations[0].slug}`} className="mpo-btn-ritual">
                  <BookOpen size={15} /> Seriyi Aç <ArrowRight size={15} />
                </Link>
              )}
            </section>
          )}
        </div>

        {/* 4. CURATED TAROT-FRAMED DESTINY SHELVES (Çift yönlü ViewportWindow ile sanallaştırılmış) */}
        <ViewportWindow estimatedHeight={440}>
          <OracleShelf
            roman="BÖLÜM I • YAKIN YÖRÜNGE"
            title={aiRecommendations.length ? 'Kehânetine Uyan Seriler' : 'Okuma Zevkine En Yakınlar'}
            subtitle={aiRecommendations.length ? 'Seçtiğin ruh hâline göre sıralanan özel keşifler.' : `${soulProfile.title} profiline göre harmanlandı.`}
            items={row1}
            userTopGenres={userStats.topGenres}
          />
        </ViewportWindow>

        <ViewportWindow estimatedHeight={440}>
          <OracleShelf
            roman="BÖLÜM II • SAKLI HAZİNELER"
            title="Gözden Kaçan Cevherler"
            subtitle="Kalabalıklardan uzak, yüksek puanlı gizli başyapıtlar."
            items={hiddenGems}
            userTopGenres={userStats.topGenres}
          />
        </ViewportWindow>

        <ViewportWindow estimatedHeight={440}>
          <OracleShelf
            roman="BÖLÜM III • YENİ UFUKLAR"
            title="Farklı Bir Evrene Geç"
            subtitle="Alışılmış çizginin dışından, yüksek puanlı cesur seçimler."
            items={boundaryPicks}
            userTopGenres={userStats.topGenres}
          />
        </ViewportWindow>

        {/* 5. OBSERVATORY TELEMETRY SUMMARY */}
        <ViewportWindow estimatedHeight={130}>
          <section className="mpo-telemetry-grid" aria-label="Okuma istatistikleri">
            <div className="mpo-telemetry-card">
              <div className="mpo-telemetry-icon"><Activity size={20} /></div>
              <div>
                <span>Okuma Ritmi</span>
                <strong>{soulProfile.readingRhythm}</strong>
                <small>{userStats.xp.toLocaleString('tr-TR')} XP birikimi</small>
              </div>
            </div>
            <div className="mpo-telemetry-card">
              <div className="mpo-telemetry-icon"><BookOpen size={20} /></div>
              <div>
                <span>Bölüm İlerlemesi</span>
                <strong>{userStats.progressCount.toLocaleString('tr-TR')}</strong>
                <small>{userStats.readSeriesCount} seride kayıtlı iz</small>
              </div>
            </div>
            <div className="mpo-telemetry-card">
              <div className="mpo-telemetry-icon"><Shield size={20} /></div>
              <div>
                <span>Sistem Rütbesi</span>
                <strong>{systemRank.value}</strong>
                <small>{systemRank.subtext}</small>
              </div>
            </div>
          </section>
        </ViewportWindow>
      </div>
    </main>
  );
}
