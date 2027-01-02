import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Crown, Check, Star, Gift, Sparkles, Trophy, Ghost, Infinity as InfinityIcon,
  AlertTriangle, X, Flame, Tag, ChevronRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { EliteHero, CosmeticShowcase } from './elite-showcase';
import { useSEO } from '../hooks/useSEO';
import ViewportWindow from '../components/ViewportWindow.jsx';

// ─── PLAN DATA (GERÇEK FİYAT & AYRICALIKLAR) ─────────────────────────────────
const PLAN_DATA = [
  {
    id: 'pro',
    shortName: 'PRO',
    name: 'MahoraPeak PRO',
    basePrice: 75,
    oldPrice: 150,
    colorHex: '#06b6d4',
    bgGlow: 'rgba(6, 182, 212, 0.20)',
    icon: Trophy,
    aura: '25.000',
    duration: 'Aylık',
    isSubscription: true,
    bgImage: '/plans/pro-bg.webp',
    features: [
      '5 İsim Plakası & 10 Avatar Efekti',
      'PRO Rozeti & Özel Profil Çerçevesi',
      'Tamamen Reklamsız Okuma Deneyimi',
      'Bölümleri Çevrimdışı İndirme',
      'Sohbet ve Yorumlarda Özel Renk',
      'Aylık 25.000 Aura Puanı Kazanımı',
    ],
  },
  {
    id: 'shadow',
    shortName: 'GÖLGE',
    name: 'Hükümdar Gölgesi',
    basePrice: 349,
    oldPrice: 699,
    colorHex: '#a855f7',
    bgGlow: 'rgba(168, 85, 247, 0.22)',
    icon: Ghost,
    aura: '50.000',
    duration: 'Aylık',
    isSubscription: true,
    bgImage: '/plans/shadow-bg.webp',
    features: [
      '15 İsim Plakası & 30 Avatar Efekti',
      '10 İsim Efekti & Dinamik Çerçeveler',
      'Samuray Fırçası Özel Yazı Tipi (Yorum & Profil)',
      'GÖLGE Rozeti & Gelişmiş Profil',
      'Yeni Bölümlere Erken Erişim (+24 Saat)',
      'Özel Yorum Stilleri & Sınırsız İndirme',
      'Discord Özel "Gölge" Rolü',
      'Aylık 50.000 Aura Puanı Kazanımı',
    ],
  },
  {
    id: 'ruler',
    shortName: 'HÜKÜMDAR',
    name: 'Hükümdar',
    basePrice: 500,
    oldPrice: 1000,
    colorHex: '#e8c56b',
    bgGlow: 'rgba(232, 197, 107, 0.24)',
    icon: Crown,
    aura: '250.000',
    duration: 'Ömür Boyu',
    is_popular: true,
    isSubscription: false,
    bgImage: '/plans/ruler-bg.webp',
    features: [
      '30 İsim Plakası & 100 Avatar Efekti',
      '25 İsim Efekti & Animasyonlu Çerçeveler',
      '3 Efsanevi & Gizemli Özel Yazı Tipi',
      'HÜKÜMDAR Rozeti & Hareketli Avatar',
      'Yeni Bölümlere En Erken Erişim (+48 Saat)',
      'Yorumlarda Sürekli Parlama Efekti',
      '7/24 Öncelikli VIP Destek',
      'Tüm Gelecek Güncellemeler Bedava',
      'Aylık 250.000 Aura Puanı Kazanımı',
    ],
  },
  {
    id: 'aethe',
    shortName: 'AETHE',
    name: 'Aethe',
    basePrice: 1199,
    oldPrice: 1500,
    colorHex: '#e11d48',
    bgGlow: 'rgba(225, 29, 72, 0.24)',
    icon: InfinityIcon,
    aura: '1.000.000',
    duration: 'Ömür Boyu',
    is_limited: true,
    isSubscription: false,
    bgImage: '/plans/aethe-bg.webp',
    features: [
      'Hükümdar Paketindeki TÜM Ayrıcalıklar',
      'Özel Aethe Rozeti & Kozmik İmzalar',
      'Kozmik Aethe + 12 Özel Yazı Tipinin Tümü Açık',
      'Aethe Kutsal Alanı & VIP Sohbet Odası',
      'Efsanevi AETHE Mührü & Kan Kırmızı Aura',
      'TÜM Efektlere Sınırsız Erişim (387+)',
      'Sadece İlk 20 Kişiye Özel Kadim Statü',
      'Aylık 1.000.000 Aura Puanı Kazanımı',
    ],
  },
];

const COMPARISON_ROWS = [
  { label: 'Reklamsız Okuma', pro: true, shadow: true, ruler: true, aethe: true },
  { label: 'Aura Puanı Kazanımı', pro: '25.000 / Ay', shadow: '50.000 / Ay', ruler: '250.000 / Ay', aethe: '1.000.000 / Ay' },
  { label: 'Özel Yazı Tipleri (12 Font)', pro: false, shadow: 'Samuray Fırçası', ruler: '3 Efsanevi Font', aethe: 'Tümü Açık (12)' },
  { label: 'Çevrimdışı İndirme', pro: 'Günlük 10', shadow: 'Sınırsız', ruler: 'Sınırsız', aethe: 'Sınırsız' },
  { label: 'Özel Profil Çerçevesi', pro: true, shadow: 'Dinamik', ruler: 'Animasyonlu', aethe: 'Kan Kırmızı Aura' },
  { label: 'Sohbet ve Yorum Rengi', pro: 'Mavi Ton', shadow: 'Mor Ton', ruler: 'Altın Parlaması', aethe: 'Kan Kırmızısı' },
  { label: 'Yeni Bölümlere Erken Erişim', pro: false, shadow: '+24 Saat', ruler: '+48 Saat', aethe: '+48 Saat' },
  { label: 'Discord Özel Rolü', pro: false, shadow: 'Gölge Rolü', ruler: 'Hükümdar Rolü', aethe: 'Kadim Aethe' },
  { label: 'İsim Plakası', pro: '5 Adet', shadow: '15 Adet', ruler: '30 Adet', aethe: 'Tümü Açık' },
  { label: 'Avatar Efekti', pro: '10 Adet', shadow: '30 Adet', ruler: '100 Adet', aethe: 'Tümü Açık (387+)' },
  { label: 'VIP Öncelikli Destek', pro: false, shadow: false, ruler: '7/24 Öncelikli', aethe: '7/24 Direkt Hat' },
  { label: 'Kozmik Mühür ve Rozetler', pro: false, shadow: false, ruler: false, aethe: true },
];

const calcDiscount = (oldPrice, newPrice) => Math.round(((oldPrice - newPrice) / oldPrice) * 100);

export default function EliteUpgrade() {
  const { user, redeemPromoCode } = useAuth();
  const navigate = useNavigate();

  const [selectedPlan, setSelectedPlan] = useState(null);
  const [isGift, setIsGift] = useState(false);

  // Hediye / Promo Kodu
  const [promoCode, setPromoCode] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoMsg, setPromoMsg] = useState(null);

  // Modal İndirim Kuponu
  const [discountCode, setDiscountCode] = useState('');
  const [discountLoading, setDiscountLoading] = useState(false);
  const [discountData, setDiscountData] = useState(null);
  const [discountMsg, setDiscountMsg] = useState(null);

  useSEO({
    title: 'MahoraPeak Elite — Üyelik Paketleri & Kozmetik Koleksiyonu',
    description: 'MahoraPeak Elite üyelik paketleri: PRO, Hükümdar Gölgesi, Hükümdar ve Aethe. +387 efekt, 12 özel yazı tipi ve ömür boyu ayrıcalıklar.',
    url: 'https://mahorapeak.com.tr/elite-upgrade',
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!selectedPlan) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [selectedPlan]);

  const closeModal = () => {
    setSelectedPlan(null);
    setDiscountCode('');
    setDiscountData(null);
    setDiscountMsg(null);
    setIsGift(false);
  };

  const handleSelectPlan = (plan) => {
    if (!user) {
      window.dispatchEvent(new CustomEvent('open-auth', { detail: 'login' }));
      return;
    }
    setSelectedPlan(plan);
  };

  const handlePurchase = () => {
    if (!selectedPlan) return;
    window.open('https://discord.gg/mahorapeak', '_blank', 'noopener,noreferrer');
    closeModal();
  };

  const handleUsePromo = async () => {
    if (!user) {
      window.dispatchEvent(new CustomEvent('open-auth', { detail: 'login' }));
      return;
    }
    if (!promoCode.trim()) return;
    setPromoLoading(true);
    setPromoMsg(null);
    try {
      await redeemPromoCode(promoCode, 'elite');
      setPromoMsg({ type: 'success', text: 'Kod başarıyla kullanıldı! Paketiniz hesabınıza tanımlandı.' });
      setPromoCode('');
      setTimeout(() => navigate('/profile'), 1800);
    } catch (err) {
      setPromoMsg({ type: 'error', text: err.message || 'Kod kullanılamadı.' });
    } finally {
      setPromoLoading(false);
    }
  };

  const handleApplyDiscount = async () => {
    if (!discountCode.trim() || !selectedPlan) return;
    setDiscountLoading(true);
    setDiscountMsg(null);
    try {
      const { data: dc, error } = await supabase.rpc('mahora_preview_discount', { p_code: discountCode.trim() });
      if (error || !dc) throw new Error('Geçersiz veya bulunamayan indirim kodu.');
      if (dc.expires_at && new Date(dc.expires_at) < new Date()) throw new Error('Bu kodun süresi dolmuş.');
      if (dc.applies_to !== 'all' && dc.applies_to !== 'elite') throw new Error('Bu kod Elite paketleri için geçerli değil.');
      if (dc.min_amount > 0 && selectedPlan.basePrice < dc.min_amount) {
        throw new Error(`Bu kod minimum ${dc.min_amount} TL siparişlerde geçerlidir.`);
      }
      setDiscountData(dc);
      setDiscountMsg({ type: 'success', text: 'İndirim kodu başarıyla uygulandı!' });
    } catch (err) {
      setDiscountData(null);
      setDiscountMsg({ type: 'error', text: err.message });
    } finally {
      setDiscountLoading(false);
    }
  };

  const computedTotal = selectedPlan
    ? discountData
      ? discountData.discount_type === 'percent'
        ? Math.max(0, Math.round(selectedPlan.basePrice * (1 - discountData.discount_value / 100)))
        : Math.max(0, selectedPlan.basePrice - discountData.discount_value)
      : selectedPlan.basePrice
    : 0;

  const renderCell = (val, color) => {
    if (typeof val === 'boolean') {
      return val ? (
        <Check size={18} style={{ margin: '0 auto', color }} />
      ) : (
        <X size={16} style={{ margin: '0 auto', color: 'rgba(255,255,255,0.18)' }} />
      );
    }
    return <span style={{ color, fontWeight: 700 }}>{val}</span>;
  };

  return (
    <main className="mpe-page" id="elite-top">
      {/* 1. SOVEREIGN MEDALLION HERO */}
      <EliteHero plans={PLAN_DATA} />

      {/* 2. LIVE 5-TAB COSMETIC ATELIER (INCL. 12 SPECIAL FONTS) — Görünür olunca mount olur, yukarı çıkınca video/efekt VRAM temizlenir */}
      <ViewportWindow id="kozmetik-vitrin" estimatedHeight={820}>
        <CosmeticShowcase />
      </ViewportWindow>

      {/* 3. SCULPTED SOVEREIGN PRICING CARDS */}
      <ViewportWindow id="plans-section" estimatedHeight={760}>
        <section className="mpe-section" aria-label="Üyelik paketleri">
          <div className="mpe-shell">
            <div className="mpe-sec-head">
              <span className="mpe-sec-kicker"><Crown size={14} /> Üyelik Kademeleri</span>
              <h2 className="mpe-sec-title">
                Sana Uygun <span className="mpe-gold-text">Statüyü Seç</span>
              </h2>
              <p className="mpe-sec-sub">
                Aylık esnek planlar veya tek seferde ömür boyu geçerli hükümdar statüleri.
              </p>
            </div>

            <div className="mpe-plans-grid">
              {PLAN_DATA.map((plan) => {
                const discount = plan.oldPrice ? calcDiscount(plan.oldPrice, plan.basePrice) : null;
                const PlanIcon = plan.icon;
                const emblemSrc = plan.id === 'aethe' ? '/plans/aethe-emblem.webp' : `/plans/${plan.id}.webp`;

                return (
                  <article
                    key={plan.id}
                    className={`mpe-plan-card ${plan.is_popular ? 'mpe-plan-card--featured' : ''} ${plan.is_limited ? 'mpe-plan-card--limited' : ''} ${plan.id === 'shadow' ? 'mpe-plan-card--shadow' : ''}`}
                    style={{ '--plan-accent': plan.colorHex, '--plan-glow': plan.bgGlow }}
                  >
                    <div className="mpe-plan-banner">
                      <img src={plan.bgImage} alt="" className="mpe-plan-bg" loading="lazy" decoding="async" />
                      <div className="mpe-plan-banner-fade" aria-hidden="true" />
                      <div className="mpe-plan-badges">
                        {plan.is_popular ? (
                          <span className="mpe-plan-tag"><Star size={11} fill="currentColor" /> En Popüler</span>
                        ) : plan.is_limited ? (
                          <span className="mpe-plan-tag"><AlertTriangle size={11} /> Son 20 Kişi</span>
                        ) : (
                          <span className="mpe-plan-tag">{plan.duration}</span>
                        )}
                        <span className="mpe-plan-aura">{plan.aura} Aura/Ay</span>
                      </div>
                    </div>

                    <div className="mpe-plan-body">
                      <div className="mpe-plan-emblem-row">
                        <div className="mpe-plan-emblem">
                          <img src={emblemSrc} alt="" loading="lazy" decoding="async" />
                        </div>
                        <h3 className="mpe-plan-name">{plan.name}</h3>
                      </div>

                      <div className="mpe-price-block">
                        {plan.oldPrice && (
                          <div className="mpe-price-old-row">
                            <span className="mpe-price-old">{plan.oldPrice} TL</span>
                            <span className="mpe-discount-pill">%{discount} İNDİRİM</span>
                          </div>
                        )}
                        <div className="mpe-price-main">
                          <strong>{plan.basePrice.toLocaleString('tr-TR')}</strong>
                          <span>TL</span>
                        </div>
                        <span className="mpe-price-dur">{plan.duration}</span>
                      </div>

                      <ul className="mpe-features">
                        {plan.features.map((feat) => (
                          <li key={feat}>
                            <Check size={15} strokeWidth={2.8} />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>

                      <button type="button" className="mpe-plan-cta" onClick={() => handleSelectPlan(plan)}>
                        <PlanIcon size={15} />
                        <span>{plan.id === 'aethe' ? 'Discord’dan Al' : 'Paketi Seç'}</span>
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </ViewportWindow>

      {/* 4. FEATURE COMPARISON MATRIX */}
      <ViewportWindow estimatedHeight={680}>
        <section className="mpe-section" aria-label="Paket karşılaştırması">
          <div className="mpe-shell">
            <div className="mpe-sec-head">
              <span className="mpe-sec-kicker"><Sparkles size={14} /> Detaylı Karşılaştırma</span>
              <h2 className="mpe-sec-title">Özellik Karşılaştırması</h2>
              <p className="mpe-sec-sub">Tüm paketlerin sunduğu ayrıcalıkları yan yana incele.</p>
            </div>

            <div className="mpe-table-wrap">
              <table className="mpe-table">
                <thead>
                  <tr>
                    <th>Özellik</th>
                    <th style={{ color: '#22d3ee' }}>PRO</th>
                    <th style={{ color: '#c084fc' }}>Gölge</th>
                    <th className="mpe-col-ruler" style={{ color: '#e8c56b' }}>Hükümdar</th>
                    <th className="mpe-col-aethe" style={{ color: '#fb7185' }}>Aethe</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      <td>{renderCell(row.pro, '#67e8f9')}</td>
                      <td>{renderCell(row.shadow, '#d8b4fe')}</td>
                      <td className="mpe-col-ruler">{renderCell(row.ruler, '#f7e2a4')}</td>
                      <td className="mpe-col-aethe">{renderCell(row.aethe, '#fda4af')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </ViewportWindow>

      {/* 5. GIFT / PROMO CODE VAULT */}
      <ViewportWindow estimatedHeight={260}>
        <section className="mpe-section" aria-label="Hediye kodu kullanımı">
          <div className="mpe-shell">
            <div className="mpe-promo-vault">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                <Gift size={22} style={{ color: 'var(--mpe-gold)' }} />
                <h3 style={{ fontFamily: 'var(--mpe-serif)', fontSize: 22, margin: 0 }}>Hediye Kodu Kullan</h3>
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--mpe-muted)', margin: 0 }}>
                Elinde bir MahoraPeak Elite hediye kodu mu var? Aşağıya girerek üyeliğini anında aktif et.
              </p>
              <div className="mpe-promo-row">
                <input
                  id="elite-promo-code"
                  name="promoCode"
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="Örn: MP-XXXX-XXXX"
                  className="mpe-promo-input"
                  aria-label="Elite hediye kodu"
                />
                <button
                  type="button"
                  className="mpe-btn-gold"
                  onClick={handleUsePromo}
                  disabled={promoLoading}
                >
                  {promoLoading ? 'Doğrulanıyor…' : 'Kodu Kullan'}
                </button>
              </div>
              {promoMsg && (
                <div className={`mpe-msg ${promoMsg.type === 'success' ? 'mpe-msg--ok' : 'mpe-msg--err'}`} role="status">
                  {promoMsg.type === 'success' ? <Check size={15} /> : <AlertTriangle size={15} />}
                  <span>{promoMsg.text}</span>
                </div>
              )}
            </div>
          </div>
        </section>
      </ViewportWindow>

      {/* 6. PORTALED CHECKOUT & DISCOUNT MODAL */}
      {selectedPlan && createPortal(
        <div className="mpe-modal-backdrop" onClick={closeModal}>
          <div className="mpe-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={selectedPlan.name}>
            <button type="button" className="mpe-modal-close" onClick={closeModal} aria-label="Kapat">
              <X size={18} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20, paddingRight: 36 }}>
              <div className="mpe-plan-emblem" style={{ '--plan-accent': selectedPlan.colorHex, width: 52, height: 52 }}>
                <img
                  src={selectedPlan.id === 'aethe' ? '/plans/aethe-emblem.webp' : `/plans/${selectedPlan.id}.webp`}
                  alt=""
                />
              </div>
              <div>
                <h3 style={{ fontFamily: 'var(--mpe-serif)', fontSize: 20, margin: 0 }}>{selectedPlan.name}</h3>
                <p style={{ fontSize: 12, color: 'var(--mpe-muted)', margin: '3px 0 0' }}>
                  {selectedPlan.isSubscription ? 'Aylık abonelik • İstediğin zaman iptal' : 'Tek seferlik ödeme • Ömür boyu geçerli'}
                </p>
              </div>
            </div>

            {/* Discount Code */}
            <div style={{ padding: 14, borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--mpe-border)', marginBottom: 18 }}>
              <label htmlFor="elite-discount-code" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 700, color: 'var(--mpe-muted)', marginBottom: 8 }}>
                <Tag size={12} /> İndirim Kodun Var mı?
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <input
                  id="elite-discount-code"
                  type="text"
                  value={discountCode}
                  onChange={(e) => setDiscountCode(e.target.value)}
                  placeholder="Örn: SEPETTE150"
                  className="mpe-promo-input"
                  style={{ height: 44, fontSize: 13, flex: '1 1 165px', minWidth: 0 }}
                />
                <button
                  type="button"
                  className="mpe-btn-outline"
                  style={{ padding: '0 16px', minHeight: 44 }}
                  disabled={discountLoading}
                  onClick={handleApplyDiscount}
                >
                  {discountLoading ? '…' : 'Uygula'}
                </button>
              </div>
              {discountMsg && (
                <div className={`mpe-msg ${discountMsg.type === 'success' ? 'mpe-msg--ok' : 'mpe-msg--err'}`}>
                  {discountMsg.type === 'success' ? <Check size={14} /> : <AlertTriangle size={14} />}
                  <span>{discountMsg.text}</span>
                </div>
              )}
            </div>

            {/* Total */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 4px', borderTop: '1px solid var(--mpe-border)', borderBottom: '1px solid var(--mpe-border)', marginBottom: 16 }}>
              <span style={{ fontSize: 13.5, color: 'var(--mpe-body)', fontWeight: 700 }}>Toplam Tutar</span>
              <div style={{ textAlign: 'right' }}>
                {discountData && (
                  <span style={{ fontSize: 13, color: 'var(--mpe-muted)', textDecoration: 'line-through', marginRight: 8 }}>
                    {selectedPlan.basePrice} TL
                  </span>
                )}
                <strong style={{ fontFamily: 'var(--mpe-num)', fontSize: 26, color: discountData ? '#6ee7b7' : '#ffffff' }}>
                  {computedTotal.toLocaleString('tr-TR')} TL
                </strong>
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', marginBottom: 20, fontSize: 13, minHeight: 44 }}>
              <input
                type="checkbox"
                checked={isGift}
                onChange={(e) => setIsGift(e.target.checked)}
                style={{ accentColor: selectedPlan.colorHex, width: 18, height: 18, flexShrink: 0 }}
              />
              <span>Hediye Et (Başkası için aktif edilebilir kod al)</span>
            </label>

            <button type="button" className="mpe-btn-gold" style={{ width: '100%' }} onClick={handlePurchase}>
              <Sparkles size={16} />
              <span>Discord Üzerinden İletişime Geç</span>
            </button>
          </div>
        </div>,
        document.body
      )}
    </main>
  );
}
