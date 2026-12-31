import './aura-market.css';
import { useState, useMemo, useCallback, useEffect, useRef, memo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles, ShoppingCart, Check, X, AlertCircle,
  Search, Zap, Crown, Eye, RotateCcw, Play
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { usePerformance } from '../context/PerformanceContext.jsx';
import { useSEO } from '../hooks/useSEO';
import effectsData from '../data/effects.json';
import nameplatesData from '../data/nameplates.json';
import marketThumbs from '../data/marketThumbs.json';
import {
  buildMarketItems,
  RARITY_CONFIG,
  MARKET_CATEGORIES,
  RARITY_FILTERS,
  canUseEffect,
} from '../data/marketData.js';
import { getNameFontStyle } from '../data/nameFonts.js';
import ViewportWindow from '../components/ViewportWindow.jsx';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';

const RARITY_STYLES = {
  common: {
    accent: 'rgba(52, 211, 153, 0.45)',
    bg: 'rgba(16, 185, 129, 0.14)',
    text: '#6ee7b7',
    glow: 'rgba(16, 185, 129, 0.18)',
    grad: 'linear-gradient(120deg, #10b981, #059669)',
  },
  uncommon: {
    accent: 'rgba(56, 189, 248, 0.45)',
    bg: 'rgba(14, 165, 233, 0.14)',
    text: '#7dd3fc',
    glow: 'rgba(14, 165, 233, 0.18)',
    grad: 'linear-gradient(120deg, #0284c7, #06b6d4)',
  },
  rare: {
    accent: 'rgba(192, 132, 252, 0.5)',
    bg: 'rgba(168, 85, 247, 0.16)',
    text: '#d8b4fe',
    glow: 'rgba(168, 85, 247, 0.22)',
    grad: 'linear-gradient(120deg, #9333ea, #7c3aed)',
  },
  legendary: {
    accent: 'rgba(251, 191, 36, 0.52)',
    bg: 'rgba(245, 158, 11, 0.16)',
    text: '#fcd34d',
    glow: 'rgba(245, 158, 11, 0.22)',
    grad: 'linear-gradient(120deg, #f59e0b, #ea580c)',
  },
  mythic: {
    accent: 'rgba(251, 113, 133, 0.56)',
    bg: 'rgba(244, 63, 94, 0.18)',
    text: '#fda4af',
    glow: 'rgba(244, 63, 94, 0.25)',
    grad: 'linear-gradient(120deg, #e11d48, #be123c)',
  },
};

const CATEGORY_LABELS = {
  profile_effects: 'Profil Efekti',
  decorations: 'Avatar Çerçevesi',
  nameplates: 'İsim Plakası',
  name_effects: 'İsim Efekti',
  name_fonts: 'Özel Yazı Tipi',
  flags: 'Bayrak Rozeti',
};

const RARITY_ORDER = { mythic: 0, legendary: 1, rare: 2, uncommon: 3, common: 4 };
const CHUNK_SIZE = 12;

function formatPrice(price) {
  if (price >= 1000000) return `${(price / 1000000).toFixed(1).replace('.0', '')}M`;
  if (price >= 1000) return `${Math.round(price / 1000)}K`;
  return Number(price || 0).toLocaleString('tr-TR');
}

function getThumbSrc(item) {
  return marketThumbs[item.id] || item.url;
}

// ── EXACT-FIT COSMETIC PREVIEW RENDERER (Used in Card + Modal) ──
function CosmeticStageVisual({ item, liveAnimate, avatarSrc, displayName, fullPortrait = false }) {
  const thumbSrc = getThumbSrc(item);
  const effectiveSrc = liveAnimate ? item.url : thumbSrc;
  const videoRef = useRef(null);

  useEffect(() => {
    if (item.category !== 'nameplates') return;
    const vid = videoRef.current;
    if (!vid) return;
    if (liveAnimate) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [item.category, liveAnimate]);

  if (item.category === 'profile_effects') {
    return (
      <div className={`mpm-fit-profile ${fullPortrait ? 'mpm-fit-profile--full' : ''}`}>
        <div className="mpm-fit-profile-card">
          <div className="mpm-fit-profile-mock" aria-hidden="true">
            <div className="mpm-fit-profile-mock-av">
              <img src={avatarSrc} alt="" width="34" height="34" loading="lazy" decoding="async" onError={handleImageError} />
            </div>
            <span className="mpm-fit-profile-mock-bar" />
          </div>
          <img
            src={effectiveSrc}
            alt={item.label}
            width="240"
            height="420"
            loading="lazy"
            decoding="async"
            onError={handleImageError}
            className="mpm-fit-profile-img"
          />
        </div>
        {!liveAnimate && <span className="mpm-play-hint">CANLI</span>}
      </div>
    );
  }

  if (item.category === 'nameplates') {
    const posterThumb = marketThumbs[item.id] || null;
    return (
      <div className="mpm-fit-nameplate-wrap">
        <div className="mpm-fit-nameplate-pill">
          {posterThumb && (
            <img
              src={posterThumb}
              alt=""
              width="448"
              height="84"
              loading="lazy"
              decoding="async"
              className="mpm-fit-nameplate-poster"
            />
          )}
          {liveAnimate && (
            <video
              ref={videoRef}
              src={item.url}
              poster={posterThumb || undefined}
              className="mpm-fit-nameplate-vid"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
            />
          )}
          <div className="mpm-fit-nameplate-scrim" aria-hidden="true" />
          <div className="mpm-fit-nameplate-av">
            <img src={avatarSrc} alt="" width="30" height="30" loading="lazy" decoding="async" onError={handleImageError} />
          </div>
          <span className="mpm-fit-nameplate-user">{displayName}</span>
        </div>
        {!liveAnimate && (
          <span className="mpm-play-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Play size={9} fill="currentColor" /> Video
          </span>
        )}
      </div>
    );
  }

  if (item.category === 'name_fonts') {
    const fontStyle = getNameFontStyle({ name_font: item.id });
    return (
      <div className="mpm-fit-font">
        <span
          className={`mpm-fit-font-name ${fontStyle.className || item.effectClass || ''}`}
          style={{ ...fontStyle.style, fontFamily: item.fontFamily, letterSpacing: item.letterSpacing }}
        >
          {displayName}
        </span>
        <span
          className={`mpm-fit-font-quote ${item.commentEffectClass || ''}`}
          style={{ fontFamily: item.commentFontFamily || item.fontFamily }}
        >
          “4K AI sahneler şahane!”
        </span>
        {item.eliteLabel && (
          <span className="mpm-rarity-chip" style={{ marginTop: 2, borderColor: 'rgba(244,214,113,0.4)', color: '#f4d671' }}>
            <Crown size={9} /> {item.eliteLabel}
          </span>
        )}
      </div>
    );
  }

  if (item.category === 'name_effects') {
    return (
      <div className="mpm-fit-namefx">
        <span
          className="mpm-fit-namefx-sample name-effect-text"
          style={{ backgroundImage: `url("${item.url}")` }}
        >
          {displayName.toUpperCase()}
        </span>
        <span className="mpm-fit-namefx-sub">Hareketli İsim Dokusu</span>
      </div>
    );
  }

  if (item.category === 'flags') {
    return (
      <div className="mpm-fit-flag">
        <img
          src={item.url}
          alt={item.label}
          width="64"
          height="64"
          loading="lazy"
          decoding="async"
          onError={handleImageError}
        />
      </div>
    );
  }

  // Default: Avatar Decorations (288x288 concentric ring centered over real avatar)
  return (
    <div className="mpm-fit-avatar">
      <div className="mpm-fit-avatar-base">
        <img src={avatarSrc} alt="" width="96" height="96" loading="lazy" decoding="async" onError={handleImageError} />
      </div>
      <img
        src={effectiveSrc}
        alt={item.label}
        width="118"
        height="118"
        loading="lazy"
        decoding="async"
        onError={handleImageError}
        className="mpm-fit-avatar-ring"
      />
    </div>
  );
}

// ── INDIVIDUAL MARKET CARD ──
const EffectCard = memo(function EffectCard({
  item, isOwned, isTrying, onTry, onBuy, avatarSrc, displayName, layoutMode = 'default', lowPerf = false,
}) {
  const [hovered, setHovered] = useState(false);
  const rStyle = RARITY_STYLES[item.rarity] || RARITY_STYLES.common;
  const rConf = RARITY_CONFIG[item.rarity] || RARITY_CONFIG.common;
  const stageClass =
    layoutMode === 'portrait'
      ? 'mpm-stage mpm-stage--portrait'
      : layoutMode === 'wide'
        ? 'mpm-stage mpm-stage--nameplate'
        : 'mpm-stage';

  return (
    <article
      className={`mpm-card ${isOwned ? 'is-owned' : ''} ${isTrying ? 'is-trying' : ''}`}
      style={{
        '--card-accent': rStyle.accent,
        '--card-glow': rStyle.glow,
        '--card-text': rStyle.text,
        '--card-grad': rStyle.grad,
      }}
      onMouseEnter={() => { if (!lowPerf) setHovered(true); }}
      onMouseLeave={() => setHovered(false)}
    >
      <div className={stageClass}>
        <div className="mpm-stage-top">
          <span className="mpm-rarity-chip">{rConf.label}</span>
          {isOwned && (
            <span className="mpm-owned-dot" role="img" aria-label="Sahipsin">
              <Check size={13} strokeWidth={3} />
            </span>
          )}
        </div>

        <CosmeticStageVisual
          item={item}
          liveAnimate={!lowPerf && (hovered || isTrying)}
          avatarSrc={avatarSrc}
          displayName={displayName}
          fullPortrait={layoutMode === 'portrait'}
        />
      </div>

      <div className="mpm-card-body">
        <div>
          <h2 className="mpm-card-title">{item.label}</h2>
          <span className="mpm-card-cat">{CATEGORY_LABELS[item.category] || 'Kozmetik'}</span>
        </div>

        <div className="mpm-card-actions">
          <button
            type="button"
            className="mpm-try-btn"
            aria-pressed={isTrying}
            onClick={() => onTry(item)}
          >
            <Eye size={13} />
            <span>{isTrying ? 'Deneniyor' : 'Dene'}</span>
          </button>

          {isOwned ? (
            <span className="mpm-owned-pill">
              <Check size={13} /> Sahipsin
            </span>
          ) : (
            <button
              type="button"
              className="mpm-buy-btn"
              onClick={() => onBuy(item)}
            >
              <Sparkles size={12} />
              <span>{formatPrice(item.price)}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
});

// ── PORTALED PURE-CSS PURCHASE MODAL ──
function PurchaseModal({ item, onClose, onConfirm, userAura, isPurchasing, purchaseError, avatarSrc, displayName, onGoWallet, isLoggedIn, onRequireAuth }) {
  useEffect(() => {
    if (!item) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [item, onClose]);

  if (!item) return null;

  const rStyle = RARITY_STYLES[item.rarity] || RARITY_STYLES.common;
  const rConf = RARITY_CONFIG[item.rarity] || RARITY_CONFIG.common;
  const hasEnough = userAura >= item.price;

  return createPortal(
    <div
      className="mpm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mpm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="mpm-modal"
        style={{
          '--card-accent': rStyle.accent,
          '--card-glow': rStyle.glow,
          '--card-text': rStyle.text,
          '--card-grad': rStyle.grad,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <span className="mpm-rarity-chip">{rConf.label} · {CATEGORY_LABELS[item.category] || 'Kozmetik'}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.12)',
              background: 'rgba(255,255,255,0.05)',
              color: '#cbd5e1',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Full Live Animated Exact-Fit Preview */}
        <div
          className={`mpm-modal-stage ${
            item.category === 'profile_effects'
              ? 'mpm-modal-stage--profile'
              : item.category === 'nameplates'
                ? 'mpm-modal-stage--nameplate'
                : ''
          }`}
        >
          <CosmeticStageVisual
            item={item}
            liveAnimate={true}
            avatarSrc={avatarSrc}
            displayName={displayName}
            fullPortrait={item.category === 'profile_effects'}
          />
        </div>

        <h3 id="mpm-modal-title" style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#fff' }}>
          {item.label}
        </h3>
        {item.previewNote && (
          <p style={{ margin: '4px 0 0', fontSize: 12, color: '#a7a2ba' }}>{item.previewNote}</p>
        )}

        <div className="mpm-price-card">
          <div className="mpm-price-row">
            <span>Fiyat</span>
            <strong style={{ color: rStyle.text }}>{item.price.toLocaleString('tr-TR')} Aura</strong>
          </div>
          {isLoggedIn && (
            <>
              <div className="mpm-price-row">
                <span>Mevcut Bakiye</span>
                <strong style={{ color: hasEnough ? '#34d399' : '#fb7185' }}>{userAura.toLocaleString('tr-TR')} Aura</strong>
              </div>
              <div className="mpm-price-row" style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: 8 }}>
                <span>İşlem Sonrası</span>
                <strong style={{ color: hasEnough ? '#fff' : '#fb7185' }}>
                  {hasEnough ? `${(userAura - item.price).toLocaleString('tr-TR')} Aura` : `${(item.price - userAura).toLocaleString('tr-TR')} Aura eksik`}
                </strong>
              </div>
            </>
          )}
        </div>

        {purchaseError && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              marginBottom: 12,
              borderRadius: 12,
              border: '1px solid rgba(244,63,94,0.4)',
              background: 'rgba(244,63,94,0.14)',
              color: '#fecdd3',
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{purchaseError}</span>
          </div>
        )}

        {!isLoggedIn ? (
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="mpm-try-btn" style={{ flex: 1, minHeight: 44 }} onClick={onClose}>
              Kapat
            </button>
            <button type="button" className="mpm-buy-btn" style={{ flex: 2, minHeight: 44 }} onClick={onRequireAuth}>
              <ShoppingCart size={15} />
              <span>Giriş Yap &amp; Satın Al</span>
            </button>
          </div>
        ) : hasEnough ? (
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="mpm-try-btn" style={{ flex: 1, minHeight: 44 }} onClick={onClose}>
              İptal
            </button>
            <button
              type="button"
              className="mpm-buy-btn"
              style={{ flex: 2, minHeight: 44 }}
              disabled={isPurchasing}
              onClick={() => onConfirm(item)}
            >
              <ShoppingCart size={15} />
              <span>{isPurchasing ? 'İşleniyor…' : 'Satın Al'}</span>
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid rgba(244,63,94,0.3)',
                background: 'rgba(244,63,94,0.1)',
                color: '#fda4af',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>Bu kozmetik için {(item.price - userAura).toLocaleString('tr-TR')} Aura daha gerekiyor.</span>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="mpm-try-btn" style={{ flex: 1, minHeight: 44 }} onClick={onClose}>
                Kapat
              </button>
              <button type="button" className="mpm-topup-btn" style={{ flex: 2, minHeight: 44, justifyContent: 'center' }} onClick={onGoWallet}>
                <Zap size={15} />
                <span>Aura Yükle</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

// ── MAIN AURA MARKET PAGE ──
export default function AuraMarket() {
  const { user, updateProfile } = useAuth();
  const { isLowPerformanceMode, isLowPowerMode } = usePerformance();
  const navigate = useNavigate();

  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
  const [litePreview, setLitePreview] = useState(() => Boolean(isLowPerformanceMode || isLowPowerMode));

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedRarity, setSelectedRarity] = useState('all');
  const [sortBy, setSortBy] = useState('rarity');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(() => (isMobile ? 16 : 24));
  const [purchaseItem, setPurchaseItem] = useState(null);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [purchaseError, setPurchaseError] = useState('');
  const [toast, setToast] = useState(null);

  // Live Try-On Studio state: combine cosmetics from every category simultaneously
  const [tryOn, setTryOn] = useState({
    decorations: null,
    profile_effects: null,
    nameplates: null,
    name_effects: null,
    name_fonts: null,
    flags: null,
  });

  const loadMoreRef = useRef(null);

  useSEO({
    title: 'Aura Market — Kozmetik Atölyesi',
    description: 'MahoraPeak Aura Market. +350 profil efekti, avatar çerçevesi, hareketli isim plakası ve 12 özel Türkçe yazı tipini canlı dene ve sahip ol.',
    url: 'https://mahorapeak.com.tr/market',
  });

  const allItems = useMemo(() => buildMarketItems(effectsData, nameplatesData), []);

  const userAura = user?.aura || 0;
  const ownedEffects = user?.unlocked_effects || [];
  const avatarSrc = user?.avatar_url ? getOptimizedImage(user.avatar_url, 160) : '/elite-preview-avatar.webp';
  const displayName = user?.username || 'MahoraPeak';

  const isItemOwned = useCallback(
    (item) => ownedEffects.includes(item.id) || canUseEffect(item.id, user),
    [ownedEffects, user]
  );

  // Category counts
  const itemsInCategory = useMemo(() => {
    if (selectedCategory === 'all') return allItems;
    return allItems.filter((i) => i.category === selectedCategory);
  }, [allItems, selectedCategory]);

  // Filtered + sorted catalog
  const filteredItems = useMemo(() => {
    let list = itemsInCategory;
    if (selectedRarity !== 'all') {
      list = list.filter((i) => i.rarity === selectedRarity);
    }
    if (sortBy === 'owned') {
      list = list.filter((i) => isItemOwned(i));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
      list = list.filter((i) => String(i.label || '').toLocaleLowerCase('tr-TR').includes(q));
    }
    const copy = [...list];
    if (sortBy === 'price_asc') {
      copy.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      copy.sort((a, b) => b.price - a.price);
    } else {
      copy.sort((a, b) => {
        const rd = (RARITY_ORDER[a.rarity] ?? 5) - (RARITY_ORDER[b.rarity] ?? 5);
        return rd !== 0 ? rd : b.price - a.price;
      });
    }
    return copy;
  }, [itemsInCategory, selectedRarity, sortBy, searchQuery, isItemOwned]);

  // Chunk into bidirectional ViewportWindow groups
  const itemChunks = useMemo(() => {
    const slice = filteredItems.slice(0, visibleCount);
    const chunks = [];
    for (let i = 0; i < slice.length; i += CHUNK_SIZE) {
      chunks.push(slice.slice(i, i + CHUNK_SIZE));
    }
    return chunks;
  }, [filteredItems, visibleCount]);

  useEffect(() => {
    setVisibleCount(window.innerWidth <= 768 ? 16 : 24);
  }, [selectedCategory, selectedRarity, sortBy, searchQuery]);

  // Auto infinite-load on scroll
  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || visibleCount >= filteredItems.length || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(filteredItems.length, prev + (window.innerWidth <= 768 ? 16 : 24)));
        }
      },
      { rootMargin: '360px 0px' }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [visibleCount, filteredItems.length]);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const handleTryItem = useCallback((item) => {
    setTryOn((prev) => ({
      ...prev,
      [item.category]: prev[item.category]?.id === item.id ? null : item,
    }));
  }, []);

  const handleResetTryOn = useCallback(() => {
    setTryOn({
      decorations: null,
      profile_effects: null,
      nameplates: null,
      name_effects: null,
      name_fonts: null,
      flags: null,
    });
  }, []);

  const openPurchaseModal = useCallback((item) => {
    setPurchaseError('');
    setPurchaseItem(item);
  }, []);

  const handlePurchase = async (item) => {
    if (!user) {
      window.dispatchEvent(new CustomEvent('open-auth', { detail: 'login' }));
      return;
    }
    if (isItemOwned(item)) {
      setPurchaseError('Bu kozmetik zaten envanterinde.');
      showToast('Bu kozmetik zaten envanterinde.', 'error');
      return;
    }
    if (userAura < item.price) {
      setPurchaseError('Yetersiz Aura bakiyesi!');
      showToast('Yetersiz Aura bakiyesi!', 'error');
      return;
    }

    setIsPurchasing(true);
    setPurchaseError('');
    try {
      const newAura = userAura - item.price;
      const newUnlocked = [...new Set([...(user.unlocked_effects || []), item.id])];
      const newHistoryItem = {
        id: Date.now().toString(),
        action: `${item.label} satın alındı`,
        amount: `-${item.price.toLocaleString('tr-TR')}`,
        date: new Date().toLocaleDateString('tr-TR'),
        type: 'market_purchase',
        rarity: item.rarity,
      };

      try {
        await updateProfile({
          aura: newAura,
          unlocked_effects: newUnlocked,
          wallet_history: [newHistoryItem, ...(user.wallet_history || [])],
        });
      } catch (firstErr) {
        const msg = String(firstErr?.message || firstErr?.details || '').toLowerCase();
        const code = String(firstErr?.code || '');
        // wallet_history kolonu Supabase şemasında yoksa doğrudan aura + unlocked_effects ile kaydet
        if (code === 'PGRST204' || code === '42703' || msg.includes('wallet_history') || msg.includes('column')) {
          await updateProfile({
            aura: newAura,
            unlocked_effects: newUnlocked,
          });
        } else {
          throw firstErr;
        }
      }

      setPurchaseItem(null);
      setPurchaseError('');
      showToast(`${item.label} envanterine eklendi ✓`, 'success');
    } catch (err) {
      console.error('Purchase error:', err);
      const errText = err?.message || 'Satın alma sırasında bir hata oluştu.';
      setPurchaseError(errText);
      showToast(errText, 'error');
    } finally {
      setIsPurchasing(false);
    }
  };

  const stats = useMemo(
    () => ({
      total: allItems.length,
      owned: ownedEffects.length,
      mythic: allItems.filter((i) => i.rarity === 'mythic').length,
    }),
    [allItems, ownedEffects.length]
  );

  const activeTryItems = useMemo(
    () => Object.values(tryOn).filter(Boolean),
    [tryOn]
  );

  const studioNameFont = useMemo(() => {
    const activeFont = tryOn.name_fonts;
    const activeNameFx = tryOn.name_effects;
    return getNameFontStyle(
      activeFont ? { name_font: activeFont.id } : null,
      activeNameFx ? { backgroundImage: `url("${activeNameFx.url}")` } : {}
    );
  }, [tryOn.name_fonts, tryOn.name_effects]);

  return (
    <main className="mpm-page" id="market-top">
      <div className="mpm-shell">
        {/* ── 1. BOUTIQUE HERO + LIVE INTERACTIVE TRY-ON STUDIO ── */}
        <section className="mpm-hero" aria-label="Aura Market özeti ve canlı deneme stüdyosu">
          <div className="mpm-hero-left">
            <div>
              <span className="mpm-kicker">
                <Sparkles size={13} /> MahoraPeak Kozmetik Atölyesi
              </span>
              <h1 className="mpm-hero-title">
                EFEKT <span className="mpm-hero-accent">MARKETİ</span>
              </h1>
              <p className="mpm-hero-sub">
                Avatar çerçeveleri, hareketli profil efektleri, video isim plakaları ve 12 özel Türkçe yazı tipini anında canlı dene, kombinle ve Aura puanlarınla koleksiyonuna ekle.
              </p>
            </div>

            <div className="mpm-vault-row">
              <div className="mpm-balance-box">
                <div>
                  <span className="mpm-balance-label">Aura Bakiyen</span>
                  <div className="mpm-balance-num">
                    <span>{userAura.toLocaleString('tr-TR')}</span>
                    <small>AURA</small>
                  </div>
                </div>
                <button
                  type="button"
                  className="mpm-topup-btn"
                  onClick={() => navigate('/cuzdan')}
                >
                  <Zap size={14} />
                  <span>Aura Yükle</span>
                </button>
              </div>

              <div className="mpm-stats-box">
                <div className="mpm-stat-item">
                  <strong>{stats.total}</strong>
                  <span>Kozmetik</span>
                </div>
                <div className="mpm-stat-item">
                  <strong style={{ color: '#6ee7b7' }}>{stats.owned}</strong>
                  <span>Envanter</span>
                </div>
                <div className="mpm-stat-item">
                  <strong style={{ color: '#fda4af' }}>{stats.mythic}</strong>
                  <span>Gizemli</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Try-On Studio */}
          <aside className="mpm-studio" aria-label="Canlı deneme stüdyosu">
            <div className="mpm-studio-head">
              <span className="mpm-studio-title">
                <Eye size={14} /> Canlı Deneme Stüdyosu
              </span>
              {activeTryItems.length > 0 && (
                <button type="button" className="mpm-studio-reset" onClick={handleResetTryOn}>
                  <RotateCcw size={12} /> Sıfırla
                </button>
              )}
            </div>

            <div className={`mpm-studio-stage ${tryOn.profile_effects ? 'has-profile-effect' : ''}`}>
              {tryOn.profile_effects && (
                <img
                  key={tryOn.profile_effects.id}
                  src={tryOn.profile_effects.url}
                  alt=""
                  aria-hidden="true"
                  className="mpm-studio-peffect"
                />
              )}
              <div className="mpm-studio-scrim" aria-hidden="true" />

              {/* Concentric Exact-Fit Avatar + Decoration */}
              <div className="mpm-avatar-rig">
                <div className="mpm-avatar-core">
                  <img
                    src={avatarSrc}
                    alt={displayName}
                    width="78"
                    height="78"
                    fetchPriority="high"
                    decoding="async"
                    onError={handleImageError}
                  />
                </div>
                {(tryOn.decorations || tryOn.flags) && (
                  <img
                    key={(tryOn.decorations || tryOn.flags).id}
                    src={(tryOn.decorations || tryOn.flags).url}
                    alt=""
                    aria-hidden="true"
                    className="mpm-avatar-deco"
                  />
                )}
              </div>

              {/* Nameplate + Name Effect + Font Bar */}
              <div className={`mpm-studio-identity ${tryOn.nameplates ? 'has-plate' : ''}`}>
                {tryOn.nameplates && (
                  <>
                    <video
                      key={tryOn.nameplates.id}
                      src={tryOn.nameplates.url}
                      className="mpm-studio-plate-vid"
                      autoPlay
                      muted
                      loop
                      playsInline
                    />
                    <div className="mpm-studio-plate-scrim" aria-hidden="true" />
                  </>
                )}
                <span
                  className={`mpm-studio-name ${tryOn.name_effects ? 'name-effect-text' : ''} ${studioNameFont.className || ''}`}
                  style={studioNameFont.style}
                >
                  {displayName}
                </span>
                <span
                  className="mpm-studio-comment"
                  style={tryOn.name_fonts ? { fontFamily: tryOn.name_fonts.commentFontFamily || tryOn.name_fonts.fontFamily } : undefined}
                >
                  “Bu bölüm efsaneydi, 4K ile ayrı güzel!”
                </span>
              </div>
            </div>

            {activeTryItems.length > 0 ? (
              <div className="mpm-studio-pills">
                {activeTryItems.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    className="mpm-equipped-pill"
                    onClick={() => handleTryItem(it)}
                  >
                    <span>{it.label}</span>
                    <X size={11} />
                  </button>
                ))}
              </div>
            ) : (
              <p className="mpm-studio-empty-hint">
                Herhangi bir karttaki <strong>Dene</strong> butonuna basıp efektleri burada üst üste kombinleyebilirsin.
              </p>
            )}
          </aside>
        </section>

        {/* ── 2. STICKY FILTER COMMAND BAR ── */}
        <section className="mpm-toolbar" aria-label="Market filtreleri">
          <div className="mpm-toolbar-top">
            <div className="mpm-search">
              <Search size={15} aria-hidden="true" />
              <input
                id="market-search"
                name="market-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Efekt, çerçeve veya yazı tipi ara… (Gojo, Sakura, Samuray)"
                aria-label="Kozmetik ara"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="mpm-search-clear"
                  aria-label="Aramayı temizle"
                  onClick={() => setSearchQuery('')}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <select
              id="market-sort"
              name="market-sort"
              aria-label="Sıralama"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="mpm-select"
            >
              <option value="rarity">Nadirlik (Gizemli → Yaygın)</option>
              <option value="price_asc">Fiyat (Düşükten Yükseğe)</option>
              <option value="price_desc">Fiyat (Yüksekten Düşüğe)</option>
              <option value="owned">Sadece Sahip Olduklarım</option>
            </select>

            <button
              type="button"
              className="mpm-cat-pill"
              aria-pressed={litePreview}
              onClick={() => setLitePreview((v) => !v)}
              title="Hover animasyonlarını kapatıp ultra hafif önizleme açar"
            >
              <Zap size={13} />
              <span>{litePreview ? 'Hafif Mod: Açık' : 'Performans Modu'}</span>
            </button>
          </div>

          {/* Categories */}
          <div className="mpm-pill-row" role="group" aria-label="Kozmetik kategorileri">
            {MARKET_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className="mpm-cat-pill"
                aria-pressed={selectedCategory === cat.id}
                onClick={() => setSelectedCategory(cat.id)}
              >
                <span aria-hidden="true">{cat.icon}</span>
                <span>{cat.label}</span>
              </button>
            ))}
          </div>

          {/* Rarities */}
          <div className="mpm-pill-row" role="group" aria-label="Nadirlik filtreleri">
            {RARITY_FILTERS.map((r) => {
              const rs = RARITY_STYLES[r.id];
              const count =
                r.id === 'all'
                  ? itemsInCategory.length
                  : itemsInCategory.filter((i) => i.rarity === r.id).length;
              return (
                <button
                  key={r.id}
                  type="button"
                  className="mpm-rarity-pill"
                  aria-pressed={selectedRarity === r.id}
                  onClick={() => setSelectedRarity(r.id)}
                  style={
                    rs
                      ? { '--r-accent': rs.accent, '--r-bg': rs.bg, '--r-text': rs.text }
                      : undefined
                  }
                >
                  <span>{r.label}</span>
                  <span style={{ opacity: 0.65 }}>({count})</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── 3. VIRTUALIZED CHUNKED CATALOG ── */}
        <div className="mpm-results-bar">
          <span>{filteredItems.length} kozmetik listeleniyor</span>
          {(selectedCategory !== 'all' || selectedRarity !== 'all' || searchQuery || sortBy !== 'rarity') && (
            <button
              type="button"
              className="mpm-studio-reset"
              onClick={() => {
                setSelectedCategory('all');
                setSelectedRarity('all');
                setSearchQuery('');
                setSortBy('rarity');
              }}
            >
              <X size={12} /> Filtreleri Temizle
            </button>
          )}
        </div>

        {itemChunks.length > 0 ? (
          <>
            <div className="mpm-chunks">
              {itemChunks.map((chunk, chunkIdx) => {
                const layoutMode =
                  selectedCategory === 'profile_effects'
                    ? 'portrait'
                    : selectedCategory === 'nameplates'
                      ? 'wide'
                      : 'default';
                const gridClass =
                  layoutMode === 'portrait'
                    ? 'mpm-grid mpm-grid--portrait'
                    : layoutMode === 'wide'
                      ? 'mpm-grid mpm-grid--wide'
                      : 'mpm-grid';
                const estH =
                  layoutMode === 'portrait'
                    ? (isMobile ? 1500 : 980)
                    : layoutMode === 'wide'
                      ? (isMobile ? 1400 : 720)
                      : (isMobile ? 960 : 620);

                return (
                  <ViewportWindow
                    key={`mk-chunk-${chunkIdx}-${selectedCategory}-${selectedRarity}-${sortBy}-${chunk[0]?.id ?? chunkIdx}`}
                    estimatedHeight={estH}
                    eager={chunkIdx === 0}
                    recycle={true}
                  >
                    <div className={gridClass}>
                      {chunk.map((item) => (
                        <EffectCard
                          key={item.id}
                          item={item}
                          isOwned={isItemOwned(item)}
                          isTrying={tryOn[item.category]?.id === item.id}
                          onTry={handleTryItem}
                          onBuy={openPurchaseModal}
                          avatarSrc={avatarSrc}
                          displayName={displayName}
                          layoutMode={layoutMode}
                          lowPerf={litePreview}
                        />
                      ))}
                    </div>
                  </ViewportWindow>
                );
              })}
            </div>

            <div ref={loadMoreRef} style={{ height: 1 }} aria-hidden="true" />
            {visibleCount < filteredItems.length && (
              <div className="mpm-more-wrap">
                <button
                  type="button"
                  className="mpm-more-btn"
                  onClick={() => setVisibleCount((v) => Math.min(filteredItems.length, v + (isMobile ? 16 : 24)))}
                >
                  Daha Fazla Kozmetik ({filteredItems.length - visibleCount} kaldı)
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="mpm-empty">
            <Search size={36} style={{ color: '#6b6680' }} />
            <strong style={{ color: '#fff', fontSize: 15 }}>Eşleşen kozmetik bulunamadı</strong>
            <span style={{ color: '#9893ab', fontSize: 13 }}>Farklı bir kategori veya arama kelimesi deneyebilirsin.</span>
          </div>
        )}
      </div>

      {/* Purchase Modal */}
      <PurchaseModal
        item={purchaseItem}
        onClose={() => {
          setPurchaseItem(null);
          setPurchaseError('');
        }}
        onConfirm={handlePurchase}
        userAura={userAura}
        isPurchasing={isPurchasing}
        purchaseError={purchaseError}
        avatarSrc={avatarSrc}
        displayName={displayName}
        onGoWallet={() => {
          setPurchaseItem(null);
          setPurchaseError('');
          navigate('/cuzdan');
        }}
        isLoggedIn={Boolean(user)}
        onRequireAuth={() => {
          setPurchaseItem(null);
          setPurchaseError('');
          navigate('/auth?mode=login&next=%2Fmarket');
        }}
      />

      {/* Inline Toast */}
      {toast && (
        <div className={`mpm-toast ${toast.type === 'error' ? 'is-error' : ''}`} role="status" aria-live="polite">
          {toast.type === 'error' ? <AlertCircle size={16} /> : <Check size={16} />}
          <span>{toast.msg}</span>
        </div>
      )}
    </main>
  );
}
