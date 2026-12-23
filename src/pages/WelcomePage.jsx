import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown, ArrowRight, BookOpen, CalendarDays, ChevronLeft, ChevronRight,
  Compass, Layers3, Moon, Pause, Play, Radio, Sparkles, Star, WandSparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';
import './welcome-page.css';

const SPOTLIGHTS = [
  {
    title: 'One Piece',
    image: 'one-piece',
    position: '65% center',
    note: 'Maceranın başlangıcı',
    color: '#62d5ff',
  },
  {
    title: 'Jujutsu Kaisen',
    image: 'jujutsu-kaisen',
    position: '65% center',
    note: 'Karanlık hikâyeler',
    color: '#b497ff',
  },
];

const MOODS = [
  { id: 'all', label: 'Karışık', genres: [] },
  { id: 'action', label: 'Aksiyon', genres: ['aksiyon', 'dövüş', 'macera'] },
  { id: 'fantasy', label: 'Fantastik', genres: ['fantastik', 'doğaüstü', 'büyü'] },
  { id: 'romance', label: 'Romantik', genres: ['romantik', 'romance', 'aşk'] },
  { id: 'mystery', label: 'Gizem', genres: ['gizem', 'gerilim', 'psikolojik'] },
];

const FEATURES = [
  { icon: BookOpen, label: 'Okuma alanı', text: 'Serileri keşfet, bölümler arasında rahatça ilerle ve kaldığın yere dön.', to: '/kutuphane', tone: 'cyan' },
  { icon: CalendarDays, label: 'Yayın takvimi', text: 'Takip ettiğin serileri takvime ekle ve yayın günlerini bir arada gör.', to: '/takvim', tone: 'violet' },
  { icon: WandSparkles, label: 'Oracle', text: 'Ruh haline ve sevdiğin türlere göre yeni okumalar keşfet.', to: '/oracle', tone: 'pink' },
  { icon: Layers3, label: 'Aura Market', text: 'Profilini çerçeveler, isim plakaları ve efektlerle kişiselleştir.', to: '/auth?mode=login&next=%2Fmarket', tone: 'gold', member: true },
];

const FAQ = [
  ['MahoraPeak nedir?', 'Manga ve manhwa serilerini keşfedebileceğin, okuyabileceğin ve toplulukla konuşabileceğin bir platform.'],
  ['Üye olmadan serilere bakabilir miyim?', 'Evet. Kütüphaneyi ve seri sayfalarını gezebilirsin. Yorum, kişisel ayarlar ve bazı özellikler için giriş gerekir.'],
  ['Kaldığım bölümü nasıl bulurum?', 'Hesabına giriş yaptığında okuma geçmişini profilinde görebilir ve kaldığın bölümden devam edebilirsin.'],
  ['Yayın günlerini nasıl takip ederim?', 'Yayın takviminden serileri takip listene ekleyebilir, bildirim tercihlerini ayarlarından yönetebilirsin.'],
];

const normalize = (value) => String(value || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
const findSpotlight = (series, title) => series.find((item) => normalize(item.title) === normalize(title) && !item.is_deleted);

export default function WelcomePage({ onEnter, onAuthNavigate, user }) {
  const { series = [], sortedSeries = [], loading } = useApp();
  const [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(() => typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [mood, setMood] = useState('all');
  const [visible, setVisible] = useState(true);
  const active = SPOTLIGHTS[slide];
  const featuredSeries = useMemo(() => findSpotlight(series, active.title), [series, active]);

  useEffect(() => {
    const onVisibility = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (!playing || !visible) return undefined;
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % SPOTLIGHTS.length), 14000);
    return () => window.clearInterval(timer);
  }, [playing, visible, slide]);

  const changeSlide = (direction) => {
    setSlide((current) => (current + direction + SPOTLIGHTS.length) % SPOTLIGHTS.length);
    setPlaying(false);
  };

  const picks = useMemo(() => {
    const selected = MOODS.find((item) => item.id === mood) || MOODS[0];
    const available = sortedSeries.filter((item) => item.slug && item.cover && !item.is_deleted);
    if (!selected.genres.length) return available.slice(0, 5);
    const genres = selected.genres.map(normalize);
    return available.filter((item) => {
      const values = Array.isArray(item.genre) ? item.genre : [item.genre];
      return values.some((value) => genres.some((genre) => normalize(value).includes(genre)));
    }).slice(0, 5);
  }, [sortedSeries, mood]);

  const enter = (event) => { event.preventDefault(); onEnter(); };

  return (
    <div className="mp-welcome">
      <section className="mp-welcome-hero" aria-label="MahoraPeak karşılama">
        <div className="mp-welcome-art" key={active.image} aria-hidden="true">
          <img
            src={`/welcome/${active.image}-1600.webp`}
            srcSet={`/welcome/${active.image}-960.webp 960w, /welcome/${active.image}-1600.webp 1600w, /welcome/${active.image}-2400.webp 2400w`}
            sizes="100vw"
            alt=""
            fetchPriority={slide === 0 ? 'high' : 'auto'}
            style={{ objectPosition: active.position }}
          />
        </div>
        <div className="mp-welcome-shade" aria-hidden="true" />
        <div className="mp-welcome-grain" aria-hidden="true" />

        <header className="mp-welcome-header">
          <a href="#welcome-top" className="mp-welcome-logo" aria-label="MahoraPeak karşılama" id="welcome-top">
            <img src="/welcome/logo.webp" alt="MahoraPeak" width="230" height="84" />
          </a>
          <nav className="mp-welcome-nav" aria-label="Karşılama bölümleri">
            <a href="#kesfet">Keşfet</a>
            <a href="#ozellikler">Özellikler</a>
            <a href="#sik-sorulanlar">Sık sorulanlar</a>
          </nav>
          <div className="mp-welcome-header-actions">
            {user ? <button type="button" className="mp-welcome-header-login" onClick={onEnter}>Ana sayfa</button> : (
              <Link className="mp-welcome-header-login" to="/auth?mode=login&next=%2F" onClick={onAuthNavigate}>Giriş yap</Link>
            )}
            <a href="/" onClick={enter} className="mp-welcome-header-enter">Siteye gir <ArrowRight size={15} /></a>
          </div>
        </header>

        <div className="mp-welcome-hero-body">
          <div className="mp-welcome-intro">
            <div className="mp-welcome-kicker"><span className="mp-welcome-kicker-dot" /> MAHORAPEAK EVRENİ</div>
            <h1>Hikâyelerin<br /><span>ötesine geç.</span></h1>
            <p>Manga ve manhwa dünyasını keşfet. Sevdiğin serilere dön, yeni hikâyeler bul ve toplulukla aynı sayfada buluş.</p>
            <div className="mp-welcome-actions">
              <a href="/" onClick={enter} className="mp-welcome-primary"><Compass size={19} /> Siteyi keşfet <ArrowRight size={18} /></a>
              {!user && <Link to="/auth?mode=register&next=%2F" onClick={onAuthNavigate} className="mp-welcome-secondary">Ücretsiz kayıt ol <ArrowRight size={16} /></Link>}
            </div>
          </div>
        </div>

        <div className="mp-welcome-hero-footer">
          <a href="#kesfet" className="mp-welcome-scroll"><span><ArrowDown size={16} /></span> Aşağı kaydır</a>
          <div className="mp-welcome-spotlight" style={{ '--spotlight-color': active.color }}>
            <div className="mp-welcome-spotlight-copy" key={active.title}>
              <span><i /> {active.note}</span>
              <strong>{active.title}</strong>
            </div>
            {featuredSeries && <Link to={`/manga/${featuredSeries.slug}`} className="mp-welcome-spotlight-link" aria-label={`${active.title} seri detayları`}><ArrowRight size={16} /></Link>}
            <div className="mp-welcome-slide-controls">
              <button type="button" onClick={() => changeSlide(-1)} aria-label="Önceki görsel"><ChevronLeft size={17} /></button>
              <span className="mp-welcome-slide-count">{String(slide + 1).padStart(2, '0')} / {String(SPOTLIGHTS.length).padStart(2, '0')}</span>
              <button type="button" onClick={() => changeSlide(1)} aria-label="Sonraki görsel"><ChevronRight size={17} /></button>
              <button type="button" onClick={() => setPlaying((value) => !value)} aria-label={playing ? 'Görsel geçişlerini duraklat' : 'Görsel geçişlerini başlat'}>{playing ? <Pause size={14} /> : <Play size={14} />}</button>
            </div>
          </div>
        </div>
      </section>

      <section id="kesfet" className="mp-welcome-section mp-welcome-discover">
        <div className="mp-welcome-container">
          <div className="mp-welcome-section-heading">
            <div><div className="mp-welcome-label"><Sparkles size={15} /> KATALOG KEŞFİ</div><h2>Bugün ne okumak istersin?</h2></div>
            <Link to="/kutuphane" className="mp-welcome-text-link">Kütüphaneyi aç <ArrowRight size={16} /></Link>
          </div>
          <div className="mp-welcome-moods" aria-label="Tür seçimi">
            {MOODS.map((item) => <button key={item.id} type="button" aria-pressed={mood === item.id} onClick={() => setMood(item.id)}>{item.label}</button>)}
          </div>
          {picks.length ? (
            <div className="mp-welcome-picks">
              {picks.map((item, index) => (
                <Link key={item.id} to={`/manga/${item.slug}`} className="mp-welcome-pick">
                  <div className="mp-welcome-pick-image">
                    <img src={getOptimizedImage(item.cover, 360)} alt="" loading="lazy" decoding="async" onError={handleImageError} />
                    <span className="mp-welcome-pick-number">{String(index + 1).padStart(2, '0')}</span>
                    <span className="mp-welcome-pick-arrow"><ArrowRight size={17} /></span>
                  </div>
                  <strong>{item.title}</strong>
                  <span>{Array.isArray(item.genre) ? item.genre.slice(0, 2).join(' · ') : item.genre || 'Seri'}</span>
                </Link>
              ))}
            </div>
          ) : <div className="mp-welcome-empty">{loading ? 'Seriler yükleniyor…' : 'Bu türde gösterilecek seri bulunamadı.'} <Link to="/kutuphane">Kütüphaneye git <ArrowRight size={14} /></Link></div>}
        </div>
      </section>

      <section id="ozellikler" className="mp-welcome-section mp-welcome-features">
        <div className="mp-welcome-container">
          <div className="mp-welcome-section-heading">
            <div><div className="mp-welcome-label"><Radio size={15} /> MAHORAPEAK ÖZELLİKLERİ</div><h2>Her hikâyeye bir yol.</h2></div>
          </div>
          <div className="mp-welcome-feature-grid">
            {FEATURES.map(({ icon: Icon, label, text, to, tone, member }) => (
              <Link key={label} to={member && user ? '/market' : to} className={`mp-welcome-feature mp-welcome-feature--${tone}`}>
                <div className="mp-welcome-feature-top"><span><Icon size={25} /></span><ArrowRight size={18} /></div>
                <h3>{label}</h3><p>{text}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="sik-sorulanlar" className="mp-welcome-section mp-welcome-faq">
        <div className="mp-welcome-container mp-welcome-faq-layout">
          <div><div className="mp-welcome-label"><Moon size={15} /> MERAK EDİLENLER</div><h2>Sık sorulanlar.</h2><p>Başlamadan önce bilmek isteyebileceklerin.</p></div>
          <div className="mp-welcome-questions">
            {FAQ.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}
          </div>
        </div>
      </section>

      <footer className="mp-welcome-end">
        <div className="mp-welcome-container">
          <div className="mp-welcome-end-cta"><div><div className="mp-welcome-label"><Star size={15} /> MAHORAPEAK</div><h2>Bir sonraki hikâyen burada.</h2></div><button type="button" className="mp-welcome-primary" onClick={onEnter}>Siteyi keşfet <ArrowRight size={18} /></button></div>
          <div className="mp-welcome-end-bottom"><span>© {new Date().getFullYear()} MahoraPeak</span><Link to="/iletisim">İletişim</Link></div>
        </div>
      </footer>
    </div>
  );
}
