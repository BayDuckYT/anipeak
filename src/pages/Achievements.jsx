import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ViewportWindow from '../components/ViewportWindow.jsx';
import '../styles/achievements-vault.css';
import {
  Award, BookOpen, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight,
  Compass, Crown, EyeOff, Filter, Flame, LockKeyhole, RefreshCw, Search,
  ShieldCheck, Sparkles, Trophy, Users, X, Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { getAchievementProgressValue, syncAllAchievements } from '../lib/achievementService';
import { useSEO } from '../hooks/useSEO';
import {
  AchievementLogo,
  ACHIEVEMENT_PALETTES,
  DEFAULT_ACHIEVEMENTS,
  getAchievementMeta
} from '../data/achievementIcons';
import { getAchievementPresentation } from '../data/achievementPresentation';

const SWR_KEY = 'mp_achievements_catalog_v2';

const CATEGORIES = [
  { label: 'Hepsi', icon: Sparkles, accent: '#e6b86a' },
  { label: 'Okuma', icon: BookOpen, accent: '#38bdf8' },
  { label: 'İstikrar', icon: Zap, accent: '#34d399' },
  { label: 'Tür', icon: Compass, accent: '#fb923c' },
  { label: 'Sosyal', icon: Users, accent: '#c084fc' },
  { label: 'Rütbe', icon: ShieldCheck, accent: '#fbbf24' },
  { label: 'Efsanevi', icon: Crown, accent: '#f472b6' },
];

const MASTERY_CATEGORIES = CATEGORIES.filter(c => c.label !== 'Hepsi');

const STATUS_OPTIONS = [
  { id: 'all', label: 'Tümü' },
  { id: 'unlocked', label: 'Açılanlar' },
  { id: 'locked', label: 'Kilitliler' },
  { id: 'secret', label: 'Gizliler' },
];

const normalizeSearch = value => String(value || '').toLocaleLowerCase('tr-TR').trim();
const formatNumber = value => Number(value || 0).toLocaleString('tr-TR');

function getRequirementUnit(type) {
  switch (type) {
    case 'total_chapters':
    case 'genre_chapters':
    case 'weekly_chapters':
    case 'weekend_chapters':
    case 'daily_max':
    case 'mobile_read':
    case 'pc_read':
      return 'bölüm';
    case 'total_pages':
    case 'pages_in_one_go':
    case 'holiday_read':
      return 'sayfa';
    case 'streak':
    case 'long_term_streak':
    case 'morning_streak':
    case 'account_age':
    case 'total_days':
    case 'rank_hold':
      return 'gün';
    case 'level':
      return 'seviye';
    case 'comments':
      return 'yorum';
    case 'likes':
    case 'comment_likes':
      return 'beğeni';
    case 'ratings':
      return 'oy';
    case 'genre_count':
    case 'series_complete':
    case 'browse_count':
      return 'seri';
    case 'diverse_genres':
      return 'tür';
    case 'author_count':
      return 'yazar';
    case 'daily_xp':
    case 'total_xp':
      return 'XP';
    case 'completion_rate':
      return '%';
    default:
      return 'hedef';
  }
}

function getTierInfo(achievement, isSecretLocked) {
  if (isSecretLocked) return { label: 'Gizli', cls: 'av-tier-secret' };
  const val = Number(achievement?.requirement_value) || 0;
  if (achievement?.category === 'Efsanevi' || achievement?.is_secret || val >= 500) {
    return { label: 'Kozmik', cls: 'av-tier-cosmic' };
  }
  if (achievement?.category === 'Rütbe' || val >= 100) {
    return { label: 'Altın', cls: 'av-tier-gold' };
  }
  if (val >= 15) {
    return { label: 'Gümüş', cls: 'av-tier-silver' };
  }
  return { label: 'Bronz', cls: 'av-tier-bronze' };
}

function getCollectorRank(percent) {
  if (percent >= 90) return 'Kozmik Mühürdar';
  if (percent >= 65) return 'Hükümdar Koleksiyoner';
  if (percent >= 35) return 'Kadim Muhafız';
  if (percent >= 12) return 'Mühür Toplayıcısı';
  return 'Çırak Arşivci';
}

function readCachedCatalog() {
  try {
    const raw = sessionStorage.getItem(SWR_KEY);
    if (!raw) return DEFAULT_ACHIEVEMENTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_ACHIEVEMENTS;
  } catch {
    return DEFAULT_ACHIEVEMENTS;
  }
}

export default function Achievements() {
  const { user } = useAuth();
  const [achievements, setAchievements] = useState(readCachedCatalog);
  const [userAchievements, setUserAchievements] = useState([]);
  const [hydrating, setHydrating] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Hepsi');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortMode, setSortMode] = useState('recommended');
  const [activeAchievementId, setActiveAchievementId] = useState(null);

  const requestRef = useRef(0);
  const activeUserIdRef = useRef(user?.id ?? null);
  const closeButtonRef = useRef(null);
  activeUserIdRef.current = user?.id ?? null;

  useSEO({
    title: 'Başarımlar | MahoraPeak',
    description: 'Okudukça mühürler kazan, ilerlemeni canlı takip et ve MahoraPeak başarımlarını keşfet.',
    url: 'https://mahorapeak.com.tr/achievements',
  });

  const loadData = useCallback(async () => {
    const requestId = ++requestRef.current;
    const currentUserId = user?.id ?? null;
    setHydrating(true);
    setLoadError('');

    try {
      const achievementRequest = supabase
        .from('achievements')
        .select('*')
        .order('requirement_value', { ascending: true })
        .limit(250);

      const userAchievementRequest = currentUserId
        ? supabase
            .from('user_achievements')
            .select('achievement_id, unlocked_at')
            .eq('user_id', currentUserId)
        : Promise.resolve({ data: [], error: null });

      const [achievementResult, userAchievementResult] = await Promise.all([
        achievementRequest,
        userAchievementRequest,
      ]);

      if (requestId !== requestRef.current) return;

      const catalog = achievementResult?.data?.length
        ? achievementResult.data
        : DEFAULT_ACHIEVEMENTS;
      setAchievements(catalog);
      try {
        sessionStorage.setItem(SWR_KEY, JSON.stringify(catalog));
      } catch {
        // sessionStorage doluysa sessiz geç
      }

      setUserAchievements(userAchievementResult?.error ? [] : (userAchievementResult?.data || []));

      if (achievementResult?.error) {
        setLoadError('Başarım arşivi çevrimdışı; temel mühür kataloğu gösteriliyor.');
      }

      if (currentUserId) {
        setSyncing(true);
        void syncAllAchievements(currentUserId)
          .then(async () => {
            const { data, error } = await supabase
              .from('user_achievements')
              .select('achievement_id, unlocked_at')
              .eq('user_id', currentUserId);
            if (!error && data && activeUserIdRef.current === currentUserId) {
              setUserAchievements(data);
            }
          })
          .catch(error => console.warn('[Achievements] Senkronizasyon tamamlanamadı:', error))
          .finally(() => {
            if (activeUserIdRef.current === currentUserId) setSyncing(false);
          });
      } else {
        setSyncing(false);
      }
    } catch (error) {
      if (requestId !== requestRef.current) return;
      console.error('[Achievements] Arşiv yüklenemedi:', error);
      setLoadError('Bağlantı kurulamadı; temel mühür kataloğu gösteriliyor.');
    } finally {
      if (requestId === requestRef.current) setHydrating(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadData();
    return () => { requestRef.current += 1; };
  }, [loadData]);

  const unlockedMap = useMemo(() => {
    const map = new Map();
    for (const item of userAchievements) {
      map.set(String(item.achievement_id), item.unlocked_at || null);
    }
    return map;
  }, [userAchievements]);

  const enrichedAchievements = useMemo(() => {
    const totalCount = achievements.length;
    const unlockedCount = unlockedMap.size;

    return achievements.map((raw) => {
      const item = getAchievementPresentation(raw);
      const isUnlocked = unlockedMap.has(String(item.id));
      const unlockedAt = unlockedMap.get(String(item.id)) || null;
      const isSecretLocked = Boolean(item.is_secret && !isUnlocked);
      const target = Math.max(1, Number(item.requirement_value) || 1);
      const rawProgress = user && !isSecretLocked
        ? getAchievementProgressValue(item, user, { unlockedCount, totalCount })
        : null;
      const currentValue = isUnlocked
        ? target
        : rawProgress !== null
          ? Math.max(0, Math.min(target, rawProgress))
          : null;
      const progressPct = isUnlocked
        ? 100
        : currentValue !== null
          ? Math.min(99, Math.round((currentValue / target) * 100))
          : null;
      const unit = getRequirementUnit(item.requirement_type);
      const tier = getTierInfo(item, isSecretLocked);
      const meta = getAchievementMeta(isSecretLocked ? 'Gizli Mühür' : item.name, item.category);
      const palette = ACHIEVEMENT_PALETTES[meta.palette] || ACHIEVEMENT_PALETTES.purple;

      return {
        ...item,
        isUnlocked,
        unlockedAt,
        isSecretLocked,
        target,
        currentValue,
        progressPct,
        unit,
        tier,
        meta,
        palette,
      };
    });
  }, [achievements, unlockedMap, user]);

  const stats = useMemo(() => {
    const total = enrichedAchievements.length;
    const unlocked = enrichedAchievements.reduce((acc, a) => acc + (a.isUnlocked ? 1 : 0), 0);
    const secretCount = enrichedAchievements.reduce((acc, a) => acc + (a.is_secret ? 1 : 0), 0);
    const percent = total ? Math.min(100, Math.round((unlocked / total) * 100)) : 0;
    return {
      total,
      unlocked,
      remaining: Math.max(total - unlocked, 0),
      secretCount,
      percent,
      rankTitle: getCollectorRank(percent),
    };
  }, [enrichedAchievements]);

  const categoryMastery = useMemo(() => {
    return MASTERY_CATEGORIES.map((cat) => {
      let total = 0;
      let unlocked = 0;
      for (const a of enrichedAchievements) {
        if (a.category === cat.label) {
          total += 1;
          if (a.isUnlocked) unlocked += 1;
        }
      }
      const pct = total ? Math.round((unlocked / total) * 100) : 0;
      return { ...cat, total, unlocked, pct };
    });
  }, [enrichedAchievements]);

  // Açılmaya en yakın 3 mühür (canlı ilerlemeye veya en düşük hedefe göre)
  const closestTargets = useMemo(() => {
    const lockedVisible = enrichedAchievements.filter(a => !a.isUnlocked && !a.isSecretLocked);
    return [...lockedVisible]
      .sort((a, b) => {
        const aPct = a.progressPct ?? -1;
        const bPct = b.progressPct ?? -1;
        if (bPct !== aPct) return bPct - aPct;
        return a.target - b.target;
      })
      .slice(0, 3);
  }, [enrichedAchievements]);

  const nextAchievement = closestTargets[0] || null;

  const filteredAchievements = useMemo(() => {
    const query = normalizeSearch(searchTerm);
    const filtered = enrichedAchievements.filter((a) => {
      if (selectedCategory !== 'Hepsi' && a.category !== selectedCategory) return false;
      if (statusFilter === 'unlocked' && !a.isUnlocked) return false;
      if (statusFilter === 'locked' && a.isUnlocked) return false;
      if (statusFilter === 'secret' && !a.is_secret) return false;
      if (query) {
        const searchable = a.isSecretLocked
          ? `${a.category || ''} gizli mühür`
          : `${a.name || ''} ${a.description || ''} ${a.category || ''} ${a.tier.label}`;
        if (!normalizeSearch(searchable).includes(query)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === 'name') return a.name.localeCompare(b.name, 'tr');
      if (sortMode === 'hard') return b.target - a.target;
      if (sortMode === 'goal') return a.target - b.target;
      if (sortMode === 'progress') {
        const aScore = a.isUnlocked ? 101 : (a.progressPct ?? -1);
        const bScore = b.isUnlocked ? 101 : (b.progressPct ?? -1);
        if (bScore !== aScore) return bScore - aScore;
        return a.target - b.target;
      }
      // recommended: açılanlar en üstte, sonra ilerlemesi olanlar, sonra kolaydan zora
      if (a.isUnlocked !== b.isUnlocked) return a.isUnlocked ? -1 : 1;
      const aPct = a.progressPct ?? -1;
      const bPct = b.progressPct ?? -1;
      if (bPct !== aPct) return bPct - aPct;
      return a.target - b.target;
    });
  }, [enrichedAchievements, selectedCategory, statusFilter, searchTerm, sortMode]);

  const activeModalIndex = useMemo(
    () => (activeAchievementId == null ? -1 : filteredAchievements.findIndex(a => String(a.id) === String(activeAchievementId))),
    [activeAchievementId, filteredAchievements]
  );

  const activeAchievement = useMemo(() => {
    if (activeAchievementId == null) return null;
    if (activeModalIndex >= 0) return filteredAchievements[activeModalIndex];
    return enrichedAchievements.find(a => String(a.id) === String(activeAchievementId)) || null;
  }, [activeAchievementId, activeModalIndex, filteredAchievements, enrichedAchievements]);

  useEffect(() => {
    if (!activeAchievement) return undefined;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setActiveAchievementId(null);
      } else if (event.key === 'ArrowRight' && activeModalIndex >= 0 && activeModalIndex < filteredAchievements.length - 1) {
        setActiveAchievementId(filteredAchievements[activeModalIndex + 1].id);
      } else if (event.key === 'ArrowLeft' && activeModalIndex > 0) {
        setActiveAchievementId(filteredAchievements[activeModalIndex - 1].id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    requestAnimationFrame(() => closeButtonRef.current?.focus());

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [activeAchievement, activeModalIndex, filteredAchievements]);

  const clearFilters = () => {
    setSelectedCategory('Hepsi');
    setStatusFilter('all');
    setSearchTerm('');
    setSortMode('recommended');
  };

  const hasActiveFilter = selectedCategory !== 'Hepsi' || statusFilter !== 'all' || Boolean(searchTerm.trim()) || sortMode !== 'recommended';

  const refreshProgress = async () => {
    if (!user?.id || syncing) return;
    await loadData();
  };

  const chunks = useMemo(() => {
    const out = [];
    for (let i = 0; i < filteredAchievements.length; i += 9) {
      out.push(filteredAchievements.slice(i, i + 9));
    }
    return out;
  }, [filteredAchievements]);

  return (
    <main className="av-page">
      <div className="av-shell">
        {/* ══ HERO: PRESTIGE RELIC VAULT ══ */}
        <section className="av-hero" aria-label="Başarım salonu özeti">
          <div className="av-hero-grid" aria-hidden="true" />
          <div className="av-hero-inner">
            <div>
              <div className="av-kicker">
                <span className="av-kicker-dot" />
                MahoraPeak · Mühür Salonu
              </div>

              <h1 className="av-title">
                Okudukça <span className="av-title-accent">mühür bırak.</span>
              </h1>

              <p className="av-lead">
                Bitirdiğin her bölüm, koruduğun her seri ve toplulukta bıraktığın her iz koleksiyonuna yeni bir mühür kazandırır.
              </p>

              <div className="av-kpi-row">
                <div className="av-kpi">
                  <span className="av-kpi-val text-emerald-300">{formatNumber(stats.unlocked)}</span>
                  <span className="av-kpi-label">Açılan Mühür</span>
                </div>
                <div className="av-kpi">
                  <span className="av-kpi-val text-[#f3d49b]">{formatNumber(stats.remaining)}</span>
                  <span className="av-kpi-label">Kalan Hedef</span>
                </div>
                <div className="av-kpi">
                  <span className="av-kpi-val text-violet-300">%{stats.percent}</span>
                  <span className="av-kpi-label">Tamamlanma</span>
                </div>
              </div>
            </div>

            {/* Right Collector's Seal Vault Card */}
            <aside className="av-vault-card" aria-label="Koleksiyon ilerlemesi">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <span className="av-rank-pill">
                    <Crown size={11} />
                    {stats.rankTitle}
                  </span>
                  <div className="mt-3 flex items-baseline gap-1.5">
                    <strong className="text-3xl font-black tracking-tight text-white tabular-nums">
                      {formatNumber(stats.unlocked)}
                    </strong>
                    <span className="text-sm font-semibold text-slate-400">
                      / {formatNumber(stats.total)} mühür
                    </span>
                  </div>
                </div>

                <div className="av-ring-wrap">
                  <svg viewBox="0 0 56 56" className="h-full w-full -rotate-90" aria-hidden="true">
                    <circle cx="28" cy="28" r="23" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
                    <circle
                      cx="28"
                      cy="28"
                      r="23"
                      fill="none"
                      stroke="url(#av-gold-ring)"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray="144.51"
                      strokeDashoffset={144.51 * (1 - stats.percent / 100)}
                      style={{ transition: 'stroke-dashoffset 0.6s ease-out' }}
                    />
                    <defs>
                      <linearGradient id="av-gold-ring" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#f5d491" />
                        <stop offset="55%" stopColor="#c084fc" />
                        <stop offset="100%" stopColor="#34d399" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <span className="absolute text-sm font-black text-white tabular-nums">%{stats.percent}</span>
                </div>
              </div>

              <div className="av-progress-track mt-4">
                <div className="av-progress-fill" style={{ width: `${stats.percent}%` }} />
              </div>

              {/* Next Closest Goal inside Vault Card */}
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Sıradaki en yakın hedef
                  </span>
                  <p className="mt-0.5 truncate text-sm font-extrabold text-white">
                    {nextAchievement ? nextAchievement.name : 'Tüm mühürler tamamlandı!'}
                  </p>
                  {nextAchievement && (
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {nextAchievement.currentValue !== null
                        ? `${formatNumber(nextAchievement.currentValue)} / ${formatNumber(nextAchievement.target)} ${nextAchievement.unit} · %${nextAchievement.progressPct}`
                        : `${formatNumber(nextAchievement.target)} ${nextAchievement.unit} · ${nextAchievement.category}`}
                    </p>
                  )}
                </div>
                {nextAchievement ? (
                  <button
                    type="button"
                    onClick={() => setActiveAchievementId(nextAchievement.id)}
                    aria-label={`${nextAchievement.name} ayrıntılarını aç`}
                    className="shrink-0 rounded-2xl border border-white/10 bg-white/[0.04] p-1.5 transition hover:border-[#e6b86a]/45"
                  >
                    <AchievementLogo name={nextAchievement.name} category={nextAchievement.category} size="sm" />
                  </button>
                ) : (
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#e6b86a]/35 bg-[#e6b86a]/15 text-[#f4d69c]">
                    <Trophy size={20} />
                  </div>
                )}
              </div>

              {user ? (
                <button type="button" onClick={refreshProgress} disabled={syncing} className="av-sync-btn">
                  <RefreshCw size={13} className={syncing ? 'animate-spin' : ''} />
                  {syncing ? 'İlerleme eşitleniyor…' : 'İlerlemeyi eşitle'}
                </button>
              ) : (
                <Link to="/auth" className="av-sync-btn">
                  <LockKeyhole size={13} />
                  Mühürlerini kaydetmek için giriş yap
                </Link>
              )}
            </aside>
          </div>
        </section>

        {loadError && (
          <div role="status" className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/[0.07] px-4 py-3 text-xs font-medium text-amber-100">
            {loadError}
          </div>
        )}

        {/* ══ 6-CATEGORY MASTERY RAIL ══ */}
        <section aria-label="Kategori ustalığı">
          <div className="av-mastery-grid">
            {categoryMastery.map((cat) => {
              const Icon = cat.icon;
              const isSelected = selectedCategory === cat.label;
              return (
                <button
                  key={cat.label}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedCategory(isSelected ? 'Hepsi' : cat.label)}
                  className={`av-mastery-tile ${isSelected ? 'is-active' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="grid h-8 w-8 place-items-center rounded-xl border border-white/10 bg-black/35"
                      style={{ color: cat.accent }}
                    >
                      <Icon size={15} />
                    </span>
                    <span className="text-[11px] font-black tabular-nums text-slate-300">
                      {cat.unlocked}<span className="text-slate-500">/{cat.total}</span>
                    </span>
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-tight text-white">{cat.label}</div>
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${cat.pct}%`, backgroundColor: cat.accent }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* ══ CLOSEST-TO-UNLOCK SPOTLIGHT ══ */}
        {closestTargets.length > 0 && !hasActiveFilter && (
          <section className="av-spotlight" aria-labelledby="av-spotlight-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame size={16} className="text-[#e6b86a]" />
                <h2 id="av-spotlight-heading" className="text-sm font-black uppercase tracking-[0.12em] text-white">
                  Açılmaya En Yakın Mühürler
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-slate-400">
                Hedefe en yakın {closestTargets.length} sıradaki mühür
              </span>
            </div>

            <div className="av-spotlight-grid">
              {closestTargets.map((item) => (
                <button
                  key={`spot-${item.id}`}
                  type="button"
                  onClick={() => setActiveAchievementId(item.id)}
                  className="av-spotlight-card group"
                >
                  <div className="flex items-center gap-3">
                    <AchievementLogo name={item.name} category={item.category} isUnlocked={false} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`av-tier-pill ${item.tier.cls}`}>{item.tier.label}</span>
                        <span className="text-[10px] font-bold text-slate-400">{item.category}</span>
                      </div>
                      <div className="mt-1 truncate text-sm font-extrabold text-white group-hover:text-[#fae3b4] transition-colors">
                        {item.name}
                      </div>
                    </div>
                  </div>

                  <p className="line-clamp-1 text-xs text-slate-400">{item.description}</p>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-400">
                        {item.currentValue !== null
                          ? `${formatNumber(item.currentValue)} / ${formatNumber(item.target)} ${item.unit}`
                          : `Hedef: ${formatNumber(item.target)} ${item.unit}`}
                      </span>
                      {item.progressPct !== null && (
                        <span className="text-[#f3d49b] tabular-nums">%{item.progressPct}</span>
                      )}
                    </div>
                    <div className="av-progress-track">
                      <div
                        className="av-progress-fill"
                        style={{ width: `${item.progressPct ?? 0}%` }}
                      />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ══ CONTROL BAR + ARCHIVE GRID ══ */}
        <section className="av-toolbar" aria-labelledby="achievement-archive-title">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="achievement-archive-title" className="text-xl font-black tracking-tight text-white sm:text-2xl">
                Tüm Mühür Arşivi
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Kartlara tıklayıp canlı ilerlemeni ve açılma koşullarını inceleyebilirsin.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
              {hydrating && <RefreshCw size={12} className="animate-spin text-[#e6b86a]" />}
              <span>{formatNumber(filteredAchievements.length)} mühür</span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 lg:flex-row">
            <label className="relative flex min-w-0 flex-1 items-center">
              <Search size={16} className="pointer-events-none absolute left-3.5 text-slate-400" />
              <input
                type="search"
                aria-label="Başarım ara"
                placeholder="Mühür adı, açıklama, derece veya kategori ara…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="av-input pl-10 pr-10"
              />
              {searchTerm && (
                <button
                  type="button"
                  aria-label="Aramayı temizle"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 grid h-7 w-7 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </label>

            <label className="relative flex items-center lg:w-56">
              <Filter size={14} className="pointer-events-none absolute left-3.5 text-slate-400" />
              <select
                aria-label="Sıralama"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value)}
                className="av-input appearance-none pl-9 pr-9 text-xs font-bold text-slate-200"
              >
                <option value="recommended">Önerilen (Açılan &amp; Yakın)</option>
                <option value="progress">En Yakın İlerleme</option>
                <option value="goal">Kolaydan Zora</option>
                <option value="hard">Zordan Kolaya</option>
                <option value="name">Ada Göre (A–Z)</option>
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-3.5 text-slate-400" />
            </label>
          </div>

          {/* Category Chips */}
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Başarım kategorisi">
            {CATEGORIES.map(({ label, icon: Icon }) => {
              const selected = selectedCategory === label;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedCategory(label)}
                  className={`av-chip ${selected ? 'is-active' : ''}`}
                >
                  <Icon size={13} />
                  {label}
                </button>
              );
            })}
          </div>

          {/* Status Filter & Reset */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kazanım durumu">
              {STATUS_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={statusFilter === option.id}
                  onClick={() => setStatusFilter(option.id)}
                  className={`min-h-[44px] sm:min-h-0 rounded-lg px-3.5 sm:px-3 py-1.5 text-[11px] font-bold transition ${
                    statusFilter === option.id
                      ? 'bg-white/12 text-white'
                      : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
                  }`}
                >
                  {option.label}
                  {option.id === 'secret' && stats.secretCount > 0 ? ` (${stats.secretCount})` : ''}
                </button>
              ))}
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[44px] sm:min-h-0 rounded-lg px-3 py-1.5 text-[11px] font-bold text-[#f3d49b] transition hover:bg-[#e6b86a]/12"
              >
                Filtreleri sıfırla
              </button>
            )}
          </div>
        </section>

        {/* ══ BIDIRECTIONAL VIRTUALIZED SEAL GRID ══ */}
        {filteredAchievements.length > 0 ? (
          <div className="mt-5 space-y-3.5">
            {chunks.map((chunk, chunkIdx) => (
              <ViewportWindow
                key={`av-chunk-${selectedCategory}-${statusFilter}-${sortMode}-${chunkIdx}`}
                estimatedHeight={680}
                eager={chunkIdx === 0}
                recycle={true}
              >
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                  {chunk.map((item) => {
                    const isActive = String(activeAchievement?.id) === String(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveAchievementId(item.id)}
                        aria-haspopup="dialog"
                        aria-expanded={isActive}
                        aria-label={`${item.isSecretLocked ? 'Gizli mühür' : item.name}. ${item.category}. Ayrıntıları aç.`}
                        className={`av-card group ${item.isUnlocked ? 'is-unlocked' : ''} ${item.isSecretLocked ? 'is-secret' : ''}`}
                      >
                        <div className="flex w-full items-start gap-3.5">
                          <AchievementLogo
                            name={item.isSecretLocked ? 'Gizli Mühür' : item.name}
                            category={item.category}
                            isUnlocked={item.isUnlocked}
                            size="md"
                          />

                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`av-tier-pill ${item.tier.cls}`}>{item.tier.label}</span>
                              <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-slate-300">
                                {item.category || 'Başarım'}
                              </span>
                            </div>
                            <h3 className={`mt-2 line-clamp-1 text-base font-extrabold tracking-tight ${item.isUnlocked ? 'text-white' : 'text-slate-100'}`}>
                              {item.isSecretLocked ? 'Gizli Mühür' : item.name}
                            </h3>
                          </div>

                          <span
                            className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${
                              item.isUnlocked
                                ? 'border-emerald-400/35 bg-emerald-400/12 text-emerald-300'
                                : item.isSecretLocked
                                  ? 'border-violet-400/30 bg-violet-400/10 text-violet-300'
                                  : 'border-white/[0.08] bg-white/[0.03] text-slate-500'
                            }`}
                            aria-hidden="true"
                          >
                            {item.isUnlocked ? <CheckCircle2 size={15} /> : item.isSecretLocked ? <EyeOff size={14} /> : <LockKeyhole size={14} />}
                          </span>
                        </div>

                        <p className="mt-3.5 line-clamp-2 min-h-[2.5rem] text-xs leading-5 text-slate-400">
                          {item.isSecretLocked
                            ? 'Bu gizli mührün adı ve koşulu, kilidi açılana kadar arşivde saklı kalır.'
                            : item.description}
                        </p>

                        {/* Live Progress / Footer Bar */}
                        <div className="mt-auto pt-3.5 w-full">
                          {!item.isUnlocked && !item.isSecretLocked && item.progressPct !== null && (
                            <div className="mb-2.5">
                              <div className="mb-1 flex items-center justify-between text-[10px] font-bold">
                                <span className="text-slate-400">
                                  {formatNumber(item.currentValue)} / {formatNumber(item.target)} {item.unit}
                                </span>
                                <span className="text-[#f3d49b] tabular-nums">%{item.progressPct}</span>
                              </div>
                              <div className="av-progress-track">
                                <div className="av-progress-fill" style={{ width: `${item.progressPct}%` }} />
                              </div>
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] font-semibold">
                            {item.isUnlocked ? (
                              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                                <Check size={12} /> Kazanıldı
                              </span>
                            ) : (
                              <span className="text-slate-500">
                                {item.isSecretLocked ? 'Gizli koşul' : 'Hedef'}
                              </span>
                            )}
                            <span className="truncate text-right text-slate-300 tabular-nums">
                              {item.isUnlocked && item.unlockedAt
                                ? new Date(item.unlockedAt).toLocaleDateString('tr-TR')
                                : item.isSecretLocked
                                  ? 'Keşfedilmeyi bekliyor'
                                  : `${formatNumber(item.target)} ${item.unit}`}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </ViewportWindow>
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-[22px] border border-white/[0.08] bg-[#0e0c16] px-5 py-14 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-[#e6b86a]/25 bg-[#e6b86a]/10 text-[#f3d49b]">
              <Search size={20} />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-white">Bu filtrede mühür bulunamadı</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
              Arama terimini veya seçili kategori/durum filtresini temizleyerek tüm arşivi görebilirsin.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 rounded-xl border border-[#e6b86a]/35 bg-[#e6b86a]/12 px-5 py-2.5 text-xs font-extrabold text-[#fae3b4] transition hover:bg-[#e6b86a]/20"
            >
              Tüm mühürleri göster
            </button>
          </div>
        )}
      </div>

      {/* ══ RELIC INSPECTION MODAL (KEYBOARD & PREV/NEXT) ══ */}
      {activeAchievement && createPortal(
        <div className="av-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setActiveAchievementId(null); }}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="achievement-modal-title"
            aria-describedby="achievement-modal-description"
            className="av-modal"
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-1.5">
                <span className={`av-tier-pill ${activeAchievement.tier.cls}`}>
                  {activeAchievement.tier.label}
                </span>
                <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-300">
                  {activeAchievement.category || 'Başarım'}
                </span>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Kapat"
                onClick={() => setActiveAchievementId(null)}
                className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="av-modal-stage">
              <AchievementLogo
                name={activeAchievement.isSecretLocked ? 'Gizli Mühür' : activeAchievement.name}
                category={activeAchievement.category}
                isUnlocked={activeAchievement.isUnlocked}
                size="xl"
              />
              <h2 id="achievement-modal-title" className="mt-4 text-center text-2xl font-black tracking-tight text-white">
                {activeAchievement.isSecretLocked ? 'Gizli Mühür' : activeAchievement.name}
              </h2>
              <p id="achievement-modal-description" className="mt-2 max-w-sm text-center text-sm leading-6 text-slate-300">
                {activeAchievement.isSecretLocked
                  ? 'Bu başarımın adı ve koşulu, kilidi açılana kadar gizli kalır.'
                  : activeAchievement.description}
              </p>
            </div>

            {/* Live Progress Bar inside Modal */}
            {!activeAchievement.isSecretLocked && (activeAchievement.isUnlocked || activeAchievement.progressPct !== null) && (
              <div className="mt-4 rounded-2xl border border-white/[0.08] bg-black/35 p-4">
                <div className="mb-2 flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-400">İlerleme</span>
                  <span className={activeAchievement.isUnlocked ? 'text-emerald-300' : 'text-[#f3d49b]'}>
                    {activeAchievement.isUnlocked
                      ? 'Tamamlandı · %100'
                      : `${formatNumber(activeAchievement.currentValue)} / ${formatNumber(activeAchievement.target)} ${activeAchievement.unit} · %${activeAchievement.progressPct}`}
                  </span>
                </div>
                <div className="av-progress-track">
                  <div
                    className="av-progress-fill"
                    style={{ width: `${activeAchievement.isUnlocked ? 100 : (activeAchievement.progressPct ?? 0)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-4 rounded-2xl border border-white/[0.08] bg-black/30 p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-400">Durum</span>
                {activeAchievement.isUnlocked ? (
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-300">
                    <CheckCircle2 size={14} /> Kazanıldı
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-300">
                    <LockKeyhole size={13} /> Kilitli
                  </span>
                )}
              </div>

              {!activeAchievement.isSecretLocked && (
                <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                  <span className="text-slate-400">Gereken hedef</span>
                  <span className="font-extrabold text-white tabular-nums">
                    {formatNumber(activeAchievement.target)} {activeAchievement.unit}
                  </span>
                </div>
              )}

              {activeAchievement.isUnlocked && activeAchievement.unlockedAt && (
                <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                  <span className="text-slate-400">Kazanılma tarihi</span>
                  <span className="font-semibold text-slate-200">
                    {new Date(activeAchievement.unlockedAt).toLocaleDateString('tr-TR')}
                  </span>
                </div>
              )}
            </div>

            {/* Prev / Close / Next Footer */}
            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                disabled={activeModalIndex <= 0}
                onClick={() => activeModalIndex > 0 && setActiveAchievementId(filteredAchievements[activeModalIndex - 1].id)}
                aria-label="Önceki mühür"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-200 transition hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={18} />
              </button>

              <button
                type="button"
                onClick={() => setActiveAchievementId(null)}
                className="h-11 flex-1 rounded-xl border border-[#e6b86a]/30 bg-[#e6b86a]/12 text-xs font-extrabold text-[#fae3b4] transition hover:bg-[#e6b86a]/20"
              >
                Kapat
              </button>

              <button
                type="button"
                disabled={activeModalIndex < 0 || activeModalIndex >= filteredAchievements.length - 1}
                onClick={() => activeModalIndex >= 0 && activeModalIndex < filteredAchievements.length - 1 && setActiveAchievementId(filteredAchievements[activeModalIndex + 1].id)}
                aria-label="Sonraki mühür"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-200 transition hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </section>
        </div>,
        document.body
      )}
    </main>
  );
}
