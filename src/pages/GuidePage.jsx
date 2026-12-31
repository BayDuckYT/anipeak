import { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen, Zap, Gauge, Trophy, Award, Sparkles, Crown, Bot,
  HelpCircle, Search, ArrowRight, Star, Layers, CheckCircle2,
  X, ChevronDown, MessageSquare, Copy, Check, Type, Smartphone
} from 'lucide-react';
import { getLevelInfo, RANKS } from '../lib/gamification';
import { useSEO } from '../hooks/useSEO';
import '../styles/guide-center.css';

const TOPICS = [
  { id: 'xp', num: '01', title: 'XP ve Seviyeler', description: 'Okuma ve topluluk etkileşimleriyle hızlı ilerleme', icon: Zap, keywords: 'puan kazanmak aktivite 4k okuma' },
  { id: 'calculator', num: '02', title: 'XP Hesaplayıcı', description: 'Günlük okuma hedefine göre rütbeni simüle et', icon: Gauge, keywords: 'simülatör tahmin günlük bölüm' },
  { id: 'ranks', num: '03', title: 'Rütbe Sistemi', description: 'Tüm seviye aralıkları ve unvan basamakları', icon: Trophy, keywords: 'kademe unvan seviye' },
  { id: 'achievements', num: '04', title: 'Başarımlar', description: 'Özel mühürler, rozetler ve kazanma koşulları', icon: Award, keywords: 'mühür başarı rozet' },
  { id: 'market', num: '05', title: 'Aura Pazarı & Fontlar', description: '+387 görsel efekt, çerçeve ve 12 özel yazı tipi', icon: Sparkles, keywords: 'çerçeve plaket renk yazı tipi font isim efekti' },
  { id: 'elite', num: '06', title: 'Mahora Elite', description: 'Üyelik paketleri ve seçkin ayrıcalıklar', icon: Crown, keywords: 'vip premium abonelik' },
  { id: 'discord', num: '07', title: 'Discord Bağlantısı', description: 'Tek tıkla hesap eşleştirme ve rol senkronu', icon: Bot, keywords: 'bot bağla topluluk sunucu' },
  { id: 'faq', num: '08', title: 'Sıkça Sorulanlar', description: 'Merak edilen tüm sorular ve net yanıtlar', icon: HelpCircle, keywords: 'yardım destek soru 4k uygulama' },
];

const QUICK_JUMPS = [
  { id: 'calculator', num: '02', title: 'XP Hesaplayıcı', sub: 'Hedef rütbeni simüle et', icon: Gauge },
  { id: 'ranks', num: '03', title: 'Rütbe Merdiveni', sub: `${RANKS.length} farklı unvan`, icon: Trophy },
  { id: 'market', num: '05', title: 'Aura & Yazı Tipleri', sub: '+387 efekt ve 12 font', icon: Type },
  { id: 'discord', num: '07', title: 'Discord Eşleştirme', sub: 'Hesabını 3 adımda bağla', icon: Bot },
];

const FAQS = [
  [
    'Seviyem ve rütbem nasıl belirlenir?',
    'Toplam XP miktarın seviye eşiklerine göre otomatik değerlendirilir. Her seviye aralığına ulaştığında ilgili rütbe unvanın profilinde ve yorumlarında anında güncellenir.',
  ],
  [
    'Özel yazı tipleri (font efektleri) nerelerde görünür?',
    'Aura Pazarından edindiğin 12 Türkçe destekli özel yazı tipi kullanıcı adında, profil vitrininde, yorumlarda, canlı sohbette ve mesajlarda otomatik olarak aktif olur.',
  ],
  [
    'Discord hesabımı nasıl bağlarım?',
    'Profil ayarlarındaki Discord bağlantı alanından tek kullanımlık kodunu oluştur. Resmi sunucudaki doğrulama kanalına !bagla KOD komutunu yazdığında hesabın anında eşleşir.',
  ],
  [
    'Android ve Windows uygulamasını nereden indirebilirim?',
    'Uygulama (İndir) sayfasından resmi GitHub Releases üzerinden Android APK ve Windows 64-bit kurulum dosyalarını reklamsız şekilde doğrudan indirebilirsin.',
  ],
  [
    'Mahora Elite paketleri neleri kapsar?',
    'Mahora Elite sayfasında güncel üyelik paketlerini, kozmetik ayrıcalıklarını ve 4K AI deneyimi avantajlarını karşılaştırmalı olarak inceleyebilirsin.',
  ],
];

const normalize = (value) =>
  String(value || '')
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');

function GuideCards({ items, twoCol = false }) {
  return (
    <div className={`mpg-cards ${twoCol ? 'mpg-cards--two' : ''}`}>
      {items.map(({ title, text, icon: Icon, step }) => (
        <article className="mpg-card" key={title}>
          <div className="mpg-card-top">
            <div className="mpg-card-icon"><Icon size={18} /></div>
            {step && <span className="mpg-card-step">{step}</span>}
          </div>
          <h3>{title}</h3>
          <p>{text}</p>
        </article>
      ))}
    </div>
  );
}

function InteractiveCalculator() {
  const [chapters, setChapters] = useState(12);
  const [days, setDays] = useState(30);
  const totalXp = chapters * 10 * days;
  const level = getLevelInfo(totalXp);

  return (
    <div className="mpg-calc">
      <div className="mpg-calc-controls">
        <div>
          <label htmlFor="chapter-count" className="mpg-calc-label">
            <span>Günlük Okunan Bölüm</span>
            <strong>{chapters}</strong>
          </label>
          <input
            id="chapter-count"
            type="range"
            min="1"
            max="50"
            value={chapters}
            onChange={(e) => setChapters(Number(e.target.value))}
            className="mpg-slider"
          />
          <div className="mpg-slider-scale">
            <span>1 bölüm / gün</span>
            <span>25 bölüm</span>
            <span>50 bölüm / gün</span>
          </div>
        </div>

        <div>
          <span className="mpg-chapter-tag" style={{ marginBottom: 8 }}>Simülasyon Süresi</span>
          <div className="mpg-period-pills" role="group" aria-label="Süre seçimi">
            {[
              { d: 7, label: '7 Gün' },
              { d: 30, label: '30 Gün' },
              { d: 90, label: '3 Ay' },
              { d: 365, label: '1 Yıl' },
            ].map((p) => (
              <button
                key={p.d}
                type="button"
                className="mpg-period-pill"
                aria-pressed={days === p.d}
                onClick={() => setDays(p.d)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <p style={{ fontSize: 12, color: 'var(--mpg-muted)', margin: 0 }}>
          * Hesaplama bölüm başına 10 XP temel oranını kullanır. Günlük seri, başarım ve etkinlik bonusları ayrıca eklenir.
        </p>
      </div>

      <div className="mpg-calc-result" aria-live="polite">
        <span className="mpg-calc-kicker">{days} Günlük Tahmini İlerleme</span>
        <div className="mpg-calc-xp">{totalXp.toLocaleString('tr-TR')} XP</div>
        <div className="mpg-calc-bar">
          <span style={{ width: `${Math.max(6, Math.min(100, level.progress || 0))}%` }} />
        </div>
        <div className="mpg-calc-rank">
          <strong>Seviye {level.level}</strong>
          <span>{level.rank}</span>
        </div>
      </div>
    </div>
  );
}

function DiscordCommandBox() {
  const [copied, setCopied] = useState(false);
  const copyCmd = useCallback(async () => {
    try {
      await navigator.clipboard.writeText('!bagla KOD');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }, []);

  return (
    <div className="mpg-cmd-box">
      <div>
        <span style={{ display: 'block', fontSize: 11, color: 'var(--mpg-muted)', marginBottom: 3 }}>
          Discord doğrulama komutu
        </span>
        <code>!bagla KOD</code>
      </div>
      <button type="button" className="mpg-btn-outline" onClick={copyCmd}>
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? 'Kopyalandı' : 'Komutu Kopyala'}
      </button>
    </div>
  );
}

function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState(0);
  return (
    <div className="mpg-faq-list">
      {FAQS.map(([q, a], idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={q} className="mpg-faq-item" data-open={isOpen}>
            <button
              type="button"
              className="mpg-faq-btn"
              aria-expanded={isOpen}
              onClick={() => setOpenIdx(isOpen ? null : idx)}
            >
              <span>{q}</span>
              <ChevronDown size={17} />
            </button>
            {isOpen && <div className="mpg-faq-ans">{a}</div>}
          </div>
        );
      })}
    </div>
  );
}

function TopicContent({ id, onSelectTopic }) {
  switch (id) {
    case 'xp':
      return (
        <>
          <GuideCards
            items={[
              { title: 'Bölüm Oku', text: 'Her okuduğun bölüm hesabına kaydedilir ve seviye ilerlemene doğrudan XP kazandırır.', icon: BookOpen, step: '01' },
              { title: 'Ritimini Koru', text: 'Düzenli okuma serisiyle günlük hedeflerini tamamla ve rütbeni hızla yükselt.', icon: Layers, step: '02' },
              { title: 'Topluluğa Katıl', text: 'Okuduğun serileri puanla, yorum yap ve profil mühürlerini açmaya başla.', icon: Star, step: '03' },
            ]}
          />
          <div className="mpg-tip">
            <Sparkles size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>İpucu: 4K AI Demo okuyucusunu deneyerek standart ve yapay zekâ yükseltmeli manga panelleri arasındaki farkı anında görebilirsin.</span>
          </div>
          <div className="mpg-action-row">
            <button type="button" className="mpg-btn-primary" onClick={() => onSelectTopic('calculator')}>
              XP Hesaplayıcıyı Aç <ArrowRight size={15} />
            </button>
            <Link className="mpg-btn-outline" to="/4k-demo/one-piece-bolum-1">
              4K AI Demoyu Dene
            </Link>
          </div>
        </>
      );

    case 'calculator':
      return <InteractiveCalculator />;

    case 'ranks':
      return (
        <div className="mpg-ranks-grid">
          {RANKS.map((rank, i) => (
            <div className="mpg-rank-row" key={rank.name}>
              <div className="mpg-rank-left">
                <span className="mpg-rank-num">{String(i + 1).padStart(2, '0')}</span>
                <strong>{rank.name}</strong>
              </div>
              <span className="mpg-rank-lvl">
                Seviye {rank.minLevel}{rank.maxLevel !== rank.minLevel ? `–${rank.maxLevel}` : '+'}
              </span>
            </div>
          ))}
        </div>
      );

    case 'achievements':
      return (
        <>
          <GuideCards
            twoCol
            items={[
              { title: 'Mühür Koşullarını İncele', text: 'Başarımlar arşivindeki tüm rozetleri, nadirlik derecelerini ve açılma şartlarını tek ekranda takip et.', icon: Award, step: '01' },
              { title: 'Profil Vitrinde Sergile', text: 'Kazandığın özel mühürleri ve rozetleri profil sayfanda sergileyerek okur kimliğini öne çıkar.', icon: CheckCircle2, step: '02' },
            ]}
          />
          <div className="mpg-action-row">
            <Link className="mpg-btn-primary" to="/achievements">
              Başarımlar Arşivini Aç <ArrowRight size={15} />
            </Link>
          </div>
        </>
      );

    case 'market':
      return (
        <>
          <GuideCards
            items={[
              { title: '12 Özel Yazı Tipi', text: 'Türkçe harflere tam uyumlu 12 eşsiz font efektiyle kullanıcı adını yorumlarda ve profilde farklılaştır.', icon: Type, step: '01' },
              { title: 'İsim Plaketleri & Efektler', text: '+387 görsel efekt, animasyonlu isim plaketi ve aura dokularıyla kendi tarzını kur.', icon: Sparkles, step: '02' },
              { title: 'Avatar Çerçeveleri', text: 'Profil kartın için parlak çerçeveleri ve tematik aksesuarları Aura Pazarı’nda keşfet.', icon: Award, step: '03' },
            ]}
          />
          <div className="mpg-action-row">
            <Link className="mpg-btn-primary" to="/market">
              Aura Pazarı’na Git <ArrowRight size={15} />
            </Link>
          </div>
        </>
      );

    case 'elite':
      return (
        <>
          <GuideCards
            twoCol
            items={[
              { title: 'Paketleri Karşılaştır', text: 'Güncel üyelik paketlerini, sürelerini ve tüm kozmetik ayrıcalıklarını tek bakışta incele.', icon: Crown, step: '01' },
              { title: 'Seçkin Koleksiyon', text: 'Elite üyelere özel nadir efektler, plaketler ve hızlandırılmış deneyim ayrıcalıklarını gör.', icon: CheckCircle2, step: '02' },
            ]}
          />
          <div className="mpg-action-row">
            <Link className="mpg-btn-primary" to="/elite-upgrade">
              Elite Paketlerini Gör <ArrowRight size={15} />
            </Link>
          </div>
        </>
      );

    case 'discord':
      return (
        <>
          <GuideCards
            items={[
              { title: 'Doğrulama Kodunu Al', text: 'Hesap ayarlarındaki Discord bağlantı seçeneğinden sana özel tek kullanımlık kod oluştur.', icon: Award, step: '01' },
              { title: 'Komutu Kanala Gönder', text: 'Resmi MahoraPeak Discord sunucusundaki doğrulama kanalına !bagla KOD komutunu yaz.', icon: MessageSquare, step: '02' },
              { title: 'Rollerin Eşlensin', text: 'Bot onay verdiğinde site rütben ve Elite rollerin sunucuya otomatik olarak yansır.', icon: CheckCircle2, step: '03' },
            ]}
          />
          <DiscordCommandBox />
          <div className="mpg-action-row">
            <a className="mpg-btn-primary" href="https://discord.gg/mahorapeak" target="_blank" rel="noreferrer">
              Discord Sunucusuna Katıl <ArrowRight size={15} />
            </a>
          </div>
        </>
      );

    default:
      return <FaqAccordion />;
  }
}

export default function GuidePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const searchRef = useRef(null);

  const requested = location.hash.slice(1);
  const active = TOPICS.find((t) => t.id === requested) || TOPICS[0];

  useSEO({
    title: 'MahoraPeak Rehberi — Kullanım & Sistem El Kitabı',
    description: 'XP hesaplayıcı, rütbe sistemi, başarımlar, Aura Pazarı özel yazı tipleri, Elite ve Discord bağlantısı için kapsamlı MahoraPeak rehberi.',
    url: 'https://mahorapeak.com.tr/rehber',
  });

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return [];
    return TOPICS.filter((t) =>
      normalize(
        `${t.title} ${t.description} ${t.keywords} ${t.id === 'faq' ? FAQS.flat().join(' ') : ''}`
      ).includes(q)
    );
  }, [query]);

  const selectTopic = useCallback((id) => {
    setQuery('');
    navigate({ pathname: location.pathname, hash: `#${id}` });
  }, [location.pathname, navigate]);

  const ActiveIcon = active.icon;

  return (
    <main className="mpg-page" id="guide-top">
      <div className="mpg-paper-grid" aria-hidden="true" />

      {/* 1. EDITORIAL CODEX MASTHEAD */}
      <header className="mpg-masthead">
        <div className="mpg-shell">
          <div className="mpg-masthead-grid">
            <div>
              <div className="mpg-seal-pill">
                <span className="mpg-seal-dot" />
                <span>MahoraPeak Codex • Kullanım Rehberi</span>
              </div>
              <h1 className="mpg-title">
                MahoraPeak <span className="mpg-ember-text">El Kitabı</span>
              </h1>
              <p className="mpg-subtitle">
                XP ve rütbe sisteminden özel yazı tiplerine, Discord eşleştirmesinden hesaplayıcıya kadar platformdaki tüm özelliklerin sade ve anlaşılır rehberi.
              </p>

              <label className="mpg-search">
                <Search size={18} />
                <input
                  ref={searchRef}
                  id="guide-search"
                  name="guide-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rehberde konu ara (ör. XP, font, Discord, Elite)..."
                  aria-label="Rehberde ara"
                />
                {query ? (
                  <button type="button" className="mpg-search-clear" onClick={() => setQuery('')} aria-label="Aramayı temizle">
                    <X size={13} />
                  </button>
                ) : (
                  <kbd className="mpg-search-kbd">/</kbd>
                )}
              </label>
            </div>

            <div className="mpg-quick-grid" aria-label="Hızlı erişim konuları">
              {QUICK_JUMPS.map((item) => {
                const QIcon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="mpg-quick-card"
                    onClick={() => selectTopic(item.id)}
                  >
                    <div className="mpg-quick-top">
                      <span className="mpg-quick-icon"><QIcon size={17} /></span>
                      <span className="mpg-quick-num">{item.num}</span>
                    </div>
                    <strong>{item.title}</strong>
                    <small>{item.sub}</small>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* 2. 2-COLUMN CODEX WORKSPACE */}
      <div className="mpg-shell">
        <div className="mpg-workspace">
          <aside className="mpg-sidebar" aria-label="Rehber bölümleri">
            <div className="mpg-nav-label">İçindekiler • 8 Bölüm</div>
            <nav className="mpg-nav-list">
              {TOPICS.map((topic) => {
                const Icon = topic.icon;
                const isCurrent = !query.trim() && active.id === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    className="mpg-nav-item"
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={() => selectTopic(topic.id)}
                  >
                    <span className="mpg-nav-idx">{topic.num}</span>
                    <Icon size={16} />
                    <span>{topic.title}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          <section className="mpg-stage" key={query.trim() ? 'search' : active.id}>
            {query.trim() ? (
              <>
                <div className="mpg-stage-head">
                  <div>
                    <span className="mpg-chapter-tag">Arama Sonuçları</span>
                    <h2>“{query.trim()}” için eşleşmeler</h2>
                    <p>{results.length} rehber bölümü bulundu.</p>
                  </div>
                </div>
                {results.length > 0 ? (
                  <div className="mpg-search-results">
                    {results.map((t) => {
                      const RIcon = t.icon;
                      return (
                        <button key={t.id} type="button" className="mpg-result-btn" onClick={() => selectTopic(t.id)}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <span className="mpg-card-icon"><RIcon size={17} /></span>
                            <div>
                              <strong>{t.title}</strong>
                              <small>{t.description}</small>
                            </div>
                          </div>
                          <ArrowRight size={16} style={{ color: 'var(--mpg-amber-bright)', flexShrink: 0 }} />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ color: 'var(--mpg-muted)', fontSize: 14 }}>
                    Bu aramayla eşleşen bir rehber konusu bulunamadı. Farklı bir anahtar kelime deneyebilirsin.
                  </p>
                )}
              </>
            ) : (
              <>
                <div className="mpg-stage-head">
                  <div>
                    <span className="mpg-chapter-tag">Bölüm {active.num} • MahoraPeak Codex</span>
                    <h2>{active.title}</h2>
                    <p>{active.description}</p>
                  </div>
                  <div className="mpg-stage-emblem" aria-hidden="true">
                    <ActiveIcon size={26} />
                  </div>
                </div>

                <TopicContent id={active.id} onSelectTopic={selectTopic} />
              </>
            )}
          </section>
        </div>

        {/* 3. BOTTOM SUPPORT CONCIERGE BAR */}
        <aside className="mpg-support-bar">
          <div className="mpg-support-left">
            <div className="mpg-stage-emblem" style={{ width: 44, height: 44 }}>
              <HelpCircle size={20} />
            </div>
            <div>
              <strong>Aradığın cevabı bulamadın mı?</strong>
              <p>Destek ekibimize doğrudan ulaşabilir veya cihazına uygun uygulamayı indirebilirsin.</p>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <Link to="/indir" className="mpg-btn-outline">
              <Smartphone size={15} /> Uygulamayı İndir
            </Link>
            <Link to="/iletisim" className="mpg-btn-primary">
              İletişim <ArrowRight size={15} />
            </Link>
          </div>
        </aside>
      </div>
    </main>
  );
}
