import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import {
  BookOpen, Compass, Shield,
  Menu, X, Bell, Search, User, Settings, LogOut, Library,
  ChevronDown, Crown, Award, Calendar, Star, Sparkles, Gem, Wallet, ShoppingCart,
  Smartphone, HelpCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useApp } from '../context/AppContext.jsx';
import { getNameFontStyle } from '../data/nameFonts.js';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';

// Yalnızca etkileşimde / oturum açıldığında yüklenen bileşenler (ilk boyamada 0ms TBT)
const DiscoverySearch = lazy(() => import('./DiscoverySearch.jsx'));
const NotificationCenter = lazy(() => import('./NotificationCenter.jsx'));
const AnimeAvatar = lazy(() => import('./AnimeAvatar.jsx'));

export default function Header({ onAuthOpen }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const { user, logout, notifications, markAllRead, markNotificationRead, unreadCount, calculateTitle, isEditor, isMod } = useAuth();
  const { series, plans } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const profileRef = useRef(null);
  const notifRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const next = window.scrollY > 20;
        setScrolled(prev => (prev === next ? prev : next));
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setMobileOpen(false); }, [location]);

  // Mobil menü açıkken arka plan scroll'unu kilitle
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!searchOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => searchInputRef.current?.focus());

    const handleSearchKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeSearch();
      }
    };
    window.addEventListener('keydown', handleSearchKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleSearchKeyDown);
    };
  }, [searchOpen]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Live search
  useEffect(() => {
    if (searchQuery.trim().length < 2) { setSearchResults([]); return; }
    const q = searchQuery.toLocaleLowerCase('tr-TR');
    const results = series.filter(s => !s.is_deleted).filter((m) => {
      const titleMatches = m.title && m.title.toLocaleLowerCase('tr-TR').includes(q);
      const authorMatches = m.author && m.author.toLocaleLowerCase('tr-TR').includes(q);
      const docGenres = Array.isArray(m.genre) ? m.genre : m.genre ? [m.genre] : [];
      const genreMatches = docGenres.some(g => typeof g === 'string' && g.toLocaleLowerCase('tr-TR').includes(q));
      return titleMatches || authorMatches || genreMatches;
    }).slice(0, 5);
    setSearchResults(results);
  }, [searchQuery, series]);

  const handleSelect = (slug) => {
    navigate(`/manga/${slug}`);
    setSearchQuery('');
    setSearchResults([]);
    setSearchOpen(false);
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery('');
    setSearchResults([]);
  };

  const suggestedSeries = series.filter(item => !item.is_deleted).slice(0, 6);

  const handleLogout = () => {
    logout();
    setProfileOpen(false);
    navigate('/');
  };

  const avatarLetter = user?.username?.[0]?.toUpperCase() || 'U';
  const [effectsList, setEffectsList] = useState([]);

  const activeAvatarEffectId = user?.active_mix?.avatar || user?.active_decoration;
  const nameEffectId = user?.active_mix?.nametag || user?.active_name_effect;
  const needsEffects = Boolean(
    (activeAvatarEffectId && activeAvatarEffectId !== 'none') ||
    (nameEffectId && nameEffectId !== 'none')
  );

  // 68 KB effects.json + AnimeAvatar yalnızca profil menüsü açıldığında yüklenir (0 KB başlangıç yükü)
  useEffect(() => {
    if (!profileOpen || !needsEffects || effectsList.length > 0) return undefined;
    let alive = true;
    import('../data/effects.json')
      .then((mod) => {
        if (alive) setEffectsList(mod.default || []);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [profileOpen, needsEffects, effectsList.length]);

  // Bulunabilen aktif efekti getir
  const userEffect = activeAvatarEffectId && activeAvatarEffectId !== 'none'
    ? effectsList.find(e => e.id === activeAvatarEffectId) || null
    : null;

  // Bulunabilen aktif isim efekti (nametag)
  const userNameEffect = nameEffectId && nameEffectId !== 'none'
    ? effectsList.find(e => e.id === nameEffectId) || null
    : null;
  const nameTagHue = user?.active_mix?.nametagHue || 0;
  const userNameFont = getNameFontStyle(
    user?.active_mix,
    userNameEffect ? { backgroundImage: `url(${userNameEffect.url})`, filter: `hue-rotate(${nameTagHue}deg)` } : {}
  );

  // Bulunabilen aktif isimlik (nameplate video)
  const rawNameplate = user?.active_mix?.nameplate;
  const userNameplate = rawNameplate && rawNameplate !== 'none'
    ? rawNameplate.replace('nameplate_', '')
    : null;
    
  // Aktif plan ikonunu getir
  const activePlan = user?.is_elite && user.active_plan_id 
    ? plans.find(p => p.id === user.active_plan_id) 
    : null;

  const handlePremiumClick = (e) => {
    // Sadece /elite-upgrade sayfasına yönlendirmesi için e.preventDefault ve alert kaldırıldı.
  };

  return (
    <header
      className="fixed top-0 left-0 right-0 z-[100] flex flex-col items-center pointer-events-none"
    >
      {/* Dynamic Header Capsule Bar */}
      <div
        className={`pointer-events-auto transition-all duration-500 ease-out flex items-center justify-between ${
          scrolled
            ? 'mt-2 sm:mt-3 md:mt-3.5 w-[96%] max-w-[1380px] h-[64px] sm:h-[72px] md:h-[76px] px-3 sm:px-7 md:px-8 rounded-full border border-white/12 bg-[#080614]/90 sm:bg-black/55 backdrop-blur-md sm:backdrop-blur-2xl shadow-[0_16px_45px_rgba(0,0,0,0.7)]'
            : 'mt-0 w-full h-[72px] sm:h-24 px-3 sm:px-10 lg:px-12 rounded-none border-b border-transparent bg-transparent backdrop-blur-none shadow-none'
        }`}
      >
        {/* Left: Prominent, Large & Readable Logo */}
        <Link 
          to="/" 
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center sm:justify-start group flex-shrink-0 relative mr-1 sm:mr-4 md:mr-8"
          aria-label="Ana Sayfa"
        >
          <picture className="relative flex items-center">
            <source media="(max-width: 639px)" srcSet="/mahorapeak-noel-emblem-96.webp?v=1" />
            <img
              src="/mahorapeak-noel-wordmark-480.webp?v=1"
              alt="MahoraPeak"
              width="480"
              height="160"
              loading="eager"
              className={`w-auto object-contain transition-all duration-300 origin-left drop-shadow-[0_0_16px_rgba(168,85,247,0.45)] group-hover:drop-shadow-[0_0_24px_rgba(192,132,252,0.72)] ${
                scrolled
                  ? 'h-9 max-w-[112px] sm:h-12 sm:max-w-[180px] md:h-14 md:max-w-[210px]'
                  : 'h-9 max-w-[112px] sm:h-14 sm:max-w-[190px] md:h-16 md:max-w-[240px]'
              }`}
            />
          </picture>
        </Link>

        {/* Center: Desktop Navigation with Icons, Generous Spacing & Glowing Active Underline */}
        <nav className="hidden lg:flex items-center gap-4 xl:gap-7 2xl:gap-9" aria-label="Ana navigasyon">
          {[
            { label: 'Ana Sayfa', path: '/', icon: Compass, iconColor: 'text-red-500', isActive: location.pathname === '/' && !location.hash, onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }) },
            { label: 'Kütüphane', path: '/kutuphane', icon: BookOpen, iconColor: 'text-purple-400', isActive: location.pathname === '/kutuphane' || location.pathname === '/all-series' },
            { label: 'Takvim', path: '/takvim', icon: Calendar, iconColor: 'text-indigo-400', isActive: location.pathname === '/takvim' },
            { label: 'Rehber', path: '/rehber', icon: HelpCircle, iconColor: 'text-emerald-400', isActive: location.pathname === '/rehber' },
            { label: 'Oracle', path: '/oracle', icon: Sparkles, iconColor: 'text-cyan-400', isActive: location.pathname === '/oracle' },
            { label: 'Uygulama', path: '/indir', icon: Smartphone, iconColor: 'text-violet-400', isActive: location.pathname === '/indir' || location.pathname === '/apps' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                to={item.path}
                onClick={item.onClick}
                className="relative px-2 py-2 flex flex-col items-center group select-none whitespace-nowrap"
              >
                <div className="flex items-center gap-2">
                  <Icon size={18} className={`${item.isActive ? item.iconColor : 'text-slate-400 group-hover:' + item.iconColor} transition-colors duration-200`} />
                  <span className={`text-[15px] font-bold tracking-tight transition-colors duration-200 ${
                    item.isActive ? 'text-white font-extrabold' : 'text-slate-300 group-hover:text-white'
                  }`}>
                    {item.label}
                  </span>
                </div>
                {item.isActive && (
                  <div
                    className="absolute -bottom-1.5 w-7 h-[2.5px] bg-[#e50914] rounded-full shadow-[0_0_10px_#e50914] transition-all duration-300"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-1 sm:gap-3">

          {/* Circular Search Toggle Button */}
          <div className="relative">
            <button
              onClick={() => setSearchOpen(true)}
              className="w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-200 hover:text-white transition-all active:scale-95"
              aria-label="Arama"
            >
              <Search size={17} />
            </button>

            {searchOpen && createPortal(
              <Suspense fallback={null}>
                <DiscoverySearch inputRef={searchInputRef} onClose={closeSearch} onSelect={handleSelect} />
              </Suspense>,
              document.body
            )}
          </div>

          {/* Admin Panel Button */}
          {(isEditor || isMod) && (
            <Link
              to="/admin"
              className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-all"
              aria-label="Yönetim panelini aç"
            >
              <Shield size={14} /> <span className="hidden xl:inline">Yönetim</span>
            </Link>
          )}

          {/* Notifications Bell */}
          <div className="relative" ref={notifRef}>
            <button
              aria-label="Bildirimler"
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-200 hover:text-white transition-all active:scale-95"
            >
              <Bell size={17} />
              {user && unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 sm:-top-0.5 sm:-right-0.5 w-4 h-4 bg-red-600 rounded-full text-[9px] font-bold text-white flex items-center justify-center shadow-[0_0_8px_rgba(220,38,38,0.8)]">
                  {unreadCount}
                </span>
              )}
            </button>
            {notifOpen && (
              <div
                className="max-sm:fixed max-sm:left-3 max-sm:right-3 max-sm:top-[76px] sm:absolute sm:right-0 sm:top-full sm:mt-3 z-50 shadow-2xl transition-all duration-150"
              >
                <Suspense fallback={null}>
                  <NotificationCenter
                    onClose={() => setNotifOpen(false)}
                    onAuthOpen={onAuthOpen}
                  />
                </Suspense>
              </div>
            )}
          </div>

          {/* User Profile or Auth Buttons */}
          {user ? (
            <>
              {/* Premium Plan Pill */}
              <Link 
                to="/elite-upgrade" 
                onClick={handlePremiumClick}
                className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black transition-all ${
                  activePlan 
                    ? `text-${activePlan.color || 'amber'}-300 bg-${activePlan.color || 'amber'}-500/10 border border-${activePlan.color || 'amber'}-500/30 shadow-[0_0_12px_rgba(245,158,11,0.2)]`
                    : 'text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                }`}
              >
                <span>{activePlan ? activePlan.name : '★ Premium'}</span>
              </Link>

              {/* Profile Dropdown */}
              <div className="relative" ref={profileRef}>
                <button
                  onClick={() => setProfileOpen(!profileOpen)}
                  className="min-h-[44px] flex items-center gap-1.5 p-1.5 sm:p-1 pr-2.5 rounded-full hover:bg-white/10 border border-white/10 hover:border-purple-500/40 bg-white/5 transition-all active:scale-95 flex-shrink-0"
                  aria-label="Profil menüsünü aç"
                >
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-red-600 via-purple-600 to-indigo-600 flex items-center justify-center text-white text-xs sm:text-sm font-bold relative flex-shrink-0 shadow-md overflow-hidden">
                    {user.avatar_url ? (
                      <img
                        src={getOptimizedImage(user.avatar_url, 80)}
                        alt={user.username || 'Profil'}
                        width="36"
                        height="36"
                        decoding="async"
                        onError={handleImageError}
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      <span>{avatarLetter}</span>
                    )}
                  </div>
                  <ChevronDown size={14} className={`text-slate-400 group-hover:text-white transition-transform duration-200 ${profileOpen ? 'rotate-180 text-purple-400' : ''}`} />
                </button>

                {profileOpen && (
                    <div
                      className="absolute right-0 top-full mt-3 w-[min(18rem,calc(100vw-1.5rem))] sm:w-72 bg-[#0e0a1f] border border-purple-500/25 rounded-3xl overflow-hidden z-50 shadow-[0_20px_60px_rgba(0,0,0,0.95)]"
                    >
                      {/* User info header */}
                      <div className="relative px-4 py-3.5 border-b border-white/10 bg-gradient-to-r from-purple-950/60 via-[#140d2e] to-indigo-950/60 overflow-hidden">
                        {userNameplate && (
                          <video
                            src={`/nameplates/${userNameplate}`}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
                          />
                        )}
                        <div className="relative z-10 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-red-600 via-purple-600 to-indigo-600 flex items-center justify-center text-white font-bold flex-shrink-0 shadow-lg relative">
                              <Suspense fallback={<span>{avatarLetter}</span>}>
                                <AnimeAvatar 
                                  src={user.avatar_url ? getOptimizedImage(user.avatar_url, 100) : null} 
                                  effect={userEffect}
                                  size="w-11 h-11"
                                  forcePlay={true}
                                />
                              </Suspense>
                              {!user.avatar_url && !userEffect && <span className="absolute z-10">{avatarLetter}</span>}
                            </div>
                            <div className="min-w-0">
                              <p 
                                className={`text-sm sm:text-base font-black truncate uppercase tracking-tight ${
                                  userNameEffect 
                                    ? 'name-effect-text drop-shadow-[0_0_12px_rgba(255,255,255,0.4)]' 
                                    : user.rankStyle === 'elite-gold-glow' 
                                    ? 'elite-gold-glow' 
                                    : user.baseRank === 'Mahora Hükümdarı' 
                                    ? 'rank-glow-purple' 
                                    : 'text-white'
                                } ${userNameFont.className}`}
                                style={userNameFont.style}
                              >
                                {user.username}
                              </p>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className={`text-[9px] font-black uppercase tracking-widest flex items-center gap-1 ${user.rankStyle === 'elite-gold-glow' ? 'elite-gold-glow opacity-90' : 'text-amber-400'}`}>
                                  {user.is_elite && <Crown size={10} className="text-amber-400 shrink-0" />}
                                  {['Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Editör', 'Tester'].includes(user.role) && <Gem size={10} className="text-cyan-400 animate-pulse shrink-0" />}
                                  {user.rank}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">XP</span>
                            <span className="text-xs font-black text-purple-300 font-mono">{(user.xp || 0).toLocaleString('tr-TR')}</span>
                          </div>
                        </div>
                        
                        {/* XP Progress Bar */}
                        <div className="relative z-10 mt-3">
                          <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                             <div
                               style={{ width: `${Math.min(Math.max(((user.xp || 0) % 1000) / 10, 8), 100)}%` }}
                               className="h-full bg-gradient-to-r from-red-500 via-purple-500 to-indigo-500 rounded-full shadow-[0_0_10px_rgba(168,85,247,0.7)] transition-all duration-500"
                             />
                          </div>
                        </div>
                      </div>

                      <div className="p-2 space-y-0.5">
                        <Link
                          to={`/profil/${user.username}`}
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/5 transition-all text-sm group"
                        >
                          <User size={16} className="text-red-400 group-hover:scale-110 transition-transform" />
                          <span className="font-semibold">Profilim</span>
                        </Link>
                        <Link
                          to="/cuzdan"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center justify-between px-3 py-2.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/5 transition-all text-sm group"
                        >
                          <div className="flex items-center gap-3">
                            <Wallet size={16} className="text-pink-400 group-hover:scale-110 transition-transform" />
                            <span className="font-semibold">Cüzdanım</span>
                          </div>
                          <div className="flex items-center gap-1.5 bg-pink-500/10 px-2 py-0.5 rounded-lg border border-pink-500/20">
                            <span className="text-[9px] font-black text-pink-400 tracking-wider">AURA</span>
                            <span className="text-xs font-black text-white">{(user.aura || 0).toLocaleString('tr-TR')}</span>
                          </div>
                        </Link>
                        <Link
                          to="/market"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/5 transition-all text-sm group"
                        >
                          <ShoppingCart size={16} className="text-violet-400 group-hover:scale-110 transition-transform" />
                          <span className="font-semibold">Aura Market</span>
                        </Link>
                        <Link
                          to="/profile"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/5 transition-all text-sm group"
                        >
                          <Library size={16} className="text-blue-400 group-hover:scale-110 transition-transform" />
                          <span className="font-semibold">Okuduklarım</span>
                        </Link>
                        <Link
                          to="/achievements"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/5 transition-all text-sm group"
                        >
                          <Award size={16} className="text-amber-400 group-hover:scale-110 transition-transform" />
                          <span className="font-semibold">Başarımlar</span>
                        </Link>
                        <Link
                          to="/settings"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/5 transition-all text-sm group"
                        >
                          <Settings size={16} className="text-emerald-400 group-hover:scale-110 transition-transform" />
                          <span className="font-semibold">Ayarlar</span>
                        </Link>
                      </div>

                      <div className="p-2 border-t border-white/8 bg-black/20">
                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all text-sm font-bold"
                        >
                          <LogOut size={16} />
                          Çıkış Yap
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            </>
          ) : (
            <div className="hidden sm:flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => onAuthOpen('login')}
                className="hidden md:inline-flex items-center whitespace-nowrap flex-shrink-0 text-sm font-bold text-slate-200 hover:text-white px-2.5 py-2 transition-colors"
                aria-label="Giriş yap"
              >
                Giriş Yap
              </button>
              <button
                onClick={() => onAuthOpen('register')}
                className="px-4 xl:px-5 py-2 rounded-full text-sm font-bold whitespace-nowrap flex-shrink-0 bg-[#e50914] hover:bg-[#ff1a26] text-white shadow-[0_0_20px_rgba(229,9,20,0.5)] hover:shadow-[0_0_25px_rgba(229,9,20,0.7)] transition-all active:scale-95 flex items-center gap-1.5"
                aria-label="Üye ol"
              >
                <span>Üye Ol</span>
              </button>
              <Link
                to="/elite-upgrade"
                onClick={handlePremiumClick}
                className="px-3.5 py-2 rounded-full text-sm font-bold whitespace-nowrap flex-shrink-0 border border-amber-500/50 bg-black/40 hover:bg-amber-500/15 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.2)] hover:shadow-[0_0_20px_rgba(245,158,11,0.35)] transition-all active:scale-95 flex items-center gap-1.5"
              >
                <Star size={14} className="text-amber-400 fill-amber-400" />
                <span>Premium</span>
              </Link>
            </div>
          )}

          {/* Mobile hamburger button */}
          <button 
            className="lg:hidden w-11 h-11 rounded-full bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 hover:text-white transition-all active:scale-95 flex items-center justify-center ml-0 sm:ml-1"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Menüyü kapat' : 'Menüyü aç'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Floating Mobile Menu Dropdown */}
      {mobileOpen && (
          <div
            className="pointer-events-auto lg:hidden w-[95%] max-w-md mt-2 rounded-3xl bg-[#080614]/96 backdrop-blur-lg border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.9)] p-4 space-y-2 max-h-[80dvh] overflow-y-auto overscroll-contain touch-pan-y"
          >
            {/* Mobile search */}
            <div className="relative mb-3">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Manhwa ara..."
                aria-label="Manhwa arama"
                className="w-full min-h-[44px] bg-white/5 border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-red-500 transition-all"
              />
              {searchResults.length > 0 && (
                <div className="absolute top-full mt-1 left-0 right-0 glass-strong border border-white/10 rounded-xl overflow-hidden z-50">
                  {searchResults.map((m) => (
                    <button key={m.id} onClick={() => { handleSelect(m.slug); setMobileOpen(false); }} className="w-full flex items-center gap-3 p-2 hover:bg-white/5 rounded-xl transition-all group text-left min-h-[44px]">
                      <img src={getOptimizedImage(m?.cover, 100)} alt={m?.title || 'Seri kapağı'} width={28} height={36} decoding="async" loading="lazy" onError={handleImageError} className="w-7 h-9 rounded object-cover flex-shrink-0" />
                      <span className="text-white text-xs truncate">{m?.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Link to="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-200 hover:text-white hover:bg-white/5 transition-all min-h-[44px]">
              <Compass size={16} className="text-red-500" /> Keşfet
            </Link>
            <Link to="/kutuphane" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-200 hover:text-white hover:bg-white/5 transition-all min-h-[44px]">
              <BookOpen size={16} className="text-purple-400" /> Kütüphane
            </Link>
            <Link to="/takvim" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-200 hover:text-white hover:bg-white/5 transition-all min-h-[44px]">
              <Calendar size={16} className="text-indigo-400" /> Takvim
            </Link>
            <Link to="/rehber" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-200 hover:text-white hover:bg-white/5 transition-all min-h-[44px]">
              <HelpCircle size={16} className="text-emerald-400" /> Rehber (XP & Bilgi)
            </Link>
            <Link to="/oracle" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-200 hover:text-white hover:bg-white/5 transition-all min-h-[44px]">
              <Sparkles size={16} className="text-cyan-400" /> Oracle
            </Link>
            <Link to="/indir" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-200 hover:text-white hover:bg-white/5 transition-all min-h-[44px]">
              <Smartphone size={16} className="text-violet-400" /> Uygulama
            </Link>
            <Link to="/elite-upgrade" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-black text-amber-300 hover:bg-amber-500/10 transition-all min-h-[44px]">
              <Star size={16} className="text-amber-400 fill-amber-400" /> Premium Paketler
            </Link>
            {(isEditor || isMod) && (
              <Link to="/admin" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-amber-400 hover:bg-amber-500/10 transition-all min-h-[44px]">
                <Shield size={16} /> Yönetim Paneli
              </Link>
            )}
            <Link to="/achievements" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-200 hover:text-white hover:bg-white/5 transition-all min-h-[44px]">
              <Award size={16} className="text-amber-400" /> Başarımlar
            </Link>

            {user ? (
              <>
                <Link to="/profile" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-slate-300 hover:bg-white/5 transition-all min-h-[44px]">
                  <Library size={16} className="text-blue-400" /> Okuduklarım
                </Link>
                <button onClick={() => { handleLogout(); setMobileOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-red-400 hover:bg-red-500/10 transition-all min-h-[44px]">
                  <LogOut size={16} /> Çıkış Yap
                </button>
              </>
            ) : (
              <div className="flex gap-2 pt-2 border-t border-white/10">
                <button onClick={() => { onAuthOpen('login'); setMobileOpen(false); }} className="flex-1 py-2.5 rounded-full text-sm font-bold text-slate-300 border border-white/10 hover:bg-white/5 min-h-[44px]">
                  Giriş Yap
                </button>
                <button onClick={() => { onAuthOpen('register'); setMobileOpen(false); }} className="flex-1 py-2.5 rounded-full text-sm font-black bg-[#e50914] text-white shadow-[0_0_15px_rgba(229,9,20,0.5)] min-h-[44px]">
                  Kayıt Ol
                </button>
              </div>
            )}
          </div>
        )}
    </header>
  );
}
