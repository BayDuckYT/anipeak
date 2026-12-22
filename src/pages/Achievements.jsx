import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Award, BookOpen, Check, CheckCircle2, ChevronDown, Compass, Crown,
  Filter, LockKeyhole, RefreshCw, Search, ShieldCheck, Sparkles, Star,
  Trophy, Users, X, Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { syncAllAchievements } from '../lib/achievementService';
import { useSEO } from '../hooks/useSEO';
import Loader from '../components/Loader';
import {
  AchievementLogo,
  ACHIEVEMENT_PALETTES,
  DEFAULT_ACHIEVEMENTS,
  getAchievementMeta
} from '../data/achievementIcons';
import { getAchievementPresentation } from '../data/achievementPresentation';

const CATEGORIES = [
  { label: 'Hepsi', icon: Sparkles },
  { label: 'Okuma', icon: BookOpen },
  { label: 'İstikrar', icon: Zap },
  { label: 'Tür', icon: Compass },
  { label: 'Sosyal', icon: Users },
  { label: 'Rütbe', icon: ShieldCheck },
  { label: 'Efsanevi', icon: Crown },
];

const STATUS_OPTIONS = [
  { id: 'all', label: 'Tümü' },
  { id: 'unlocked', label: 'Açılanlar' },
  { id: 'locked', label: 'Kilitliler' },
];

const normalizeSearch = value => String(value || '').toLocaleLowerCase('tr-TR').trim();
const formatNumber = value => Number(value || 0).toLocaleString('tr-TR');

export default function Achievements() {
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();
  const [achievements, setAchievements] = useState([]);
  const [userAchievements, setUserAchievements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Hepsi');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortMode, setSortMode] = useState('goal');
  const [activeAchievement, setActiveAchievement] = useState(null);
  const requestRef = useRef(0);
  const activeUserIdRef = useRef(user?.id ?? null);
  const closeButtonRef = useRef(null);
  activeUserIdRef.current = user?.id ?? null;

  useSEO({
    title: 'Başarımlar | MahoraPeak',
    description: 'Okudukça mühürler kazan, yolculuğunu takip et ve başarımlarını keşfet.',
    url: 'https://mahorapeak.com.tr/achievements'
  });

  const loadData = useCallback(async () => {
    const requestId = ++requestRef.current;
    const currentUserId = user?.id ?? null;
    setLoading(true);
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
      setUserAchievements(userAchievementResult?.error ? [] : (userAchievementResult?.data || []));

      if (achievementResult?.error) {
        setLoadError('Başarım arşivi çevrimdışı; temel mühür listesi gösteriliyor.');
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
      setAchievements(DEFAULT_ACHIEVEMENTS);
      setUserAchievements([]);
      setLoadError('Bağlantı kurulamadı; temel mühür listesi gösteriliyor.');
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadData();
    return () => { requestRef.current += 1; };
  }, [loadData]);

  useEffect(() => {
    if (!activeAchievement) return undefined;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = event => {
      if (event.key === 'Escape') setActiveAchievement(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    requestAnimationFrame(() => closeButtonRef.current?.focus());
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [activeAchievement]);

  const presentedAchievements = useMemo(
    () => achievements.map(getAchievementPresentation),
    [achievements]
  );

  const unlockedIds = useMemo(() => new Set(
    userAchievements.map(item => String(item.achievement_id))
  ), [userAchievements]);

  const stats = useMemo(() => {
    const unlocked = unlockedIds.size;
    const total = presentedAchievements.length;
    return { unlocked, total, remaining: Math.max(total - unlocked, 0), percent: total ? Math.min(100, Math.round(unlocked / total * 100)) : 0 };
  }, [presentedAchievements.length, unlockedIds]);

  const filteredAchievements = useMemo(() => {
    const query = normalizeSearch(searchTerm);
    const filtered = presentedAchievements.filter(achievement => {
      const unlocked = unlockedIds.has(String(achievement.id));
      const hiddenSecret = achievement.is_secret && !unlocked;
      if (selectedCategory !== 'Hepsi' && achievement.category !== selectedCategory) return false;
      if (statusFilter === 'unlocked' && !unlocked) return false;
      if (statusFilter === 'locked' && unlocked) return false;
      if (query) {
        const searchable = hiddenSecret
          ? `${achievement.category || ''} gizli mühür`
          : `${achievement.name || ''} ${achievement.description || ''} ${achievement.category || ''}`;
        if (!normalizeSearch(searchable).includes(query)) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (sortMode === 'name') return a.name.localeCompare(b.name, 'tr');
      const aValue = Number(a.requirement_value) || 0;
      const bValue = Number(b.requirement_value) || 0;
      return sortMode === 'hard' ? bValue - aValue : aValue - bValue;
    });
  }, [presentedAchievements, unlockedIds, selectedCategory, statusFilter, searchTerm, sortMode]);

  const nextAchievement = useMemo(() => presentedAchievements.find(item =>
    !unlockedIds.has(String(item.id)) && !item.is_secret
  ), [presentedAchievements, unlockedIds]);

  const clearFilters = () => {
    setSelectedCategory('Hepsi');
    setStatusFilter('all');
    setSearchTerm('');
    setSortMode('goal');
  };

  const refreshProgress = async () => {
    if (!user?.id || syncing) return;
    await loadData();
  };

  if (loading) return <Loader fullScreen={false} text="Mühür arşivi açılıyor…" />;

  const modalUnlocked = activeAchievement && unlockedIds.has(String(activeAchievement.id));
  const modalSecret = activeAchievement?.is_secret && !modalUnlocked;
  const modalMeta = activeAchievement ? getAchievementMeta(activeAchievement.name, activeAchievement.category) : null;
  const modalPalette = modalMeta ? (ACHIEVEMENT_PALETTES[modalMeta.palette] || ACHIEVEMENT_PALETTES.purple) : null;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#090812] px-4 pb-24 pt-24 text-slate-100 sm:px-6 sm:pt-28">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[620px] overflow-hidden">
        <div className="absolute -left-32 top-8 h-80 w-80 rounded-full bg-violet-700/16 blur-[110px]" />
        <div className="absolute right-[-6rem] top-24 h-96 w-96 rounded-full bg-fuchsia-700/10 blur-[120px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(139,92,246,.12),transparent_60%)]" />
      </div>

      <div className="relative z-10 mx-auto max-w-[1320px]">
        <section className="relative isolate overflow-hidden rounded-[30px] border border-violet-200/10 bg-[linear-gradient(120deg,#17112b_0%,#100d1c_47%,#131024_100%)] shadow-[0_28px_100px_-60px_rgba(167,139,250,.5)]">
          <div aria-hidden="true" className="absolute inset-0 opacity-60">
            <div className="absolute -right-24 -top-48 h-[470px] w-[470px] rounded-full border border-violet-200/[0.08]" />
            <div className="absolute -right-4 -top-28 h-[350px] w-[350px] rounded-full border border-violet-200/[0.07]" />
            <div className="absolute right-20 top-2 h-48 w-48 rounded-full bg-fuchsia-500/10 blur-3xl" />
            <Sparkles className="absolute right-[18%] top-16 text-violet-200/45" size={19} />
            <Star className="absolute right-[9%] top-40 text-amber-200/40" size={13} />
          </div>

          <div className="relative grid gap-8 p-6 sm:p-9 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-center lg:px-12 lg:py-11">
            <div className="max-w-3xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-400/[0.08] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.2em] text-violet-200 sm:text-[11px]">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-300 shadow-[0_0_12px_rgba(196,181,253,.9)]" />
                MahoraPeak · Mühür arşivi
              </div>
              <h1 className="max-w-2xl text-4xl font-black leading-[1.04] tracking-[-.055em] text-white sm:text-5xl lg:text-6xl">
                Okudukça <span className="bg-gradient-to-r from-violet-200 via-fuchsia-300 to-amber-200 bg-clip-text text-transparent">iz bırak.</span>
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
                Her bölüm, her seri ve her yeni gün yolculuğuna bir mühür ekler. Kazandıklarını gör, sıradaki hedefini seç.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-400">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-black/20 px-3 py-2"><BookOpen size={14} className="text-sky-300" /> Okuma hedefleri</span>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-black/20 px-3 py-2"><Users size={14} className="text-fuchsia-300" /> Topluluk izleri</span>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-black/20 px-3 py-2"><Crown size={14} className="text-amber-300" /> Rütbe mühürleri</span>
              </div>
            </div>

            <div className="relative rounded-[24px] border border-white/[0.09] bg-[#0b0915]/70 p-5 shadow-[0_18px_55px_-35px_rgba(0,0,0,.9)] backdrop-blur-xl sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.18em] text-slate-500">Koleksiyonun</p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <strong className="text-3xl font-black tracking-tight text-white">{formatNumber(stats.unlocked)}</strong>
                    <span className="text-sm font-semibold text-slate-500">/ {formatNumber(stats.total)} mühür</span>
                  </div>
                </div>
                <div className="relative grid h-[76px] w-[76px] shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.025]">
                  <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
                    <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="3" />
                    <motion.circle cx="24" cy="24" r="20" fill="none" stroke="url(#achievement-progress-gradient)" strokeWidth="3" strokeLinecap="round" strokeDasharray="125.66" initial={{ strokeDashoffset: 125.66 }} animate={{ strokeDashoffset: 125.66 * (1 - stats.percent / 100) }} transition={{ duration: reduceMotion ? 0 : 0.8, ease: 'easeOut' }} />
                    <defs><linearGradient id="achievement-progress-gradient" x1="0" x2="1"><stop stopColor="#a78bfa" /><stop offset="1" stopColor="#f0abfc" /></linearGradient></defs>
                  </svg>
                  <span className="text-sm font-black text-white">{stats.percent}%</span>
                </div>
              </div>
              <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                <motion.div className="h-full rounded-full bg-gradient-to-r from-violet-400 via-fuchsia-400 to-amber-300" initial={{ width: 0 }} animate={{ width: `${stats.percent}%` }} transition={{ duration: reduceMotion ? 0 : 0.8, ease: 'easeOut' }} />
              </div>
              <div className="mt-5 flex items-end justify-between gap-4 border-t border-white/[0.07] pt-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[.16em] text-slate-500">Sıradaki hedef</p>
                  <p className="mt-1 truncate text-sm font-bold text-slate-100">{nextAchievement ? nextAchievement.name : 'Bütün mühürler tamamlandı'}</p>
                  {nextAchievement && <p className="mt-1 text-[11px] text-slate-500">{formatNumber(nextAchievement.requirement_value)} hedef · {nextAchievement.category}</p>}
                </div>
                <div className="shrink-0 rounded-2xl border border-violet-300/10 bg-violet-300/[0.06] p-2.5">
                  {nextAchievement ? <AchievementLogo name={nextAchievement.name} category={nextAchievement.category} size="sm" /> : <Trophy className="text-amber-200" size={22} />}
                </div>
              </div>
              {user && (
                <button type="button" onClick={refreshProgress} disabled={syncing} className="mt-4 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.035] text-xs font-bold text-slate-300 transition hover:border-violet-300/25 hover:bg-violet-300/[0.07] hover:text-white disabled:cursor-wait disabled:opacity-60">
                  <RefreshCw size={13} className={syncing ? 'animate-spin' : ''} />
                  {syncing ? 'İlerleme eşitleniyor' : 'İlerlemeyi eşitle'}
                </button>
              )}
            </div>
          </div>

          <div className="relative grid grid-cols-3 border-t border-white/[0.07] bg-black/10">
            {[
              { icon: Award, label: 'Toplam mühür', value: stats.total, tone: 'text-violet-200' },
              { icon: CheckCircle2, label: 'Açılan mühür', value: stats.unlocked, tone: 'text-emerald-200' },
              { icon: LockKeyhole, label: 'Bekleyen hedef', value: stats.remaining, tone: 'text-amber-100' },
            ].map(({ icon: Icon, label, value, tone }) => (
              <div key={label} className="flex items-center justify-center gap-2.5 px-2 py-4 sm:gap-3 sm:py-5">
                <Icon size={16} className={tone} />
                <div className="text-center sm:text-left"><strong className="block text-sm font-black text-white sm:text-base">{formatNumber(value)}</strong><span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[.12em] text-slate-500 sm:text-[10px]">{label}</span></div>
              </div>
            ))}
          </div>
        </section>

        {loadError && <div role="status" className="mt-5 rounded-2xl border border-amber-300/15 bg-amber-300/[0.06] px-4 py-3 text-xs text-amber-100/80">{loadError}</div>}

        <section className="mt-11" aria-labelledby="achievement-archive-title">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-violet-300"><span className="h-px w-7 bg-violet-400/60" /> Koleksiyonunu keşfet</div>
              <h2 id="achievement-archive-title" className="text-2xl font-black tracking-tight text-white sm:text-3xl">Mühür arşivi</h2>
              <p className="mt-1.5 text-sm text-slate-500">Hedefleri ara, türüne göre süz ve ayrıntılarını aç.</p>
            </div>
            <span className="text-xs font-semibold text-slate-500">{formatNumber(filteredAchievements.length)} mühür listeleniyor</span>
          </div>

          <div className="rounded-[24px] border border-white/[0.07] bg-[#11101a]/90 p-3 shadow-[0_22px_70px_-55px_rgba(0,0,0,.9)] sm:p-4">
            <div className="flex flex-col gap-3 lg:flex-row">
              <label className="relative flex min-w-0 flex-1 items-center">
                <Search size={17} className="pointer-events-none absolute left-4 text-slate-500" />
                <input
                  type="search"
                  aria-label="Başarım ara"
                  placeholder="Mühür, hedef veya kategori ara…"
                  value={searchTerm}
                  onChange={event => setSearchTerm(event.target.value)}
                  className="h-12 w-full rounded-2xl border border-white/[0.07] bg-[#090812] pl-11 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-violet-300/35 focus:ring-2 focus:ring-violet-300/10"
                />
                {searchTerm && <button type="button" aria-label="Aramayı temizle" onClick={() => setSearchTerm('')} className="absolute right-3 grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-white/[0.06] hover:text-white"><X size={15} /></button>}
              </label>
              <label className="relative flex items-center lg:w-48">
                <Filter size={14} className="pointer-events-none absolute left-3.5 text-slate-500" />
                <select aria-label="Sıralama" value={sortMode} onChange={event => setSortMode(event.target.value)} className="h-12 w-full appearance-none rounded-2xl border border-white/[0.07] bg-[#090812] pl-10 pr-10 text-xs font-semibold text-slate-300 outline-none transition focus:border-violet-300/35">
                  <option value="goal">Kolaydan zora</option>
                  <option value="hard">Zordan kolaya</option>
                  <option value="name">Ada göre</option>
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-3.5 text-slate-500" />
              </label>
            </div>

            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Başarım kategorisi">
              {CATEGORIES.map(({ label, icon: Icon }) => {
                const selected = selectedCategory === label;
                return <button key={label} type="button" aria-pressed={selected} onClick={() => setSelectedCategory(label)} className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition ${selected ? 'border-violet-300/30 bg-violet-300/[0.12] text-violet-100 shadow-[inset_0_0_18px_rgba(167,139,250,.05)]' : 'border-transparent bg-white/[0.025] text-slate-500 hover:border-white/[0.07] hover:bg-white/[0.05] hover:text-slate-200'}`}><Icon size={14} />{label}</button>;
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kazanım durumu">
                {STATUS_OPTIONS.map(option => <button key={option.id} type="button" aria-pressed={statusFilter === option.id} onClick={() => setStatusFilter(option.id)} className={`rounded-lg px-3 py-2 text-[11px] font-bold transition ${statusFilter === option.id ? 'bg-white/[0.09] text-white' : 'text-slate-500 hover:bg-white/[0.04] hover:text-slate-200'}`}>{option.label}</button>)}
              </div>
              <button type="button" onClick={clearFilters} className="rounded-lg px-2.5 py-2 text-[11px] font-bold text-slate-500 transition hover:bg-white/[0.04] hover:text-violet-200">Filtreleri sıfırla</button>
            </div>
          </div>

          {filteredAchievements.length ? (
            <motion.div layout className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <AnimatePresence mode="popLayout">
                {filteredAchievements.map((achievement, index) => {
                  const isUnlocked = unlockedIds.has(String(achievement.id));
                  const unlockData = userAchievements.find(item => String(item.achievement_id) === String(achievement.id));
                  const secret = achievement.is_secret && !isUnlocked;
                  const meta = getAchievementMeta(secret ? 'Gizli Mühür' : achievement.name, achievement.category);
                  const palette = ACHIEVEMENT_PALETTES[meta.palette] || ACHIEVEMENT_PALETTES.purple;

                  return (
                    <motion.div
                      key={achievement.id}
                      layout
                      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0, scale: 0.98 }}
                      transition={{ duration: reduceMotion ? 0 : 0.18, delay: reduceMotion ? 0 : Math.min(index * 0.012, 0.12) }}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveAchievement(achievement)}
                        aria-haspopup="dialog"
                        aria-expanded={String(activeAchievement?.id) === String(achievement.id)}
                        aria-label={`${secret ? 'Gizli mühür' : achievement.name}. ${achievement.category}. Ayrıntıları aç.`}
                        className={`group relative flex min-h-[194px] w-full flex-col overflow-hidden rounded-[22px] border p-4 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-violet-300/70 ${isUnlocked ? 'border-violet-300/20 bg-[linear-gradient(145deg,rgba(38,28,62,.82),rgba(18,16,29,.96)_58%)] hover:border-violet-200/40' : 'border-white/[0.07] bg-[#11101a] hover:border-white/[0.16] hover:bg-[#15131f]'}`}
                      >
                      <span aria-hidden="true" className={`pointer-events-none absolute -right-14 -top-16 h-40 w-40 rounded-full blur-3xl transition-opacity ${isUnlocked ? 'bg-violet-500/15 opacity-100 group-hover:opacity-80' : 'bg-white/[0.04] opacity-60'}`} />
                      <div className="relative flex w-full items-start gap-3">
                        <AchievementLogo name={secret ? 'Gizli Mühür' : achievement.name} category={achievement.category} isUnlocked={isUnlocked} size="md" />
                        <div className="min-w-0 flex-1 pt-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`rounded-md border px-2 py-1 text-[9px] font-extrabold uppercase tracking-[.12em] ${palette.badge}`}>{achievement.category || 'Başarım'}</span>
                            {isUnlocked && <span className="inline-flex items-center gap-1 rounded-md bg-emerald-300/[0.09] px-2 py-1 text-[9px] font-bold uppercase tracking-[.1em] text-emerald-200"><Check size={10} /> Açıldı</span>}
                          </div>
                          <h3 className={`mt-2.5 line-clamp-1 text-base font-extrabold tracking-tight ${isUnlocked ? 'text-white' : 'text-slate-200'}`}>{secret ? 'Gizli Mühür' : achievement.name}</h3>
                        </div>
                        <span className={`mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${isUnlocked ? 'border-emerald-300/20 bg-emerald-300/[0.08] text-emerald-200' : 'border-white/[0.07] bg-white/[0.025] text-slate-600'}`} aria-hidden="true">{isUnlocked ? <CheckCircle2 size={15} /> : <LockKeyhole size={14} />}</span>
                      </div>
                      <p className="relative mt-4 line-clamp-2 min-h-10 text-xs leading-5 text-slate-400">{secret ? 'Bu mühür açılana kadar ayrıntıları gizli kalır.' : achievement.description}</p>
                      <div className="relative mt-auto flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3 text-[10px] font-semibold">
                        <span className={isUnlocked ? 'text-emerald-200/85' : 'text-slate-500'}>{isUnlocked ? 'Mührün açıldı' : 'Hedef'}</span>
                        <span className="truncate text-right text-slate-300">{isUnlocked && unlockData?.unlocked_at ? new Date(unlockData.unlocked_at).toLocaleDateString('tr-TR') : `${formatNumber(achievement.requirement_value)} ${achievement.requirement_type === 'level' ? 'seviye' : 'hedef'}`}</span>
                      </div>
                      </button>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          ) : (
            <div className="mt-5 rounded-[24px] border border-white/[0.07] bg-[#11101a] px-5 py-14 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-violet-200/10 bg-violet-200/[0.05] text-violet-200"><Search size={21} /></div>
              <h3 className="mt-4 text-lg font-extrabold text-white">Bu aramada mühür yok</h3>
              <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">Arama sözcüğünü veya seçili filtreleri değiştirip yeniden deneyebilirsin.</p>
              <button type="button" onClick={clearFilters} className="mt-5 rounded-xl border border-violet-200/15 bg-violet-200/[0.08] px-4 py-2.5 text-xs font-bold text-violet-100 transition hover:bg-violet-200/[0.13]">Tüm mühürleri göster</button>
            </div>
          )}

          {!user && <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"><p className="text-xs leading-5 text-slate-400">İlerlemeni hesabında saklamak ve mühür kazanmak için giriş yap.</p><Link to="/auth" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-violet-300 px-4 text-xs font-extrabold text-[#181026] transition hover:bg-violet-200"><LockKeyhole size={14} /> Giriş yap</Link></div>}
        </section>
      </div>

      {activeAchievement && createPortal(
          <motion.div className="fixed inset-0 z-[9999] grid place-items-center p-4" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }}>
            <button type="button" aria-label="Başarım ayrıntılarını kapat" onClick={() => setActiveAchievement(null)} className="absolute inset-0 cursor-default bg-[#05040a]/80 backdrop-blur-md" />
            <motion.section role="dialog" aria-modal="true" aria-labelledby="achievement-modal-title" aria-describedby="achievement-modal-description" initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.98 }} className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[28px] border border-white/[0.11] bg-[linear-gradient(155deg,#1a1529,#0d0b15_65%)] p-6 shadow-[0_30px_100px_-35px_rgba(0,0,0,.85)] sm:p-8">
              <button ref={closeButtonRef} type="button" aria-label="Kapat" onClick={() => setActiveAchievement(null)} className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-slate-400 transition hover:bg-white/[0.08] hover:text-white"><X size={16} /></button>
              <div className="mx-auto mt-2 flex justify-center"><AchievementLogo name={modalSecret ? 'Gizli Mühür' : activeAchievement.name} category={activeAchievement.category} isUnlocked={Boolean(modalUnlocked)} size="lg" /></div>
              <div className="mt-5 text-center">
                <span className={`inline-flex rounded-full border px-3 py-1 text-[9px] font-extrabold uppercase tracking-[.16em] ${modalPalette?.badge || 'border-white/10 bg-white/5 text-slate-300'}`}>{activeAchievement.category || 'Başarım'}</span>
                <h2 id="achievement-modal-title" className="mt-3 text-2xl font-black tracking-tight text-white">{modalSecret ? 'Gizli Mühür' : activeAchievement.name}</h2>
                <p id="achievement-modal-description" className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-400">{modalSecret ? 'Bu başarımın adı ve koşulu, kilidi açılana kadar gizli kalır.' : activeAchievement.description}</p>
              </div>
              <div className="mt-6 rounded-2xl border border-white/[0.07] bg-black/25 p-4">
                <div className="flex items-center justify-between gap-3 text-xs"><span className="text-slate-500">Durum</span>{modalUnlocked ? <span className="inline-flex items-center gap-1.5 font-bold text-emerald-200"><CheckCircle2 size={14} /> Kazanıldı</span> : <span className="inline-flex items-center gap-1.5 font-bold text-slate-300"><LockKeyhole size={13} /> Kilitli</span>}</div>
                {!modalSecret && <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3 text-xs"><span className="text-slate-500">Gereken hedef</span><span className="font-bold text-white">{formatNumber(activeAchievement.requirement_value)} {activeAchievement.requirement_type === 'level' ? 'seviye' : 'hedef'}</span></div>}
                {modalUnlocked && userAchievements.find(item => String(item.achievement_id) === String(activeAchievement.id))?.unlocked_at && <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3 text-xs"><span className="text-slate-500">Kazanılma tarihi</span><span className="font-semibold text-slate-200">{new Date(userAchievements.find(item => String(item.achievement_id) === String(activeAchievement.id)).unlocked_at).toLocaleDateString('tr-TR')}</span></div>}
              </div>
              <button type="button" onClick={() => setActiveAchievement(null)} className="mt-5 min-h-11 w-full rounded-xl border border-white/[0.08] bg-white/[0.05] text-xs font-extrabold text-white transition hover:border-violet-200/20 hover:bg-violet-200/[0.08]">Kapat</button>
            </motion.section>
          </motion.div>, document.body
      )}
    </main>
  );
}
