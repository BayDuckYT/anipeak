import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, Zap, Gauge, Trophy, Award, Sparkles, Crown, Bot, HelpCircle, Search, ArrowRight, Compass, Star, Layers, CheckCircle2, X, ChevronDown, MessageSquare } from 'lucide-react';
import { getLevelInfo, RANKS } from '../lib/gamification';
import { useSEO } from '../hooks/useSEO';
import '../styles/guide-center.css';

const topics = [
  { id: 'xp', title: 'XP ve seviyeler', description: 'Okuma ve etkileşimlerle ilerleme', icon: Zap, keywords: 'puan kazanmak aktivite' },
  { id: 'calculator', title: 'XP hesaplayıcı', description: 'Okuma hedefini hesapla', icon: Gauge, keywords: 'simülatör tahmin günlük' },
  { id: 'ranks', title: 'Rütbeler', description: 'Seviye ve rütbe aralıkları', icon: Trophy, keywords: 'kademe unvan' },
  { id: 'achievements', title: 'Başarımlar', description: 'Rozetler ve kazanma koşulları', icon: Award, keywords: 'mühür başarı rozet' },
  { id: 'market', title: 'Aura Pazarı', description: 'Görünüm seçenekleri', icon: Sparkles, keywords: 'çerçeve plaket renk' },
  { id: 'elite', title: 'Mahora Elite', description: 'Üyelik ve paket bilgileri', icon: Crown, keywords: 'vip premium' },
  { id: 'discord', title: 'Discord bağlantısı', description: 'Hesap eşleştirme adımları', icon: Bot, keywords: 'bot bağla topluluk' },
  { id: 'faq', title: 'Sıkça sorulanlar', description: 'Kısa sorular ve yanıtlar', icon: HelpCircle, keywords: 'yardım destek soru' },
];

const faqs = [
  ['Seviyem ve rütbem nasıl belirlenir?', 'Toplam XP miktarın seviye eşiklerine göre değerlendirilir. Her seviye aralığı için bir rütbe bulunur.'],
  ['Discord hesabımı nasıl bağlarım?', 'Hesabındaki Discord bağlantı seçeneğinden kod al. Sunucuda belirtilen kanalda !bagla KOD komutunu kullan.'],
  ['Aura Pazarı’na nereden ulaşırım?', 'Aura Pazarı sayfasına giriş yaparak mevcut görünüm seçeneklerini ve fiyatlarını inceleyebilirsin.'],
  ['Uygulamayı nereden indirebilirim?', 'Uygulama sayfasında sunulan indirme seçeneklerini görebilirsin.'],
  ['Elite paketlerini nereden görebilirim?', 'Mahora Elite sayfasında güncel paket ve ayrıcalık bilgileri yer alır.'],
];

const normalize = value => value.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');

function GuideCards({ items }) {
  return <div className="mp-guide-cards">{items.map(({ title, text, icon: Icon, label }) =>
    <article className="mp-guide-card" key={title}>
      <div className="mp-guide-card-icon"><Icon size={20} /></div>
      {label && <span className="mp-guide-card-label">{label}</span>}
      <h3>{title}</h3><p>{text}</p>
    </article>
  )}</div>;
}

function Calculator() {
  const [chapters, setChapters] = useState(10);
  const monthly = chapters * 10 * 30;
  const level = getLevelInfo(monthly);
  return <div className="mp-guide-calculator">
    <div>
      <label htmlFor="chapter-count">Günlük bölüm sayısı <strong>{chapters}</strong></label>
      <input id="chapter-count" type="range" min="1" max="50" value={chapters} onChange={e => setChapters(Number(e.target.value))} />
      <div className="mp-guide-range"><span>1 bölüm</span><span>50 bölüm</span></div>
      <p>Hesaplama bölüm başına 10 XP varsayar. Diğer ödüller bu tahmine dahil değildir.</p>
    </div>
    <div className="mp-guide-result" aria-live="polite">
      <span>30 günlük tahmin</span><strong>{monthly.toLocaleString('tr-TR')} XP</strong>
      <div className="mp-guide-progress"><i style={{ width: level.progress + '%' }} /></div>
      <p>Seviye {level.level} · {level.rank}</p>
    </div>
  </div>;
}

function TopicContent({ id }) {
  switch (id) {
    case 'xp': return <>
      <GuideCards items={[
        { title: 'Bölüm oku', text: 'Okuma ilerlemen kaydedildikçe XP kazanma sürecine katkı sağlar.', icon: BookOpen },
        { title: 'Düzenli oku', text: 'Okuma serini sürdürerek günlük hedeflerini takip et.', icon: Layers },
        { title: 'Puan ver', text: 'Okuduğun serileri ve bölümleri puanlayarak topluluğa katkıda bulun.', icon: Star },
      ]} />
      <Link className="mp-guide-action" to="#calculator">XP hesaplayıcıyı aç <ArrowRight size={16} /></Link>
    </>;
    case 'calculator': return <Calculator />;
    case 'ranks': return <div className="mp-guide-ranks">{RANKS.map((rank, i) =>
      <div key={rank.name}><span className="mp-guide-rank-num">{String(i + 1).padStart(2, '0')}</span><strong>{rank.name}</strong><span>Seviye {rank.minLevel}{rank.maxLevel !== rank.minLevel ? '–' + rank.maxLevel : ''}</span></div>
    )}</div>;
    case 'achievements': return <>
      <GuideCards items={[
        { title: 'Koşulları incele', text: 'Başarımlar sayfasında rozetleri ve açılma koşullarını görebilirsin.', icon: Award },
        { title: 'İlerlemeni takip et', text: 'Okuma ve topluluk etkinliklerin ilgili başarımlara katkı sağlayabilir.', icon: CheckCircle2 },
      ]} /><Link className="mp-guide-action" to="/achievements">Başarımları aç <ArrowRight size={16} /></Link>
    </>;
    case 'market': return <>
      <GuideCards items={[
        { title: 'İsim plaketleri', text: 'Kullanıcı adın için sunulan plaket seçeneklerini incele.', icon: Sparkles },
        { title: 'Çerçeveler', text: 'Mevcut avatar çerçevelerini ve fiyatlarını pazarda gör.', icon: Award },
        { title: 'Renk seçenekleri', text: 'Sunulan görsel seçenekler ürünlere göre değişebilir.', icon: Layers },
      ]} /><Link className="mp-guide-action" to="/market">Aura Pazarı’nı aç <ArrowRight size={16} /></Link>
    </>;
    case 'elite': return <>
      <GuideCards items={[
        { title: 'Paketleri karşılaştır', text: 'Güncel fiyatları, süreleri ve sunulan ayrıcalıkları üyelik sayfasından incele.', icon: Crown },
        { title: 'Üyelik bilgileri', text: 'Paket koşulları değişebilir. Satın almadan önce güncel açıklamaları kontrol et.', icon: CheckCircle2 },
      ]} /><Link className="mp-guide-action" to="/elite-upgrade">Elite paketlerini gör <ArrowRight size={16} /></Link>
    </>;
    case 'discord': return <><GuideCards items={[
      { title: 'Kodu al', text: 'Hesabındaki Discord bağlantı seçeneğinden tek kullanımlık kod oluştur.', icon: Award, label: '01' },
      { title: 'Komutu gönder', text: 'Sunucuda belirtilen kanala !bagla KOD komutunu yaz.', icon: MessageSquare, label: '02' },
      { title: 'Bağlantıyı doğrula', text: 'Botun yanıtını kontrol et ve bağlantı durumunu hesabında doğrula.', icon: CheckCircle2, label: '03' },
    ]} /><a className="mp-guide-action" href="https://discord.gg/mahorapeak" target="_blank" rel="noreferrer">Discord’a git <ArrowRight size={16} /></a></>;
    default: return <div className="mp-guide-faq">{faqs.map(([q, a]) => <details key={q}><summary>{q}<ChevronDown size={17} /></summary><p>{a}</p></details>)}</div>;
  }
}

export default function GuidePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const requested = location.hash.slice(1);
  const active = topics.find(t => t.id === requested) || topics[0];
  const results = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return [];
    return topics.filter(t => normalize(t.title + ' ' + t.description + ' ' + t.keywords + (t.id === 'faq' ? ' ' + faqs.flat().join(' ') : '')).includes(q));
  }, [query]);
  useSEO({ title: 'MahoraPeak Rehberi', description: 'XP, rütbeler, başarımlar ve MahoraPeak özellikleri için kullanım rehberi.', url: 'https://mahorapeak.com.tr/rehber' });
  const selectTopic = id => {
    setQuery('');
    navigate({ pathname: location.pathname, hash: '#' + id });
  };
  return <main className="mp-guide">
    <div className="mp-guide-wrap">
      <header className="mp-guide-header">
        <div className="mp-guide-heading">
          <div className="mp-guide-eyebrow"><Compass size={15} /> MAHORA / YARDIM MERKEZİ</div>
          <h1>Platform rehberi</h1>
          <p>MahoraPeak’i keşfet, özellikleri öğren ve sorularına yanıt bul.</p>
        </div>
        <div className="mp-guide-header-mark" aria-hidden="true"><BookOpen size={62} strokeWidth={1.2} /></div>
        <div className="mp-guide-search"><Search size={19} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rehberde ara..." aria-label="Rehberde ara" />{query && <button type="button" onClick={() => setQuery('')} aria-label="Aramayı temizle"><X size={16} /></button>}</div>
      </header>
      <div className="mp-guide-layout">
        <aside className="mp-guide-sidebar">
          <div className="mp-guide-nav-title">KONULAR</div>
          <nav aria-label="Rehber konuları">{topics.map(topic => {
            const Icon = topic.icon;
            return <button key={topic.id} type="button" aria-current={!query && active.id === topic.id ? 'page' : undefined} onClick={() => selectTopic(topic.id)}>
              <Icon size={18} /><span>{topic.title}</span>
            </button>;
          })}</nav>
        </aside>
        <section className="mp-guide-content">
          {query.trim() ? <>
            <div className="mp-guide-content-heading"><div><span>ARAMA</span><h2>Arama sonuçları</h2></div></div>
            {results.length ? <div className="mp-guide-results">{results.map(t => <button key={t.id} onClick={() => selectTopic(t.id)}><t.icon size={20} /><span><strong>{t.title}</strong><small>{t.description}</small></span><ArrowRight size={16} /></button>)}</div> : <p className="mp-guide-empty">Bu aramayla eşleşen konu bulunamadı.</p>}
          </> : <>
            <div className="mp-guide-content-heading"><div><span>REHBER KONUSU</span><h2>{active.title}</h2><p>{active.description}</p></div><div className="mp-guide-topic-icon"><active.icon size={26} /></div></div>
            <TopicContent id={active.id} />
          </>}
        </section>
      </div>
      <footer className="mp-guide-support"><HelpCircle size={21} /><div><strong>Yardıma mı ihtiyacın var?</strong><p>Destek seçeneklerine göz at.</p></div><Link to="/iletisim">İletişim <ArrowRight size={16} /></Link></footer>
    </div>
  </main>;
}
