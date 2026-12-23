import { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ArrowRight, Crown, Sparkles, Gem, Layers, Image, Type, Frame, Orbit } from 'lucide-react';
import AnimeAvatar from '../components/AnimeAvatar';
import effects from '../data/effects.json';
import nameplates from '../data/nameplates.json';
import './elite-showcase.css';

const categories = [
  { id: 'decorations', title: 'Avatar dekorları', icon: Frame },
  { id: 'plates', title: 'İsim plakaları', icon: Layers },
  { id: 'name_effects', title: 'İsim efektleri', icon: Type },
  { id: 'profile_effects', title: 'Görsel efektler', icon: Image },
];

export function EliteHero({ plans }) {
  const [index, setIndex] = useState(2);
  const reduced = useReducedMotion();
  const plan = plans[index];
  return <section className="mp-elite-hero" style={{ '--elite-accent': plan.colorHex }}>
    <div className="mp-elite-hero-grid" aria-hidden="true" />
    <div className="mp-elite-hero-copy">
      <div className="mp-elite-eyebrow"><Crown size={15} /> MAHORA / ELITE</div>
      <h1>Elite koleksiyonu<span>Sana özel ayrıcalıklar.</span></h1>
      <p>Okuma deneyimini yükselt. Paketleri keşfet, hareketli dekorları incele ve tarzına uygun koleksiyonu seç.</p>
      <div className="mp-elite-hero-actions">
        <button className="mp-elite-primary" onClick={() => document.getElementById('plans-section')?.scrollIntoView({ behavior: 'smooth' })}>Paketleri incele <ArrowRight size={17} /></button>
        <button className="mp-elite-secondary" onClick={() => document.getElementById('kozmetik-vitrin')?.scrollIntoView({ behavior: 'smooth' })}><Sparkles size={17} /> Kozmetikleri keşfet</button>
      </div>
    </div>
    <div className="mp-elite-hero-art">
      <div className="mp-elite-sparks" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--i': i }} />)}</div>
      <div className="mp-elite-orbit orbit-one" aria-hidden="true" />
      <div className="mp-elite-orbit orbit-two" aria-hidden="true" />
      <div className="mp-elite-orbit orbit-three" aria-hidden="true" />
      <AnimatePresence mode="wait">
        <motion.img key={plan.id} className={plan.id === 'aethe' ? 'mp-aethe-emblem' : ''} src={plan.id === 'aethe' ? '/plans/aethe-emblem.png' : plan.id === 'ruler' ? '/plans/ruler.png' : '/plans/' + plan.id + '.png'} alt={plan.name + ' amblemi'}
          initial={reduced ? false : { opacity: 0, scale: .88, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .94 }}
          transition={{ duration: .25 }} />
      </AnimatePresence>
      <div className="mp-elite-art-caption"><span>KOLEKSİYON</span><strong>{plan.name}</strong></div>
      <div className="mp-elite-plan-switch" aria-label="Amblem seçimi">{plans.map((p, i) =>
        <button key={p.id} type="button" aria-label={p.name + ' amblemini göster'} aria-pressed={index === i} onClick={() => setIndex(i)} style={{ '--dot-color': p.colorHex }} />
      )}</div>
    </div>
  </section>;
}

export function CosmeticShowcase() {
  const [category, setCategory] = useState('decorations');
  const [selected, setSelected] = useState(0);
  const reduced = useReducedMotion();
  const items = category === 'plates'
    ? nameplates.slice(0, 6).map((file, i) => ({ id: file, label: 'İsim Plakası ' + (i + 1), url: '/nameplates/' + file }))
    : effects.filter(e => e.category === category && e.url).slice(0, 6);
  const item = items[selected] || items[0];
  const avatar = '/elite-preview-avatar.webp';
  return <section id="kozmetik-vitrin" className="mp-cosmetic-showcase">
    <div className="mp-elite-section-heading">
      <div className="mp-elite-eyebrow"><Gem size={15} /> KOLEKSİYON VİTRİNİ</div>
      <h2>Kozmetikleri keşfet</h2>
      <p>Örnekleri seçerek hareketli görünümleri önizle. Erişim pakete ve ürün koşullarına bağlıdır.</p>
    </div>
    <div className="mp-cosmetic-tabs" aria-label="Kozmetik kategorileri">{categories.map(({ id, title, icon: Icon }) =>
      <button type="button" key={id} aria-pressed={category === id} onClick={() => { setCategory(id); setSelected(0); }}><Icon size={16} />{title}</button>
    )}</div>
    {item && <div className="mp-cosmetic-stage">
      <div className={'mp-cosmetic-preview preview-' + category}>
        {category === 'decorations' ? <div className="mp-preview-avatar"><img src={avatar} alt="" /><AnimeAvatar effect={item} size="w-32 h-32 sm:w-40 sm:h-40" className="mp-cosmetic-avatar-overlay" forcePlay={!reduced} eager /></div> :
          category === 'plates' ? <div className="mp-plate-preview">
            <video key={item.url} src={item.url} autoPlay={!reduced} controls={reduced} muted loop playsInline preload="metadata" />
            <strong>Mahora Okuru</strong>
          </div> : category === 'name_effects' ? <strong className="mp-name-preview" style={{ backgroundImage: 'url("' + item.url + '")' }}>Mahora Okuru</strong> :
            <img key={item.url} className="mp-effect-preview" src={item.url} alt={item.label} />}
      </div>
      <div className="mp-cosmetic-options">
        <div className="mp-cosmetic-selected"><Orbit size={18} /><span>ÖNİZLEME</span></div>
        <h3>{item.label}</h3>
        <p>Bir örnek seçerek vitrini değiştir.</p>
        <div className="mp-cosmetic-list">{items.map((entry, i) =>
          <button type="button" key={entry.id} aria-pressed={i === selected} onClick={() => setSelected(i)}>{entry.label}</button>
        )}</div>
      </div>
    </div>}
  </section>;
}
