import React, { useEffect, useState } from 'react';
import { BookOpen, Star, Users, Sparkles, CircleUserRound, Image, Type, Layers, Orbit, CaseSensitive } from 'lucide-react';
import AnimeAvatar from '../components/AnimeAvatar';
import effects from '../data/effects.json';
import marketThumbs from '../data/marketThumbs.json';
import { getNameFontStyle } from '../data/nameFonts.js';

export default function ProfileHero({ user, canvasRef, avatarEffect, own, onCustomize, onSettings, stats, lowPerformance, following, onFollow, onMessage }) {
  const mix = user.active_mix || {};
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const quiet = reduced || lowPerformance;
  const [portrait, setPortrait] = useState(false);
  const plate = mix.nameplate && mix.nameplate !== 'none' ? '/nameplates/' + mix.nameplate.replace('nameplate_', '') : null;
  const [plateDimensions, setPlateDimensions] = useState(null);
  const ratio = plateDimensions?.src === plate ? plateDimensions.ratio : 3;
  const cosmetics = [
    { label: 'Avatar çerçevesi', id: mix.avatar, icon: CircleUserRound, category: 'Avatar Çerçeveleri' },
    { label: 'Profil efekti', id: mix.profile_effect, icon: Image, category: 'Auralar' },
    { label: 'İsim efekti', id: mix.nametag, icon: Type, category: 'İsim Efektleri' },
    { label: 'Yazı tipi', id: mix.name_font, icon: CaseSensitive, category: 'Yazı Tipleri' },
    { label: 'İsim plakası', id: mix.nameplate, icon: Layers, category: 'Plaketler' },
    { label: 'Aura', id: mix.aura, icon: Orbit, category: 'Tümü' }
  ];
  const [deferredEffectReady, setDeferredEffectReady] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setDeferredEffectReady(true), 1200);
    return () => window.clearTimeout(t);
  }, []);
  const effectUrl = effects.find(e => e.id === mix.profile_effect)?.url;
  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth <= 768;
  // Mobilde / düşük performans modunda 4-16 MB animasyonlu efekti yerine 20-55 KB optimize edilmiş WebP önizlemesini sun
  const resolvedEffectUrl = (quiet || isMobileViewport) && marketThumbs[mix.profile_effect]
    ? marketThumbs[mix.profile_effect]
    : effectUrl;
  const nameUrl = effects.find(e => e.id === mix.nametag)?.url;
  const nameFont = getNameFontStyle(mix, nameUrl ? {
    backgroundImage: `url("${nameUrl}")`,
    filter: `hue-rotate(${Number(mix.nametagHue) || 0}deg)`
  } : {});
  const resolvedAvatarEffect =
    avatarEffect && isMobileViewport && marketThumbs[avatarEffect.id]
      ? { ...avatarEffect, url: marketThumbs[avatarEffect.id] }
      : avatarEffect;
  const banner = user.appearance_settings?.custom_banner_url;
  return (
    <section className="profile-vitrine" aria-label="Profil vitrini">
      <div className="profile-vitrine-art" style={banner ? { backgroundImage: `url("${banner}")` } : undefined} />
      {deferredEffectReady && resolvedEffectUrl && <img key={resolvedEffectUrl} className={`profile-vitrine-effect ${portrait ? 'portrait' : ''}`} src={resolvedEffectUrl} alt="" loading="lazy" decoding="async"
        onLoad={e => setPortrait(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth)}
        style={{ filter: `hue-rotate(${Number(mix.hue) || 0}deg)` }} />}
      <canvas ref={canvasRef} className="profile-vitrine-canvas" aria-hidden="true" />
      <div className="profile-vitrine-shade" />
      <div className="profile-vitrine-content">
        <div className="profile-vitrine-avatar">
          <AnimeAvatar src={user.avatar_url} effect={quiet ? null : resolvedAvatarEffect} size="w-28 h-28 sm:w-36 sm:h-36" className="rounded-full" eager />
        </div>
        <div className="profile-vitrine-identity">
          <div className="profile-vitrine-kicker"><Sparkles size={14} /> MahoraPeak profili</div>
          <div className={`profile-vitrine-nameplate ${plate ? 'has-plate' : ''} ${nameUrl ? 'has-name-effect' : ''}`}
            style={plate ? { width: `min(100%, ${Math.max(64, Math.min(90, user.username.length * 3)) * ratio}px)`, aspectRatio: ratio, '--plate-font': `${Math.min(18, 145 / Math.max(1, user.username.length))}cqw` } : undefined}>
            {plate && <video key={plate} className="profile-vitrine-plate" src={plate} autoPlay={!quiet} muted loop={!quiet} playsInline preload="metadata" aria-hidden="true"
              onLoadedMetadata={e => {
                const { videoWidth, videoHeight } = e.currentTarget;
                if (videoWidth && videoHeight) setPlateDimensions({ src: plate, ratio: videoWidth / videoHeight });
              }}
              style={{ filter: `hue-rotate(${Number(mix.nameplateHue) || 0}deg)` }} />}
            <h1 className={`${nameUrl ? 'name-effect-text' : ''} ${nameFont.className}`.trim()} style={Object.keys(nameFont.style).length ? nameFont.style : undefined}>{user.username}</h1>
          </div>
          <p>{user.bio || 'Henüz bir biyografi eklenmemiş.'}</p>
          <div className="profile-vitrine-tags"><span>{user.fullLabel || user.rank || 'Üye'}</span>{user.is_elite && <span>Elite</span>}</div>
        </div>
      </div>
      <div className="profile-vitrine-stats">
        {[{ label: 'Okunan', value: stats[0], icon: BookOpen }, { label: 'Favori', value: stats[1], icon: Star }, { label: 'Takipçi', value: stats[2], icon: Users }].map(({ label, value, icon: Icon }) =>
          <div key={label}><Icon size={16} /><strong>{value}</strong><span>{label}</span></div>
        )}
      </div>
      <div className="profile-cosmetic-strip">
        <div className="profile-cosmetic-heading"><Sparkles size={16} /> Kozmetik vitrini</div>
        <div className="profile-cosmetic-items">
          {cosmetics.map(({ label, id, icon: Icon, category }) => {
            const equipped = Boolean(id && id !== 'none');
            const content = <><Icon size={17} /><span>{label}<small>{equipped ? 'Kuşanıldı' : 'Boş'}</small></span></>;
            return own
              ? <button key={label} className={equipped ? 'equipped' : ''} onClick={() => onCustomize(category)}>{content}</button>
              : <div key={label} className={equipped ? 'equipped' : ''}>{content}</div>;
          })}
        </div>
      </div>
    </section>
  );
}
