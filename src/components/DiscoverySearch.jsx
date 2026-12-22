import { useMemo, useState } from 'react';
import { Search, X, Clock, Star, Sparkles, SlidersHorizontal, ChevronRight, BookOpen } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';

const key = 'mahora_recent_searches';
const normalize = s => String(s || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
const readRecent = () => { try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 6) : []; } catch { return []; } };

export default function DiscoverySearch({ inputRef, onClose, onSelect }) {
  const { series = [] } = useApp();
  const { trackedSeriesIds = [] } = useAuth();
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState(readRecent);
  const [genre, setGenre] = useState('');
  const [minRating, setMinRating] = useState('0');
  const [filters, setFilters] = useState(false);
  const valid = useMemo(() => series.filter(s => !s.is_deleted), [series]);
  const genres = useMemo(() => [...new Set(valid.flatMap(s => Array.isArray(s.genre) ? s.genre : s.genre ? [s.genre] : []))].sort((a,b) => a.localeCompare(b,'tr')), [valid]);
  const results = useMemo(() => {
    const q = normalize(query.trim());
    return valid.filter(s => (!q || normalize([s.title, s.author, ...(Array.isArray(s.genre) ? s.genre : [s.genre])].join(' ')).includes(q))
      && (!genre || (Array.isArray(s.genre) ? s.genre : [s.genre]).includes(genre)) && Number(s.rating || 0) >= Number(minRating))
      .sort((a,b) => {
        const followed = s => trackedSeriesIds.some(id => String(id) === String(s.id)) ? 1 : 0;
        return (!q ? followed(b) - followed(a) : 0) || (Number(b.reads_num) || 0) - (Number(a.reads_num) || 0);
      }).slice(0, 24);
  }, [valid, query, genre, minRating, trackedSeriesIds]);
  const remember = value => {
    const next = [value, ...recent.filter(x => normalize(x) !== normalize(value))].slice(0, 6);
    setRecent(next); try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
  };
  return <motion.div role="presentation" onMouseDown={e => { if(e.target === e.currentTarget) onClose(); }}
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    className="mp-discovery-overlay">
    <motion.section role="dialog" aria-modal="true" aria-label="Seri keşfi" initial={{ y: 12 }} animate={{ y: 0 }} className="mp-discovery-dialog">
      <header><div><span><Sparkles size={14} /> MAHORA / KEŞİF</span><h2>Seri keşfi</h2></div><button onClick={onClose} aria-label="Aramayı kapat"><X size={20} /></button></header>
      <div className="mp-discovery-input"><Search size={19} /><input ref={inputRef} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Seri, yazar veya tür ara..." aria-label="Seri ara" />
        <button onClick={() => setFilters(!filters)} aria-expanded={filters} aria-label="Arama filtreleri"><SlidersHorizontal size={18} /></button></div>
      {filters && <div className="mp-discovery-filters">
        <select aria-label="Tür" value={genre} onChange={e => setGenre(e.target.value)}><option value="">Tüm türler</option>{genres.map(g => <option key={g}>{g}</option>)}</select>
        <select aria-label="Minimum puan" value={minRating} onChange={e => setMinRating(e.target.value)}><option value="0">Tüm puanlar</option><option value="7">7+ puan</option><option value="8">8+ puan</option><option value="9">9+ puan</option></select>
        <button onClick={() => { setGenre(''); setMinRating('0'); }}>Temizle</button>
      </div>}
      <div className="mp-discovery-scroll">
        {!query && recent.length > 0 && <div className="mp-recent"><div><Clock size={15} /> Son aramalar <button onClick={() => { setRecent([]); try { localStorage.removeItem(key); } catch {} }}>Sil</button></div>
          <section>{recent.map(r => <button key={r} onClick={() => setQuery(r)}>{r}</button>)}</section></div>}
        <h3>{query || genre || minRating !== '0' ? 'Arama sonuçları' : 'Sana önerilen seriler'}</h3>
        {results.length ? <div className="mp-discovery-results">{results.map(s => <button key={s.id} onClick={() => { remember(query.trim() || s.title); onSelect(s.slug); }}>
          <img src={s.cover || '/cover-fallback.svg'} alt="" loading="lazy" onError={e => { e.currentTarget.src = '/cover-fallback.svg'; }} />
          <span><strong>{s.title}</strong><small>{(Array.isArray(s.genre) ? s.genre : [s.genre]).filter(Boolean).slice(0,2).join(' · ') || 'Genel'}</small>
          {Number(s.rating) > 0 && <small className="mp-result-rating"><Star size={12} /> {s.rating}</small>}</span><ChevronRight size={16} />
        </button>)}</div> : <p className="mp-discovery-empty"><BookOpen size={20} /> Eşleşen seri bulunamadı.</p>}
      </div>
      <footer>Esc ile kapatabilirsin</footer>
    </motion.section>
  </motion.div>;
}
