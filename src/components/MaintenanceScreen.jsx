import { useReducedMotion } from 'framer-motion';
import { motion } from 'framer-motion';
import { ArrowUpRight, BookOpen, LockKeyhole, Snowflake, Sparkles, Wrench } from 'lucide-react';

const snow = Array.from({ length: 34 }, (_, index) => ({
  id: index,
  left: `${(index * 29 + 7) % 100}%`,
  size: `${3 + (index % 4)}px`,
  duration: `${11 + (index % 12)}s`,
  delay: `${-(index % 17)}s`,
  drift: `${(index % 2 ? 1 : -1) * (18 + (index % 5) * 11)}px`,
}));

export default function MaintenanceScreen({ onAuthOpen }) {
  const reduceMotion = useReducedMotion();
  const reveal = (delay = 0) => reduceMotion
    ? { initial: false }
    : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.65, delay, ease: 'easeOut' } };

  return (
    <main className="mp-holiday">
      <style>{`
        .mp-holiday {
          --holiday-ink: #0a0812;
          --holiday-panel: rgba(18, 14, 29, .82);
          --holiday-line: rgba(190, 164, 255, .22);
          --holiday-lilac: #cbb6ff;
          --holiday-cyan: #8fe9ff;
          position: relative;
          isolation: isolate;
          display: grid;
          min-height: 100vh;
          min-height: 100dvh;
          overflow-x: clip;
          overflow-y: auto;
          place-items: center;
          padding: 112px 24px 78px;
          color: #f7f4ff;
          background: var(--holiday-ink);
          font-family: Inter, 'Segoe UI', system-ui, sans-serif;
        }
        .mp-holiday *, .mp-holiday *::before, .mp-holiday *::after { box-sizing: border-box; }
        .mp-holiday-photo-bg { position: absolute; inset: -3%; z-index: -3; background: url('/seasonal/snowy-arch.webp') center 52% / cover no-repeat; filter: brightness(.68) saturate(.72); animation: mp-holiday-photo-drift 36s ease-in-out infinite alternate; }
        @keyframes mp-holiday-photo-drift { to { transform: scale(1.045); } }
        .mp-holiday-vignette { position: absolute; inset: 0; z-index: -2; background: linear-gradient(180deg, rgba(7,6,12,.57), rgba(7,6,12,.5) 26%, rgba(7,6,12,.63) 70%, rgba(7,6,12,.9)), linear-gradient(115deg, rgba(51,31,88,.23), rgba(7,6,12,.15) 48%, rgba(19,50,70,.24)); }
        .mp-holiday-glow { position: absolute; z-index: -1; width: min(82vw, 960px); aspect-ratio: 1; left: 50%; top: 47%; transform: translate(-50%,-50%); border-radius: 50%; pointer-events: none; background: radial-gradient(circle, rgba(102,62,171,.28), rgba(59,44,112,.14) 38%, transparent 70%); filter: blur(16px); animation: mp-holiday-breathe 8s ease-in-out infinite; }
        @keyframes mp-holiday-breathe { 50% { opacity: .65; transform: translate(-50%,-50%) scale(1.08); } }
        .mp-holiday-snow { position: absolute; z-index: 0; inset: 0; overflow: hidden; pointer-events: none; }
        .mp-holiday-flake { position: absolute; top: -12px; border-radius: 50%; background: #e6f8ff; box-shadow: 0 0 9px rgba(146,226,255,.7); opacity: .68; animation: mp-holiday-fall linear infinite; }
        @keyframes mp-holiday-fall { to { transform: translate3d(var(--drift), 112vh, 0); opacity: .12; } }
        .mp-holiday-top { position: absolute; z-index: 3; top: 0; right: 0; left: 0; display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 20px clamp(22px, 5vw, 72px); }
        .mp-holiday-logo { display: block; width: clamp(178px, 19vw, 255px); height: auto; filter: drop-shadow(0 0 19px rgba(160,111,255,.45)); }
        .mp-holiday-topnote { display: flex; align-items: center; gap: 9px; color: #ded5ef; font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
        .mp-holiday-topnote svg { color: var(--holiday-cyan); filter: drop-shadow(0 0 9px rgba(143,233,255,.7)); }
        .mp-holiday-garland-photo { position: absolute; z-index: 2; top: 0; left: 0; width: 100%; height: clamp(130px, 19vh, 220px); background: linear-gradient(180deg, rgba(7,6,12,.16), rgba(7,6,12,.06) 48%, transparent), url('/seasonal/winter-garland.webp') center 45% / cover no-repeat; opacity: .8; filter: brightness(.76) saturate(.78); mask-image: linear-gradient(to bottom, #000 0%, #000 62%, transparent 100%); pointer-events: none; }
        @keyframes mp-holiday-glint { 50% { opacity: .48; transform: scale(.78); } }
        .mp-holiday-corner-photo { position: absolute; z-index: 1; bottom: -14px; width: clamp(210px, 24vw, 390px); height: clamp(160px, 29vh, 320px); object-fit: cover; opacity: .54; filter: brightness(.46) saturate(.78) contrast(1.04); mask-image: linear-gradient(to top, #000 20%, rgba(0,0,0,.8) 60%, transparent 100%); pointer-events: none; }
        .mp-holiday-corner-left { left: -20px; object-position: left center; mask-image: linear-gradient(to top, #000 8%, rgba(0,0,0,.82) 55%, transparent 100%), linear-gradient(to right, #000 65%, transparent 100%); mask-composite: intersect; }
        .mp-holiday-corner-right { right: -20px; object-position: right center; mask-image: linear-gradient(to top, #000 8%, rgba(0,0,0,.82) 55%, transparent 100%), linear-gradient(to left, #000 65%, transparent 100%); mask-composite: intersect; }
        .mp-holiday-content { position: relative; z-index: 2; width: min(100%, 700px); margin: auto; text-align: center; }
        .mp-holiday-status { display: inline-flex; align-items: center; gap: 9px; padding: 9px 14px; border: 1px solid rgba(191,164,255,.3); border-radius: 999px; background: rgba(16,12,28,.66); box-shadow: 0 0 30px rgba(135,87,213,.16), inset 0 1px rgba(255,255,255,.06); color: #e5dafa; font-size: 11px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; backdrop-filter: blur(15px); }
        .mp-holiday-status svg { color: var(--holiday-cyan); }
        .mp-holiday-status-dot { width: 7px; height: 7px; border-radius: 50%; background: #a8f0ff; box-shadow: 0 0 12px #83dcff; animation: mp-holiday-glint 1.7s infinite; }
        .mp-holiday-title { margin: 22px 0 14px; font-family: 'Clash Display', Inter, system-ui, sans-serif; font-size: clamp(42px, 7.1vw, 82px); font-weight: 800; letter-spacing: -.065em; line-height: .99; text-wrap: balance; text-shadow: 0 8px 45px rgba(5,3,12,.62); }
        .mp-holiday-title-accent { display: block; margin-top: 7px; color: transparent; background: linear-gradient(95deg, #d4bdff 4%, #9beaff 48%, #ad8cff 90%); -webkit-background-clip: text; background-clip: text; filter: drop-shadow(0 0 24px rgba(132,112,239,.4)); }
        .mp-holiday-lead { max-width: 590px; margin: 0 auto; color: #d0c9dd; font-size: clamp(15px, 1.65vw, 18px); line-height: 1.68; text-wrap: pretty; }
        .mp-holiday-panel { width: min(100%, 620px); margin: 27px auto 0; padding: 7px 23px; overflow: hidden; border: 1px solid var(--holiday-line); border-radius: 18px; background: linear-gradient(130deg, rgba(23,18,37,.88), rgba(11,9,18,.89)); box-shadow: 0 25px 80px rgba(0,0,0,.34), 0 0 40px rgba(132,94,205,.1), inset 0 1px rgba(255,255,255,.055); backdrop-filter: blur(20px); text-align: left; }
        .mp-holiday-row { display: grid; grid-template-columns: 142px minmax(0,1fr); gap: 12px; align-items: start; padding: 14px 1px; border-bottom: 1px solid rgba(233,225,255,.1); }
        .mp-holiday-row:last-child { border-bottom: 0; }
        .mp-holiday-row-label { display: flex; align-items: center; gap: 9px; color: #f4efff; font-size: 13px; font-weight: 750; }
        .mp-holiday-row-label svg { flex: 0 0 auto; color: var(--holiday-lilac); }
        .mp-holiday-row-copy { color: #bdb5ca; font-size: 13px; line-height: 1.55; }
        .mp-holiday-actions { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 11px; margin-top: 22px; }
        .mp-holiday-button { display: inline-flex; align-items: center; justify-content: center; gap: 9px; min-height: 47px; padding: 0 20px; border: 1px solid rgba(196,171,255,.25); border-radius: 999px; background: rgba(18,14,29,.78); color: #eee8fb; font-size: 13px; font-weight: 750; text-decoration: none; cursor: pointer; transition: transform .2s ease, border-color .2s ease, background .2s ease, box-shadow .2s ease; backdrop-filter: blur(14px); }
        .mp-holiday-button:hover { transform: translateY(-2px); border-color: rgba(182,153,255,.65); background: rgba(45,34,68,.9); box-shadow: 0 9px 28px rgba(135,94,216,.2); }
        .mp-holiday-button-primary { border-color: transparent; background: linear-gradient(105deg, #7552d8, #3678df); box-shadow: 0 8px 24px rgba(107,79,214,.27); }
        .mp-holiday-button-primary:hover { border-color: rgba(255,255,255,.25); background: linear-gradient(105deg, #8a65eb, #458cf2); }
        .mp-holiday-button svg { width: 16px; height: 16px; }
        .mp-holiday-foot { position: absolute; z-index: 2; right: clamp(22px, 5vw, 72px); bottom: 21px; left: clamp(22px, 5vw, 72px); display: flex; align-items: center; justify-content: space-between; gap: 14px; color: rgba(214,205,230,.65); font-size: 11px; }
        .mp-holiday-foot strong { color: #e8dcff; font-weight: 700; }
        @media (max-width: 640px) {
          .mp-holiday { padding: 102px 18px 72px; }
          .mp-holiday-top { padding: 17px 18px; }
          .mp-holiday-logo { width: 166px; }
          .mp-holiday-topnote { display: none; }
          .mp-holiday-garland-photo { height: 106px; background-position: center 35%; }
          .mp-holiday-corner-photo { width: 170px; height: 160px; opacity: .28; }
          .mp-holiday-content { margin-top: 13px; }
          .mp-holiday-title { margin-top: 19px; font-size: clamp(40px, 11vw, 62px); }
          .mp-holiday-lead { font-size: 14px; }
          .mp-holiday-panel { margin-top: 20px; padding: 5px 15px; }
          .mp-holiday-row { grid-template-columns: 1fr; gap: 5px; padding: 11px 0; }
          .mp-holiday-row-copy { padding-left: 25px; font-size: 12px; }
          .mp-holiday-actions { margin-top: 17px; }
          .mp-holiday-button { min-height: 44px; padding-inline: 16px; }
          .mp-holiday-foot { bottom: 16px; font-size: 10px; }
        }
        @media (max-height: 760px) and (min-width: 641px) {
          .mp-holiday { padding-top: 92px; padding-bottom: 58px; }
          .mp-holiday-title { font-size: clamp(40px, 5.8vw, 67px); margin: 16px 0 10px; }
          .mp-holiday-panel { margin-top: 18px; }
          .mp-holiday-row { padding: 10px 1px; }
          .mp-holiday-actions { margin-top: 15px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .mp-holiday *, .mp-holiday *::before, .mp-holiday *::after { scroll-behavior: auto !important; animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
        }
      `}</style>

      <div className="mp-holiday-photo-bg" aria-hidden="true" />
      <div className="mp-holiday-vignette" aria-hidden="true" />
      <div className="mp-holiday-glow" aria-hidden="true" />

      <div className="mp-holiday-snow" aria-hidden="true">
        {snow.map((flake) => (
          <i key={flake.id} className="mp-holiday-flake" style={{ left: flake.left, width: flake.size, height: flake.size, animationDuration: flake.duration, animationDelay: flake.delay, '--drift': flake.drift }} />
        ))}
      </div>

      <div className="mp-holiday-garland-photo" aria-hidden="true" />
      <img className="mp-holiday-corner-photo mp-holiday-corner-left" src="/seasonal/stockings.jpg" alt="" aria-hidden="true" />
      <img className="mp-holiday-corner-photo mp-holiday-corner-right" src="/seasonal/stockings.jpg" alt="" aria-hidden="true" />

      <header className="mp-holiday-top">
        <motion.img {...reveal()} className="mp-holiday-logo" src="/mahorapeaklogov2.webp" alt="MahoraPeak" />
        <motion.div {...reveal(0.08)} className="mp-holiday-topnote"><Sparkles size={15} /> MahoraPeak’te kış güncellemesi</motion.div>
      </header>

      <section className="mp-holiday-content" aria-labelledby="mp-holiday-title">
        <motion.div {...reveal(0.12)} className="mp-holiday-status"><Snowflake size={15} /> Planlı bakım <span className="mp-holiday-status-dot" /></motion.div>
        <motion.h1 {...reveal(0.2)} id="mp-holiday-title" className="mp-holiday-title">
          Yeni hikâyelere
          <span className="mp-holiday-title-accent">hazırlanıyoruz.</span>
        </motion.h1>
        <motion.p {...reveal(0.28)} className="mp-holiday-lead">
          MahoraPeak şu anda kış güncellemesi için bakımda. Okuma deneyimini ve altyapımızı yenileyip yakında yeniden açacağız.
        </motion.p>

        <motion.div {...reveal(0.36)} className="mp-holiday-panel" aria-label="Bakım hakkında bilgiler">
          <div className="mp-holiday-row">
            <div className="mp-holiday-row-label"><Wrench size={16} /> Güncelleme</div>
            <div className="mp-holiday-row-copy">Daha akıcı okuma ve yeni MahoraPeak özellikleri üzerinde çalışıyoruz.</div>
          </div>
          <div className="mp-holiday-row">
            <div className="mp-holiday-row-label"><LockKeyhole size={16} /> Hesabın güvende</div>
            <div className="mp-holiday-row-copy">Profilin, listelerin ve okuma geçmişin korunuyor.</div>
          </div>
          <div className="mp-holiday-row">
            <div className="mp-holiday-row-label"><BookOpen size={16} /> Kaldığın yer</div>
            <div className="mp-holiday-row-copy">Site açıldığında hikâyene kaldığın yerden devam edebilirsin.</div>
          </div>
        </motion.div>

        <motion.div {...reveal(0.44)} className="mp-holiday-actions">
          <a className="mp-holiday-button mp-holiday-button-primary" href="https://discord.gg/mahorapeak" target="_blank" rel="noreferrer">
            MahoraPeak topluluğu <ArrowUpRight size={16} />
          </a>
          <button className="mp-holiday-button" type="button" onClick={() => onAuthOpen?.('login')}>
            Yetkili girişi <LockKeyhole size={15} />
          </button>
        </motion.div>
      </section>

      <footer className="mp-holiday-foot"><span><strong>MahoraPeak</strong> · Hikâyeler kaldığı yerden devam edecek.</span><span>Birazdan yeniden buluşmak üzere ✦</span></footer>
    </main>
  );
}
