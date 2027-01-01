import '../styles/maintenance-screen.css';
import { useEffect, useState } from 'react';
import {
  ArrowUpRight, Award, BookOpen, Clock, Instagram,
  Palette, RefreshCw, Sparkles, Zap
} from 'lucide-react';

// Erken Erişim Resmi Açılış: 9 Ocak 2027 Cumartesi · 20:00 (TSİ / UTC+03:00)
const LAUNCH_START_MS = new Date('2026-12-31T20:00:00+03:00').getTime();
const LAUNCH_TARGET_MS = new Date('2027-01-09T20:00:00+03:00').getTime();

const DISCORD_URL = 'https://discord.gg/mahorapeak';
const INSTAGRAM_URL = 'https://www.instagram.com/mahorapeak.official/';

function DiscordIcon({ size = 17 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

const HIGHLIGHTS = [
  { icon: Sparkles, tone: 'text-amber-300', label: '4K AI Ultra Netlik' },
  { icon: Palette, tone: 'text-violet-300', label: '+350 Profil Kozmetiği' },
  { icon: BookOpen, tone: 'text-sky-300', label: 'Reklamsız Kütüphane' },
  { icon: Award, tone: 'text-emerald-300', label: 'Rütbe & Mühür Sistemi' },
];

function computeRemaining(nowMs) {
  const diff = Math.max(0, LAUNCH_TARGET_MS - nowMs);
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const totalSpan = Math.max(1, LAUNCH_TARGET_MS - LAUNCH_START_MS);
  const elapsed = Math.min(totalSpan, Math.max(0, nowMs - LAUNCH_START_MS));
  const progressPct = Math.min(100, Math.max(6, Math.round((elapsed / totalSpan) * 100)));

  return { launched: diff === 0, days, hours, minutes, seconds, progressPct };
}

const pad2 = (n) => String(n).padStart(2, '0');

export default function MaintenanceScreen() {
  const [timeLeft, setTimeLeft] = useState(() => computeRemaining(Date.now()));
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    const tick = () => setTimeLeft(computeRemaining(Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleRefresh = () => {
    setReloading(true);
    window.location.reload();
  };

  return (
    <div className="mp-maint">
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

        <div className="mp-maint-date-chip">
          <span className="mp-maint-dot" aria-hidden="true" />
          <span>9 Ocak Cumartesi · 20:00 TSİ</span>
        </div>
      </header>

      {/* ── ZERO-SCROLL SPLIT LAUNCH STAGE ── */}
      <section className="mp-maint-stage" aria-labelledby="mp-maint-title">
        {/* Left: Editorial Copy + Micro-Pills + Actions */}
        <div className="mp-maint-copy">
          <div className="mp-maint-eyebrow">
            <span className="mp-maint-eyebrow-line" aria-hidden="true" />
            <span>Erken Erişim Lansmanı</span>
          </div>

          <h1 id="mp-maint-title" className="mp-maint-title">
            Zirve için{' '}
            <span className="mp-maint-title-accent">geri sayım.</span>
          </h1>

          <p className="mp-maint-lead">
            4K AI okuma motoru, +350 profil kozmetiği ve reklamsız kütüphanemizle kapılarımızı açıyoruz. Açılış anında ilk haberdar olan sen ol.
          </p>

          <div className="mp-maint-pills" aria-label="Öne çıkan özellikler">
            {HIGHLIGHTS.map(({ icon: Icon, tone, label }) => (
              <div key={label} className="mp-maint-pill-item">
                <Icon size={15} className={`${tone} shrink-0`} />
                <span className="truncate">{label}</span>
              </div>
            ))}
          </div>

          <div className="mp-maint-actions">
            <a
              href={DISCORD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mp-maint-btn mp-maint-btn-discord"
            >
              <DiscordIcon size={17} />
              <span>Discord’a Katıl</span>
              <ArrowUpRight size={15} />
            </a>

            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mp-maint-btn"
            >
              <Instagram size={15} />
              <span>@mahorapeak.official</span>
              <ArrowUpRight size={14} />
            </a>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={reloading}
              aria-label="Durumu yenile"
              title="Durumu yenile"
              className="mp-maint-btn mp-maint-btn-icon"
            >
              <RefreshCw size={15} className={reloading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Right: Sculptural Live Countdown Monolith */}
        <aside className="mp-monolith" aria-label="Erken erişim canlı geri sayım">
          <div className="mp-monolith-head">
            <span className="mp-monolith-label">Resmî Açılışa Kalan</span>
            <span className="mp-monolith-live">
              <span className="mp-maint-dot" aria-hidden="true" />
              Canlı
            </span>
          </div>

          {timeLeft.launched ? (
            <div className="py-8 text-center">
              <div className="text-2xl font-black text-emerald-300">Kapılar Açıldı!</div>
              <p className="mt-2 text-xs text-slate-300">
                Erken erişim başladı — girmek için sayfayı yenile.
              </p>
            </div>
          ) : (
            <div className="mp-cd-grid" role="timer" aria-live="off">
              <div className="mp-cd-tile">
                <span className="mp-cd-num">{pad2(timeLeft.days)}</span>
                <span className="mp-cd-unit">Gün</span>
              </div>
              <div className="mp-cd-tile">
                <span className="mp-cd-num">{pad2(timeLeft.hours)}</span>
                <span className="mp-cd-unit">Saat</span>
              </div>
              <div className="mp-cd-tile">
                <span className="mp-cd-num">{pad2(timeLeft.minutes)}</span>
                <span className="mp-cd-unit">Dakika</span>
              </div>
              <div className="mp-cd-tile is-seconds">
                <span className="mp-cd-num">{pad2(timeLeft.seconds)}</span>
                <span className="mp-cd-unit">Saniye</span>
              </div>
            </div>
          )}

          <div className="mp-monolith-foot">
            <div className="mp-monolith-meta">
              <span className="inline-flex items-center gap-1.5">
                <Clock size={13} className="text-amber-300" />
                <span>9 Ocak Cumartesi · 20:00 (TSİ)</span>
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-300 font-extrabold">
                <Zap size={12} />%{timeLeft.progressPct}
              </span>
            </div>
            <div className="mp-cd-bar-track" aria-hidden="true">
              <div className="mp-cd-bar-fill" style={{ width: `${timeLeft.progressPct}%` }} />
            </div>
          </div>
        </aside>
      </section>

      {/* ── COMPACT FOOTER ── */}
      <footer className="mp-maint-foot">
        <span><strong>MahoraPeak</strong> · MahoraGlobal</span>
        <span>9 Ocak 20:00’de zirvede görüşürüz ✦</span>
      </footer>
    </div>
  );
}
