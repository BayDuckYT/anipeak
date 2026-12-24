import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Check, MoveHorizontal, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabaseClient';
import { getReaderAi4kUrls } from '../lib/readerSampleQuality.js';
import { useSEO } from '../hooks/useSEO.js';
import Loader from '../components/Loader.jsx';
import './one-piece-chapter-compare.css';

const clamp = value => Math.min(100, Math.max(0, value));
const retryUrl = (url, attempt) => {
  if (!attempt) return url;
  try {
    const next = new URL(url);
    if (!next.hostname.endsWith('.r2.dev')) return url;
    next.searchParams.set('mp-retry', String(attempt));
    return next.toString();
  } catch { return url; }
};

export default function OnePieceChapterCompare() {
  const { sortedSeries = [], loading: catalogLoading } = useApp();
  const { user, isPremium, loading: authLoading } = useAuth();
  const onePiece = useMemo(() => sortedSeries.find(item => item.slug === 'one-piece'), [sortedSeries]);
  const [chapter, setChapter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('compare');
  const [position, setPosition] = useState(50);
  const [aiErrors, setAiErrors] = useState({});
  const [originalErrors, setOriginalErrors] = useState({});
  const [imageRetries, setImageRetries] = useState({});
  const retryTimers = useRef({});
  const aiPages = useMemo(() => chapter ? getReaderAi4kUrls('one-piece', chapter) : null, [chapter]);
  const canReadPremium = Boolean(isPremium || user?.premium || user?.is_elite);

  useEffect(() => () => {
    Object.values(retryTimers.current).forEach(timer => window.clearTimeout(timer));
  }, []);

  const handleImageError = (type, index) => {
    const key = `${type}-${index}`;
    const attempt = imageRetries[key] || 0;
    if (attempt < 2) {
      if (retryTimers.current[key]) return;
      retryTimers.current[key] = window.setTimeout(() => {
        delete retryTimers.current[key];
        setImageRetries(current => ({ ...current, [key]: attempt + 1 }));
      }, 450 * (attempt + 1));
      return;
    }
    if (type === 'ai') setAiErrors(current => ({ ...current, [index]: true }));
    else setOriginalErrors(current => ({ ...current, [index]: true }));
  };

  useSEO({
    title: 'One Piece Bölüm 1 · Orijinal ve 4K AI Karşılaştırması',
    description: 'One Piece ilk bölümün tüm sayfalarında Orijinal ve 4K AI görüntülerini karşılaştır.',
    url: 'https://mahorapeak.com.tr/4k-demo/one-piece-bolum-1',
  });

  useEffect(() => {
    if (catalogLoading || authLoading) return undefined;
    if (!onePiece?.id) {
      setLoading(false);
      setError('One Piece serisi şu anda yüklenemedi.');
      return undefined;
    }

    let active = true;
    setLoading(true);
    setError('');
    setChapter(null);
    supabase.from('chapters')
      .select('id, series_id, number, title, pages, is_premium')
      .eq('series_id', onePiece.id)
      .eq('number', 1)
      .maybeSingle()
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) setError('Bölüm görselleri yüklenemedi. Biraz sonra yeniden deneyebilirsin.');
        else if (!data?.pages?.length) setError('One Piece 1. bölüm şu anda bulunamadı.');
        else if (data.is_premium && !canReadPremium) setError('Bu bölüm için Premium erişim gerekiyor.');
        else setChapter(data);
      })
      .catch(() => { if (active) setError('Bölüm görselleri yüklenemedi. Biraz sonra yeniden deneyebilirsin.'); })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [catalogLoading, authLoading, onePiece?.id, canReadPremium]);

  const moveDivider = event => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width) setPosition(clamp((event.clientX - bounds.left) / bounds.width * 100));
  };

  const pages = chapter?.pages || [];
  const failedImageCount = Object.keys(aiErrors).length + Object.keys(originalErrors).length;

  return <main className="opcd-page">
    <section className="opcd-hero">
      <div className="opcd-shell">
        <div className="opcd-crumbs">
          <Link to="/karsilama"><ArrowLeft size={15}/> Karşılama</Link>
          <span>/</span>
          <Link to="/manga/one-piece">One Piece</Link>
          <span>/</span>
          <span>Bölüm 1</span>
        </div>
        <div className="opcd-hero-copy">
          <div className="opcd-kicker"><Sparkles size={15}/> MAHORAPEAK GÖRÜNTÜ KARŞILAŞTIRMASI</div>
          <h1>Aynı bölüm.<br/><span>İki okuma kalitesi.</span></h1>
          <p>One Piece’in ilk bölümündeki sayfaları kaydırıcıyla karşılaştır. Seçimin bütün bölüm boyunca geçerli.</p>
          <div className="opcd-proof-row">
            <span><Check size={15}/> One Piece · Bölüm 1</span>
            {chapter && <span><BookOpen size={15}/> {pages.length} sayfanın tamamı</span>}
            {aiPages && <span><Sparkles size={15}/> 4K AI · {aiPages.length} sayfa</span>}
          </div>
        </div>
      </div>
    </section>

    <section className="opcd-reader-section" aria-label="One Piece 1. bölüm karşılaştırması">
      <div className="opcd-shell">
        {loading ? <div className="opcd-state"><Loader text="One Piece 1. bölüm hazırlanıyor…"/></div> : error ? (
          <div className="opcd-state opcd-error" role="status">
            <BookOpen size={26}/><h2>Bölüm açılamadı</h2><p>{error}</p>
            <Link to="/manga/one-piece/bolum-1" className="opcd-button">Normal okuyucuyu aç <ArrowRight size={16}/></Link>
          </div>
        ) : <>
          <div className="opcd-sticky-tools">
            <div className="opcd-tool-heading">
              <div><strong>One Piece</strong><span>Bölüm 1 · {pages.length} sayfa</span></div>
              <div className="opcd-mode-switch" role="group" aria-label="Bölüm görüntüleme biçimi">
                <button type="button" aria-pressed={mode === 'original'} onClick={() => setMode('original')}>Orijinal</button>
                <button type="button" aria-pressed={mode === 'compare'} onClick={() => setMode('compare')} disabled={!aiPages}>Karşılaştır</button>
                <button type="button" aria-pressed={mode === 'ai4k'} onClick={() => setMode('ai4k')} disabled={!aiPages}>4K AI</button>
              </div>
            </div>
            {mode === 'compare' && aiPages && <label className="opcd-range-wrap">
              <span>Orijinal</span>
              <input type="range" min="0" max="100" value={position} aria-label="Bütün bölüm için karşılaştırma çizgisi"
                aria-valuetext={`${Math.round(position)} yüzde 4K AI`} onChange={event => setPosition(Number(event.target.value))}/>
              <span>4K AI</span>
            </label>}
            {!aiPages && <p className="opcd-not-ready">Bu bölümün tam 4K AI sayfa seti henüz hazır değil; şu an orijinal sayfaları görebilirsin.</p>}
            {failedImageCount > 0 && <p className="opcd-connection-warning" role="status">Bazı görsellere ulaşılamadı. Sayfa kaynağına veya bağlantıya erişimi kontrol et.</p>}
          </div>

          <div className="opcd-pages">
            {pages.map((source, index) => {
              const enhanced = aiPages?.[index];
              const aiFailed = Boolean(aiErrors[index]);
              return <article className="opcd-page-card" key={`${chapter.id}-${index}`}>
                <div className="opcd-page-meta"><span>Sayfa {String(index + 1).padStart(2, '0')}</span><span>{mode === 'original' ? 'Orijinal tarama' : mode === 'ai4k' ? '4K AI yükseltme' : 'Aynı noktadan karşılaştır'}</span></div>
                <div className={`opcd-page-frame ${mode === 'compare' && enhanced && !aiFailed ? 'is-compare' : ''}`}
                  onPointerDown={event => {
                    if (mode !== 'compare' || !enhanced || aiFailed || event.button !== 0 || !event.isPrimary) return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    moveDivider(event);
                  }}
                  onPointerMove={event => {
                    if (mode === 'compare' && event.currentTarget.hasPointerCapture(event.pointerId)) moveDivider(event);
                  }}
                  onPointerUp={event => {
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
                  }}>
                  <img className={`opcd-original-img ${mode === 'ai4k' && enhanced && !aiFailed ? 'is-covered' : ''}`}
                    src={retryUrl(source, imageRetries[`original-${index}`] || 0)} alt={`One Piece bölüm 1, sayfa ${index + 1} orijinal`} loading={index < 2 ? 'eager' : 'lazy'}
                    fetchPriority={index < 2 ? 'high' : 'auto'} decoding="async" draggable="false" referrerPolicy="no-referrer"
                    onError={() => handleImageError('original', index)}/>
                  {enhanced && !aiFailed && mode !== 'original' && <div className="opcd-ai-layer"
                    style={mode === 'compare' ? { clipPath: `inset(0 0 0 ${position}%)` } : undefined} aria-hidden="true">
                    <img src={retryUrl(enhanced, imageRetries[`ai-${index}`] || 0)} alt="" loading={index < 2 ? 'eager' : 'lazy'} decoding="async" draggable="false"
                      referrerPolicy="no-referrer" onError={() => handleImageError('ai', index)}/>
                  </div>}
                  {mode === 'compare' && enhanced && !aiFailed && <>
                    <div className="opcd-frame-labels" aria-hidden="true"><span>Orijinal</span><span>4K AI</span></div>
                    <div className="opcd-divider" style={{ left: `${position}%` }} aria-hidden="true"><span><MoveHorizontal size={18}/></span></div>
                  </>}
                  {originalErrors[index] && <div className="opcd-page-source-error" role="status">Orijinal sayfa görseline ulaşılamadı.</div>}
                  {aiFailed && mode !== 'original' && <div className="opcd-page-warning" role="status">4K AI sayfası yüklenemedi. Orijinal sayfa gösteriliyor.</div>}
                </div>
              </article>;
            })}
          </div>

          <div className="opcd-end-card">
            <div className="opcd-kicker"><Sparkles size={15}/> BÖLÜM TAMAMLANDI</div>
            <h2>Okumaya devam etmek ister misin?</h2>
            <p>Karşılaştırmayı bitirince normal okuyucuda One Piece 1. bölümü aç.</p>
            <Link to="/manga/one-piece/bolum-1" className="opcd-button">Bölümü normal oku <ArrowRight size={16}/></Link>
          </div>
        </>}
      </div>
    </section>
  </main>;
}
