import '../styles/reading-experience.css';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trophy, Star, Eye, Flame, Crown } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';

import { useSEO } from '../hooks/useSEO';

export default function PopularityPage() {
  const { sortedSeries } = useApp();

  useSEO({
    title: 'Popüler Seriler',
    description: 'MahoraPeak üzerindeki en popüler manhwa ve webtoon serileri.',
    url: 'https://mahorapeak.com.tr/popular'
  });

  // Sıralama Mantığı: Puanı yüksek olanlar, puanı eşitse okunma sayısı yüksek olanlar
  const popularSeries = useMemo(() => {
    return [...sortedSeries].filter(s => !s.is_deleted).sort((a, b) => {
      const ratingA = parseFloat(a.rating) || 0;
      const ratingB = parseFloat(b.rating) || 0;
      if (ratingB !== ratingA) return ratingB - ratingA;
      return (b.reads_num || 0) - (a.reads_num || 0);
    }).slice(0, 100); // Top 100
  }, [sortedSeries]);

  const leaders = popularSeries.slice(0, 3);
  const remaining = popularSeries.slice(3);

  return (
    <main className="mp-ranking min-h-screen bg-[#070511] pt-24 pb-20 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <header className="mp-rank-header">
          <div className="mp-page-kicker"><Trophy size={15} /> MAHORA / SIRALAMA</div>
          <h1>Popüler seriler</h1>
          <p>Topluluğun puanlarına ve okuma sayılarına göre öne çıkan hikâyeler.</p>
        </header>
        {leaders.length > 0 && <section className="mp-rank-leaders" aria-label="İlk üç seri">
          {leaders.map((item, index) => <Link key={item.id} to={`/manga/${item.slug}`} className="mp-rank-leader">
            <img src={getOptimizedImage(item.cover, 600)} alt="" onError={handleImageError} />
            <div className="mp-rank-leader-shade" />
            <span className="mp-rank-number">0{index + 1}</span>
            <div className="mp-rank-leader-copy"><span><Star size={14} fill="currentColor" /> {item.rating || '—'}</span><h2>{item.title}</h2></div>
          </Link>)}
        </section>}

        {/* Kalan Liste (11-100) */}
        {remaining.length > 0 && (
          <section>
             <h2 className="text-xl font-black text-slate-300 uppercase tracking-widest mb-6 flex items-center gap-2 border-b border-white/10 pb-4">
              <Flame className="text-orange-500" size={20} /> Sıralama devamı
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {remaining.map((item, idx) => (
                <Link key={item.id} to={`/manga/${item.slug}`} className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-yellow-500/30 transition-all group">
                  <div className="w-10 text-center text-xl font-black text-slate-400 group-hover:text-yellow-400 transition-colors">
                    {idx + 4}
                  </div>
                  <div className="w-16 h-24 rounded-lg overflow-hidden bg-card-navy flex-shrink-0 shadow-lg">
                    <img 
                      src={getOptimizedImage(item.cover, 100)} 
                      alt={item.title} 
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" 
                      loading="lazy" 
                      decoding="async"
                      width={64}
                      height={96}
                      onError={handleImageError} 
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-bold text-white mb-2 truncate group-hover:text-yellow-400 transition-colors">{item.title}</h3>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-1.5 px-2 py-1 bg-black/40 rounded-md border border-white/10">
                        <Star size={12} className="text-amber-400 fill-amber-400" />
                        <span className="text-amber-400 font-bold text-xs">{item.rating}</span>
                      </div>
                      <div className="flex items-center gap-1.5 px-2 py-1 bg-black/40 rounded-md border border-white/10">
                        <Eye size={12} className="text-blue-400" />
                        <span className="text-slate-300 font-medium text-xs">{item.reads_num || 0}</span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

      </div>
    </main>
  );
}
