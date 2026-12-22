import '../styles/calendar-agenda.css';
import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Calendar, Clock, Star, Bell, BellRing, Sparkles, Search, 
  ChevronRight, ChevronLeft, Filter, CheckCircle2, AlertTriangle,
  Play, BookOpen, Layers, Volume2, ShieldCheck, Flame, ArrowRight
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useSEO } from '../hooks/useSEO';
import { playNotificationSound } from '../lib/notifications';
import Loader from '../components/Loader';

// Helper to format Date to 'YYYY-MM-DD'
function getLocalDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function ScheduleEntry({ item, matchedSeries, tracked, onTrack }) {
  const time = item.release_time?.slice(0, 5);
  const status = item.status === 'delayed' ? 'Gecikti' : item.status === 'published' ? 'Yayında' : item.status === 'new_series' ? 'Yeni seri' : 'Planlandı';
  const cover = item.poster_url || matchedSeries?.cover;
  return <article className="mp-agenda-entry">
    <div className="mp-agenda-time"><Clock size={15} /><strong>{time || '—'}</strong></div>
    <div className="mp-agenda-cover">
      {cover && <img src={cover} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />}
    </div>
    <div className="mp-agenda-info">
      <div className="mp-agenda-meta"><span className={`mp-agenda-status status-${item.status || 'planned'}`}>{status}</span>{item.category && <span>{item.category}</span>}</div>
      <h3>{matchedSeries?.slug ? <Link to={`/manga/${matchedSeries.slug}`}>{item.series_name}</Link> : item.series_name}</h3>
      <p>{item.chapter_info || 'Yeni bölüm'}</p>
      {item.status === 'delayed' && item.delay_reason && <p className="mp-agenda-delay">{item.delay_reason}</p>}
    </div>
    <button type="button" className={`mp-agenda-follow ${tracked ? 'is-tracked' : ''}`} onClick={() => onTrack(item)} aria-label={`${item.series_name} ${tracked ? 'takibini kaldır' : 'takip et'}`} aria-pressed={tracked}>
      {tracked ? <BellRing size={17} /> : <Bell size={17} />} <span>{tracked ? 'Takipte' : 'Takip et'}</span>
    </button>
  </article>;
}

export default function SchedulePage() {
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0); // 0 = Today
  const [viewMode, setViewMode] = useState('daily'); // 'daily' | 'netflix' | 'all'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [filterTrackedOnly, setFilterTrackedOnly] = useState(false);
  const [followMessage, setFollowMessage] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => setClock(new Date()), 30000); return () => window.clearInterval(timer); }, []);

  const { user, toggleTrackSeries, trackedSeriesIds = [] } = useAuth();
  const { series = [], sortedSeries = [] } = useApp();
  const navigate = useNavigate();

  const allSeriesList = sortedSeries.length ? sortedSeries : series;

  // SEO
  useSEO({
    title: 'Yayın Takvimi - Günlük & Haftalık Bölüm Saatleri',
    description: 'MahoraPeak haftalık yayın takvimi. Favori manga, manhwa ve webtoon bölümlerinin yayın saatlerini takip et, bildirimleri kaçırma!',
    url: 'https://mahorapeak.com.tr/takvim'
  });

  // Current local time
  const now = new Date();
  const nowTimeStr = now.toLocaleTimeString('tr-TR', { hour12: false, hour: '2-digit', minute: '2-digit' });

  // Fetch from DB
  useEffect(() => {
    window.scrollTo(0, 0);
    async function fetchSchedule() {
      try {
        const { data, error } = await supabase
          .from('publishing_schedule')
          .select('*')
          .order('release_time', { ascending: true });

        if (error) setLoadError(true);
        if (!error && data) {
          setSchedules(data);
        }
      } catch (err) {
        setLoadError(true);
        console.error('[SchedulePage] Fetch error:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchSchedule();
  }, []);

  // Helper to match schedule item to series
  const resolveSeries = (item) => {
    if (item.series_id) {
      const byId = allSeriesList.find(s => String(s.id) === String(item.series_id));
      if (byId) return byId;
    }
    const normalize = (value) => String(value || '').trim().toLocaleLowerCase('tr-TR');
    return allSeriesList.find(s => normalize(s.title) === normalize(item.series_name)) || null;
  };

  const isTracked = (item) => {
    const matched = resolveSeries(item);
    return Boolean(matched?.id && trackedSeriesIds.includes(String(matched.id)));
  };

  const handleNavigate = (matchedSeries) => {
    if (matchedSeries?.slug) {
      navigate(`/manga/${matchedSeries.slug}`);
    }
  };

  const handleToggleTrack = async (item) => {
    if (!user) {
      window.dispatchEvent(new CustomEvent('open-auth', { detail: 'login' }));
      return;
    }
    const matched = resolveSeries(item);
    if (!matched?.id) {
      setFollowMessage('Bu seri doğrudan katalogla eşleştirilemedi.');
      window.setTimeout(() => setFollowMessage(''), 3000);
      return;
    }

    try {
      const nowTracked = await toggleTrackSeries(matched.id);
      playNotificationSound('normal');
      setFollowMessage(
        nowTracked
          ? `⭐ "${item.series_name}" takibe alındı! Yeni bölüm çıktığında anlık bildirim alacaksın.`
          : `🔕 "${item.series_name}" takibi kaldırıldı.`
      );
      window.setTimeout(() => setFollowMessage(''), 3500);
    } catch (err) {
      console.error('[SchedulePage] Follow error:', err);
      setFollowMessage('Takip işlemi başarısız oldu. Tekrar deneyin.');
      window.setTimeout(() => setFollowMessage(''), 3000);
    }
  };

  // Generate 7 upcoming days
  const upcomingWeek = useMemo(() => {
    const today = clock;
    const days = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const dateStr = getLocalDateString(d);

      let title = d.toLocaleDateString('tr-TR', { weekday: 'long' });
      if (i === 0) title = 'Bugün';
      else if (i === 1) title = 'Yarın';

      const displayDate = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

      // Filter items matching date
      let items = schedules.filter(s => s.release_date === dateStr);

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLocaleLowerCase('tr-TR');
        items = items.filter(s => s.series_name?.toLocaleLowerCase('tr-TR').includes(q));
      }

      // Category filter
      if (selectedCategory !== 'all') {
        items = items.filter(s => s.category?.toLowerCase() === selectedCategory.toLowerCase());
      }

      // Tracked only filter
      if (filterTrackedOnly) {
        items = items.filter(isTracked);
      }

      days.push({
        id: dateStr,
        index: i,
        title,
        displayDate,
        dateStr,
        isToday: i === 0,
        isTomorrow: i === 1,
        items
      });
    }

    return days;
  }, [schedules, searchQuery, selectedCategory, filterTrackedOnly, trackedSeriesIds, clock]);

  // Categories present in schedule
  const availableCategories = useMemo(() => {
    const cats = new Set(schedules.map(s => s.category).filter(Boolean));
    return ['all', ...Array.from(cats)];
  }, [schedules]);

  // Total items this week
  const totalThisWeekCount = useMemo(() => {
    return upcomingWeek.reduce((sum, d) => sum + d.items.length, 0);
  }, [upcomingWeek]);

  if (loading) {
    return <Loader fullScreen={false} text="Yayın Takvimi Hazırlanıyor..." />;
  }

  const activeDay = upcomingWeek[selectedDayIndex] || upcomingWeek[0];
  const todayCount = upcomingWeek[0].items.length;
  const renderEntries = (day) => day.items.length ? <div className="mp-agenda-list">
    {day.items.map(item => <ScheduleEntry key={item.id} item={item} matchedSeries={resolveSeries(item)} tracked={isTracked(item)} onTrack={handleToggleTrack} />)}
  </div> : <div className="mp-agenda-empty">
    <Calendar size={30} />
    <h3>Bu gün için yayın bulunamadı</h3>
    <p>Başka bir gün seçebilir veya filtreleri temizleyebilirsin.</p>
    {(searchQuery || selectedCategory !== 'all' || filterTrackedOnly) && <button onClick={() => { setSearchQuery(''); setSelectedCategory('all'); setFilterTrackedOnly(false); }}>Filtreleri temizle</button>}
  </div>;

  return <main className="mp-schedule mp-calendar-page">
    <div className="mp-calendar-wrap">
      <header className="mp-calendar-heading">
        <div>
          <div className="mp-page-kicker"><Calendar size={15} /> MAHORA / YAYINLAR</div>
          <h1>Yayın takvimi</h1>
          <p>Bu haftanın bölüm programını keşfet ve serilerini takip et.</p>
        </div>
        <div className="mp-calendar-summary"><span>Bugün</span><strong>{todayCount} yayın</strong></div>
      </header>

      <section className="mp-calendar-panel" aria-label="Yayın programı">
        <div className="mp-calendar-toolbar">
          <div className="mp-calendar-views" aria-label="Takvim görünümü">
            <button type="button" aria-pressed={viewMode === 'daily'} onClick={() => setViewMode('daily')}><Clock size={16} /> Günlük</button>
            <button type="button" aria-pressed={viewMode === 'weekly'} onClick={() => setViewMode('weekly')}><Layers size={16} /> Haftalık</button>
          </div>
          <button className="mp-calendar-tracked" type="button" aria-pressed={filterTrackedOnly} onClick={() => {
            if (!user) { window.dispatchEvent(new CustomEvent('open-auth', { detail: 'login' })); return; }
            setFilterTrackedOnly(v => !v);
          }}><BellRing size={16} /> Takip ettiklerim</button>
        </div>
        <div className="mp-calendar-filters">
          <label className="mp-calendar-search"><Search size={17} /><input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Seri ara..." aria-label="Takvimde seri ara" /></label>
          <select aria-label="Kategori" value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)}>
            {availableCategories.map(cat => <option key={cat} value={cat}>{cat === 'all' ? 'Tüm kategoriler' : cat}</option>)}
          </select>
        </div>
        {viewMode === 'daily' && <div className="mp-calendar-days" aria-label="Gün seç">
          {upcomingWeek.map(day => <button type="button" key={day.id} aria-pressed={selectedDayIndex === day.index} onClick={() => setSelectedDayIndex(day.index)}>
            <strong>{day.title}</strong><span>{day.displayDate}</span><small>{day.items.length} yayın</small>
          </button>)}
        </div>}
        {loadError ? <div className="mp-agenda-empty" role="alert"><AlertTriangle size={28} /><h3>Takvim yüklenemedi</h3><button onClick={() => window.location.reload()}>Tekrar dene</button></div> :
          (viewMode === 'daily' ? [activeDay] : upcomingWeek.filter(day => day.items.length > 0)).map(day => <section key={day.id} className="mp-agenda-day">
            <div className="mp-agenda-heading"><div><h2>{day.title}</h2><span>{day.displayDate}</span></div><small>{day.items.length} yayın</small></div>
            {renderEntries(day)}
          </section>)}
        {!loadError && viewMode === 'weekly' && totalThisWeekCount === 0 && <div className="mp-agenda-empty">
          <Calendar size={30} /><h3>Bu hafta için yayın bulunamadı</h3>
          <p>Yeni yayınlar eklendiğinde burada görünecek.</p>
          {(searchQuery || selectedCategory !== 'all' || filterTrackedOnly) && <button onClick={() => { setSearchQuery(''); setSelectedCategory('all'); setFilterTrackedOnly(false); }}>Filtreleri temizle</button>}
        </div>}
      </section>
      <aside className="mp-calendar-help"><Bell size={19} /><p>Bir serinin zilini açarak yeni bölümlerini takip edebilirsin.</p><button onClick={() => navigate('/ayarlar')}>Bildirim ayarları <ArrowRight size={15} /></button></aside>
    </div>
    <AnimatePresence>{followMessage && <motion.div role="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mp-calendar-toast">{followMessage}</motion.div>}</AnimatePresence>
  </main>;
}
