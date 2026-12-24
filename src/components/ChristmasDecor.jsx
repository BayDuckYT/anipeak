import { useEffect, useRef, useState } from 'react';
import '../styles/christmas.css';

// Noel süsleri yalnızca 1 Aralık – 10 Ocak arasında görünür.
export function isChristmasSeason(date = new Date()) {
  const month = date.getMonth();
  const day = date.getDate();
  return (month === 11) || (month === 0 && day <= 10);
}

const BULB_COLORS = ['red', 'gold', 'green', 'blue', 'pink'];

function useViewportWidth() {
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1280 : window.innerWidth));
  useEffect(() => {
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setWidth(window.innerWidth));
    };
    window.addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', onResize); };
  }, []);
  return width;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/* Renkli, yanıp sönen ışık zinciri. Kablo SVG ile çiziliyor, ampuller kablonun üzerine diziliyor. */
function LightString({ scallops, sag = 30, className = '' }) {
  const bulbsPerScallop = 3;
  const bulbs = [];
  for (let s = 0; s < scallops; s += 1) {
    for (let b = 1; b <= bulbsPerScallop; b += 1) {
      const t = b / (bulbsPerScallop + 1);
      const index = s * bulbsPerScallop + (b - 1);
      bulbs.push({
        x: ((s + t) / scallops) * 100,
        y: 2 + 2 * t * (1 - t) * (2 * sag - 4),
        color: BULB_COLORS[index % BULB_COLORS.length],
        delay: ((index * 0.37) % 2.4).toFixed(2),
        tilt: ((t - 0.5) * -38).toFixed(1),
      });
    }
  }

  let path = '';
  for (let s = 0; s < scallops; s += 1) {
    const x0 = (s / scallops) * 1000;
    const x1 = ((s + 1) / scallops) * 1000;
    const mid = (x0 + x1) / 2;
    path += `${s === 0 ? `M ${x0} 2` : ''} Q ${mid} ${sag * 2 - 2} ${x1} 2 `;
  }

  return (
    <div className={`mp-xmas-lights ${className}`} style={{ '--xmas-sag': `${sag}px` }}>
      <svg className="mp-xmas-wire" viewBox={`0 0 1000 ${sag + 4}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={path} />
      </svg>
      {bulbs.map((bulb, i) => (
        <span
          key={i}
          className={`mp-xmas-bulb is-${bulb.color}`}
          style={{ left: `${bulb.x}%`, top: `${bulb.y}px`, '--d': `${bulb.delay}s`, '--tilt': `${bulb.tilt}deg` }}
        />
      ))}
    </div>
  );
}

/* Hafif kar yağışı (canvas). Sekme gizlenince durur, düşük performans / azaltılmış hareket tercihinde çalışmaz. */
function Snowfall({ density = 1 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let flakes = [];
    let frame = 0;
    let last = performance.now();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const makeFlake = (randomY) => {
      const r = Math.random() * 2.1 + 0.7;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -10,
        r,
        speed: 18 + r * 16 + Math.random() * 14,
        sway: Math.random() * 18 + 6,
        phase: Math.random() * Math.PI * 2,
        freq: Math.random() * 0.8 + 0.4,
        alpha: Math.random() * 0.45 + 0.35,
      };
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const base = width < 768 ? 34 : Math.min(120, Math.round(width / 15));
      const target = Math.round(base * density);
      while (flakes.length < target) flakes.push(makeFlake(true));
      flakes.length = target;
    };

    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.phase += f.freq * dt;
        const x = f.x + Math.sin(f.phase) * f.sway;
        if (f.y - f.r > height) Object.assign(f, makeFlake(false));
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); }
    };

    resize();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(255,255,255,0.8)';
    ctx.shadowBlur = 4;
    frame = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [density]);

  return <canvas ref={canvasRef} className="mp-xmas-snow" aria-hidden="true" />;
}

const SPARKLES = [
  { left: '9%', top: 118, size: 12, d: 0 },
  { left: '21%', top: 84, size: 8, d: 1.1 },
  { left: '34%', top: 132, size: 10, d: 2.2 },
  { left: '47%', top: 96, size: 7, d: 0.6 },
  { left: '61%', top: 126, size: 11, d: 1.7 },
  { left: '73%', top: 88, size: 8, d: 2.8 },
  { left: '86%', top: 120, size: 12, d: 0.3 },
  { left: '94%', top: 150, size: 7, d: 1.4 },
];

/**
 * Sayfanın en üstüne sabitlenmiş (sayfayla birlikte yukarıda kalan) Noel süsleri
 * + ekranda sabit, hafif kar yağışı.
 */
export default function ChristmasDecor({ lowPerformance = false }) {
  const width = useViewportWidth();
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return undefined;
    const update = () => setReducedMotion(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  if (!isChristmasSeason()) return null;

  const isMobile = width < 768;
  const pieceCount = Math.max(3, Math.ceil(width / (isMobile ? 200 : 440)) + 1);
  const scallops = isMobile ? 4 : Math.min(9, Math.max(5, Math.round(width / 230)));

  return (
    <>
      <div className="mp-xmas-top" aria-hidden="true">
        <div className="mp-xmas-garland">
          {Array.from({ length: pieceCount }, (_, i) => (
            <img
              key={i}
              src="/seasonal/noel-garland-overlay.webp"
              alt=""
              className={i % 2 ? 'is-flipped' : ''}
              loading="eager"
              decoding="async"
              draggable="false"
            />
          ))}
        </div>

        <LightString scallops={scallops} sag={isMobile ? 18 : 30} />

        <img className="mp-xmas-baubles is-left" src="/seasonal/noel-red-baubles.png" alt="" decoding="async" draggable="false" />
        <img className="mp-xmas-baubles is-right" src="/seasonal/noel-red-baubles.png" alt="" decoding="async" draggable="false" />

        {!isMobile && SPARKLES.map((s, i) => (
          <span
            key={i}
            className="mp-xmas-sparkle"
            style={{ left: s.left, top: `${s.top}px`, width: `${s.size}px`, height: `${s.size}px`, '--d': `${s.d}s` }}
          />
        ))}
      </div>

      {!reducedMotion && !lowPerformance && <Snowfall density={isMobile ? 0.8 : 1} />}
    </>
  );
}

/* Footer köşelerine yerleşen çam dalları ve altın süsler + üst kenarda ışık zinciri. */
export function ChristmasFooterDecor() {
  const width = useViewportWidth();
  if (!isChristmasSeason()) return null;
  const isMobile = width < 768;
  return (
    <div className="mp-xmas-footer" aria-hidden="true">
      <LightString scallops={isMobile ? 4 : Math.min(10, Math.max(5, Math.round(width / 210)))} sag={isMobile ? 14 : 22} className="is-footer" />
      <img className="mp-xmas-corner is-left" src="/seasonal/noel-spruce-corner.png" alt="" loading="lazy" decoding="async" draggable="false" />
      <img className="mp-xmas-corner is-right" src="/seasonal/noel-gold-corner.png" alt="" loading="lazy" decoding="async" draggable="false" />
    </div>
  );
}
