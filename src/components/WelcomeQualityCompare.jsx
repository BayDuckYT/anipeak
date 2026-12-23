import { useState } from 'react';
import { MoveHorizontal, ZoomIn, ZoomOut } from 'lucide-react';
import './welcome-quality.css';

const SCENES = [
  { id: 'one-piece', title: 'One Piece', focus: '65% 48%', alt: 'Denizde ilerleyen korsan gemisi' },
  { id: 'jujutsu-kaisen', title: 'Jujutsu Kaisen', focus: '50% 44%', alt: 'Jujutsu Kaisen karakterleri' },
];
const MODES = [['compare', 'Karşılaştır'], ['standard', '1080p'], ['enhanced', '4K yükseltme']];
const clamp = value => Math.min(100, Math.max(0, value));

export default function WelcomeQualityCompare() {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [mode, setMode] = useState('compare');
  const [position, setPosition] = useState(50);
  const [zoomed, setZoomed] = useState(false);
  const scene = SCENES[sceneIndex];
  const image = size => `/welcome/quality/${scene.id}-${size}.webp`;
  const moveDivider = event => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width) setPosition(clamp((event.clientX - bounds.left) / bounds.width * 100));
  };

  return <section className="mw-section mw-quality" id="mw-quality" aria-labelledby="mw-quality-title">
    <span className="mw-transition-light" aria-hidden="true"/>
    <div className="mw-container">
      <div className="mw-centered" data-mw-reveal>
        <div className="mw-eyebrow">4K · 2160p</div>
        <h2 id="mw-quality-title">Aynı sahne. İki çözünürlük.</h2>
        <p>Çizgileri ve renkleri yakından incele. Ayırıcıyı sürükle veya iki sahne arasında geçiş yap.</p>
      </div>
      <div className="mw-compare-content" data-mw-reveal>
        <div className="mw-compare-toolbar">
          <div className="mw-compare-scenes" role="group" aria-label="Sahne seçimi">
            {SCENES.map((item, index) => <button key={item.id} type="button" aria-pressed={sceneIndex === index}
              onClick={() => { setSceneIndex(index); setPosition(50); }}>{item.title}</button>)}
          </div>
          <button type="button" className="mw-compare-zoom" aria-pressed={zoomed} onClick={() => setZoomed(value => !value)}>
            {zoomed ? <ZoomOut size={17}/> : <ZoomIn size={17}/>} {zoomed ? 'Tam kadraj' : 'Detaya yaklaş'}
          </button>
        </div>
        <div className={`mw-compare-view ${zoomed ? 'is-zoomed' : ''} ${mode === 'compare' ? 'is-comparing' : ''}`}
          style={{ '--compare-focus': scene.focus }}
          onPointerDown={event => {
            if (mode !== 'compare' || event.button !== 0 || !event.isPrimary) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            moveDivider(event);
          }}
          onPointerMove={event => {
            if (mode === 'compare' && event.currentTarget.hasPointerCapture(event.pointerId)) moveDivider(event);
          }}
          onPointerUp={event => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
          }}>
          <div className="mw-compare-layer">
            <img src={image('1080')} alt={scene.alt} loading="lazy" decoding="async" draggable="false"/>
          </div>
          {mode !== 'standard' && <div className="mw-compare-layer mw-compare-enhanced"
            style={mode === 'compare' ? { clipPath: `inset(0 0 0 ${position}%)` } : undefined} aria-hidden="true">
            <img src={image('4k')} alt="" loading="lazy" decoding="async" draggable="false"/>
          </div>}
          {mode === 'compare' && <>
            <input className="mw-compare-range" type="range" min="0" max="100" value={position}
              aria-label="Karşılaştırma ayırıcısı" aria-valuetext={`${Math.round(position)} yüzde 1080p`}
              onChange={event => setPosition(Number(event.target.value))}/>
            <div className="mw-compare-divider" style={{ left: `${position}%` }} aria-hidden="true">
              <span><MoveHorizontal size={20}/></span>
            </div>
          </>}
          <div className="mw-compare-labels" aria-hidden="true">
            {mode !== 'enhanced' && <span>1080p</span>}
            {mode !== 'standard' && <span className="is-4k">4K yükseltme</span>}
          </div>
        </div>
        <div className="mw-compare-bottom">
          <div className="mw-compare-modes" role="group" aria-label="Görüntüleme biçimi">
            {MODES.map(([value, label]) => <button key={value} type="button" aria-pressed={mode === value}
              onClick={() => setMode(value)}>{label}</button>)}
          </div>
          <p>4K sürüm, aynı kaynaktan 3840 × 2160 boyutuna yükseltildi.</p>
        </div>
      </div>
    </div>
  </section>;
}
