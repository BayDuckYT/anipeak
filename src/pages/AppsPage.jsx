import '../styles/apps-page.css';
import { useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Smartphone, Monitor, Download, ShieldCheck, Zap, Bell,
  Moon, ChevronDown, Check, Sparkles, Laptop, AlertCircle,
  RefreshCw, Compass, Copy, CheckCircle2, Keyboard,
  ScreenShare, Layers, ArrowRight, Globe
} from 'lucide-react';
import { useSEO } from '../hooks/useSEO';
import ViewportWindow from '../components/ViewportWindow.jsx';

// Cihaz işletim sistemini otomatik tespit et (önerilen platformu öne çıkarmak için)
function detectUserPlatform() {
  if (typeof navigator === 'undefined') return 'android';
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
  if (/windows/i.test(ua)) return 'windows';
  return 'android';
}

// ── GERÇEK PLATFORM VERİLERİ VE RESMİ İNDİRME LİNKLERİ ──
const PLATFORM_DATA = {
  android: {
    id: 'android',
    name: 'Android APK',
    shortName: 'Android',
    title: 'MahoraPeak Android',
    version: 'v1.2.1',
    status: 'active',
    statusBadge: 'Stabil Sürüm',
    size: '~10 MB',
    os: 'Android 8.0+',
    downloadUrl: 'https://github.com/BayDuckYT/anipeak/releases/download/android-v1.2.1/mahorapeak-android.apk',
    fileName: 'mahorapeak-android.apk',
    tagline: 'AMOLED saf siyah gece modu, anlık bölüm bildirimleri ve sıfır reklam ile cebindeki en hızlı manga deneyimi.',
    icon: Smartphone,
    heroStat: '10 MB',
    heroStatLabel: 'Ultra Hafif Paket',
    steps: [
      {
        num: '01',
        title: 'APK Dosyasını İndir',
        desc: 'Doğrudan İndir butonuna dokunarak resmi GitHub deposundan mahorapeak-android.apk dosyasını telefonuna kaydet.',
      },
      {
        num: '02',
        title: 'Kurulum İznini Onayla',
        desc: 'Dosyayı açtığında telefonun sorarsa "Ayarlar > Bu kaynaktan yüklemeye izin ver" seçeneğini aktif et.',
      },
      {
        num: '03',
        title: 'Giriş Yap ve 4K Oku',
        desc: 'Kurulum saniyeler içinde tamamlanır. Hesabınla giriş yaptığında okuma geçmişin ve XP puanların anında eşitlenir.',
      },
    ],
    features: [
      { icon: Zap, title: 'Hafif ve Anında Açılış', desc: 'Sadece ~10 MB boyut, minimum RAM tüketimi ve akıcı 60 FPS dikey kaydırma.' },
      { icon: Bell, title: 'Anlık Bölüm Bildirimleri', desc: 'Takip ettiğin serilere yeni bölüm eklendiği saniye telefonuna bildirim düşer.' },
      { icon: Moon, title: 'AMOLED Saf Gece Modu', desc: 'Gerçek siyah pikseller pil ömrünü uzatır, gece geç saatlerde gözünü yormaz.' },
      { icon: ShieldCheck, title: 'Sıfır Reklam, Sıfır Yönlendirme', desc: 'Açılır pencereler veya sahte linkler olmadan kesintisiz manga okuma akışı.' },
    ],
    faqs: [
      {
        q: 'APK kurulumu telefonum için güvenli mi?',
        a: 'Evet. İndirme bağlantısı doğrudan resmi GitHub Releases depomuza gider; dosyalarımız zararlı yazılım, izleyici veya gizli reklam kodu içermez.',
      },
      {
        q: 'Yeni güncellemeleri nasıl alırım?',
        a: 'Yeni sürüm yayınlandığında uygulama açılışında otomatik güncelleme uyarısı görünür ve tek dokunuşla en güncel sürüme geçebilirsin.',
      },
      {
        q: 'Hangi Android cihazlar destekleniyor?',
        a: 'Android 8.0 (Oreo) ve üzeri tüm Android telefon ve tabletlerde sorunsuz çalışır.',
      },
    ],
  },
  windows: {
    id: 'windows',
    name: 'Windows (PC)',
    shortName: 'Windows',
    title: 'MahoraPeak Desktop',
    version: 'v1.5.6',
    status: 'active',
    statusBadge: '64-bit Kurulum',
    size: '~65 MB',
    os: 'Windows 10 / 11 (x64)',
    downloadUrl: 'https://github.com/BayDuckYT/anipeak/releases/download/desktop-v1.5.6/MahoraPeak.Desktop_1.5.6_x64-setup.exe',
    fileName: 'MahoraPeak.Desktop_1.5.6_x64-setup.exe',
    tagline: 'Geniş monitörler, klavye kısayolları ve tarayıcı sekmelerinden bağımsız ultra-akıcı 4K masaüstü okuyucusu.',
    icon: Monitor,
    heroStat: '64-BIT',
    heroStatLabel: 'Düşük RAM Mimarisi',
    steps: [
      {
        num: '01',
        title: 'Kurulum Dosyasını İndir',
        desc: 'MahoraPeak.Desktop_1.5.6_x64-setup.exe dosyasını bilgisayarına indir.',
      },
      {
        num: '02',
        title: 'SmartScreen Onayıyla Kur',
        desc: 'Windows SmartScreen uyarısı çıkarsa "Ek Bilgi > Yine de Çalıştır" adımıyla resmi kurulumu başlat.',
      },
      {
        num: '03',
        title: 'Klavye Kısayollarıyla Oku',
        desc: 'Masaüstü kısayolundan tek tıkla aç; F11 tam ekran ve yön tuşlarıyla monitöründe sinematik okuma deneyimi yaşa.',
      },
    ],
    features: [
      { icon: ScreenShare, title: 'Tam Ekran & Ultra-Wide', desc: 'Monitörünün tamamını kaplayan kenarlıksız sinematik manga panel deneyimi.' },
      { icon: Keyboard, title: 'Klavye Kısayolları', desc: 'Sağ/sol ok tuşlarıyla seri sayfa geçişi ve F11 ile tek tuş tam ekran.' },
      { icon: Zap, title: 'Tarayıcıdan Daha Hafif', desc: 'Ağır tarayıcı sekmeleri olmadan düşük RAM ve CPU kullanımıyla yağ gibi akıcılık.' },
      { icon: RefreshCw, title: 'Otomatik Güncelleme', desc: 'Yeni sürümler uygulama içinden tek tıkla iner, tekrar dosya araman gerekmez.' },
    ],
    faqs: [
      {
        q: 'Windows SmartScreen mavi uyarısı çıkarsa ne yapmalıyım?',
        a: 'Yeni çıkan bağımsız masaüstü sürümleri Microsoft tarafından indekslenene kadar SmartScreen uyarısı gösterebilir. "Ek Bilgi" → "Yine de Çalıştır" diyerek güvenle kurabilirsin.',
      },
      {
        q: 'Okuma geçmişim web ve telefonla senkronize mi?',
        a: 'Evet! Hesabına giriş yaptığında kaldığın bölüm, takip ettiğin seriler, kozmetiklerin ve XP puanın tüm cihazlarda anlık eşitlenir.',
      },
      {
        q: 'Windows 10 ve Windows 11 destekliyor mu?',
        a: 'Modern 64-bit Windows 10 ve Windows 11 sistemler için özel olarak optimize edilmiştir.',
      },
    ],
  },
  ios: {
    id: 'ios',
    name: 'iOS / iPadOS',
    shortName: 'iOS / iPad',
    title: 'MahoraPeak iOS',
    version: 'PWA + Yakında',
    status: 'maintenance',
    statusBadge: 'Safari PWA Hazır',
    size: 'App Store Yakında',
    os: 'iOS 15.0+ (iPhone & iPad)',
    downloadUrl: '/',
    fileName: '',
    tagline: 'Resmi App Store sürümü hazırlanırken Safari "Ana Ekrana Ekle" ile çentiksiz tam ekran uygulama deneyimini hemen kullan.',
    icon: Laptop,
    heroStat: 'PWA',
    heroStatLabel: 'Tam Ekran Safari Modu',
    steps: [
      {
        num: '01',
        title: 'Safari ile Siteyi Aç',
        desc: 'iPhone veya iPad cihazında Safari tarayıcısı üzerinden mahorapeak.com.tr adresine gir.',
      },
      {
        num: '02',
        title: 'Paylaş Simgesine Dokun',
        desc: 'Alt araç çubuğundaki Paylaş (kare ve yukarı ok) butonuna dokun.',
      },
      {
        num: '03',
        title: 'Ana Ekrana Ekle',
        desc: '"Ana Ekrana Ekle" seçeneğine bas. Adres çubuğu olmadan tıpkı native uygulama gibi tam ekran açılır.',
      },
    ],
    features: [
      { icon: Compass, title: 'Anında Tam Ekran PWA', desc: 'Safari üzerinden ana ekrana ekleyerek tarayıcı çubukları olmadan hemen okuyabilirsin.' },
      { icon: AlertCircle, title: 'App Store Hazırlığı', desc: 'Resmi iOS & iPadOS native uygulamamız test ve onay sürecindedir.' },
      { icon: Sparkles, title: 'Özel iPad Panel Düzeni', desc: 'Geniş iPad ekranları için çift sayfa ve yüksek çözünürlüklü 4K AI desteği geliyor.' },
      { icon: Bell, title: 'İlk Haberdar Ol', desc: 'App Store sürümü açıldığı gün site içi bildirim ve Discord üzerinden duyurulacak.' },
    ],
    faqs: [
      {
        q: 'iOS uygulaması App Store’a ne zaman gelecek?',
        a: 'Test ve App Store inceleme süreçleri tamamlandığında doğrudan bu sayfadan ve bildirim merkezinden duyurulacaktır.',
      },
      {
        q: 'Şimdilik iPhone’da adres çubuğu olmadan nasıl okurum?',
        a: 'Safari’de Paylaş → "Ana Ekrana Ekle" yaptığında MahoraPeak ana ekranına simge olarak eklenir ve tam ekran açılır.',
      },
    ],
  },
};

export default function AppsPage() {
  const detectedPlatform = useMemo(() => detectUserPlatform(), []);
  const [activePlatform, setActivePlatform] = useState(detectedPlatform);
  const [openFaq, setOpenFaq] = useState(0);
  const [copiedId, setCopiedId] = useState(null);

  const current = PLATFORM_DATA[activePlatform] || PLATFORM_DATA.android;
  const isMaintenance = current.status === 'maintenance';

  useSEO({
    title: 'Uygulamaları İndir — Android APK, Windows & iOS',
    description: 'MahoraPeak resmi Android APK ve Windows masaüstü uygulamalarını doğrudan indir. 4K AI destekli, hızlı ve reklamsız manga okuma deneyimi.',
    url: 'https://mahorapeak.com.tr/indir',
  });

  const handleCopyUrl = useCallback(async (plat) => {
    if (!plat?.downloadUrl || plat.status === 'maintenance') return;
    try {
      await navigator.clipboard.writeText(plat.downloadUrl);
      setCopiedId(plat.id);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      // clipboard blocked fallback
    }
  }, []);

  return (
    <main className="mpa-page" data-platform={current.id} id="apps-top">
      <div className="mpa-blueprint" aria-hidden="true" />
      <div className="mpa-ambient-glow" aria-hidden="true" />

      {/* 1. FLAGSHIP HARDWARE LAUNCH HERO */}
      <section className="mpa-hero" aria-label="MahoraPeak uygulamalarını indir">
        <div className="mpa-shell">
          <div className="mpa-hero-grid">
            <div>
              <div className="mpa-release-pill">
                <span className="mpa-status-dot" />
                <span>Resmi İstemciler • GitHub Doğrulamalı • Ücretsiz</span>
              </div>

              <h1 className="mpa-hero-title">
                MahoraPeak <span className="mpa-title-accent">Her Cihazda Yanında.</span>
              </h1>

              <p className="mpa-hero-sub">{current.tagline}</p>

              {/* Hardware Platform Switcher */}
              <div className="mpa-switcher" role="tablist" aria-label="Platform seçimi">
                {Object.values(PLATFORM_DATA).map((plat) => {
                  const TabIcon = plat.icon;
                  const isActive = activePlatform === plat.id;
                  const isDetected = detectedPlatform === plat.id;
                  return (
                    <button
                      key={plat.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className="mpa-tab"
                      onClick={() => {
                        setActivePlatform(plat.id);
                        setOpenFaq(0);
                      }}
                    >
                      <TabIcon size={16} />
                      <span>{plat.shortName}</span>
                      <span className="mpa-tab-ver">{plat.version}</span>
                      {isDetected && <span className="mpa-detected-tag">• Önerilen</span>}
                    </button>
                  );
                })}
              </div>

              {/* Active Download Card */}
              <div className="mpa-cta-panel" key={current.id}>
                <div className="mpa-cta-meta">
                  <span className="mpa-badge-live">{current.statusBadge}</span>
                  <span>{current.os}</span>
                  <span>•</span>
                  <strong>{current.size}</strong>
                </div>

                <div className="mpa-cta-row">
                  {!isMaintenance ? (
                    <>
                      <a
                        href={current.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mpa-download-btn"
                      >
                        <Download size={18} />
                        <span>{current.name} İndir ({current.version})</span>
                      </a>
                      <button
                        type="button"
                        className="mpa-copy-btn"
                        onClick={() => handleCopyUrl(current)}
                        aria-label="İndirme bağlantısını kopyala"
                      >
                        {copiedId === current.id ? <Check size={15} /> : <Copy size={15} />}
                        <span>{copiedId === current.id ? 'Kopyalandı' : 'Linki Kopyala'}</span>
                      </button>
                    </>
                  ) : (
                    <Link to="/kutuphane" className="mpa-download-btn">
                      <Compass size={18} />
                      <span>Safari ile Hemen Oku</span>
                    </Link>
                  )}
                </div>

                <div className="mpa-file-strip">
                  {!isMaintenance ? (
                    <span>Dosya: <code>{current.fileName}</code></span>
                  ) : (
                    <span>iOS: <code>Safari → Paylaş → Ana Ekrana Ekle</code></span>
                  )}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <ShieldCheck size={13} style={{ color: 'var(--mpa-accent-bright)' }} />
                    Resmi Sürüm
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Live 3D Hardware Showcase */}
            <div className="mpa-stage" aria-hidden="true">
              <div className="mpa-stage-halo" />

              {current.id === 'windows' ? (
                <div className="mpa-desktop" key="win-device">
                  <div className="mpa-win-bar">
                    <span>MahoraPeak Desktop {current.version}</span>
                    <div className="mpa-win-controls">
                      <span /><span /><span />
                    </div>
                  </div>
                  <div className="mpa-win-viewport">
                    <img src="/welcome/one-piece-960.webp" alt="" width="480" height="270" loading="eager" fetchPriority="high" decoding="sync" />
                    <div className="mpa-win-overlay">
                      <span className="mpa-screen-tag">4K AI Masaüstü Okuyucu</span>
                      <div>
                        <strong style={{ display: 'block', fontSize: 22, color: '#fff', fontWeight: 900 }}>One Piece</strong>
                        <span style={{ display: 'block', fontSize: 12, color: '#cbd5e1', marginTop: 4 }}>
                          Tam ekran okuma • Anlık bulut senkronizasyonu
                        </span>
                      </div>
                      <div className="mpa-win-keys">
                        <kbd>←</kbd><kbd>→</kbd><kbd>F11</kbd>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mpa-phone" key={current.id}>
                  <div className="mpa-phone-screen">
                    <div className="mpa-phone-notch" />
                    <div className="mpa-screen-hero">
                      <img
                        src={current.id === 'android' ? '/welcome/solo-leveling-banner.webp' : '/welcome/jujutsu-kaisen-960.webp'}
                        alt=""
                        width="320"
                        height="200"
                        loading="eager"
                        fetchPriority="high"
                        decoding="sync"
                      />
                      <div className="mpa-screen-hero-grad">
                        <span className="mpa-screen-tag">
                          {current.id === 'android' ? 'AMOLED • 4K AI' : 'Safari PWA • Tam Ekran'}
                        </span>
                        <strong>{current.id === 'android' ? 'Solo Leveling' : 'Jujutsu Kaisen'}</strong>
                        <span>{current.id === 'android' ? 'Kaldığın yerden devam et • Böl. 179' : 'Çentiksiz tam ekran okuma'}</span>
                      </div>
                    </div>
                    <div className="mpa-screen-body">
                      <div className="mpa-screen-row">
                        <div className="mpa-mini-thumb">
                          <img src="/welcome/one-piece-960.webp" alt="" width="160" height="90" loading="lazy" decoding="async" />
                        </div>
                        <div className="mpa-mini-thumb">
                          <img src="/welcome/coffee-thief-banner.webp" alt="" width="160" height="90" loading="lazy" decoding="async" />
                        </div>
                      </div>
                      <div className="mpa-screen-cta">
                        {current.id === 'android' ? 'Okumaya Devam Et' : 'Ana Ekrana Eklendi ✓'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="mpa-float-chip mpa-float-chip--top">
                <Zap size={15} />
                <span>{current.heroStat} • {current.heroStatLabel}</span>
              </div>
              <div className="mpa-float-chip mpa-float-chip--bot">
                <ShieldCheck size={15} />
                <span>0 Reklam • Bulut Eşitleme</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mpa-shell">
        {/* 2. APPLE-STYLE BENTO FEATURE MATRIX */}
        <ViewportWindow estimatedHeight={460}>
          <section className="mpa-section" aria-label="Öne çıkan uygulama özellikleri">
          <div className="mpa-sec-head">
            <div>
              <span className="mpa-sec-kicker"><Sparkles size={13} /> {current.title} Özellikleri</span>
              <h2 className="mpa-sec-title">Sadece bir tarayıcı değil, saf okuma motoru.</h2>
            </div>
          </div>

          <div className="mpa-bento">
            <article className="mpa-bento-card mpa-bento-card--wide">
              <div>
                <div className="mpa-bento-icon">
                  {current.id === 'windows' ? <Keyboard size={20} /> : current.id === 'ios' ? <Compass size={20} /> : <Bell size={20} />}
                </div>
                <h3>{current.features[1].title}</h3>
                <p>{current.features[1].desc}</p>
              </div>
              {current.id === 'windows' ? (
                <div className="mpa-push-demo">
                  <div className="mpa-push-dot"><Keyboard size={16} /></div>
                  <div style={{ flex: 1 }}>
                    <strong>Anlık Klavye Kontrolü</strong>
                    <div className="mpa-win-keys" style={{ marginTop: 6, flexWrap: 'wrap' }}>
                      <kbd>← Önceki</kbd>
                      <kbd>→ Sonraki</kbd>
                      <kbd>F11 Tam Ekran</kbd>
                    </div>
                  </div>
                </div>
              ) : current.id === 'ios' ? (
                <div className="mpa-push-demo">
                  <div className="mpa-push-dot"><Compass size={16} /></div>
                  <div>
                    <strong>Safari Tam Ekran Modu</strong>
                    <span>Paylaş → Ana Ekrana Ekle ile adres çubuğu olmadan oku</span>
                  </div>
                </div>
              ) : (
                <div className="mpa-push-demo">
                  <div className="mpa-push-dot"><Sparkles size={16} /></div>
                  <div>
                    <strong>Yeni Bölüm Yayında!</strong>
                    <span>Takip ettiğin seride yeni bölüm 4K AI kalitesiyle açıldı • Şimdi</span>
                  </div>
                </div>
              )}
            </article>

            <article className="mpa-bento-card mpa-bento-card--tall">
              <div>
                <div className="mpa-bento-icon"><Zap size={20} /></div>
                <h3>{current.features[0].title}</h3>
                <p>{current.features[0].desc}</p>
              </div>
              <div className="mpa-big-stat">
                0 REKLAM
                <small>{current.size} • Saf Performans</small>
              </div>
            </article>

            <article className="mpa-bento-card mpa-bento-card--half">
              <div>
                <div className="mpa-bento-icon"><Moon size={20} /></div>
                <h3>{current.features[2].title}</h3>
                <p>{current.features[2].desc}</p>
              </div>
            </article>

            <article className="mpa-bento-card mpa-bento-card--half">
              <div>
                <div className="mpa-bento-icon"><Layers size={20} /></div>
                <h3>Anlık Bulut Senkronizasyonu</h3>
                <p>Okuduğun bölüm, XP seviyen, kozmetiklerin ve favori listen tüm cihazlarında otomatik eşitlenir.</p>
              </div>
              <div className="mpa-sync-strip">
                <span className="mpa-sync-node"><Globe size={13} /> Web</span>
                <span className="mpa-sync-node"><Smartphone size={13} /> Android</span>
                <span className="mpa-sync-node"><Monitor size={13} /> Windows</span>
              </div>
            </article>
          </div>
        </section>
        </ViewportWindow>

        {/* 3. ALL PLATFORMS SIDE-BY-SIDE QUICK DOWNLOADS */}
        <ViewportWindow estimatedHeight={340}>
          <section className="mpa-section" aria-label="Tüm platform indirmeleri">
          <div className="mpa-sec-head">
            <div>
              <span className="mpa-sec-kicker"><Download size={13} /> Tüm Sürümler</span>
              <h2 className="mpa-sec-title">Diğer cihazlarına da tek tıkla kur.</h2>
            </div>
          </div>

          <div className="mpa-matrix">
            {Object.values(PLATFORM_DATA).map((plat) => {
              const PIcon = plat.icon;
              return (
                <article key={plat.id} className="mpa-plat-card" data-active={activePlatform === plat.id}>
                  <div>
                    <div className="mpa-plat-head" style={{ marginBottom: 14 }}>
                      <div className="mpa-plat-title">
                        <PIcon size={20} style={{ color: 'var(--mpa-accent-bright)' }} />
                        <h3>{plat.name}</h3>
                      </div>
                      <span className="mpa-tab-ver">{plat.version}</span>
                    </div>
                    <ul className="mpa-plat-specs">
                      <li><CheckCircle2 size={14} /> {plat.os}</li>
                      <li><CheckCircle2 size={14} /> Boyut: {plat.size}</li>
                      <li><CheckCircle2 size={14} /> {plat.statusBadge}</li>
                    </ul>
                  </div>

                  {plat.status === 'active' ? (
                    <a
                      href={plat.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mpa-plat-action"
                    >
                      <Download size={14} /> Doğrudan İndir
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="mpa-plat-action"
                      onClick={() => {
                        setActivePlatform('ios');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      <ArrowRight size={14} /> Safari Kurulumunu Gör
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>
        </ViewportWindow>

        {/* 4. 3-STEP CONNECTED INSTALLATION TIMELINE */}
        <ViewportWindow estimatedHeight={280}>
          <section className="mpa-section" aria-label="Kurulum adımları">
          <div className="mpa-sec-head">
            <div>
              <span className="mpa-sec-kicker"><CheckCircle2 size={13} /> Hızlı Kurulum</span>
              <h2 className="mpa-sec-title">{current.name} için 3 kolay adım.</h2>
            </div>
          </div>

          <div className="mpa-steps-grid">
            {current.steps.map((st) => (
              <div key={st.num} className="mpa-step-card">
                <div className="mpa-step-num">{st.num}</div>
                <h4>{st.title}</h4>
                <p>{st.desc}</p>
              </div>
            ))}
          </div>
        </section>
        </ViewportWindow>

        {/* 5. PLATFORM FAQ ACCORDION */}
        <ViewportWindow estimatedHeight={360}>
          <section className="mpa-section" aria-label="Sıkça sorulan sorular">
          <div className="mpa-sec-head">
            <div>
              <span className="mpa-sec-kicker"><ShieldCheck size={13} /> Yardım & Güvenlik</span>
              <h2 className="mpa-sec-title">Sıkça sorulan sorular</h2>
              <p className="mpa-sec-sub">{current.name} kurulumu ve güvenliği hakkında merak edilenler.</p>
            </div>
          </div>

          <div className="mpa-faq-list">
            {current.faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="mpa-faq-item" data-open={isOpen}>
                  <button
                    type="button"
                    className="mpa-faq-btn"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                  >
                    <span>{faq.q}</span>
                    <ChevronDown size={17} />
                  </button>
                  {isOpen && <div className="mpa-faq-ans">{faq.a}</div>}
                </div>
              );
            })}
          </div>
        </section>
        </ViewportWindow>

        {/* 6. BOTTOM OFFICIAL TRUST CALLOUT */}
        <aside className="mpa-trust-bar">
          <div className="mpa-trust-left">
            <div className="mpa-bento-icon" style={{ marginBottom: 0 }}>
              <ShieldCheck size={20} />
            </div>
            <div>
              <strong>Resmi MahoraPeak GitHub Releases Dağıtımı</strong>
              <p>Tüm Android APK ve Windows sürümleri doğrudan resmi depomuzdan, reklam ve izleyici olmadan sunulur.</p>
            </div>
          </div>
          <Link to="/kutuphane" className="mpa-plat-action">
            Web’de Okumaya Devam Et <ArrowRight size={14} />
          </Link>
        </aside>
      </div>
    </main>
  );
}
