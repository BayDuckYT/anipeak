import '../styles/maintenance-screen.css';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight, BookOpen, CalendarDays, Instagram, Lock,
  Palette, RefreshCw, Sparkles, Zap
} from 'lucide-react';

function DiscordIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

const FEATURES = [
  {
    icon: Sparkles,
    tone: 'text-amber-300',
    title: '4K AI Ultra Netlik',
    desc: 'Seçili serilerde yapay zekâ destekli keskin panel yükseltme ve akıcı okuyucu.',
  },
  {
    icon: Palette,
    tone: 'text-violet-300',
    title: '+350 Profil Kozmetiği',
    desc: 'Avatar çerçeveleri, hareketli isim plakaları, profil efektleri ve özel yazı tipleri.',
  },
  {
    icon: BookOpen,
    tone: 'text-sky-300',
    title: 'Kütüphane & Oracle Keşif',
    desc: 'Kaldığın yerden devam et, okuma listeni kur ve ruh hâline göre yeni seriler keşfet.',
  },
  {
    icon: CalendarDays,
    tone: 'text-emerald-300',
    title: 'Yayın Takvimi & Mühürler',
    desc: 'Takip ettiğin serilerin yeni bölümlerini kaçırma, okudukça rütbe ve başarımlar kazan.',
  },
];

export default function MaintenanceScreen() {
  const [reloading, setReloading] = useState(false);

  const handleRefresh = () => {
    setReloading(true);
    window.location.reload();
  };

  return (
    <main className="mp-maint">
      <div className="mp-maint-wall" aria-hidden="true" />
      <div className="mp-maint-shade" aria-hidden="true" />
      <div className="mp-maint-grid" aria-hidden="true" />

      {/* ── TOP HEADER ── */}
      <header className="mp-maint-top">
        <img
          src="/mahorapeak-noel-wordmark-480.webp?v=1"
          alt="MahoraPeak"
          width="480"
          height="160"
          loading="eager"
          fetchPriority="high"
          className="mp-maint-logo"
        />

        <Link to="/admin-login" className="mp-maint-staff" aria-label="Yetkili girişi">
          <Lock size={12} />
          <span>Yetkili Girişi</span>
        </Link>
      </header>

      {/* ── MAIN CENTERPIECE ── */}
      <section className="mp-maint-main" aria-labelledby="mp-maint-title">
        <div className="mp-maint-pill">
          <span className="mp-maint-dot" aria-hidden="true" />
          <span>Erken Erişim · Bakım &amp; Son Hazırlık</span>
        </div>

        <h1 id="mp-maint-title" className="mp-maint-title">
          Kapılar yakında
          <span className="mp-maint-title-accent">zirvede açılıyor.</span>
        </h1>

        <p className="mp-maint-lead">
          Altyapımızı yeniliyor, kütüphanemizi ve 4K AI okuma deneyimimizi son dokunuşlarla yayına hazırlıyoruz. Açılış anında ilk haberdar olmak için topluluğumuza katıl.
        </p>

        {/* Feature Preview Panel */}
        <div className="mp-maint-panel" aria-label="MahoraPeak öne çıkan özellikleri">
          <div className="mp-maint-features">
            {FEATURES.map(({ icon: Icon, tone, title, desc }) => (
              <div key={title} className="mp-maint-feature">
                <div className={`mp-maint-feature-icon ${tone}`}>
                  <Icon size={18} />
                </div>
                <div className="min-w-0">
                  <h2>{title}</h2>
                  <p>{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mp-maint-progress-row">
            <span className="inline-flex items-center gap-1.5">
              <Zap size={13} className="text-amber-300" />
              Altyapı &amp; mobil performans doğrulaması aktif
            </span>
            <span className="text-emerald-300 font-extrabold">Çok Yakında</span>
          </div>
        </div>

        {/* Actions */}
        <div className="mp-maint-actions">
          <a
            href="https://discord.gg/mahorapeak"
            target="_blank"
            rel="noopener noreferrer"
            className="mp-maint-btn mp-maint-btn-primary"
          >
            <DiscordIcon size={17} />
            <span>Discord Topluluğu</span>
            <ArrowUpRight size={15} />
          </a>

          <a
            href="https://www.instagram.com/mahorapeakoffical/"
            target="_blank"
            rel="noopener noreferrer"
            className="mp-maint-btn"
          >
            <Instagram size={16} />
            <span>Instagram</span>
            <ArrowUpRight size={15} />
          </a>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={reloading}
            className="mp-maint-btn"
          >
            <RefreshCw size={15} className={reloading ? 'animate-spin' : ''} />
            <span>{reloading ? 'Kontrol Ediliyor…' : 'Durumu Yenile'}</span>
          </button>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="mp-maint-foot">
        <span><strong>MahoraPeak</strong> · MahoraGlobal bünyesinde geliştiriliyor.</span>
        <span>Yeni nesil manga &amp; manhwa deneyimi ✦</span>
      </footer>
    </main>
  );
}
