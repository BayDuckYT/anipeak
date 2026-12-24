import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowRight, BookOpen, CalendarDays, ChevronDown, Compass, Crown, Layers3, Search, Sparkles, Users, WandSparkles } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';
import covers from '../data/welcome-covers.json';
import WelcomeQualityCompare from '../components/WelcomeQualityCompare.jsx';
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

function Brand() {
  return <span className="mw-brand"><img src="/welcome/logo.webp" alt="MahoraPeak"/></span>;
}

function CoverWall() {
  return <div className="mw-wall" aria-hidden="true"><img src="/welcome/catalog-wall.webp" alt="" loading="lazy"/></div>;
}

function SectionScene({ scene }) {
  return <div className={`mw-scene mw-scene--${scene}`} aria-hidden="true">
    <img src={`/welcome/scenes/${scene}-v1.webp`} alt="" loading="lazy" decoding="async"/>
  </div>;
}

function SectionLight() {
  return <span className="mw-transition-light" aria-hidden="true"/>;
}

export default function WelcomePage({ onEnter, onAuthNavigate, user }) {
  const { sortedSeries = [], loading } = useApp();
  const [mood, setMood] = useState('Tümü');
  const [selected, setSelected] = useState(0);
  const root = useRef(null);

  useEffect(() => {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const targets = [...(root.current?.querySelectorAll('[data-mw-reveal]') || [])]
      .filter(el => el.getBoundingClientRect().top > window.innerHeight - 24);
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('mw-revealed');
        observer.unobserve(entry.target);
      }
    }), { threshold: .06, rootMargin: '0px 0px 24px 0px' });
    targets.forEach(el => { el.classList.add('mw-will-reveal'); observer.observe(el); });
    return () => {
      observer.disconnect();
      targets.forEach(el => el.classList.remove('mw-will-reveal', 'mw-revealed'));
    };
  }, []);

  const choices = useMemo(() => PICKS.filter(p => mood === 'Tümü' || p.tags.includes(mood)), [mood]);
  const active = choices[selected % choices.length] || PICKS[0];
  const recent = useMemo(() => [...sortedSeries].filter(s => s.slug && s.cover && !s.is_deleted)
    .sort((a,b) => (Date.parse(b.updated_at || b.created_at) || 0) - (Date.parse(a.updated_at || a.created_at) || 0)).slice(0, 6), [sortedSeries]);
  const move = direction => setSelected(n => (n + direction + choices.length) % choices.length);

  return <div className="mw-page" id="mw-top" ref={root}>
    <section className="mw-opening">
      <header className="mw-header">
        <a href="#mw-top" aria-label="MahoraPeak karşılama"><Brand/></a>
        <nav className="mw-header-nav" aria-label="Karşılama menüsü">
          <a href="#mw-discover">Keşfet</a><a href="#mw-features">Özellikler</a><a href="#mw-faq">Sık sorulanlar</a>
        </nav>
        <div className="mw-header-actions">
          <Link to="/elite-upgrade" className="mw-small mw-premium-link"><Sparkles size={15}/> Premium</Link>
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
          <a className="mw-scroll" href="#mw-discover"><ArrowDown size={15}/> Keşfetmek için kaydır</a>
        </div>
      </div>
      <div className="mw-film-window">
        <div className="mw-filmstrip">
          {PICKS.map((p,i) => <Link className="mw-film-card" key={p.slug} to={'/manga/' + p.slug}>
            <img src={p.art} alt="" loading={i > 1 ? 'lazy' : 'eager'} fetchPriority={i === 0 ? 'high' : 'auto'}/>
            <span><small>{String(i + 1).padStart(2,'0')}</small>{p.title} <ArrowRight size={14}/></span>
          </Link>)}
        </div>
      </div>
    </section>

    <section className="mw-section mw-discover" id="mw-discover">
      <SectionLight/>
      <div className="mw-container">
        <div className="mw-centered" data-mw-reveal>
          <div className="mw-eyebrow">Bugün ne okuyalım?</div><h2>Ruh hâlini seç.</h2>
          <p>Türünü seç, seçkideki hikâyelere göz at.</p>
        </div>
        <div className="mw-discovery-content" data-mw-reveal>
          <div className="mw-moods" aria-label="Tür seçimi">
            {MOODS.map(m => <button key={m} aria-pressed={mood === m} onClick={() => {setMood(m); setSelected(0);}}>{m}</button>)}
          </div>
          <div className="mw-stage">
            <img key={active.slug} className="mw-stage-bg" src={active.art} alt="" loading="lazy"/>
            <div className="mw-stage-shade"/>
            <div className="mw-stage-copy" key={active.slug}>
              <div className="mw-kicker"><i/> SERİ SEÇKİSİ</div>
              <h3>{active.title}</h3><p>{active.description}</p>
              <div className="mw-tags">{active.tags.map(t => <span key={t}>{t}</span>)}</div>
              <Link to={'/manga/' + active.slug} className="mw-primary">Seriyi incele <ArrowRight size={16}/></Link>
            </div>
            <div className="mw-stage-controls">
              <button onClick={() => move(-1)} disabled={choices.length < 2} aria-label="Önceki seri"><ArrowLeft size={17}/></button>
              <span>{String(selected % choices.length + 1).padStart(2,'0')} / {String(choices.length).padStart(2,'0')}</span>
              <button onClick={() => move(1)} disabled={choices.length < 2} aria-label="Sonraki seri"><ArrowRight size={17}/></button>
            </div>
          </div>
          <div className="mw-pick-tabs" aria-label="Seçkiden seri seç">
            {choices.map((p,i) => <button key={p.slug} aria-pressed={p.slug === active.slug} onClick={() => setSelected(i)}>
              <img src={covers.find(c => c.slug === p.slug)?.image || p.art} alt="" loading="lazy"/>{p.title}
            </button>)}
          </div>
        </div>
      </div>
    </section>

    <section className="mw-section mw-features mw-wall-section" id="mw-features">
      <SectionLight/>
      <CoverWall/>
      <div className="mw-container mw-layer">
        <div className="mw-section-head" data-mw-reveal>
          <div><div className="mw-eyebrow">MahoraPeak’te</div><h2>Keşfet, oku, takip et.</h2></div>
          <p>Bir sonraki favorini bulmak için ihtiyaç duyduğun her şey.</p>
        </div>
        <div className="mw-feature-grid" data-mw-reveal>
          {FEATURES.map(({icon: Icon, title, text, to, art}) => <Link key={title} to={to} className="mw-feature">
            <div className="mw-feature-art"><img src={art} loading="lazy" alt=""/><span><Icon size={20}/></span></div>
            <div className="mw-feature-body"><strong>{title}</strong><p>{text}</p></div>
          </Link>)}
        </div>
      </div>
    </section>

    <WelcomeQualityCompare/>

    <section className="mw-section mw-onepiece-demo-section">
      <div className="mw-container">
        <div className="mw-onepiece-demo-card" data-mw-reveal>
          <div className="mw-onepiece-demo-art" aria-hidden="true">
            <img src={PICKS[0].art} alt="" loading="lazy" decoding="async"/>
            <span>ONE PIECE · BÖLÜM 1</span>
          </div>
          <div className="mw-onepiece-demo-copy">
            <div className="mw-eyebrow">TAM BÖLÜM KARŞILAŞTIRMASI</div>
            <h2>Farkı bölüm boyunca kendin gör.</h2>
            <p>One Piece’in ilk bölümündeki bütün sayfalarda Orijinal ve 4K AI görüntüsünü aynı kaydırıcıyla karşılaştır.</p>
            <div className="mw-onepiece-demo-actions">
              <Link className="mw-primary" to="/4k-demo/one-piece-bolum-1">Bölümde göster <ArrowRight size={17}/></Link>
              <Link className="mw-secondary" to="/manga/one-piece/bolum-1">Normal okumaya git <BookOpen size={16}/></Link>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section className="mw-section mw-library mw-wall-section">
      <SectionLight/>
      <SectionScene scene="library"/>
      <div className="mw-container mw-layer">
        <div className="mw-section-head" data-mw-reveal>
          <div><div className="mw-eyebrow">Kütüphaneden</div><h2>{recent.length ? 'Son güncellenen seriler.' : 'Kütüphaneden seçmeler.'}</h2></div>
          <Link className="mw-secondary" to="/kutuphane"><Search size={16}/> Kütüphaneyi aç</Link>
        </div>
        <div className="mw-recent" data-mw-reveal>
          {(recent.length ? recent : covers.slice(0,6)).map(s => {
            const local = covers.find(c => c.slug === s.slug);
            return <Link key={s.slug} to={'/manga/' + s.slug}>
              <div><img src={local?.image || s.image || getOptimizedImage(s.cover, 360)} alt="" loading="lazy" onError={handleImageError}/></div>
              <strong>{s.title}</strong><small>{Array.isArray(s.genre) ? s.genre.slice(0,2).join(' · ') : s.genre || 'Seri'}</small>
            </Link>;
          })}
        </div>
        {loading && <p className="mw-muted">Kütüphane güncelleniyor…</p>}
      </div>
    </section>

    <section className="mw-section mw-premium-section mw-wall-section">
      <SectionLight/>
      <SectionScene scene="premium"/>
      <div className="mw-container mw-layer">
        <div className="mw-premium-panel" data-mw-reveal>
          <div><div className="mw-eyebrow"><Crown size={15}/> MahoraPeak Premium</div><h2>Okuma alanını kişiselleştir.</h2>
            <p>Premium seçeneklerini ve hesabına özel avantajları keşfet.</p>
            <Link className="mw-primary" to="/elite-upgrade">Premium’u incele <ArrowRight size={17}/></Link></div>
        </div>
      </div>
    </section>

    <section className="mw-section mw-community mw-wall-section">
      <SectionLight/>
      <SectionScene scene="community"/>
      <div className="mw-container mw-community-grid mw-layer" data-mw-reveal>
        <div><div className="mw-eyebrow">Topluluk</div><h2>Hikâyeler birlikte güzel.</h2><p>Seriler üzerine konuş, profilini kişiselleştir ve MahoraPeak topluluğuna katıl.</p></div>
        <div className="mw-community-links">
          <Link to="/oracle"><WandSparkles size={21}/> Oracle ile keşfet <ArrowRight size={17}/></Link>
          <Link to={user ? '/market' : '/auth?mode=login&next=%2Fmarket'} onClick={!user ? onAuthNavigate : undefined}><Layers3 size={21}/> Aura Market <ArrowRight size={17}/></Link>
          <a href="https://discord.gg/mahorapeak" target="_blank" rel="noreferrer"><Users size={21}/> Discord topluluğu <ArrowRight size={17}/></a>
        </div>
      </div>
    </section>

    <section className="mw-section mw-faq" id="mw-faq">
      <SectionLight/>
      <div className="mw-narrow" data-mw-reveal>
        <div className="mw-centered"><div className="mw-eyebrow">Rehber</div><h2>Sık sorulanlar.</h2></div>
        <div className="mw-questions">{FAQ.map(([q,a]) => <details key={q}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p></details>)}</div>
      </div>
    </section>
    <footer className="mw-footer mw-wall-section">
      <SectionLight/>
      <SectionScene scene="closing"/>
      <div className="mw-container mw-layer">
        <div className="mw-centered" data-mw-reveal><h2>Hikâyene şimdi başla.</h2>
          <div className="mw-hero-actions">{!user && <Link to="/auth?mode=register&next=%2F" onClick={onAuthNavigate} className="mw-primary">Üye ol <ArrowRight size={17}/></Link>}
          <button className="mw-secondary" onClick={onEnter}>Siteye göz at</button></div></div>
        <div className="mw-footer-bottom"><Brand/><span>© {new Date().getFullYear()} MahoraPeak</span>
          <Link to="/iletisim">İletişim</Link></div>
      </div>
    </footer>
  </div>;
}
