import { useState } from 'react';
import {
  ArrowRight, Crown, Sparkles, Gem, Layers, Image, Type, Frame, Flame, ShieldCheck
} from 'lucide-react';
import AnimeAvatar from '../components/AnimeAvatar';
import effects from '../data/effects.json';
import nameplates from '../data/nameplates.json';
import { NAME_FONTS, getNameFontStyle } from '../data/nameFonts.js';
import './elite-showcase.css';

const ATELIER_CATEGORIES = [
  { id: 'decorations', title: 'Avatar Dekorları', icon: Frame },
  { id: 'plates', title: 'İsim Plakaları', icon: Layers },
  { id: 'name_effects', title: 'İsim Efektleri', icon: Sparkles },
  { id: 'name_fonts', title: 'Özel Yazı Tipleri', icon: Type },
  { id: 'profile_effects', title: 'Görsel Efektler', icon: Image },
];

export function EliteHero({ plans }) {
  const [index, setIndex] = useState(2); // Varsayılan: HÜKÜMDAR
  const plan = plans[index] || plans[0];
  const emblemSrc =
    plan.id === 'aethe'
      ? '/plans/aethe-emblem.webp'
      : `/plans/${plan.id}.webp`;

  return (
    <section
      className="mpe-hero"
      aria-label="MahoraPeak Elite koleksiyonu"
      style={{ '--tier-accent': plan.colorHex, '--tier-glow': plan.bgGlow }}
    >
      <div className="mpe-shell">
        <div className="mpe-hero-grid">
          <div>
            <div className="mpe-crest-pill">
              <Crown size={14} />
              <span>MahoraPeak Sovereign • Elite Koleksiyonu</span>
            </div>

            <h1 className="mpe-hero-title">
              Ayrıcalığın <span className="mpe-gold-text">Zirvesi.</span>
            </h1>

            <p className="mpe-hero-desc">
              Okuma deneyimini reklamsız, ultra akıcı ve tamamen sana özel hâle getir. +387 hareketli efekt, 12 özel Türkçe yazı tipi ve ömür boyu statülerle profilini efsaneleştir.
            </p>

            <div className="mpe-hero-chips">
              <span className="mpe-chip"><Sparkles size={14} /> +387 Kozmetik &amp; Efekt</span>
              <span className="mpe-chip"><Type size={14} /> 12 Özel Yazı Tipi</span>
              <span className="mpe-chip"><ShieldCheck size={14} /> Ömür Boyu Paketler</span>
            </div>

            <div className="mpe-hero-actions">
              <button
                type="button"
                className="mpe-btn-gold"
                onClick={() => document.getElementById('plans-section')?.scrollIntoView({ behavior: 'smooth' })}
              >
                <span>Paketleri İncele</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="mpe-btn-outline"
                onClick={() => document.getElementById('kozmetik-vitrin')?.scrollIntoView({ behavior: 'smooth' })}
              >
                <Gem size={16} />
                <span>Kozmetik Vitrini</span>
              </button>
            </div>
          </div>

          {/* Interactive Royal Medallion Pedestal */}
          <div className="mpe-pedestal">
            <div className="mpe-pedestal-stage">
              <div className="mpe-orbit-ring" aria-hidden="true" />
              <div className="mpe-orbit-ring mpe-orbit-ring--inner" aria-hidden="true" />
              <img
                key={plan.id}
                src={emblemSrc}
                alt={`${plan.name} amblemi`}
                width="168"
                height="168"
                fetchPriority="high"
                className="mpe-emblem-img"
                decoding="async"
              />
            </div>

            <h2 className="mpe-pedestal-tier">{plan.name}</h2>
            <div className="mpe-pedestal-meta">
              <span><strong>{plan.basePrice.toLocaleString('tr-TR')} TL</strong> · {plan.duration}</span>
              <span>•</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Flame size={13} style={{ color: plan.colorHex }} /> {plan.aura} Aura/Ay
              </span>
            </div>

            <div className="mpe-tier-switcher" role="group" aria-label="Paket amblemi seç">
              {plans.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  className="mpe-tier-pill"
                  aria-pressed={index === i}
                  onClick={() => setIndex(i)}
                  style={{ '--pill-bg': p.bgGlow, '--pill-border': p.colorHex }}
                >
                  {p.shortName || p.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function CosmeticShowcase() {
  const [category, setCategory] = useState('decorations');
  const [selected, setSelected] = useState(0);

  const items =
    category === 'plates'
      ? nameplates.slice(0, 6).map((file, i) => ({ id: file, label: `İsim Plakası ${i + 1}`, url: `/nameplates/${file}` }))
      : category === 'name_fonts'
        ? [...NAME_FONTS].reverse().slice(0, 6).map((f) => ({ id: f.id, label: f.label, fontKey: f.id, desc: f.previewNote }))
        : effects.filter((e) => e.category === category && e.url).slice(0, 6);

  const item = items[selected] || items[0];
  const avatar = '/elite-preview-avatar.webp';

  return (
    <section className="mpe-section" aria-label="Canlı kozmetik vitrini">
      <div className="mpe-shell">
        <div className="mpe-sec-head">
          <span className="mpe-sec-kicker"><Gem size={14} /> Canlı Koleksiyon Atölyesi</span>
          <h2 className="mpe-sec-title">Kozmetikleri Canlı Önizle</h2>
          <p className="mpe-sec-sub">
            Avatar dekorları, animasyonlu isim plakaları, isim efektleri ve 12 özel Türkçe yazı tipini satın almadan önce anında dene.
          </p>
        </div>

        <div className="mpe-atelier-tabs" role="tablist" aria-label="Kozmetik kategorileri">
          {ATELIER_CATEGORIES.map(({ id, title, icon: Icon }) => (
            <button
              type="button"
              key={id}
              role="tab"
              className="mpe-atelier-tab"
              aria-selected={category === id}
              onClick={() => {
                setCategory(id);
                setSelected(0);
              }}
            >
              <Icon size={15} />
              <span>{title}</span>
            </button>
          ))}
        </div>

        {item && (
          <div className="mpe-atelier-stage">
            <div className="mpe-preview-box">
              {category === 'decorations' ? (
                <div className="mpe-preview-avatar">
                  <img src={avatar} alt="Önizleme avatarı" decoding="async" />
                  <AnimeAvatar effect={item} size="w-36 h-36" className="mpe-avatar-overlay" forcePlay eager />
                </div>
              ) : category === 'plates' ? (
                <div className="mpe-plate-box">
                  <video key={item.url} src={item.url} autoPlay muted loop playsInline preload="metadata" />
                  <img className="mpe-plate-av" src={avatar} alt="" width="34" height="34" decoding="async" />
                  <strong>Mahora Okuru</strong>
                </div>
              ) : category === 'name_effects' ? (
                <strong
                  className="mpe-name-effect-sample"
                  style={{ backgroundImage: `url("${item.url}")` }}
                >
                  Mahora Okuru
                </strong>
              ) : category === 'name_fonts' ? (
                <div className="mpe-font-sample-wrap">
                  <strong
                    className={`mpe-font-sample-name ${getNameFontStyle({ name_font: item.fontKey }).className || ''}`}
                    style={getNameFontStyle({ name_font: item.fontKey }).style}
                  >
                    Mahora Okuru • Şampiyon
                  </strong>
                  <span className="mpe-font-sample-sub">
                    Yorumlarda, canlı sohbette ve profil başlığında aktif olur
                  </span>
                </div>
              ) : (
                <div className="mpe-effect-frame">
                  <img key={item.url} className="mpe-effect-img" src={item.url} alt={item.label} decoding="async" />
                  <div className="mpe-effect-mock" aria-hidden="true">
                    <img src={avatar} alt="" width="38" height="38" />
                    <span>Mahora Okuru</span>
                  </div>
                </div>
              )}
            </div>

            <div className="mpe-atelier-picker">
              <div>
                <span className="mpe-sec-kicker" style={{ marginBottom: 4 }}>Seçili Önizleme</span>
                <h3>{item.label}</h3>
                <p>{item.desc || 'Aşağıdaki örneklerden birine tıklayarak canlı önizlemeyi değiştir.'}</p>
              </div>

              <div className="mpe-option-grid">
                {items.map((entry, i) => (
                  <button
                    key={entry.id}
                    type="button"
                    className="mpe-option-btn"
                    aria-pressed={i === selected}
                    onClick={() => setSelected(i)}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
