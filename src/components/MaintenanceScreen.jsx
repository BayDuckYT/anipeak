import { useReducedMotion } from 'framer-motion';
import { motion } from 'framer-motion';
import { ArrowUpRight, BookOpen, LockKeyhole, Snowflake, Sparkles, Wrench } from 'lucide-react';

const coverPaths = Array.from({ length: 28 }, (_, index) => `/welcome/covers/${String(index + 1).padStart(2, '0')}.webp`);
const wallRows = Array.from({ length: 4 }, (_, row) =>
  Array.from({ length: 18 }, (_, column) => coverPaths[(row * 7 + column) % coverPaths.length]),
);
const snow = Array.from({ length: 34 }, (_, index) => ({
  id: index,
  left: `${(index * 29 + 7) % 100}%`,
  size: `${3 + (index % 4)}px`,
  duration: `${11 + (index % 12)}s`,
  delay: `${-(index % 17)}s`,
  drift: `${(index % 2 ? 1 : -1) * (18 + (index % 5) * 11)}px`,
}));
const bulbs = Array.from({ length: 17 }, (_, index) => index);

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
        .mp-holiday-wall { position: absolute; inset: -11%; z-index: -3; display: flex; flex-direction: column; justify-content: center; gap: 15px; overflow: hidden; transform: rotate(-5deg) scale(1.13); opacity: .68; }
        .mp-holiday-wall-row { display: flex; width: max-content; gap: 13px; animation: mp-holiday-pan 88s linear infinite; }
        .mp-holiday-wall-row:nth-child(even) { animation-direction: reverse; animation-duration: 104s; }
        .mp-holiday-wall-row img { display: block; width: clamp(120px, 11vw, 195px); height: clamp(160px, 15vw, 250px); border: 1px solid rgba(211, 195, 255, .25); border-radius: 12px; object-fit: cover; filter: saturate(.82) brightness(.72); }
        @keyframes mp-holiday-pan { to { transform: translateX(-20%); } }
        .mp-holiday-vignette { position: absolute; inset: 0; z-index: -2; background: linear-gradient(180deg, rgba(7,6,12,.64), rgba(7,6,12,.36) 26%, rgba(7,6,12,.55) 70%, rgba(7,6,12,.88)), radial-gradient(ellipse at 50% 48%, rgba(18,12,33,.18), rgba(7,6,12,.72) 78%); }
        .mp-holiday-glow { position: absolute; z-index: -1; width: min(82vw, 960px); aspect-ratio: 1; left: 50%; top: 47%; transform: translate(-50%,-50%); border-radius: 50%; pointer-events: none; background: radial-gradient(circle, rgba(102,62,171,.28), rgba(59,44,112,.14) 38%, transparent 70%); filter: blur(16px); animation: mp-holiday-breathe 8s ease-in-out infinite; }
        @keyframes mp-holiday-breathe { 50% { opacity: .65; transform: translate(-50%,-50%) scale(1.08); } }
        .mp-holiday-snow { position: absolute; z-index: 0; inset: 0; overflow: hidden; pointer-events: none; }
        .mp-holiday-flake { position: absolute; top: -12px; border-radius: 50%; background: #e6f8ff; box-shadow: 0 0 9px rgba(146,226,255,.7); opacity: .68; animation: mp-holiday-fall linear infinite; }
        @keyframes mp-holiday-fall { to { transform: translate3d(var(--drift), 112vh, 0); opacity: .12; } }
        .mp-holiday-top { position: absolute; z-index: 3; top: 0; right: 0; left: 0; display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 20px clamp(22px, 5vw, 72px); }
        .mp-holiday-logo { display: block; width: clamp(178px, 19vw, 255px); height: auto; filter: drop-shadow(0 0 19px rgba(160,111,255,.45)); }
        .mp-holiday-topnote { display: flex; align-items: center; gap: 9px; color: #ded5ef; font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
        .mp-holiday-topnote svg { color: var(--holiday-cyan); filter: drop-shadow(0 0 9px rgba(143,233,255,.7)); }
        .mp-holiday-garland { position: absolute; z-index: 2; top: 0; left: 0; width: 100%; height: 105px; overflow: hidden; pointer-events: none; }
        .mp-holiday-wire { position: absolute; top: -34px; left: -4%; width: 108%; height: 100px; border-bottom: 2px solid rgba(211,190,255,.74); border-radius: 0 0 50% 50%; filter: drop-shadow(0 0 5px rgba(181,154,255,.5)); }
        .mp-holiday-bulb { position: absolute; width: 8px; height: 11px; border-radius: 50%; background: #d8f8ff; box-shadow: 0 0 8px 3px rgba(143,233,255,.65), 0 0 20px 5px rgba(143,233,255,.22); animation: mp-holiday-glint 2.4s ease-in-out infinite; }
        .mp-holiday-bulb:nth-child(3n) { background: #d7bdff; box-shadow: 0 0 9px 3px rgba(194,149,255,.7), 0 0 21px 5px rgba(194,149,255,.22); }
        @keyframes mp-holiday-glint { 50% { opacity: .48; transform: scale(.78); } }
        .mp-holiday-ornaments { position: absolute; z-index: 1; top: 46px; left: 0; right: 0; display: flex; justify-content: space-around; padding: 0 2vw; pointer-events: none; }
        .mp-holiday-ornament { position: relative; width: clamp(22px, 3vw, 39px); aspect-ratio: 1; border: 1px solid rgba(226,208,255,.62); border-radius: 50%; background: radial-gradient(circle at 32% 26%, #e9dcff, #8c61d0 30%, #36204f 75%); box-shadow: 0 0 22px rgba(178,130,255,.36), inset -5px -6px 10px rgba(5,3,11,.45); animation: mp-holiday-sway 5s ease-in-out infinite; }
        .mp-holiday-ornament::before { content: ''; position: absolute; top: -17px; left: 50%; width: 1px; height: 17px; background: rgba(216,197,255,.65); }
        .mp-holiday-ornament:nth-child(even) { margin-top: 27px; animation-delay: -2s; background: radial-gradient(circle at 32% 26%, #d8fcff, #4da8c4 34%, #142a42 78%); }
        @keyframes mp-holiday-sway { 50% { transform: rotate(7deg); } }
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
          .mp-holiday-garland { height: 81px; }
          .mp-holiday-wire { top: -52px; }
          .mp-holiday-bulb { top: 19px; width: 6px; height: 8px; }
          .mp-holiday-ornaments { top: 36px; }
          .mp-holiday-ornament:nth-child(n+4) { display: none; }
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

      <div className="mp-holiday-wall" aria-hidden="true">
        {wallRows.map((row, rowIndex) => (
          <div className="mp-holiday-wall-row" key={rowIndex}>
            {row.map((src, index) => <img key={`${rowIndex}-${index}`} src={src} alt="" loading="eager" />)}
          </div>
        ))}
      </div>
      <div className="mp-holiday-vignette" aria-hidden="true" />
      <div className="mp-holiday-glow" aria-hidden="true" />

      <div className="mp-holiday-snow" aria-hidden="true">
        {snow.map((flake) => (
          <i key={flake.id} className="mp-holiday-flake" style={{ left: flake.left, width: flake.size, height: flake.size, animationDuration: flake.duration, animationDelay: flake.delay, '--drift': flake.drift }} />
        ))}
      </div>

      <div className="mp-holiday-garland" aria-hidden="true">
        <div className="mp-holiday-wire" />
        {bulbs.map((index) => <i key={index} className="mp-holiday-bulb" style={{ left: `${4 + index * 5.75}%`, top: `${24 + (index % 3) * 5}px`, animationDelay: `${index * -0.19}s` }} />)}
      </div>
      <div className="mp-holiday-ornaments" aria-hidden="true">
        {bulbs.slice(0, 5).map((index) => <i key={index} className="mp-holiday-ornament" />)}
      </div>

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
