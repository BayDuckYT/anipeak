import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowRight, BookOpen, CalendarDays, ChevronDown, Compass, Layers3, Search, Sparkles, Users, WandSparkles } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';
import './welcome-page.css';

const PICKS = [
  { title: 'One Piece', slug: 'one-piece', art: '/welcome/one-piece-1600.webp', tags: ['Aksiyon', 'Macera'], description: 'Luffy ve ekibiyle denizlerin ötesindeki büyük maceraya katıl.' },
  { title: 'Jujutsu Kaisen', slug: 'jujutsu-kaisen', art: '/welcome/jujutsu-kaisen-1600.webp', tags: ['Aksiyon', 'Gizem'], description: 'Lanetlerin ve büyücülerin dünyasında karanlık bir hikâye keşfet.' },
  { title: 'Solo Leveling', slug: 'solo-leveling', art: '/welcome/solo-leveling-banner.webp', tags: ['Aksiyon', 'Fantastik'], description: 'Güçsüz bir avcının sıra dışı yükselişine tanık ol.' },
  { title: 'Coffee thief', slug: 'coffee-thief', art: '/welcome/coffee-thief-banner.webp', tags: ['Fantastik', 'Gizem'], description: 'Farklı dünyalara açılan yeni bir okuma seçkisi.' },
];

const MOODS = ['Tümü', 'Aksiyon', 'Fantastik', 'Macera', 'Gizem'];
const FEATURES = [
  { icon: Compass, title: 'Geniş kütüphane', text: 'Manga ve manhwa serilerini türlerine göre keşfet.', to: '/kutuphane', art: PICKS[0].art },
  { icon: BookOpen, title: 'Rahat okuma', text: 'Bölümler arasında ilerle, kaldığın yere geri dön.', to: '/kutuphane', art: PICKS[1].art },
  { icon: CalendarDays, title: 'Yayın takvimi', text: 'Yeni bölümlerin yayın günlerini takip et.', to: '/takvim', art: PICKS[2].art },
  { icon: WandSparkles, title: 'Oracle', text: 'Sevdiğin türlere göre yeni seriler bul.', to: '/oracle', art: PICKS[3].art },
];
const FAQ = [
  ['MahoraPeak’te neler okuyabilirim?', 'Kütüphanedeki manga ve manhwa serilerine göz atabilir, mevcut bölümlerini okuyabilirsin.'],
  ['Üye olmadan kullanabilir miyim?', 'Kütüphaneyi ve seri sayfalarını gezebilirsin. Yorumlar ve kişisel özellikler için giriş yapman gerekir.'],
  ['Kaldığım bölümü nasıl bulurum?', 'Hesabına giriş yaptıktan sonra profilindeki okuma geçmişinden devam edebilirsin.'],
  ['Yeni bölümleri nasıl takip ederim?', 'Yayın takviminden serilerin günlerini görebilir ve bildirim tercihlerini ayarlayabilirsin.'],
  ['Profilimi nasıl kişiselleştiririm?', 'Giriş yaptıktan sonra Aura Market’ten kozmetikleri inceleyebilir ve profilinde kullanabilirsin.'],
];
const normalize = (value) => String(value || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');

function Brand() {
  return <span className="mw-brand"><svg viewBox="0 0 36 36" aria-hidden="true"><path d="M2 29 7 6l11 15L29 6l5 23h-7l-2-10-7 10-7-10-2 10Z" fill="currentColor" /></svg><span>Mahora<span>Peak</span></span></span>;
}

export default function WelcomePage({ onEnter, onAuthNavigate, user }) {
  const { sortedSeries = [], loading } = useApp();
  const [mood, setMood] = useState('Tümü');
  const [selected, setSelected] = useState(0);
  const root = useRef(null);
  useEffect(() => {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const headings = root.current?.querySelectorAll('.mw-section h2');
    if (!headings?.length) return undefined;
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('mw-revealed');
        observer.unobserve(entry.target);
      }
    }), { threshold: .1 });
    headings.forEach(heading => { heading.classList.add('mw-reveal'); observer.observe(heading); });
    return () => observer.disconnect();
  }, []);
  const choices = useMemo(() => PICKS.filter(p => mood === 'Tümü' || p.tags.includes(mood)), [mood]);
  const active = choices[selected % choices.length] || PICKS[0];
  const recent = useMemo(() => [...sortedSeries].filter(s => s.slug && s.cover && !s.is_deleted)
    .sort((a,b) => (Date.parse(b.updated_at || b.created_at) || 0) - (Date.parse(a.updated_at || a.created_at) || 0)).slice(0, 6), [sortedSeries]);
  const move = (direction) => setSelected(n => (n + direction + choices.length) % choices.length);
  const enter = (e) => { e.preventDefault(); onEnter(); };

  return <div className="mw-page" id="mw-top" ref={root}>
    <div className="mw-opening">
      <header className="mw-header">
        <a href="#mw-top" aria-label="MahoraPeak karşılama"><Brand /></a>
        <div className="mw-header-actions">
          <Link to="/elite-upgrade" className="mw-premium"><Sparkles size={14}/> Premium</Link>
          {user ? <button className="mw-small" onClick={onEnter}>Ana sayfa</button> :
            <Link className="mw-small" to="/auth?mode=login&next=%2F" onClick={onAuthNavigate}>Giriş yap</Link>}
        </div>
      </header>
      <div className="mw-hero-copy">
        <div className="mw-kicker"><i/> MAHORAPEAK EVRENİ</div>
        <h1>Bir sonraki hikâyen.<br/><span>MahoraPeak’te.</span></h1>
        <p>Manga ve manhwa dünyasını keşfet. Serilerini takip et, kaldığın yerden devam et ve kendi okuma alanını oluştur.</p>
        <div className="mw-hero-actions">
          {!user && <Link className="mw-primary" to="/auth?mode=register&next=%2F" onClick={onAuthNavigate}>Üye ol <ArrowRight size={17}/></Link>}
          <button className="mw-secondary" onClick={onEnter}>Siteye göz at <ArrowRight size={16}/></button>
        </div>
        <a href="#mw-discover" className="mw-scroll"><ArrowDown size={14}/> Keşfetmek için kaydır</a>
      </div>
      <div className="mw-filmstrip" aria-hidden="true">
        <div className="mw-filmstrip-track">{PICKS.map(p => <div key={p.slug}><img src={p.art} alt=""/></div>)}</div>
      </div>
    </div>

    <section className="mw-section mw-features">
      <div className="mw-container">
        <div className="mw-eyebrow">MahoraPeak’te</div>
        <h2>Okuma deneyiminin her parçası.</h2>
        <div className="mw-feature-grid">
          {FEATURES.map(({icon: Icon, title, text, to, art}) => <Link key={title} to={to} className="mw-feature">
            <div className="mw-feature-art"><img src={art} loading="lazy" alt=""/><span><Icon size={20}/></span></div>
            <div className="mw-feature-body"><strong>{title}</strong><p>{text}</p></div>
          </Link>)}
        </div>
      </div>
    </section>

    <section className="mw-section mw-discover" id="mw-discover">
      <div className="mw-container">
        <div className="mw-centered"><div className="mw-eyebrow">Bugün ne okuyalım?</div><h2>Ruh hâlini seç.</h2><p>Türünü seç, seçkideki hikâyelere göz at.</p></div>
        <div className="mw-moods" aria-label="Tür seçimi">{MOODS.map(m => <button key={m} aria-pressed={mood === m} onClick={() => {setMood(m); setSelected(0);}}>{m}</button>)}</div>
        <div className="mw-stage" key={active.slug}>
          <img className="mw-stage-bg" src={active.art} alt=""/>
          <div className="mw-stage-shade"/>
          <div className="mw-stage-copy">
            <div className="mw-kicker"><i/> SERİ SEÇKİSİ</div>
            <h3>{active.title}</h3><p>{active.description}</p>
            <div className="mw-tags">{active.tags.map(t => <span key={t}>{t}</span>)}</div>
            <Link to={'/manga/' + active.slug} className="mw-primary">Seriyi incele <ArrowRight size={16}/></Link>
          </div>
          <div className="mw-stage-controls">
            <button onClick={() => move(-1)} aria-label="Önceki seri"><ArrowLeft size={17}/></button>
            <span>{String(selected % choices.length + 1).padStart(2,'0')} / {String(choices.length).padStart(2,'0')}</span>
            <button onClick={() => move(1)} aria-label="Sonraki seri"><ArrowRight size={17}/></button>
          </div>
        </div>
        <div className="mw-pick-tabs" aria-label="Seçkiden seri seç">{choices.map((p,i) => <button key={p.slug} aria-pressed={p.slug === active.slug} onClick={() => setSelected(i)}>{p.title}</button>)}</div>
      </div>
    </section>

    <section className="mw-section">
      <div className="mw-container">
        <div className="mw-section-head"><div><div className="mw-eyebrow">Kütüphaneden</div><h2>Son güncellenen seriler.</h2></div>
          <Link className="mw-secondary" to="/kutuphane"><Search size={16}/> Kütüphaneyi aç</Link></div>
        {recent.length ? <div className="mw-recent">{recent.map(s => <Link key={s.id} to={'/manga/' + s.slug}>
          <div><img src={getOptimizedImage(s.cover, 360)} alt="" loading="lazy" onError={handleImageError}/></div>
          <strong>{s.title}</strong><small>{Array.isArray(s.genre) ? s.genre.slice(0,2).join(' · ') : s.genre || 'Seri'}</small>
        </Link>)}</div> : <p className="mw-muted">{loading ? 'Kütüphane yükleniyor…' : 'Serilere kütüphaneden göz atabilirsin.'}</p>}
      </div>
    </section>

    <section className="mw-section mw-premium-section">
      <div className="mw-container mw-premium-panel">
        <div><div className="mw-eyebrow">MahoraPeak Premium</div><h2>Okuma alanını kişiselleştir.</h2>
          <p>Premium seçeneklerini ve hesabına özel avantajları keşfet.</p></div>
        <Link className="mw-primary" to="/elite-upgrade">Premium’u incele <ArrowRight size={17}/></Link>
      </div>
    </section>

    <section className="mw-section mw-community">
      <div className="mw-container mw-community-grid">
        <div><div className="mw-eyebrow">Topluluk</div><h2>Hikâyeler birlikte güzel.</h2><p>Seriler üzerine konuş, profilini kişiselleştir ve MahoraPeak topluluğuna katıl.</p></div>
        <div className="mw-community-links">
          <Link to="/oracle"><WandSparkles size={21}/> Oracle ile keşfet <ArrowRight size={17}/></Link>
          <Link to={user ? '/market' : '/auth?mode=login&next=%2Fmarket'} onClick={!user ? onAuthNavigate : undefined}><Layers3 size={21}/> Aura Market <ArrowRight size={17}/></Link>
          <a href="https://discord.gg/mahorapeak" target="_blank" rel="noreferrer"><Users size={21}/> Discord topluluğu <ArrowRight size={17}/></a>
        </div>
      </div>
    </section>

    <section className="mw-section mw-faq">
      <div className="mw-narrow"><div className="mw-centered"><div className="mw-eyebrow">Rehber</div><h2>Sık sorulanlar.</h2></div>
        <div className="mw-questions">{FAQ.map(([q,a]) => <details key={q}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p></details>)}</div>
      </div>
    </section>
    <footer className="mw-footer">
      <div className="mw-container"><div className="mw-centered"><h2>Hikâyene şimdi başla.</h2>
        <div className="mw-hero-actions">{!user && <Link to="/auth?mode=register&next=%2F" onClick={onAuthNavigate} className="mw-primary">Üye ol <ArrowRight size={17}/></Link>}
        <button className="mw-secondary" onClick={onEnter}>Siteye göz at</button></div></div>
        <div className="mw-footer-bottom"><Brand/><span>© {new Date().getFullYear()} MahoraPeak</span><Link to="/iletisim">İletişim</Link></div>
      </div>
    </footer>
  </div>;
}
