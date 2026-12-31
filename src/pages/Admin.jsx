import { useState, useCallback, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useApp } from '../context/AppContext.jsx';
import { supabase } from '../lib/supabaseClient';
import {
  LayoutDashboard, BookOpen, PlusCircle, Users, Settings, Zap,
  Eye, Star, Trash2, Edit3, Shield, ChevronRight, Globe,
  Crown, Check, X, Search, Image as ImageIcon, Activity,
  UserCheck, Save, ShieldAlert, SkipBack, Flame, Layers, Bell,
  CheckCircle2, AlertCircle, Clock, FileText, Mail, RefreshCw, Trash, Calendar, CreditCard, Ghost, AlertTriangle, Upload, KeyRound, Headphones, Menu, ExternalLink, Command, PanelLeftClose, PanelLeftOpen
} from 'lucide-react';
import ChapterEditor from '../components/ChapterEditor.jsx';
import AdminAnnouncementsPanel from '../components/admin/AdminAnnouncementsPanel.jsx';
import AdminSchedulePanel from '../components/admin/AdminSchedulePanel.jsx';
import AdminSupportDesk from '../components/admin/AdminSupportDesk.jsx';
import { ERROR_DICTIONARY } from '../utils/errorDictionary.js';
import { uploadAdminImage } from '../lib/imageService';
import { isLocalPreview } from '../lib/localPreview.js';
import './admin-shell.css';

// ── RBAC Map ──────────────────────────────────────────────────────────────────
export const ADMIN_ROLES = {
  'Baş Admin': {
    color: 'text-red-400 bg-red-500/10 border-red-500/30',
    badge: 'bg-gradient-to-br from-red-600 to-rose-900',
    access: ['dashboard', 'supportDesk', 'content', 'chapterEditor', 'add', 'announcements', 'schedule', 'users', 'tickets', 'errorDecoder', 'pages', 'messages', 'promoCodes', 'suggestions', 'settings', 'trash', 'moderation'],
  },
  'Yönetici': {
    color: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
    badge: 'bg-gradient-to-br from-purple-600 to-indigo-800',
    access: ['dashboard', 'supportDesk', 'content', 'chapterEditor', 'add', 'announcements', 'schedule', 'users', 'tickets', 'errorDecoder', 'pages', 'messages', 'promoCodes', 'suggestions', 'settings', 'trash', 'moderation'],
  },
  'Admin Yardımcısı': {
    color: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
    badge: 'bg-gradient-to-br from-blue-600 to-cyan-800',
    access: ['dashboard', 'supportDesk', 'content', 'chapterEditor', 'add', 'schedule', 'suggestions', 'trash', 'moderation'],
  },
  'Editör': {
    color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    badge: 'bg-gradient-to-br from-emerald-600 to-teal-800',
    access: ['dashboard', 'content', 'chapterEditor'],
  },
  'Tester': {
    color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    badge: 'bg-gradient-to-br from-emerald-600 to-teal-800',
    access: [], // Bakım modu geçişi (App.jsx)
  },
  'Pro': {
    color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
    badge: 'bg-gradient-to-br from-cyan-500 to-blue-700',
    access: [],
  },
  'Hükümdar Gölgesi': {
    color: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
    badge: 'bg-gradient-to-br from-purple-500 to-indigo-700',
    access: [],
  },
  'Hükümdar': {
    color: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
    badge: 'bg-gradient-to-br from-amber-500 to-orange-700',
    access: [],
  },
  'Aethe': {
    color: 'text-rose-400 bg-rose-500/10 border-rose-500/30',
    badge: 'bg-gradient-to-br from-rose-500 to-pink-800',
    access: [],
  },
  'Moderatör': {
    color: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
    badge: 'bg-gradient-to-br from-orange-600 to-amber-800',
    access: ['moderation'],
  },
};

const ALL_NAV = [
  { id: 'dashboard', label: 'Genel Bakış', group: 'Genel', icon: LayoutDashboard },
  { id: 'supportDesk', label: 'Canlı Destek', group: 'Genel', icon: Headphones },
  { id: 'messages', label: 'Gelen Kutusu', group: 'Genel', icon: Mail },

  { id: 'content', label: 'Seri Envanteri', group: 'İçerik & Yayın', icon: BookOpen },
  { id: 'chapterEditor', label: 'Bölüm Editörü', group: 'İçerik & Yayın', icon: Layers },
  { id: 'add', label: 'Hızlı Seri / Bölüm Ekle', group: 'İçerik & Yayın', icon: PlusCircle },
  { id: 'schedule', label: 'Yayın Takvimi', group: 'İçerik & Yayın', icon: Calendar },
  { id: 'trash', label: 'Çöp Kutusu', group: 'İçerik & Yayın', icon: Trash2 },

  { id: 'users', label: 'Kullanıcılar', group: 'Topluluk', icon: UserCheck },
  { id: 'announcements', label: 'Duyuru Yönetimi', group: 'Topluluk', icon: Bell },
  { id: 'promoCodes', label: 'Promo Kodları', group: 'Topluluk', icon: CreditCard },
  { id: 'suggestions', label: 'Öneriler', group: 'Topluluk', icon: FileText },
  { id: 'moderation', label: 'Moderasyon', group: 'Topluluk', icon: ShieldAlert },

  { id: 'tickets', label: 'Hata Bildirimleri', group: 'Sistem', icon: AlertCircle },
  { id: 'errorDecoder', label: 'Hata Bulucu', group: 'Sistem', icon: AlertTriangle },
  { id: 'pages', label: 'Sayfa Yönetimi', group: 'Sistem', icon: Globe },
  { id: 'settings', label: 'Genel Ayarlar', group: 'Sistem', icon: Settings },
];

const NAV_GROUP_ORDER = ['Genel', 'İçerik & Yayın', 'Topluluk', 'Sistem'];

function formatCompactCount(val) {
  if (typeof val !== 'number' || Number.isNaN(val)) return val;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace('.', ',')}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1).replace('.', ',')}B`;
  return val.toLocaleString('tr-TR');
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: MetricCard (Obsidian Command KPI)
// ─────────────────────────────────────────────────────────────────────────────
function MetricCard({ icon: Icon, label, value, tone = 'text-indigo-300 bg-indigo-500/12 border-indigo-400/25', change, onClick }) {
  return (
    <button type="button" onClick={onClick} className="adm-kpi-card group">
      <div className="flex items-center justify-between gap-2 w-full">
        <div className={`grid h-9 w-9 place-items-center rounded-xl border ${tone}`}>
          <Icon size={17} />
        </div>
        <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-bold text-slate-400 group-hover:text-slate-200 transition-colors">
          {change}
        </span>
      </div>
      <div>
        <div className="adm-kpi-value">{typeof value === 'number' ? formatCompactCount(value) : value}</div>
        <div className="mt-1 text-xs font-semibold text-slate-400">{label}</div>
      </div>
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: Schedule Manager (v2 delegated)
// ─────────────────────────────────────────────────────────────────────────────
function ScheduleManager({ showToast }) {
  return <AdminSchedulePanel showToast={showToast} />;
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: Plan Manager
// ─────────────────────────────────────────────────────────────────────────────
function PlanManager({ showToast }) {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    name: '', duration: '', price: 0, features: '', is_popular: false, icon: 'Zap', color: 'cyan'
  });

  const fetchPlans = async () => {
    setLoading(true);
    const { data } = await supabase.from('pricing_plans').select('*').order('price', { ascending: true });
    setPlans(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchPlans(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...formData,
      features: formData.features.split(',').map(f => f.trim()).filter(f => f)
    };

    if (editingId) {
      const { error } = await supabase.from('pricing_plans').update(payload).eq('id', editingId);
      if (!error) { showToast('Paket güncellendi!', 'success'); reset(); fetchPlans(); }
    } else {
      const { error } = await supabase.from('pricing_plans').insert([payload]);
      if (!error) { showToast('Yeni paket eklendi!', 'success'); reset(); fetchPlans(); }
    }
  };

  const reset = () => {
    setEditingId(null);
    setFormData({ name: '', duration: '', price: 0, features: '', is_popular: false, icon: 'Zap', color: 'cyan' });
  };

  const inputCls = 'w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-purple-500 transition-all';

  return (
    <div className="space-y-8">
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 glass border border-white/8 rounded-[2rem] p-8">
          <h3 className="text-xl font-black text-white mb-6 flex items-center gap-2">
            {editingId ? <Edit3 className="text-amber-400" size={20} /> : <PlusCircle className="text-indigo-400" size={20} />}
            {editingId ? 'Paketi Düzenle' : 'Yeni Paket Ekle'}
          </h3>
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5 ml-1">Paket Adı</label>
              <input type="text" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className={inputCls} placeholder="MAHORAPEAK PRO" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5 ml-1">Süre</label>
                <input type="text" required value={formData.duration} onChange={e => setFormData({...formData, duration: e.target.value})} className={inputCls} placeholder="30 GÜN, 1 YIL vb." />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5 ml-1">Fiyat (₺)</label>
                <input type="number" required value={formData.price} onChange={e => setFormData({...formData, price: parseInt(e.target.value)})} className={inputCls} />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5 ml-1">Özellikler (Virgülle ayır)</label>
              <textarea value={formData.features} onChange={e => setFormData({...formData, features: e.target.value})} className={inputCls + ' h-24 resize-none'} placeholder="Reklamsız Deneyim, Rozet vb." />
            </div>
            <div className="grid grid-cols-2 gap-4">
               <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5 ml-1">İkon</label>
                  <select value={formData.icon} onChange={e => setFormData({...formData, icon: e.target.value})} className={inputCls}>
                    <option value="Zap">Şimşek (Zap)</option>
                    <option value="Crown">Taç (Crown)</option>
                    <option value="Ghost">Hayalet (Ghost)</option>
                    <option value="Star">Yıldız (Star)</option>
                  </select>
               </div>
               <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5 ml-1">Renk</label>
                  <select value={formData.color} onChange={e => setFormData({...formData, color: e.target.value})} className={inputCls}>
                    <option value="cyan">Turkuaz</option>
                    <option value="amber">Altın</option>
                    <option value="purple">Mor</option>
                    <option value="rose">Kırmızı</option>
                  </select>
               </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/10">
               <input type="checkbox" id="is_popular" checked={formData.is_popular} onChange={e => setFormData({...formData, is_popular: e.target.checked})} className="w-4 h-4 rounded border-white/20 bg-transparent text-purple-600 focus:ring-0" />
               <label htmlFor="is_popular" className="text-xs font-bold text-slate-300">En Popüler Etiketi</label>
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={reset} className="flex-1 py-3 bg-white/5 border border-white/10 text-white font-black rounded-xl text-xs">İPTAL</button>
              <button type="submit" className="flex-[2] py-3 bg-indigo-600 text-white font-black rounded-xl text-xs hover:bg-indigo-500 transition-all uppercase tracking-widest">
                {editingId ? 'GÜNCELLE' : 'EKLE'}
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {plans.map(plan => (
            <div key={plan.id} className="glass border border-white/8 rounded-3xl p-6 flex items-center justify-between group">
              <div className="flex items-center gap-6">
                <div className={`w-12 h-12 rounded-2xl bg-${plan.color}-500/10 border border-${plan.color}-500/20 flex items-center justify-center text-${plan.color}-400`}>
                  {plan.icon === 'Zap' && <Zap size={24} />}
                  {plan.icon === 'Crown' && <Crown size={24} />}
                  {plan.icon === 'Ghost' && <Ghost size={24} />}
                  {plan.icon === 'Star' && <Star size={24} />}
                </div>
                <div>
                  <div className="flex items-center gap-3">
                    <h4 className="text-lg font-black text-white">{plan.name}</h4>
                    {plan.is_popular && <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-500 text-[8px] font-black uppercase border border-amber-500/30">EN POPÜLER</span>}
                  </div>
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">{plan.duration} • ₺{plan.price}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => { setEditingId(plan.id); setFormData({...plan, features: plan.features.join(', ')}); }} className="p-3 text-amber-400 hover:bg-amber-400/10 rounded-xl transition-all">
                  <Edit3 size={18} />
                </button>
                <button onClick={async () => { if (window.confirm('Bu paketi silmek istediğine emin misin?')) { await supabase.from('pricing_plans').delete().eq('id', plan.id); fetchPlans(); showToast('Paket silindi.', 'error'); } }} className="p-3 text-red-500 hover:bg-red-500/10 rounded-xl transition-all">
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))}
          {plans.length === 0 && <div className="py-20 text-center text-slate-400 font-bold italic">Henüz paket eklenmemiş uşağım.</div>}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: Quick Add Form
// ─────────────────────────────────────────────────────────────────────────────
function QuickAddForm({ seriesList, showToast }) {
  const { addChapter, addSeries, addAnnouncement } = useApp();
  const [submitted, setSubmitted] = useState(null); // 'series' or 'chapter'

  // Chapter State
  const [selectedId, setSelectedId] = useState('');
  const [chapterNum, setChapterNum] = useState('');
  const [chapterTitle, setChapterTitle] = useState('');
  const [pageUrls, setPageUrls] = useState('');
  const [isPremium, setIsPremium] = useState(false);

  // Series State
  const [newSeries, setNewSeries] = useState({
    title: '', cover: '', hero_bg: '', description: '', genre: 'Aksiyon', status: 'Devam Ediyor',
  });

  const handleFileSelect = async (e, target) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    try {
      showToast(`${files.length} görsel işleniyor...`, 'info');
      const urls = [];

      for (const file of files) {
        const url = await uploadAdminImage(file, target === 'pages' ? 'chapter-page' : target);
        if (!url) throw new Error('Görsel yüklenemedi. Depolama ayarlarını kontrol edin.');
        urls.push(url);
      }

      if (target === 'pages') {
        setPageUrls(prev => [...(prev.trim() ? prev.split('\n') : []), ...urls].join('\n'));
      } else if (target === 'hero_bg') {
        if(urls[0]) setNewSeries(p => ({ ...p, hero_bg: urls[0] }));
      } else {
        if(urls[0]) setNewSeries(p => ({ ...p, cover: urls[0] }));
      }
      showToast(`✅ ${files.length} görsel başarıyla yüklendi!`, 'success');
    } catch (err) {
      console.error("[FATAL] Harekât Başarısız:", err.message);
      showToast(err.message, 'error');
    }
  };

  const handleAddSeries = async (e) => {
    e.preventDefault();
    if (!newSeries.title || !newSeries.cover) { showToast('Başlık ve kapak gerekli!', 'error'); return; }

    try {
      await addSeries(newSeries);
      showToast('Seri başarıyla oluşturuldu!', 'success');
      setNewSeries({ title: '', cover: '', hero_bg: '', description: '', genre: 'Aksiyon', status: 'Devam Ediyor' });
      setSubmitted('series');
      setTimeout(() => setSubmitted(null), 3000);
    } catch (err) {
      if (err.message && err.message.includes('stole it')) {
        showToast('Sistem arka planda senkronize oluyor, lütfen butona tekrar basın.', 'info');
      } else {
        showToast('Seri eklenirken hata oluştu: ' + (err.message || 'Bilinmeyen hata'), 'error');
      }
    }
  };

  const handleAddChapter = async (e) => {
    e.preventDefault();
    if (!selectedId) { showToast('Seri seçin!', 'error'); return; }
    if (!chapterNum) { showToast('Bölüm no gerekli!', 'error'); return; }

    const parsedNum = parseFloat(chapterNum.toString().replace(',', '.'));
    if (isNaN(parsedNum)) { showToast('Bölüm no sadece sayı olmalıdır!', 'error'); return; }

    const pages = pageUrls.split('\n').map(u => u.trim()).filter(Boolean);

    try {
      await addChapter(Number(selectedId), { number: parsedNum, title: chapterTitle, pages, isPremium });
      showToast(`🚀 Bölüm ${parsedNum} yayınlandı!`, 'success');
      setChapterNum(''); setChapterTitle(''); setPageUrls(''); setIsPremium(false);
      setSubmitted('chapter');
      setTimeout(() => setSubmitted(null), 3000);
    } catch (err) {
      showToast('Bölüm eklenirken hata oluştu: ' + (err.message || 'Bilinmeyen hata'), 'error');
    }
  };

  const inputCls = 'w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-purple-500 transition-all';

  return (
    <div className="grid lg:grid-cols-2 gap-8 items-start">
      {/* Series Sector */}
      <div className="glass border border-white/8 rounded-2xl p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-green-500/5 blur-3xl pointer-events-none" />
        <h3 className="text-xl font-black text-white mb-6 flex items-center gap-2">
          <BookOpen className="text-green-400" size={20} /> Seri Oluştur
        </h3>
        <form onSubmit={handleAddSeries} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1.5 ml-1">Başlık *</label>
              <input type="text" value={newSeries.title} onChange={e => setNewSeries(p => ({ ...p, title: e.target.value }))} className={inputCls} placeholder="Solo Leveling vb." />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5 ml-1">
                <label className="text-[10px] uppercase font-bold text-slate-500">Kapak URL *</label>
                <label className="cursor-pointer text-[9px] font-black text-green-400 hover:text-green-300">
                  Yükle <input type="file" accept="image/*" className="hidden" onChange={e => handleFileSelect(e, 'cover')} />
                </label>
              </div>
              <input type="url" value={newSeries.cover} onChange={e => setNewSeries(p => ({ ...p, cover: e.target.value }))} className={inputCls} placeholder="https://..." />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5 ml-1">
              <label className="text-[10px] uppercase font-bold text-slate-500">Arka Plan (VİTRİN/HERO) URL</label>
              <label className="cursor-pointer text-[9px] font-black text-green-400 hover:text-green-300">
                Yükle <input type="file" accept="image/*" className="hidden" onChange={e => handleFileSelect(e, 'hero_bg')} />
              </label>
            </div>
            <p className="text-[9px] text-slate-500 ml-1 mb-2">Bu alana görsel yüklerseniz, bu seri ana sayfadaki büyük "Hero" kaydırıcısında görünür. Kaldırmak için alanı boş bırakın.</p>
            <input type="url" value={newSeries.hero_bg} onChange={e => setNewSeries(p => ({ ...p, hero_bg: e.target.value }))} className={inputCls} placeholder="Opsiyonel yatay banner..." />
          </div>
          <div>
            <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1.5 ml-1">Açıklama</label>
            <textarea rows={2} value={newSeries.description} onChange={e => setNewSeries(p => ({ ...p, description: e.target.value }))} className={`${inputCls} resize-none`} placeholder="Seri özeti..." />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <select value={newSeries.genre} onChange={e => setNewSeries(p => ({ ...p, genre: e.target.value }))} className={`${inputCls} cursor-pointer`}>
              {['Aksiyon', 'Macera', 'Fantezi', 'Dram', 'Romantik'].map(g => <option key={g} value={g} className="bg-[#0a0a14]">{g}</option>)}
            </select>
            <select value={newSeries.status} onChange={e => setNewSeries(p => ({ ...p, status: e.target.value }))} className={`${inputCls} cursor-pointer`}>
              <option value="Devam Ediyor" className="bg-[#0a0a14]">Devam Ediyor</option>
              <option value="Tamamlandı" className="bg-[#0a0a14]">Tamamlandı</option>
            </select>
          </div>
          <button type="submit" className={`w-full py-3 rounded-xl font-black text-sm transition-all flex items-center justify-center gap-2 ${submitted === 'series' ? 'bg-emerald-600 text-white' : 'bg-green-600 hover:bg-green-500 text-white shadow-lg'}`}>
            {submitted === 'series' ? <Check size={18} /> : <PlusCircle size={18} />} SERİYİ OLUŞTUR
          </button>
        </form>
      </div>

      {/* Chapter Sector */}
      <div className="glass border border-white/8 rounded-2xl p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 blur-3xl pointer-events-none" />
        <h3 className="text-xl font-black text-white mb-6 flex items-center gap-2">
          <Layers className="text-purple-400" size={20} /> Bölüm Yayınla
        </h3>
        <form onSubmit={handleAddChapter} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1.5 ml-1">Seri Seç *</label>
              <select value={selectedId} onChange={e => setSelectedId(e.target.value)} className={`${inputCls} cursor-pointer`}>
                <option value="" className="bg-[#0a0a14]">---</option>
                {seriesList.map(s => <option key={s.id} value={s.id} className="bg-[#0a0a14]">{s.title}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1.5 ml-1">Bölüm NO *</label>
              <input type="text" value={chapterNum} onChange={e => setChapterNum(e.target.value)} className={inputCls} placeholder="1. Bölüm" />
            </div>
          </div>
          <div className="flex items-center justify-between mb-1 ml-1">
            <label className="text-[10px] uppercase font-bold text-slate-500">Sayfa URL'leri / Dosyalar</label>
            <label className="cursor-pointer text-[9px] font-black text-purple-400 hover:text-purple-300">
              Dosya Seç <input type="file" multiple accept="image/*" className="hidden" onChange={e => handleFileSelect(e, 'pages')} />
            </label>
          </div>
          <textarea rows={4} value={pageUrls} onChange={e => setPageUrls(e.target.value)} className={`${inputCls} resize-none font-mono text-[10px]`} placeholder="https://...\nhttps://..." />
          <button type="submit" className={`w-full py-3 rounded-xl font-black text-sm transition-all flex items-center justify-center gap-2 ${submitted === 'chapter' ? 'bg-emerald-600 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white shadow-neon-purple'}`}>
            {submitted === 'chapter' ? <Check size={18} /> : <Save size={18} />} BÖLÜMÜ YAYINLA
          </button>
        </form>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: Announcements Panel  (useState at TOP LEVEL — no IIFE!)
// ─────────────────────────────────────────────────────────────────────────────
function AnnouncementsPanel({ showToast }) {
  return <AdminAnnouncementsPanel showToast={showToast} />;
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: Tickets Panel (Error Reports) — REDESIGNED PROFESSIONAL RADAR
// ─────────────────────────────────────────────────────────────────────────────
function TicketsPanel({ showToast }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const { sortedSeries } = useApp();

  const fetchTickets = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('error_reports')
      .select('*, series:series_id(title)')
      .order('created_at', { ascending: false });
    setTickets(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchTickets();
    const channel = supabase
      .channel('admin-tickets')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'error_reports' }, (payload) => {
        setTickets(prev => [payload.new, ...prev]);
        showToast('🚀 Yeni bir hata bildirimi düştü!', 'info');
      })
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, []);

  const handleStatusUpdate = async (id, status) => {
    const { error } = await supabase.from('error_reports').update({ status }).eq('id', id);
    if (!error) {
      setTickets(prev => prev.map(t => t.id === id ? { ...t, status } : t));
      showToast(`Bilet durumu ${status} olarak güncellendi.`, 'success');
    }
  };

  const handleDeleteTicket = async (id) => {
    if (!window.confirm('Bu ihbarı kalıcı olarak silmek istiyor musunuz?')) return;
    const { error } = await supabase.from('error_reports').delete().eq('id', id);
    if (!error) {
      setTickets(prev => prev.filter(t => t.id !== id));
      showToast('İhbar başarıyla gönderildi.', 'error');
    }
  };

  return (
    <div className="space-y-8 pb-20">
      {/* Header Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-white flex items-center gap-3">
            <ShieldAlert size={32} className="text-red-500" /> Hata Bildirimleri
          </h2>
          <p className="text-slate-500 font-medium mt-1">Sistemden gelen tüm teknik ihbarlar burada toplanır.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="px-4 py-2 glass border border-white/5 rounded-2xl">
            <span className="text-xs font-black text-slate-500 uppercase tracking-widest mr-2">Toplam:</span>
            <span className="text-white font-black">{tickets.length}</span>
          </div>
          <button onClick={fetchTickets} className="p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white transition-all">
            <Activity size={20} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: 'Bekleyen', count: tickets.filter(t => t.status === 'Beklemede').length, color: 'text-red-400', bg: 'bg-red-500/10' },
          { label: 'İncelenen', count: tickets.filter(t => t.status === 'İnceleniyor').length, color: 'text-amber-400', bg: 'bg-amber-500/10' },
          { label: 'Çözülen', count: tickets.filter(t => t.status === 'Çözüldü').length, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
        ].map(stat => (
          <div key={stat.label} className="glass border border-white/5 rounded-3xl p-6 flex items-center justify-between group hover:border-white/10 transition-all">
            <div>
              <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-1">{stat.label}</p>
              <h4 className={`text-3xl font-black ${stat.color}`}>{stat.count}</h4>
            </div>
            <div className={`w-12 h-12 rounded-2xl ${stat.bg} flex items-center justify-center font-black ${stat.color} text-xl border border-white/5`}>
              {stat.count}
            </div>
          </div>
        ))}
      </div>

      {/* Main Table / Grid */}
      <div className="glass border border-white/8 rounded-[2rem] overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-white/3 border-b border-white/8">
                <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Kullanıcı & Tarih</th>
                <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Konu & Seri</th>
                <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Hata Detayı</th>
                <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest text-center">Durum</th>
                <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest text-right">Aksiyon</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {tickets.map((t) => (
                <tr key={t.id} className="group hover:bg-white/2 transition-colors">
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center text-white font-black text-xs border border-white/10 shadow-lg">
                        {t.user_id ? '👤' : '🕵️'}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">{t.user_id ? 'Kayıtlı Üye' : 'Misafir Okuyucu'}</p>
                        <p className="text-[10px] text-slate-500 font-medium">{new Date(t.created_at).toLocaleString('tr-TR')}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex flex-col gap-1">
                      <span className="px-2 py-0.5 rounded-lg bg-red-500/10 text-red-400 text-[10px] font-black border border-red-500/20 w-fit uppercase tracking-tighter">
                        {t.type}
                      </span>
                      <p className="text-xs text-white font-black truncate max-w-[150px]">
                        {t.series?.title || `Seri ID: #${t.series_id}`}
                      </p>
                      <p className="text-[10px] text-slate-500 font-bold">Bölüm: {t.chapter_num || '—'}</p>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <p className="text-xs text-slate-400 leading-relaxed max-w-sm line-clamp-2 italic">
                      "{t.description}"
                    </p>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex justify-center">
                      <select
                        value={t.status}
                        onChange={(e) => handleStatusUpdate(t.id, e.target.value)}
                        className={`text-[10px] font-black uppercase tracking-widest bg-black/40 border border-white/10 rounded-xl px-3 py-2 outline-none cursor-pointer hover:border-white/20 transition-all ${t.status === 'Çözüldü' ? 'text-emerald-400' :
                            t.status === 'İnceleniyor' ? 'text-amber-400' : 'text-red-400'
                          }`}
                      >
                        <option value="Beklemede">🔴 BEKLEMEDE</option>
                        <option value="İnceleniyor">🟡 İNCELENİYOR</option>
                        <option value="Çözüldü">🟢 ÇÖZÜLDÜ</option>
                      </select>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleStatusUpdate(t.id, 'Çözüldü')}
                        disabled={t.status === 'Çözüldü'}
                        className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 hover:bg-emerald-500 hover:text-white transition-all disabled:opacity-30 disabled:pointer-events-none"
                        title="Hızlı Çöz"
                      >
                        <Check size={16} />
                      </button>
                      <button
                        onClick={() => handleDeleteTicket(t.id)}
                        className="p-2.5 rounded-xl bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500 hover:text-white transition-all"
                        title="İhbarı İmhâ Et"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {tickets.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-20 h-20 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-500 mb-6">
              <CheckCircle2 size={40} />
            </div>
            <h5 className="text-2xl font-black text-white mb-2">Sistem Temiz!</h5>
            <p className="text-slate-500 max-w-xs">Şu an için bekleyen herhangi bir hata bildirimi bulunmuyor.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: Users Panel
// ─────────────────────────────────────────────────────────────────────────────
function UsersPanel({ showToast }) {
  const { calculateTitle, getLevelInfo } = useAuth();
  const { registeredUsers, registeredUsersLoading, registeredUsersError, loadProfiles, updateProfile, deleteProfile } = useApp();
  const [search, setSearch] = useState('');
  const [editingUser, setEditingUser] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [filterRole, setFilterRole] = useState('All');
  const [isSavingUser, setIsSavingUser] = useState(false);

  const refreshUsers = async () => {
    try {
      await loadProfiles();
      showToast('Kullanıcı listesi yenilendi.', 'success');
    } catch (error) {
      showToast(error?.message || 'Kullanıcı listesi yüklenemedi.', 'error');
    }
  };

  const filtered = registeredUsers.filter(u => {
    const matchesSearch = (u.username || '').toLowerCase().includes(search.toLowerCase()) ||
                          (u.email || '').toLowerCase().includes(search.toLowerCase());
    const matchesRole = filterRole === 'All' ? true : (u.role || 'Kullanıcı') === filterRole;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6">
      {/* ── HEADER & STATS ── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h2 className="text-3xl font-black text-white flex items-center gap-3">
            <Users size={32} className="text-blue-500" /> Üye Veritabanı
          </h2>
          <p className="text-slate-500 font-medium mt-1">Platformdaki tüm savaşçıların kayıtları burada tutulur.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={refreshUsers} disabled={registeredUsersLoading}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs font-bold text-slate-200 hover:border-purple-300/30 hover:bg-purple-400/10 disabled:cursor-wait disabled:opacity-60">
            <RefreshCw size={15} className={registeredUsersLoading ? 'animate-spin' : ''} /> Yenile
          </button>
          <div className="px-5 py-3 glass border border-blue-500/20 rounded-2xl flex flex-col">
            <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-1">Toplam Üye</span>
            <span className="text-2xl font-black text-white leading-none">{registeredUsers.length}</span>
          </div>
          <div className="px-5 py-3 glass border border-amber-500/20 rounded-2xl flex flex-col">
            <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest mb-1">Elite/VIP</span>
            <span className="text-2xl font-black text-white leading-none">
              {registeredUsers.filter(u => ['Pro', 'Hükümdar Gölgesi', 'Hükümdar', 'Aethe'].includes(u.role)).length}
            </span>
          </div>
        </div>
      </div>

      {registeredUsersError && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-4 text-sm text-amber-100">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-amber-300" />
          <div>
            <p className="font-bold">Kullanıcı dizini yüklenemedi.</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-100/70">
              {['PGRST202', 'PGRST205', '42P01'].includes(registeredUsersError.code)
                ? 'Supabase şeması eksik görünüyor. Projedeki 20261213000300_profile_privacy.sql migration’ı uygulanınca yönetici kullanıcı listesi açılır.'
                : registeredUsersError.message || 'Bağlantıyı kontrol edip listeyi yenileyin.'}
            </p>
          </div>
        </div>
      )}
      {isLocalPreview && (
        <div className="rounded-2xl border border-sky-300/15 bg-sky-300/[0.045] px-4 py-3 text-xs leading-relaxed text-sky-100/75">
          Yerel önizleme salt okunur: kullanıcılar görüntülenebilir; rol, profil, şifre ve silme değişiklikleri canlı yönetim ortamında yapılır.
        </div>
      )}

      {/* ── FILTERS & SEARCH ── */}
      <div className="glass border border-white/8 rounded-2xl p-4 flex flex-col md:flex-row items-center gap-4 justify-between">
        <div className="relative w-full md:max-w-md">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <input 
            type="text" 
            placeholder="Kullanıcı Adı veya E-posta..." 
            value={search} 
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-black/40 border border-white/10 rounded-xl pl-12 pr-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all shadow-inner" 
          />
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0 custom-scrollbar">
          {['All', 'Kullanıcı', 'Pro', 'Hükümdar Gölgesi', 'Hükümdar', 'Aethe', 'Tester', 'Editör', 'Moderatör', 'Admin Yardımcısı', 'Yönetici', 'Baş Admin'].map(role => (
            <button
              key={role}
              onClick={() => setFilterRole(role)}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${filterRole === role ? 'bg-blue-600 text-white shadow-neon-blue' : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}
            >
              {role === 'All' ? 'Tümü' : role}
            </button>
          ))}
        </div>
      </div>

      {/* ── USERS GRID ── */}
      {registeredUsersLoading && registeredUsers.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5" aria-label="Kullanıcılar yükleniyor">
          {Array.from({ length: 6 }, (_, index) => <div key={index} className="admin-user-skeleton" />)}
        </div>
      ) : registeredUsersError ? (
        <div className="admin-empty-state" role="alert">
          <AlertCircle size={28} />
          <h3>Kullanıcı listesi alınamadı</h3>
          <p>Supabase şemasını ve yönetici yetkisini kontrol edin. Liste yeniden yüklenebilir.</p>
          <button type="button" onClick={refreshUsers} className="admin-inline-action" disabled={registeredUsersLoading}><RefreshCw size={14} /> Yeniden dene</button>
        </div>
      ) : !registeredUsersLoading && filtered.length === 0 ? (
        <div className="admin-empty-state">
          <Users size={28} />
          <h3>{search || filterRole !== 'All' ? 'Eşleşen kullanıcı yok' : 'Henüz kullanıcı yüklenmedi'}</h3>
          <p>Arama ve rol filtresini değiştirin ya da listeyi yenileyin.</p>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <AnimatePresence>
          {filtered.map((u, i) => {
            const roleConfig = ADMIN_ROLES[u.role] || null;
            const isStaff = !!roleConfig;
            return (
              <motion.div 
                key={u.id}
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ delay: i * 0.05 }}
                className={`relative glass-strong border rounded-3xl p-6 transition-all group hover:-translate-y-1 ${isStaff ? 'border-purple-500/30 shadow-[0_4px_30px_rgba(168,85,247,0.1)]' : 'border-white/10 hover:border-white/20 hover:shadow-2xl'}`}
              >
                {/* Background Glow */}
                {isStaff && <div className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl opacity-20 pointer-events-none ${roleConfig.badge}`} />}

                <div className="relative z-10 flex flex-col h-full">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-4">
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white font-black text-xl shadow-lg border border-white/10 ${isStaff ? roleConfig.badge : 'bg-gradient-to-br from-slate-700 to-slate-900'}`}>
                        {(u.username || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-lg font-black text-white tracking-tight">{u.username || 'İsimsiz Kullanıcı'}</h4>
                        <p className="text-xs text-slate-400 font-medium">{u.email}</p>
                      </div>
                    </div>
                    {isStaff ? (
                      <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${roleConfig.color} shadow-sm`}>
                        {u.role}
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest text-slate-400 bg-white/5 border border-white/10">
                        {u.role || 'Kullanıcı'}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 mb-6">
                    <div className="bg-black/30 border border-white/5 rounded-xl p-3 flex flex-col justify-center">
                      <span className="text-[10px] text-slate-500 font-bold uppercase mb-1">XP / Seviye</span>
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-black text-purple-400">{u.xp || 0}</span>
                        <span className="text-[9px] font-bold text-white bg-white/10 px-2 py-0.5 rounded uppercase tracking-tighter">
                          {calculateTitle(u.xp || 0, u.is_elite, u.active_plan_id)}
                        </span>
                      </div>
                    </div>
                    <div className="bg-black/30 border border-white/5 rounded-xl p-3 flex flex-col justify-center">
                      <span className="text-[10px] text-slate-500 font-bold uppercase mb-1">Kayıt Tarihi</span>
                      <span className="text-xs font-bold text-slate-300">
                        {u.created_at ? new Date(u.created_at).toLocaleDateString('tr-TR') : 'Bilinmiyor'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-auto flex items-center justify-end gap-2 border-t border-white/5 pt-4">
                    {confirmDelete === u.id ? (
                      <div className="flex items-center gap-2 w-full">
                        <button onClick={async () => {
                          try {
                            await deleteProfile(u.id);
                            setConfirmDelete(null);
                            showToast('Kullanıcı profili silindi.', 'success');
                          } catch (error) {
                            showToast(error.message || 'Profil silinemedi.', 'error');
                          }
                        }} disabled={isLocalPreview}
                          className="flex-1 py-2 bg-red-500/20 text-red-400 border border-red-500/30 rounded-xl text-xs font-black flex items-center justify-center gap-1 hover:bg-red-500 hover:text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                          SİLİNMESİNİ ONAYLA
                        </button>
                        <button onClick={() => setConfirmDelete(null)} className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-all"><X size={16} /></button>
                      </div>
                    ) : (
                      <>
                        <button onClick={() => setEditingUser({ ...u })} disabled={isLocalPreview} title={isLocalPreview ? 'Düzenleme canlı yönetim panelinde kullanılabilir.' : undefined} className="flex-1 py-2 bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/20 rounded-xl text-xs font-bold text-slate-300 transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed">
                          <Edit3 size={14} /> Düzenle
                        </button>
                        <button onClick={() => setConfirmDelete(u.id)} disabled={isLocalPreview} className="p-2 text-red-500/70 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed" title={isLocalPreview ? 'Silme canlı yönetim panelinde kullanılabilir.' : 'Kullanıcı profilini sil'}>
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      )}

      {/* ── EDIT USER MODAL ── */}
      {createPortal(
        <AnimatePresence>
          {editingUser && (
            <div className="fixed inset-0 z-[150] overflow-y-auto custom-scrollbar bg-black/90 backdrop-blur-xl">
               <div className="min-h-screen flex items-center justify-center py-20 px-4">
                <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }}
                  className="w-full max-w-lg glass-strong border border-white/10 rounded-[2rem] overflow-hidden shadow-[0_0_100px_rgba(59,130,246,0.15)] relative">
                <div className="absolute top-0 right-0 w-full h-32 bg-gradient-to-br from-blue-600/20 to-purple-600/20 blur-3xl" />
              
              <div className="relative p-8 border-b border-white/10 flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-black text-2xl shadow-lg border border-white/20">
                    {(editingUser.username || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-white mb-1">Kullanıcı Düzenle</h3>
                    <p className="text-xs text-slate-400 font-bold">{editingUser.email}</p>
                  </div>
                </div>
                <button onClick={() => setEditingUser(null)} className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-all"><X size={20} /></button>
              </div>

              <div className="p-8 space-y-5 relative z-10">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-2 font-black uppercase tracking-widest ml-1">Kullanıcı Adı</label>
                    <input type="text" value={editingUser.username || ''} onChange={e => setEditingUser(p => ({ ...p, username: e.target.value }))}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3.5 text-sm text-white focus:outline-none focus:border-blue-500 transition-all shadow-inner" />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-2 font-black uppercase tracking-widest ml-1">E-posta Adresi</label>
                    <input type="email" value={editingUser.email || ''} onChange={e => setEditingUser(p => ({ ...p, email: e.target.value }))}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3.5 text-sm text-white focus:outline-none focus:border-blue-500 transition-all shadow-inner" />
                  </div>
                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-[11px] text-slate-400 mb-2 font-black uppercase tracking-widest ml-1">Sistem Rolü</label>
                    <select value={editingUser.role || 'Kullanıcı'} onChange={e => setEditingUser(p => ({ ...p, role: e.target.value }))}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3.5 text-sm text-white focus:outline-none focus:border-blue-500 cursor-pointer shadow-inner">
                      {['Kullanıcı', 'Pro', 'Hükümdar Gölgesi', 'Hükümdar', 'Aethe', 'Tester', 'Editör', 'Moderatör', 'Admin Yardımcısı', 'Yönetici', 'Baş Admin'].map(r => (
                        <option key={r} value={r} className="bg-[#0a0a14]">{r}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-[11px] text-slate-400 mb-2 font-black uppercase tracking-widest ml-1">Kazanılan XP (Lvl: {getLevelInfo(editingUser.xp || 0, editingUser.is_elite, editingUser.active_plan_id).level})</label>
                    <input type="number" value={editingUser.xp || 0} onChange={e => setEditingUser(p => ({ ...p, xp: parseInt(e.target.value) || 0 }))}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3.5 text-sm text-white focus:outline-none focus:border-blue-500 transition-all shadow-inner" />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-2 font-black uppercase tracking-widest ml-1">Premium Paket (Abonelik)</label>
                    <select value={editingUser.active_plan_id || 'none'} onChange={e => setEditingUser(p => ({ ...p, active_plan_id: e.target.value }))}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3.5 text-sm text-white focus:outline-none focus:border-blue-500 cursor-pointer shadow-inner">
                      <option value="none" className="bg-[#0a0a14]">Normal Kullanıcı (Yok)</option>
                      <option value="pro" className="bg-[#0a0a14]">Pro Üye</option>
                      <option value="shadow" className="bg-[#0a0a14]">Hükümdar Gölgesi</option>
                      <option value="ruler" className="bg-[#0a0a14]">Hükümdar</option>
                      <option value="aethe" className="bg-[#0a0a14]">Efsanevi Aethe</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-2 font-black uppercase tracking-widest ml-1 flex items-center gap-2">
                      <KeyRound size={14} className="text-amber-400" /> Şifre Değiştir
                    </label>
                    <input type="password" value={editingUser.newPassword || ''} onChange={e => setEditingUser(p => ({ ...p, newPassword: e.target.value }))}
                      placeholder="Yeni şifre girin (boş bırakırsanız değişmez)"
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-all shadow-inner" />
                    {editingUser.newPassword && editingUser.newPassword.length > 0 && editingUser.newPassword.length < 6 && (
                      <p className="text-[10px] text-red-400 mt-1 ml-1">⚠ Şifre en az 6 karakter olmalıdır</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-6 border-t border-white/10 bg-white/[0.02] flex justify-end gap-3">
                <button 
                  onClick={() => !isSavingUser && setEditingUser(null)} 
                  disabled={isSavingUser}
                  className="px-6 py-3 rounded-xl text-slate-400 hover:text-white font-bold text-sm transition-colors disabled:opacity-50"
                >
                  İptal Et
                </button>
                <button 
                  disabled={isSavingUser}
                  onClick={async () => {
                    if (isSavingUser) return;
                    try {
                      setIsSavingUser(true);
                      const { data: authSessionData } = await supabase.auth.getSession();
                      const adminAccessToken = authSessionData?.session?.access_token;
                      if (!adminAccessToken) throw new Error('Oturumun sona ermiş. Yeniden giriş yapıp tekrar dene.');
                      const adminRequestHeaders = {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${adminAccessToken}`,
                      };
                      let passSuccess = false;

                      // 1. Şifre değiştirme işlemi
                      if (editingUser.newPassword && editingUser.newPassword.trim()) {
                        if (editingUser.newPassword.length < 6) {
                          showToast('Şifre en az 6 karakter olmalıdır!', 'error');
                          setIsSavingUser(false);
                          return;
                        }

                        // Öncelik: /api/admin/change-password endpoint'i
                        try {
                          const resp = await fetch('/api/admin/change-password', {
                            method: 'POST',
                            headers: adminRequestHeaders,
                            body: JSON.stringify({
                              target_user_id: editingUser.id,
                              new_password: editingUser.newPassword
                            })
                          });
                          const resJson = await resp.json().catch(() => ({}));
                          if (resp.ok && resJson.success) {
                            passSuccess = true;
                          } else {
                            throw new Error(resJson.error || `Şifre servisi yanıt vermedi (${resp.status}).`);
                          }
                        } catch (apiErr) {
                          throw new Error(apiErr.message || 'Şifre yönetim servisine erişilemedi.');
                        }

                        if (!passSuccess) {
                          throw new Error('Şifre güncellenemedi.');
                        }
                      }

                      // 2. Profil alanlarını güncelleme
                      const updates = { 
                        role: editingUser.role, 
                        username: editingUser.username, 
                        email: editingUser.email, 
                        xp: Number(editingUser.xp) || 0,
                        active_plan_id: editingUser.active_plan_id === 'none' ? null : editingUser.active_plan_id
                      };

                      let profileUpdated = false;
                      // Öncelik: /api/admin/update-user endpoint'i
                      try {
                        const resp = await fetch('/api/admin/update-user', {
                          method: 'POST',
                          headers: adminRequestHeaders,
                          body: JSON.stringify({
                            target_user_id: editingUser.id,
                            updates
                          })
                        });
                        const resJson = await resp.json().catch(() => ({}));
                        if (resp.ok && resJson.success) {
                          profileUpdated = true;
                        } else {
                          throw new Error(resJson.error || `Profil servisi yanıt vermedi (${resp.status}).`);
                        }
                      } catch (apiErr) {
                        throw new Error(apiErr.message || 'Profil yönetim servisine erişilemedi.');
                      }

                      if (!profileUpdated) {
                        throw new Error('Yönetim servisi profil güncellemesini tamamlayamadı.');
                      }
                      await loadProfiles();

                      setEditingUser(null);
                      if (passSuccess) {
                        showToast('Şifre ve kullanıcı profili başarıyla mühürlendi!', 'success');
                      } else {
                        showToast('Kullanıcı profili başarıyla mühürlendi!', 'success');
                      }
                    } catch (err) {
                      console.error('[Admin] Güncelleme hatası:', err);
                      showToast('Hata: ' + (err.message || 'İşlem gerçekleştirilemedi'), 'error');
                    } finally {
                      setIsSavingUser(false);
                    }
                  }} 
                  className="px-8 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl font-black shadow-[0_0_20px_rgba(37,99,235,0.4)] hover:shadow-[0_0_30px_rgba(37,99,235,0.6)] transition-all flex items-center gap-2 text-sm uppercase tracking-wider cursor-pointer"
                >
                  <Save size={18} /> {isSavingUser ? 'Kaydediliyor...' : 'Profili Güncelle'}
                </button>
              </div>
            </motion.div>
            </div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}


// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: Suggestions (Lojistik Öneriler)
// ─────────────────────────────────────────────────────────────────────────────
function SuggestionsPanel() {
  const [suggestions, setSuggestions] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchSuggestions = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Oturum gerekli.');
      const res = await fetch('/api/admin/suggestions', {
        headers: { Authorization: `Bearer ${session.access_token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Yönetim servisine erişilemedi (${res.status}).`);
      setSuggestions(data.content || 'Henüz yeni bir öneri bulunmuyor.');
    } catch (err) {
      setSuggestions(err?.message || 'Yönetim servisine erişilemedi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuggestions();
    const interval = setInterval(fetchSuggestions, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-white">Kullanıcı Öneri Hattı</h2>
          <p className="text-slate-500 text-sm mt-1">Gelen öneriler canlı olarak listelenir.</p>
        </div>
        <button onClick={fetchSuggestions} className="p-2.5 glass border border-white/10 rounded-xl text-slate-400 hover:text-white transition-all">
          <Activity size={18} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="glass border border-white/8 rounded-3xl p-8 bg-black/30">
        <div className="font-mono text-sm leading-relaxed text-slate-300 whitespace-pre-wrap max-h-[600px] overflow-auto custom-scrollbar">
          {suggestions}
        </div>
      </div>

      <div className="flex gap-4 p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20">
        <ShieldAlert className="text-amber-500 flex-shrink-0" size={20} />
        <p className="text-amber-500/80 text-xs font-medium">Bu veriler veritabanını meşgul etmemek için sunucu üzerinde saklanmaktadır.</p>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: Page Management (CMS)
// ─────────────────────────────────────────────────────────────────────────────

function PageManagement({ showToast }) {
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingPage, setEditingPage] = useState(null);

  const fetchPages = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from('pages').select('*').order('slug');
    if (data) setPages(data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchPages(); }, [fetchPages]);

  const handleSavePage = async (e) => {
    e.preventDefault();
    if (!editingPage.slug || !editingPage.title) {
      showToast('Slug ve Başlık boş olamaz!', 'error');
      return;
    }

    try {
      const payload = {
        slug: editingPage.slug,
        title: editingPage.title,
        content: editingPage.content
      };

      // id varsa id üzerinden, yoksa slug üzerinden güncelle
      const { error } = await supabase
        .from('pages')
        .upsert(payload, { onConflict: 'slug' });

      if (error) throw error;

      showToast('Sayfa başarıyla mühürlendi!', 'success');
      setEditingPage(null);
      fetchPages();
    } catch (err) {
      console.error("[CMS] Kayıt Hatası:", err);
      showToast('Kayıt başarısız: ' + err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-black text-white flex items-center gap-2">
          <FileText size={24} className="text-blue-400" /> Sayfa Yönetimi (CMS)
        </h2>
        <button
          onClick={() => setEditingPage({ slug: '', title: '', content: '' })}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-2"
        >
          <PlusCircle size={14} /> Yeni Sayfa
        </button>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {pages.map(p => (
          <div key={p.id} className="glass border border-white/10 rounded-2xl p-5 hover:border-blue-500/50 transition-all group">
            <h4 className="text-lg font-black text-white mb-1">{p.title}</h4>
            <p className="text-xs text-slate-500 font-mono mb-4">/{p.slug}</p>
            <div className="flex gap-2">
              <button onClick={() => setEditingPage(p)} className="flex-1 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase text-slate-300 transition-all">Düzenle</button>
              <button
                onClick={async () => { if (window.confirm('Silinsin mi?')) { await supabase.from('pages').delete().eq('id', p.id); fetchPages(); } }}
                className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-lg"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editingPage && createPortal(
        <div className="fixed inset-0 z-[200] overflow-y-auto custom-scrollbar bg-black/90 backdrop-blur-xl">
           <div className="min-h-screen flex items-center justify-center py-20 px-4">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="w-full max-w-2xl glass-strong border border-white/10 rounded-3xl p-8 space-y-6">
              <h3 className="text-2xl font-black text-white">Sayfa Düzenle: {editingPage.slug}</h3>
              <div className="space-y-4">
                <input type="text" placeholder="Slug (örn: gizlilik)" value={editingPage.slug} onChange={e => setEditingPage({ ...editingPage, slug: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white outline-none" />
                <input type="text" placeholder="Başlık" value={editingPage.title} onChange={e => setEditingPage({ ...editingPage, title: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white outline-none" />
                <textarea rows={10} placeholder="İçerik (HTML destekler)" value={editingPage.content} onChange={e => setEditingPage({ ...editingPage, content: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white outline-none resize-none" />
              </div>
              <div className="flex justify-end gap-3">
                <button onClick={() => setEditingPage(null)} className="px-6 py-2 text-slate-400 font-bold">Vazgeç</button>
                <button onClick={handleSavePage} className="px-8 py-2 bg-blue-600 text-white font-black rounded-xl">Kaydet</button>
              </div>
            </motion.div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: Inbox Panel (Contact Messages)
// ─────────────────────────────────────────────────────────────────────────────
function InboxPanel({ showToast }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from('contact_messages').select('*').order('created_at', { ascending: false });
    if (data) setMessages(data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  const handleDelete = async (id) => {
    if (!window.confirm('Bu mesaj silinsin mi?')) return;
    await supabase.from('contact_messages').delete().eq('id', id);
    setMessages(prev => prev.filter(m => m.id !== id));
    showToast('Mesaj başarıyla gönderildi.', 'error');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-black text-white flex items-center gap-2">
          <Mail size={24} className="text-emerald-400" /> Gelen Mesajlar
        </h2>
        <button onClick={fetchMessages} className="p-2 bg-white/5 rounded-xl text-slate-400 hover:text-white"><Activity size={18} className={loading ? 'animate-spin' : ''} /></button>
      </div>

      <div className="space-y-4">
        {messages.map(m => (
          <div key={m.id} className="glass border border-white/8 rounded-2xl p-6 hover:border-emerald-500/30 transition-all">
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest bg-emerald-500/10 px-2 py-1 rounded-md mb-2 inline-block">{m.subject || 'Genel İletişim'}</span>
                <h4 className="text-lg font-black text-white">{m.name}</h4>
                <p className="text-xs text-slate-500">{m.email} • {new Date(m.created_at).toLocaleString('tr-TR')}</p>
              </div>
              <button onClick={() => handleDelete(m.id)} className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg"><Trash2 size={18} /></button>
            </div>
            <div className="p-4 bg-black/40 border border-white/5 rounded-xl italic text-sm text-slate-400 leading-relaxed">
              "{m.message}"
            </div>
          </div>
        ))}
        {messages.length === 0 && !loading && <div className="py-20 text-center text-slate-500">Henüz gelen bir mesaj bulunmuyor.</div>}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: Moderation Panel
// ─────────────────────────────────────────────────────────────────────────────
function ModerationPanel({ showToast }) {
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  const searchUsers = async (e) => {
    e.preventDefault();
    if (!search.trim()) return;
    setLoading(true);
    const { data, error } = await supabase.from('mahora_public_profiles').select('*').ilike('username', `%${search}%`).limit(10);
    if (!error && data) setUsers(data);
    setLoading(false);
  };

  const handleMute = async (id, days) => {
    const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    await supabase.from('profiles').update({ muted_until: date, mute_reason: 'Moderatör tarafından susturuldu' }).eq('id', id);
    showToast('Kullanıcı başarıyla susturuldu', 'success');
    setUsers(prev => prev.map(u => u.id === id ? { ...u, muted_until: date } : u));
  };

  const handleUnmute = async (id) => {
    await supabase.from('profiles').update({ muted_until: null, mute_reason: null }).eq('id', id);
    showToast('Susturma kaldırıldı', 'success');
    setUsers(prev => prev.map(u => u.id === id ? { ...u, muted_until: null } : u));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-black text-white flex items-center gap-2">
          <ShieldAlert size={24} className="text-orange-400" /> Moderasyon Paneli
        </h2>
      </div>
      <div className="glass border border-white/8 rounded-2xl p-6">
        <form onSubmit={searchUsers} className="flex gap-4 mb-6">
          <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Kullanıcı ara (Kullanıcı adı)..." className="flex-1 bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-orange-500 outline-none" />
          <button type="submit" disabled={loading} className="px-6 py-3 bg-orange-600 text-white font-bold rounded-xl hover:bg-orange-700 transition flex items-center gap-2">
            <Search size={18} /> Ara
          </button>
        </form>
        <div className="space-y-4">
          {users.map(u => {
            const isMuted = u.muted_until && new Date(u.muted_until) > new Date();
            return (
              <div key={u.id} className="flex items-center justify-between p-4 bg-white/5 border border-white/10 rounded-xl">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{u.username}</span>
                    <span className="text-[10px] text-slate-400 px-2 py-0.5 rounded-full border border-white/10">{u.role || 'Kullanıcı'}</span>
                  </div>
                  {isMuted ? (
                    <p className="text-[10px] text-red-400 font-bold mt-1 uppercase tracking-widest">Susturulmuş (Bitiş: {new Date(u.muted_until).toLocaleString('tr-TR')})</p>
                  ) : (
                    <p className="text-[10px] text-emerald-400 font-bold mt-1 uppercase tracking-widest">Temiz</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!isMuted ? (
                    <>
                      <button onClick={() => handleMute(u.id, 1)} className="px-3 py-1.5 bg-orange-500/20 text-orange-400 hover:bg-orange-500/40 rounded-lg text-xs font-bold transition">1 Gün Sustur</button>
                      <button onClick={() => handleMute(u.id, 7)} className="px-3 py-1.5 bg-red-500/20 text-red-400 hover:bg-red-500/40 rounded-lg text-xs font-bold transition">7 Gün Sustur</button>
                    </>
                  ) : (
                    <button onClick={() => handleUnmute(u.id)} className="px-3 py-1.5 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/40 rounded-lg text-xs font-bold transition">Susturmayı Kaldır</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: Error Decoder Panel
// ─────────────────────────────────────────────────────────────────────────────
function ErrorDecoderPanel() {
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    const baseCode = cleanCode.split('-')[0];
    setLoading(true);

    if (ERROR_DICTIONARY[baseCode]) {
      let stackTrace = null;
      if (cleanCode.includes('-')) {
        const { data } = await supabase.from('contact_messages').select('message').eq('name', cleanCode).single();
        if (data) stackTrace = data.message;
      }
      setResult({ ...ERROR_DICTIONARY[baseCode], stackTrace });
    } else {
      setResult({ name: "Bulunamadı", description: "Bu koda ait bir hata kaydı bulunmuyor. Yeni bir hata türü olabilir veya geçersiz bir kod girdiniz.", solution: "Sistem yöneticisine başvurun veya konsol loglarını inceleyin." });
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-black text-white flex items-center gap-2">
          <AlertTriangle size={24} className="text-amber-500" /> Hata Bulucu (Error Decoder)
        </h2>
      </div>

      <div className="glass border border-white/8 rounded-3xl p-8">
        <p className="text-slate-400 text-sm mb-6">
          Kullanıcıların veya sistemin karşılaştığı hata kodlarını buraya girerek (Örn: 564 veya 564-A7B2) hatanın tam kaynağını, hangi dosyanın hangi satırında patladığını anında tespit et.
        </p>
        <form onSubmit={handleSearch} className="flex gap-4 mb-8">
          <input 
            type="text" 
            placeholder="Tam Hata Kodunu Girin (Örn: 564-A7B2)" 
            value={code} 
            onChange={e => setCode(e.target.value)}
            className="flex-1 bg-black/40 border border-white/10 rounded-xl px-6 py-4 text-white text-lg font-mono focus:outline-none focus:border-amber-500 transition-all shadow-inner uppercase"
          />
          <button type="submit" disabled={loading} className="px-8 py-4 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-black rounded-xl transition-all shadow-lg shadow-amber-600/20">
            {loading ? 'TARANIYOR...' : 'SORGULA'}
          </button>
        </form>

        {result && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-amber-950/20 border border-amber-500/20 rounded-2xl p-6">
            <h3 className="text-xl font-black text-white mb-2 flex items-center gap-2">
              <span className="bg-amber-500 text-black px-2 py-0.5 rounded text-sm font-black">{code}</span>
              {result.name}
            </h3>
            <div className="grid md:grid-cols-2 gap-4 mt-4">
              <div>
                <span className="block text-[10px] text-amber-500/60 font-black uppercase tracking-widest mb-1">Genel Teşhis / Sebep</span>
                <p className="text-slate-300 text-sm leading-relaxed mb-4">{result.description}</p>
                
                <span className="block text-[10px] text-emerald-400 font-black uppercase tracking-widest mb-1">Çözüm Yolu</span>
                <div className="bg-black/40 rounded-xl p-4 border border-white/5">
                  <p className="text-emerald-300/90 text-sm leading-relaxed">{result.solution}</p>
                </div>
              </div>
              <div>
                <span className="block text-[10px] text-red-400 font-black uppercase tracking-widest mb-1">SİBER KOD İZİ (STACK TRACE)</span>
                <div className="bg-black/80 rounded-xl p-4 border border-red-500/20 h-full max-h-[300px] overflow-y-auto custom-scrollbar">
                  {result.stackTrace ? (
                    <pre className="text-[10px] text-red-400/80 font-mono whitespace-pre-wrap">{result.stackTrace}</pre>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-slate-500 text-xs italic opacity-50">
                      <AlertTriangle size={24} className="mb-2" />
                      <p>Kısa kod girildiği için detaylı kod izi (satır bilgisi) çekilemedi.</p>
                      <p className="mt-1 text-[9px]">Kullanıcıdan "XXX-ABCD" formatındaki tam kodu isteyin.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-component: PromoCodesPanel
// ─────────────────────────────────────────────────────────────────────────────
function PromoCodesPanel({ showToast }) {
  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [formData, setFormData] = useState({
    type: 'elite', // 'elite' | 'aura' | 'discount'
    value: 'pro', // elite package ID or aura amount
    max_uses: 1,
    custom_code: '',
    duration: 'unlimited', // 'unlimited', '1h', '24h', '5d', '30d'
    // Discount-specific fields
    discount_type: 'fixed', // 'fixed' | 'percent'
    discount_value: '',
    min_amount: 0,
    applies_to: 'all' // 'all' | 'elite' | 'aura'
  });
  const [generating, setGenerating] = useState(false);

  const fetchCodes = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase.from('promo_codes').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      setCodes(data || []);
    } catch (error) {
      setLoadError(error);
      showToast(error.code === 'PGRST205' || error.code === '42P01'
        ? 'Promo kodu tablosu Supabase’te bulunamadı. Veritabanı migration’larını uygulayın.'
        : error.message || 'Promo kodları yüklenemedi.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { fetchCodes(); }, [fetchCodes]);

  const handleTypeChange = (newType) => {
    if (newType === 'elite') {
      setFormData(prev => ({ ...prev, type: newType, value: 'pro' }));
    } else if (newType === 'aura') {
      setFormData(prev => ({ ...prev, type: newType, value: '250000' }));
    } else if (newType === 'discount') {
      setFormData(prev => ({ ...prev, type: newType, value: '', discount_type: 'fixed', discount_value: '', min_amount: 0, applies_to: 'all' }));
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (isLocalPreview) {
      showToast('Yerel önizleme salt okunur. Promo kodunu canlı yönetim panelinden oluştur.', 'info');
      return;
    }
    setGenerating(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Oturum bulunamadı");

      const maxUses = Number(formData.max_uses);
      if (!Number.isSafeInteger(maxUses) || maxUses < 1) {
        throw new Error('Kullanım limiti en az 1 olmalıdır.');
      }

      // Validate discount fields
      if (formData.type === 'discount') {
        if (!formData.discount_value || !Number.isFinite(Number(formData.discount_value)) || Number(formData.discount_value) <= 0) {
          throw new Error("İndirim değeri geçerli bir sayı olmalıdır.");
        }
        if (formData.discount_type === 'percent' && Number(formData.discount_value) > 100) {
          throw new Error("Yüzdelik indirim 100'den fazla olamaz.");
        }
      }

      // Generate code string
      const prefixMap = { elite: 'PP-', aura: 'AU-', discount: 'DC-' };
      const prefix = prefixMap[formData.type] || 'XX-';
      let codeStr = '';
      if (formData.custom_code && formData.custom_code.trim() !== '') {
        codeStr = formData.custom_code.trim().toUpperCase();
        if (!/^[A-Z0-9-]{3,40}$/.test(codeStr)) {
          throw new Error('Özel kod 3–40 karakter olmalı; İngilizce harf, rakam ve tire kullan.');
        }
      } else {
        const randomBytes = new Uint8Array(12);
        crypto.getRandomValues(randomBytes);
        const randomStr = Array.from(randomBytes, byte => byte.toString(36).padStart(2, '0')).join('').slice(0, 16).toUpperCase();
        codeStr = prefix + randomStr;
      }

      // Calculate expires_at
      let expires_at = null;
      if (formData.duration !== 'unlimited') {
        const now = new Date();
        if (formData.duration === '1h') now.setHours(now.getHours() + 1);
        else if (formData.duration === '24h') now.setHours(now.getHours() + 24);
        else if (formData.duration === '5d') now.setDate(now.getDate() + 5);
        else if (formData.duration === '30d') now.setDate(now.getDate() + 30);
        expires_at = now.toISOString();
      }

      // Build insert payload
      const payload = {
        code: codeStr,
        type: formData.type,
        value: formData.type === 'discount' ? formData.discount_value.toString() : formData.value.toString(),
        max_uses: maxUses,
        expires_at: expires_at,
        created_by: user.id
      };

      // Add discount-specific fields
      if (formData.type === 'discount') {
        payload.discount_type = formData.discount_type;
        payload.discount_value = Number(formData.discount_value);
        payload.min_amount = Number(formData.min_amount) || 0;
        payload.applies_to = formData.applies_to;
      }

      const { data: createdCode, error } = await supabase.from('promo_codes').insert(payload).select('*').single();

      if (error) {
        if (error.code === '23505') {
          throw new Error('Bu promo kodu zaten mevcut. Başka bir kod adı seç.');
        }
        if (error.code === 'PGRST205' || error.code === '42P01') {
          throw new Error('Promo kodu tablosu Supabase’te bulunamadı. Veritabanı migration’larını uygulayın.');
        }
        if (error.code === '42501') {
          throw new Error('Promo kodu oluşturma yetkiniz yok. Yönetici oturumunu ve Supabase rol politikasını kontrol edin.');
        }
        if (error.code === 'LOCAL_PREVIEW_READ_ONLY') {
          throw new Error('Yerel önizleme salt okunur. Promo kodunu canlı yönetim panelinden oluşturun.');
        }
        throw error;
      }
      
      if (createdCode) setCodes(previous => [createdCode, ...previous]);
      showToast("Kod başarıyla oluşturuldu!", "success");
      setFormData(prev => ({ ...prev, custom_code: '' }));
    } catch (err) {
      console.error("[Admin] Promo kodu oluşturulamadı:", { code: err?.code, status: err?.status, message: err?.message });
      showToast("Hata: " + (err.message || "Bilinmeyen bir hata oluştu."), "error");
    } finally {
      setGenerating(false);
    }
  };

  const handleDeactivate = async (id, currentStatus) => {
    if (isLocalPreview) {
      showToast('Yerel önizlemede promo kodu değiştirilemez.', 'info');
      return;
    }
    try {
      const { data, error } = await supabase.from('promo_codes').update({ is_active: !currentStatus }).eq('id', id).select('id,is_active').maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Kod durumu değişmedi. Yönetici yetkisini ve Supabase politikasını kontrol edin.');
      setCodes(previous => previous.map(code => code.id === id ? { ...code, is_active: !currentStatus } : code));
      showToast(currentStatus ? "Kod pasifleştirildi." : "Kod aktifleştirildi.", "success");
    } catch (error) {
      showToast(error.message || 'Promo kodu durumu güncellenemedi.', 'error');
    }
  };

  // Helper to display discount info in table
  const renderDiscountBadge = (c) => {
    if (c.type !== 'discount') return c.value;
    const discType = c.discount_type === 'percent' ? '%' : ' TL';
    const minTxt = c.min_amount > 0 ? ` (Min: ${c.min_amount} TL)` : '';
    const targetTxt = c.applies_to === 'elite' ? ' [Elite]' : c.applies_to === 'aura' ? ' [Aura]' : ' [Tümü]';
    return (
      <span className="flex flex-col gap-0.5">
        <span className="text-amber-400 font-bold">{c.discount_value}{discType} İndirim</span>
        <span className="text-[9px] text-slate-500">{minTxt}{targetTxt}</span>
      </span>
    );
  };

  const inputCls = "w-full bg-[#0a0815] border border-white/10 rounded-xl px-4 py-3 text-white focus:border-indigo-500/50 outline-none transition-all";

  return (
    <div className="space-y-8 animate-fade-in pb-20">
      {isLocalPreview && <div className="rounded-2xl border border-sky-300/15 bg-sky-300/[0.045] px-4 py-3 text-xs leading-relaxed text-sky-100/75">Yerel önizleme salt okunur. Kodları inceleyebilirsin; oluşturma, aktifleştirme ve silme canlı yönetim panelinde çalışır.</div>}
      <div className="glass-strong border border-white/5 rounded-2xl p-6">
        <h2 className="text-xl font-black text-white mb-6 flex items-center gap-2">
          <CreditCard className="text-indigo-400" />
          YENİ PROMO KODU OLUŞTUR
        </h2>
        
        <form onSubmit={handleGenerate} className="space-y-6">
          {/* Row 1: Kod Tipi + Özel İsim + Kullanım Limiti + Süre */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Kod Tipi</label>
              <select 
                className={inputCls}
                value={formData.type}
                onChange={(e) => handleTypeChange(e.target.value)}
              >
                <option value="elite">Elite Paket Kodu</option>
                <option value="aura">Aura Puanı Kodu</option>
                <option value="discount">İndirim Kuponu</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Özel İsim (İsteğe Bağlı)</label>
              <input 
                type="text" 
                className={inputCls}
                value={formData.custom_code}
                onChange={(e) => setFormData({ ...formData, custom_code: e.target.value })}
                placeholder={formData.type === 'discount' ? 'Örn: SEPETTE150' : 'Örn: MAHORA'}
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Kullanım Limiti (Kişi)</label>
              <input 
                type="number" 
                className={inputCls}
                value={formData.max_uses}
                onChange={(e) => setFormData({ ...formData, max_uses: parseInt(e.target.value) || 1 })}
                min="1"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Süre Sınırı</label>
              <select 
                className={inputCls}
                value={formData.duration}
                onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
              >
                <option value="unlimited">Süresiz</option>
                <option value="1h">1 Saat</option>
                <option value="24h">24 Saat</option>
                <option value="5d">5 Gün</option>
                <option value="30d">30 Gün</option>
              </select>
            </div>
          </div>

          {/* Row 2: Type-specific fields */}
          {formData.type === 'discount' ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 p-5 rounded-2xl bg-amber-500/5 border border-amber-500/10">
              <div className="space-y-2">
                <label className="text-xs font-bold text-amber-400 uppercase tracking-wider">İndirim Türü</label>
                <select 
                  className={inputCls}
                  value={formData.discount_type}
                  onChange={(e) => setFormData({ ...formData, discount_type: e.target.value })}
                >
                  <option value="fixed">Sabit (TL)</option>
                  <option value="percent">Yüzdelik (%)</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  İndirim Değeri {formData.discount_type === 'percent' ? '(%)' : '(TL)'}
                </label>
                <input 
                  type="number" 
                  className={inputCls}
                  value={formData.discount_value}
                  onChange={(e) => setFormData({ ...formData, discount_value: e.target.value })}
                  placeholder={formData.discount_type === 'percent' ? 'Örn: 20' : 'Örn: 150'}
                  min="1"
                  max={formData.discount_type === 'percent' ? '100' : undefined}
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-amber-400 uppercase tracking-wider">Min. Tutar (TL)</label>
                <input 
                  type="number" 
                  className={inputCls}
                  value={formData.min_amount}
                  onChange={(e) => setFormData({ ...formData, min_amount: e.target.value })}
                  placeholder="Örn: 300"
                  min="0"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-amber-400 uppercase tracking-wider">Geçerli Hedef</label>
                <select 
                  className={inputCls}
                  value={formData.applies_to}
                  onChange={(e) => setFormData({ ...formData, applies_to: e.target.value })}
                >
                  <option value="all">Tümü (Elite + Aura)</option>
                  <option value="elite">Sadece Elite Paketleri</option>
                  <option value="aura">Sadece Aura Paketleri</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Değer / Paket</label>
                {formData.type === 'elite' ? (
                  <select 
                    className={inputCls}
                    value={formData.value}
                    onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                  >
                    <option value="pro">Pro Paket</option>
                    <option value="shadow">Hükümdar Gölgesi</option>
                    <option value="ruler">Hükümdar</option>
                    <option value="aethe">Aethe</option>
                  </select>
                ) : (
                  <input 
                    type="number" 
                    className={inputCls}
                    value={formData.value}
                    onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                    placeholder="Örn: 250000"
                    min="100"
                  />
                )}
              </div>
            </div>
          )}

          {/* Submit */}
          <div className="flex justify-end">
            <button 
              type="submit" 
              disabled={generating || isLocalPreview}
              className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-colors disabled:opacity-50"
            >
              {generating ? 'ÜRETİLİYOR...' : 'KOD ÜRET'}
            </button>
          </div>
        </form>
      </div>

      <div className="glass-strong border border-white/5 rounded-2xl p-6">
        <h2 className="text-xl font-black text-white mb-6">Mevcut Kodlar</h2>
        
        {loadError && !loading ? (
          <div className="admin-empty-state" role="alert">
            <AlertCircle size={28} />
            <h3>Promo kodları açılamadı</h3>
            <p>{loadError.message || 'Veritabanı bağlantısını ve yetkiyi kontrol edin.'}</p>
            <button type="button" onClick={fetchCodes} className="admin-inline-action"><RefreshCw size={14} /> Yeniden dene</button>
          </div>
        ) : loading ? (
          <div className="text-center py-10 text-slate-500"><RefreshCw className="animate-spin mx-auto mb-2" /> Yükleniyor...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-xs font-black text-slate-500 uppercase tracking-widest">
                  <th className="p-4">KOD</th>
                  <th className="p-4">TİP</th>
                  <th className="p-4">DEĞER</th>
                  <th className="p-4">KULLANIM</th>
                  <th className="p-4">DURUM</th>
                  <th className="p-4">İŞLEM</th>
                </tr>
              </thead>
              <tbody className="text-sm font-medium text-slate-300">
                {codes.map(c => {
                  let isExpired = false;
                  if (c.expires_at) {
                    isExpired = new Date(c.expires_at) < new Date();
                  }
                  const isFullyUsed = c.used_count >= c.max_uses;
                  const isActive = c.is_active && !isExpired && !isFullyUsed;

                  return (
                  <tr key={c.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td className="p-4">
                      <div className="font-mono text-indigo-400 font-bold">{c.code}</div>
                      {c.expires_at && (
                        <div className={`text-[10px] mt-1 ${isExpired ? 'text-rose-400' : 'text-slate-500'}`}>
                          Bitiş: {new Date(c.expires_at).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })}
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      <span className={`uppercase text-xs font-black px-2 py-1 rounded-md ${
                        c.type === 'discount' ? 'text-amber-400 bg-amber-500/10' : 
                        c.type === 'elite' ? 'text-purple-400 bg-purple-500/10' : 
                        'text-pink-400 bg-pink-500/10'
                      }`}>
                        {c.type === 'discount' ? 'İNDİRİM' : c.type}
                      </span>
                    </td>
                    <td className="p-4">{renderDiscountBadge(c)}</td>
                    <td className="p-4">{c.used_count} / {c.max_uses}</td>
                    <td className="p-4">
                      {isActive ? (
                        <span className="text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-md text-xs">Aktif</span>
                      ) : (
                        <span className="text-rose-400 bg-rose-500/10 px-2 py-1 rounded-md text-xs">
                          {!c.is_active ? 'Pasif' : isExpired ? 'Süresi Doldu' : 'Tükendi'}
                        </span>
                      )}
                    </td>
                    <td className="p-4 flex gap-2">
                      <button 
                        onClick={() => handleDeactivate(c.id, c.is_active)}
                        disabled={isLocalPreview}
                        className="p-1.5 bg-white/5 rounded-lg hover:bg-white/10 transition-colors"
                        title={c.is_active ? "Pasifleştir" : "Aktifleştir"}
                      >
                        {c.is_active ? <X size={16} className="text-rose-400" /> : <Check size={16} className="text-emerald-400" />}
                      </button>
                      <button
                        onClick={async () => {
                          if (isLocalPreview) return showToast('Yerel önizlemede promo kodu silinemez.', 'info');
                          if (!window.confirm(`${c.code} kodunu silmek istiyor musun?`)) return;
                          try {
                            const { data, error } = await supabase.from('promo_codes').delete().eq('id', c.id).select('id');
                            if (error) throw error;
                            if (!data?.length) throw new Error('Kod silinemedi. Yönetici yetkisini ve Supabase politikasını kontrol edin.');
                            setCodes(previous => previous.filter(code => code.id !== c.id));
                            showToast('Promo kodu silindi.', 'success');
                          } catch (error) {
                            showToast(error.message || 'Promo kodu silinemedi.', 'error');
                          }
                        }}
                        disabled={isLocalPreview}
                        className="p-1.5 bg-white/5 rounded-lg hover:bg-rose-500/20 text-rose-400 transition-colors"
                        title="Sil"
                      >
                        <Trash size={16} />
                      </button>
                    </td>
                  </tr>
                )})}
                {codes.length === 0 && (
                  <tr>
                    <td colSpan="6" className="p-8 text-center text-slate-500">Henüz kod oluşturulmadı.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN Admin Component
// ─────────────────────────────────────────────────────────────────────────────
export default function Admin() {
  const { user } = useAuth();
  const {
    series, loading: appLoading, chapters, announcements, registeredUsers, registeredUsersLoading, registeredUsersError,
    loadProfiles,
    updateSeries, deleteSeries, toggleTrend, toggleStatus,
    maintenanceMode, toggleMaintenance, deleteAllTrash, restoreAllTrash
  } = useApp();

  // ── ALL useState at top level — Rule of Hooks compliant ──────────────
  const [activeNav, setActiveNav] = useState(() => {
    try { return sessionStorage.getItem('mahora-admin-section') || 'dashboard'; } catch { return 'dashboard'; }
  });
  const [isMobileLayout, setIsMobileLayout] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches);
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth > 900);
  const [toast, setToast] = useState(null);
  const [searchSeries, setSearchSeries] = useState('');
  const [seriesStatusFilter, setSeriesStatusFilter] = useState('all'); // 'all' | 'ongoing' | 'completed' | 'trending'
  const [seriesSort, setSeriesSort] = useState('reads'); // 'reads' | 'rating' | 'chapters' | 'title'
  const [editingSeries, setEditingSeries] = useState(null);
  const [confirmDelSeries, setConfirmDelSeries] = useState(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [maintBusy, setMaintBusy] = useState(false);

  useEffect(() => {
    loadProfiles().catch(() => {});
  }, [loadProfiles]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 900px)');
    const syncLayout = (event) => {
      setIsMobileLayout(event.matches);
      setSidebarOpen(!event.matches);
    };
    media.addEventListener?.('change', syncLayout);
    return () => media.removeEventListener?.('change', syncLayout);
  }, []);

  useEffect(() => {
    try { sessionStorage.setItem('mahora-admin-section', activeNav); } catch {}
  }, [activeNav]);

  // Ctrl+K / Cmd+K Command Palette Shortcut
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
        setCmdQuery('');
      } else if (e.key === 'Escape' && cmdOpen) {
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cmdOpen]);

  // Modal Scroll Lock
  useEffect(() => {
    if (editingSeries || cmdOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [editingSeries, cmdOpen]);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const userRole = user?.role || '';
  const roleConfig = ADMIN_ROLES[userRole];
  const allowedNavs = useMemo(
    () => (roleConfig ? ALL_NAV.filter((n) => roleConfig.access.includes(n.id)) : []),
    [roleConfig]
  );

  const groupedNavs = useMemo(() => {
    return NAV_GROUP_ORDER
      .map((group) => ({
        group,
        items: allowedNavs.filter((n) => n.group === group),
      }))
      .filter((g) => g.items.length > 0);
  }, [allowedNavs]);

  const activeSeriesList = useMemo(() => series.filter((s) => !s.is_deleted), [series]);
  const deletedSeriesList = useMemo(() => series.filter((s) => s.is_deleted), [series]);

  const filteredSeries = useMemo(() => {
    const q = searchSeries.trim().toLocaleLowerCase('tr-TR');
    const base = activeSeriesList.filter((s) => {
      if (seriesStatusFilter === 'ongoing' && s.status !== 'Devam Ediyor') return false;
      if (seriesStatusFilter === 'completed' && s.status !== 'Tamamlandı') return false;
      if (seriesStatusFilter === 'trending' && !s.is_trending) return false;
      if (q && !(s.title || '').toLocaleLowerCase('tr-TR').includes(q) && !(s.author || '').toLocaleLowerCase('tr-TR').includes(q)) {
        return false;
      }
      return true;
    });

    return [...base].sort((a, b) => {
      if (seriesSort === 'title') return (a.title || '').localeCompare(b.title || '', 'tr');
      if (seriesSort === 'rating') return (Number(b.rating) || 0) - (Number(a.rating) || 0);
      if (seriesSort === 'chapters') {
        return (chapters[String(b.id)] || []).length - (chapters[String(a.id)] || []).length;
      }
      return (Number(b.reads_num) || 0) - (Number(a.reads_num) || 0);
    });
  }, [activeSeriesList, searchSeries, seriesStatusFilter, seriesSort, chapters]);

  const deletedSeries = useMemo(() => {
    const q = searchSeries.trim().toLocaleLowerCase('tr-TR');
    return deletedSeriesList.filter((s) => !q || (s.title || '').toLocaleLowerCase('tr-TR').includes(q));
  }, [deletedSeriesList, searchSeries]);

  const topSeriesPreview = useMemo(
    () => [...activeSeriesList].sort((a, b) => (Number(b.reads_num) || 0) - (Number(a.reads_num) || 0)).slice(0, 6),
    [activeSeriesList]
  );

  // ── Loading Screen ───────────────────────────────────────────────────
  if (appLoading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#07080d]">
      <div className="flex flex-col items-center gap-3.5">
        <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <div className="text-slate-400 font-bold tracking-widest uppercase text-[11px]">Yönetim Konsolu Hazırlanıyor…</div>
      </div>
    </div>
  );

  // ── Auth Check ───────────────────────────────────────────────────────
  if (!user || !roleConfig) return (
    <div className="min-h-screen flex items-center justify-center bg-[#07080d] p-4">
      <div className="border border-rose-500/25 bg-[#0f111a] rounded-2xl p-9 max-w-md text-center shadow-2xl">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
          <ShieldAlert size={28} />
        </div>
        <h2 className="text-xl font-black text-white mb-2">Erişim Reddedildi</h2>
        <p className="text-slate-400 text-sm mb-7">Bu yönetim alanına erişim yetkiniz bulunmuyor.</p>
        <Link to="/" className="adm-btn-ghost">
          <SkipBack size={15} /> Ana Sayfaya Dön
        </Link>
      </div>
    </div>
  );

  const safeActiveNav = roleConfig.access.includes(activeNav)
    ? activeNav
    : (roleConfig.access.length > 0 ? roleConfig.access[0] : 'dashboard');

  const activeNavObj = allowedNavs.find((n) => n.id === safeActiveNav);
  const canToggleMaintenance = roleConfig.access.includes('settings');
  const canQuickAdd = roleConfig.access.includes('add');

  const totalChapters = Object.values(chapters).reduce((a, c) => a + c.length, 0);
  const totalReads = activeSeriesList.reduce((a, s) => a + (Number(s.reads_num) || 0), 0);
  const ongoingCount = activeSeriesList.filter((s) => s.status === 'Devam Ediyor').length;
  const completedCount = activeSeriesList.filter((s) => s.status === 'Tamamlandı').length;
  const trendingCount = activeSeriesList.filter((s) => s.is_trending).length;

  const metrics = [
    { label: 'Aktif Seri', value: activeSeriesList.length, icon: BookOpen, tone: 'text-indigo-300 bg-indigo-500/12 border-indigo-400/25', change: `${trendingCount} vitrin`, nav: 'content' },
    { label: 'Toplam Bölüm', value: totalChapters, icon: Layers, tone: 'text-amber-300 bg-amber-500/12 border-amber-400/25', change: 'Yayın akışı', nav: 'chapterEditor' },
    { label: 'Toplam Okuma', value: totalReads, icon: Eye, tone: 'text-sky-300 bg-sky-500/12 border-sky-400/25', change: 'Tüm zamanlar', nav: 'content' },
    { label: 'Kayıtlı Üye', value: registeredUsersLoading ? '…' : registeredUsersError ? '—' : registeredUsers.length, icon: Users, tone: 'text-emerald-300 bg-emerald-500/12 border-emerald-400/25', change: registeredUsersError ? 'Bağlantı yok' : 'Üye dizini', nav: 'users' },
    { label: 'Duyurular', value: announcements.length, icon: Bell, tone: 'text-fuchsia-300 bg-fuchsia-500/12 border-fuchsia-400/25', change: 'Topluluk', nav: 'announcements' },
  ];

  const navBadgeFor = (id) => {
    if (id === 'content') return { val: activeSeriesList.length, danger: false };
    if (id === 'users' && !registeredUsersLoading && !registeredUsersError && registeredUsers.length > 0) {
      return { val: registeredUsers.length, danger: false };
    }
    if (id === 'trash' && deletedSeriesList.length > 0) {
      return { val: deletedSeriesList.length, danger: true };
    }
    return null;
  };

  const handleToggleMaintenanceQuick = async () => {
    if (!canToggleMaintenance || maintBusy) return;
    setMaintBusy(true);
    try {
      await toggleMaintenance(!maintenanceMode);
      showToast(!maintenanceMode ? 'Bakım modu aktif edildi.' : 'Bakım modu kapatıldı — site yayında!', 'success');
    } catch (error) {
      showToast(error.message || 'Bakım modu güncellenemedi.', 'error');
    } finally {
      setMaintBusy(false);
    }
  };

  const handleSaveSeries = async (e) => {
    e.preventDefault();
    try {
      const safeUpdates = {
        title: editingSeries.title,
        author: editingSeries.author,
        description: editingSeries.description,
        cover: editingSeries.cover,
        hero_bg: editingSeries.hero_bg,
        rating: editingSeries.rating,
        status: editingSeries.status,
      };
      await updateSeries(editingSeries.id, safeUpdates);
      showToast('Seri detayları güncellendi!', 'success');
      setEditingSeries(null);
    } catch (err) {
      showToast('Kayıt başarısız: ' + err.message, 'error');
    }
  };

  const filteredCommands = allowedNavs.filter((item) => {
    const q = cmdQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return true;
    return `${item.label} ${item.group} ${item.id}`.toLocaleLowerCase('tr-TR').includes(q);
  });

  const navigateSection = (id) => {
    if (!roleConfig.access.includes(id)) return;
    setActiveNav(id);
    if (isMobileLayout) setSidebarOpen(false);
  };

  return (
    <div className="admin-shell flex min-h-screen">
      {isMobileLayout && sidebarOpen && (
        <button aria-label="Menüyü kapat" className="adm-backdrop" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── GROUPED COLLAPSIBLE SIDEBAR ── */}
      <aside
        className={`adm-sidebar ${!isMobileLayout && !sidebarOpen ? 'is-collapsed' : ''} ${isMobileLayout && sidebarOpen ? 'is-mobile-open' : ''}`}
      >
        <div className="adm-sidebar-brand">
          {(sidebarOpen || isMobileLayout) && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="adm-brand-badge">
                <Shield size={15} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black tracking-wider text-white truncate">MAHORA STUDIO</div>
                <div className="text-[10px] font-semibold text-slate-500 truncate">Komuta Merkezi</div>
              </div>
            </div>
          )}
          <button
            type="button"
            aria-label={sidebarOpen ? 'Kenar çubuğunu daralt' : 'Kenar çubuğunu genişlet'}
            onClick={() => setSidebarOpen((p) => !p)}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white transition"
          >
            {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
          </button>
        </div>

        <nav className="adm-nav-scroll" aria-label="Yönetim menüsü">
          {groupedNavs.map(({ group, items }) => (
            <div key={group} className="adm-nav-group">
              <div className="adm-nav-group-label">{group}</div>
              {items.map((item) => {
                const Icon = item.icon;
                const active = safeActiveNav === item.id;
                const badge = navBadgeFor(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={!sidebarOpen && !isMobileLayout ? item.label : undefined}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => navigateSection(item.id)}
                    className={`adm-nav-btn ${active ? 'is-active' : ''}`}
                  >
                    <Icon size={16} className={`shrink-0 ${active ? 'text-indigo-300' : 'text-slate-400'}`} />
                    {(sidebarOpen || isMobileLayout) && (
                      <>
                        <span className="truncate">{item.label}</span>
                        {badge && (
                          <span className={`adm-nav-pill ${badge.danger ? 'is-danger' : ''}`}>
                            {badge.val}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="adm-sidebar-foot">
          <div className="adm-user-card">
            <div className={`h-8 w-8 shrink-0 rounded-lg ${roleConfig.badge} grid place-items-center text-xs font-black text-white`}>
              {(user.username || 'A').charAt(0).toUpperCase()}
            </div>
            {(sidebarOpen || isMobileLayout) && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-bold text-white">{user.username}</div>
                <div className="truncate text-[10px] font-bold text-indigo-300">{userRole}</div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ── MAIN WORKSPACE ── */}
      <div className={`adm-main ${!isMobileLayout && !sidebarOpen ? 'is-expanded' : ''}`}>
        {/* STICKY PRECISION TOPBAR */}
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            {isMobileLayout && (
              <button
                type="button"
                aria-label="Menüyü aç"
                onClick={() => setSidebarOpen(true)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-200"
              >
                <Menu size={17} />
              </button>
            )}
            <div className="min-w-0">
              <div className="adm-topbar-crumb">
                <span>Yönetim</span>
                <ChevronRight size={11} />
                <span>{activeNavObj?.group || 'Genel'}</span>
              </div>
              <h1 className="adm-topbar-title">{activeNavObj?.label || 'Genel Bakış'}</h1>
            </div>
          </div>

          <div className="adm-topbar-right">
            <button
              type="button"
              onClick={() => { setCmdOpen(true); setCmdQuery(''); }}
              className="adm-cmd-btn"
              title="Hızlı Geçiş (Ctrl+K)"
            >
              <Command size={13} />
              <span className="adm-cmd-text">Hızlı Geçiş</span>
              <span className="adm-kbd">Ctrl K</span>
            </button>

            {canToggleMaintenance && (
              <button
                type="button"
                disabled={maintBusy}
                onClick={handleToggleMaintenanceQuick}
                className={`adm-status-toggle ${maintenanceMode ? 'is-maint' : ''}`}
                title="Bakım modunu tek tıkla aç/kapat"
              >
                <span className={`h-2 w-2 rounded-full ${maintenanceMode ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'}`} />
                <span className="hidden sm:inline">{maintenanceMode ? 'Bakımda' : 'Yayında'}</span>
              </button>
            )}

            {canQuickAdd && safeActiveNav !== 'add' && (
              <button
                type="button"
                onClick={() => navigateSection('add')}
                className="adm-btn-primary hidden md:inline-flex"
              >
                <PlusCircle size={14} />
                <span>Hızlı Ekle</span>
              </button>
            )}

            <Link to="/" className="adm-btn-ghost hidden sm:inline-flex" title="Siteyi aç">
              <span>Site</span>
              <ExternalLink size={13} />
            </Link>
          </div>
        </header>

        {/* WORKSPACE CONTENT */}
        <div className="adm-content">
          {/* ── 1. EXECUTIVE DASHBOARD ── */}
          {safeActiveNav === 'dashboard' && (
            <div className="space-y-6">
              {/* KPI Row */}
              <div className="adm-kpi-grid">
                {metrics.map((m) => (
                  <MetricCard
                    key={m.label}
                    {...m}
                    onClick={() => navigateSection(m.nav)}
                  />
                ))}
              </div>

              {/* Quick Operator Actions */}
              <div className="adm-quick-grid">
                {[
                  { id: 'add', title: 'Yeni Seri / Bölüm', sub: 'Hızlı yükleme formu', icon: PlusCircle, tone: 'text-indigo-300 bg-indigo-500/12 border-indigo-400/25' },
                  { id: 'chapterEditor', title: 'Bölüm Editörü', sub: 'Sayfa sırala & düzenle', icon: Layers, tone: 'text-amber-300 bg-amber-500/12 border-amber-400/25' },
                  { id: 'users', title: 'Üyeler & XP', sub: 'Rol, plan ve seviye ver', icon: UserCheck, tone: 'text-emerald-300 bg-emerald-500/12 border-emerald-400/25' },
                  { id: 'announcements', title: 'Duyuru Yayınla', sub: 'Canlı bildirim gönder', icon: Bell, tone: 'text-fuchsia-300 bg-fuchsia-500/12 border-fuchsia-400/25' },
                ].filter((q) => roleConfig.access.includes(q.id)).map((q) => {
                  const Icon = q.icon;
                  return (
                    <button key={q.id} type="button" onClick={() => navigateSection(q.id)} className="adm-quick-tile">
                      <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${q.tone}`}>
                        <Icon size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white truncate">{q.title}</div>
                        <div className="text-[11px] text-slate-400 truncate">{q.sub}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 2-Column Operations Split */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Left 8 Cols: Top & Active Series Snapshot */}
                <div className="xl:col-span-8 adm-card">
                  <div className="adm-card-head">
                    <div>
                      <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                        <Flame size={15} className="text-amber-400" /> En Çok Okunan Seriler
                      </h2>
                      <p className="text-[11px] text-slate-400 mt-0.5">Hızlı düzenleme veya vitrin kontrolü için doğrudan tıkla.</p>
                    </div>
                    <button type="button" onClick={() => navigateSection('content')} className="adm-btn-ghost h-8 text-xs">
                      Tüm Envanter ({activeSeriesList.length}) <ChevronRight size={13} />
                    </button>
                  </div>

                  <div className="divide-y divide-white/[0.05]">
                    {topSeriesPreview.map((s) => (
                      <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-white/[0.025] transition">
                        <div className="flex items-center gap-3 min-w-0">
                          <img src={s.cover} alt="" className="h-12 w-9 rounded-lg object-cover border border-white/10 bg-black shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-bold text-white">{s.title}</span>
                              {s.is_trending && (
                                <span className="rounded bg-amber-500/15 border border-amber-400/30 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-300 shrink-0">
                                  Vitrin
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center gap-3 text-[11px] text-slate-400 tabular-nums">
                              <span>{(chapters[String(s.id)] || []).length} bölüm</span>
                              <span>•</span>
                              <span className="text-sky-300 font-semibold">{formatCompactCount(Number(s.reads_num) || 0)} okuma</span>
                              <span>•</span>
                              <span className="text-amber-300 font-semibold">★ {s.rating || '—'}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingSeries(s)}
                            className="adm-btn-ghost h-8 px-2.5 text-[11px]"
                          >
                            <Edit3 size={13} /> Düzenle
                          </button>
                        </div>
                      </div>
                    ))}
                    {topSeriesPreview.length === 0 && (
                      <div className="p-8 text-center text-xs text-slate-500">Henüz aktif seri bulunmuyor.</div>
                    )}
                  </div>
                </div>

                {/* Right 4 Cols: System Control & Activity Feed */}
                <div className="xl:col-span-4 space-y-5">
                  {/* Live Status & Maintenance Control */}
                  <div className="adm-card p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                        <Activity size={14} className="text-emerald-400" /> Sistem Durumu
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${maintenanceMode ? 'bg-amber-500/15 text-amber-300 border border-amber-400/30' : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'}`}>
                        {maintenanceMode ? 'Bakım Aktif' : 'Canlı Yayında'}
                      </span>
                    </div>

                    {canToggleMaintenance && (
                      <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-black/35 p-3.5">
                        <div>
                          <div className="text-xs font-bold text-white">Bakım Modu</div>
                          <div className="text-[11px] text-slate-400">
                            {maintenanceMode ? 'Geri sayım ekranı yayında.' : 'Tüm ziyaretçiler siteye girebilir.'}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={maintBusy}
                          onClick={handleToggleMaintenanceQuick}
                          className={`relative h-6 w-11 rounded-full transition-colors p-0.5 ${maintenanceMode ? 'bg-amber-500' : 'bg-white/15'}`}
                          aria-label="Bakım modunu değiştir"
                        >
                          <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${maintenanceMode ? 'translate-x-5' : 'translate-x-0'}`} />
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5">
                        <div className="text-sm font-black text-emerald-300 tabular-nums">{ongoingCount}</div>
                        <div className="text-[10px] font-semibold text-slate-400">Devam</div>
                      </div>
                      <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5">
                        <div className="text-sm font-black text-sky-300 tabular-nums">{completedCount}</div>
                        <div className="text-[10px] font-semibold text-slate-400">Bitti</div>
                      </div>
                      <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5">
                        <div className="text-sm font-black text-rose-300 tabular-nums">{deletedSeriesList.length}</div>
                        <div className="text-[10px] font-semibold text-slate-400">Çöp</div>
                      </div>
                    </div>
                  </div>

                  {/* Recent Announcements */}
                  <div className="adm-card">
                    <div className="adm-card-head">
                      <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                        <Bell size={14} className="text-indigo-400" /> Son Duyurular
                      </h2>
                      <button type="button" onClick={() => navigateSection('announcements')} className="text-[11px] font-bold text-indigo-300 hover:text-white">
                        Tümü
                      </button>
                    </div>
                    <div className="p-3 space-y-1.5">
                      {announcements.slice(0, 5).map((a) => (
                        <div key={a.id} className="flex items-start justify-between gap-2.5 rounded-xl px-2.5 py-2 hover:bg-white/[0.03]">
                          <div className="flex items-start gap-2 min-w-0">
                            <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${a.type === 'chapter' ? 'bg-emerald-400' : a.type === 'series' ? 'bg-sky-400' : 'bg-indigo-400'}`} />
                            <span className="text-xs text-slate-300 line-clamp-2">{a.text}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 whitespace-nowrap shrink-0">
                            {a.created_at || a.ts ? new Date(a.created_at || a.ts).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) : '—'}
                          </span>
                        </div>
                      ))}
                      {announcements.length === 0 && (
                        <div className="py-8 text-center text-xs text-slate-500">Henüz duyuru yayınlanmadı.</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── 2. SERİ ENVANTERİ ── */}
          {safeActiveNav === 'content' && (
            <div className="adm-card">
              <div className="adm-card-head">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'all', label: `Tümü (${activeSeriesList.length})` },
                    { id: 'ongoing', label: `Devam (${ongoingCount})` },
                    { id: 'completed', label: `Tamamlandı (${completedCount})` },
                    { id: 'trending', label: `Vitrin (${trendingCount})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSeriesStatusFilter(f.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition ${
                        seriesStatusFilter === f.id
                          ? 'border-indigo-400/45 bg-indigo-500/18 text-white'
                          : 'border-white/[0.08] bg-white/[0.025] text-slate-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-60">
                    <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Seri veya yazar ara…"
                      value={searchSeries}
                      onChange={(e) => setSearchSeries(e.target.value)}
                      className="w-full rounded-xl border border-white/10 pl-9 pr-3 py-2 text-xs text-white"
                    />
                  </div>
                  <select
                    aria-label="Sıralama"
                    value={seriesSort}
                    onChange={(e) => setSeriesSort(e.target.value)}
                    className="rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-200"
                  >
                    <option value="reads">En Çok Okunan</option>
                    <option value="rating">En Yüksek Puan</option>
                    <option value="chapters">En Çok Bölüm</option>
                    <option value="title">Ada Göre (A–Z)</option>
                  </select>
                  {canQuickAdd && (
                    <button type="button" onClick={() => navigateSection('add')} className="adm-btn-primary h-9">
                      <PlusCircle size={14} /> Yeni Ekle
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className="text-left px-5 py-3.5">Seri</th>
                      <th className="text-left px-4 py-3.5">İstatistik</th>
                      <th className="text-left px-4 py-3.5">Durum</th>
                      <th className="text-right px-5 py-3.5">İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSeries.map((s) => (
                      <tr key={s.id} className={s.is_trending ? 'bg-amber-500/[0.03]' : ''}>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3.5">
                            <div className="relative shrink-0">
                              <img src={s.cover} className="h-14 w-10 rounded-lg object-cover border border-white/10 bg-black" loading="lazy" alt="" />
                              <span className="absolute -bottom-1.5 -right-1.5 rounded bg-[#0b0c13] border border-white/15 px-1 py-0.5 text-[9px] font-extrabold text-slate-200 tabular-nums">
                                {(chapters[String(s.id)] || []).length}B
                              </span>
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-white truncate max-w-[260px] sm:max-w-[340px]">{s.title}</p>
                              <p className="text-xs text-slate-400 truncate mt-0.5">{s.author || 'Belirtilmemiş'} · {s.year || 2025}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col gap-1 tabular-nums">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                              <Star size={12} className="fill-amber-300" /> {s.rating || '—'}
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                              <Eye size={12} /> {(s.reads_num || 0).toLocaleString('tr-TR')}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await toggleStatus(s.id);
                                } catch (err) {
                                  showToast('Durum değiştirme hatası: ' + err.message, 'error');
                                }
                              }}
                              className={`rounded-lg border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider transition ${
                                s.status === 'Devam Ediyor'
                                  ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20'
                                  : 'border-sky-400/30 bg-sky-500/12 text-sky-300 hover:bg-sky-500/20'
                              }`}
                            >
                              {s.status}
                            </button>
                            {s.is_trending && (
                              <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/12 px-2 py-1 text-[10px] font-extrabold uppercase text-amber-300">
                                <Flame size={10} className="fill-amber-300" /> Vitrin
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex justify-end gap-1.5">
                            {confirmDelSeries === s.id ? (
                              <>
                                <button type="button" onClick={() => setConfirmDelSeries(null)} className="rounded-lg p-2 text-slate-400 hover:bg-white/10">
                                  <X size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await updateSeries(s.id, { is_deleted: true });
                                      setConfirmDelSeries(null);
                                      showToast('Çöp kutusuna taşındı', 'error');
                                    } catch {
                                      showToast('Silme hatası: Yetkiniz olmayabilir (RLS)', 'error');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
                                >
                                  Onayla <Check size={13} />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await toggleTrend(s.id);
                                      showToast(s.is_trending ? 'Vitrinden kaldırıldı' : 'Vitrine eklendi!', 'success');
                                    } catch {
                                      showToast('Hata: Yetkiniz olmayabilir (RLS)', 'error');
                                    }
                                  }}
                                  title="Ana Sayfa Vitrinine Ekle/Çıkar"
                                  className={`rounded-lg border p-2 transition ${
                                    s.is_trending
                                      ? 'border-amber-400/35 bg-amber-500/15 text-amber-300'
                                      : 'border-transparent text-slate-500 hover:border-amber-400/30 hover:bg-amber-500/10 hover:text-amber-300'
                                  }`}
                                >
                                  <Flame size={15} className={s.is_trending ? 'fill-amber-300' : ''} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSeries(s)}
                                  title="Seriyi düzenle"
                                  className="rounded-lg p-2 text-indigo-300 hover:bg-indigo-500/15 transition"
                                >
                                  <Edit3 size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelSeries(s.id)}
                                  title="Çöp kutusuna taşı"
                                  className="rounded-lg p-2 text-rose-400 hover:bg-rose-500/15 transition"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredSeries.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-14 text-center text-xs text-slate-500">
                          Arama kriterine uyan seri bulunamadı.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── 3. ÇÖP KUTUSU ── */}
          {safeActiveNav === 'trash' && (
            <div className="adm-card">
              <div className="adm-card-head">
                <h2 className="text-sm font-extrabold text-rose-300 flex items-center gap-2">
                  <Trash2 size={16} /> Çöp Kutusu ({deletedSeries.length})
                </h2>
                {deletedSeries.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.confirm('Tüm çöpteki serileri geri yüklemek istiyor musunuz?')) {
                          try {
                            await restoreAllTrash();
                            showToast('Tüm seriler geri yüklendi', 'success');
                          } catch { showToast('Hata: RLS Engeli', 'error'); }
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/12 px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
                    >
                      <RefreshCw size={13} /> Hepsini Geri Yükle
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.confirm('TÜM ÇÖP KUTUSUNU KALICI OLARAK TEMİZLEMEK İSTİYOR MUSUNUZ? BU İŞLEM GERİ ALINAMAZ!')) {
                          try {
                            await deleteAllTrash();
                            showToast('Çöp kutusu tamamen boşaltıldı', 'error');
                          } catch { showToast('Hata: RLS Engeli', 'error'); }
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/12 px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/25"
                    >
                      <Trash size={13} /> Hepsini Kalıcı Sil
                    </button>
                  </div>
                )}
              </div>

              {deletedSeries.length > 0 ? (
                <table className="w-full text-sm">
                  <tbody>
                    {deletedSeries.map((s) => (
                      <tr key={s.id}>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3.5">
                            <img src={s.cover} className="h-14 w-10 rounded-lg object-cover grayscale opacity-75 border border-rose-500/25" alt="" />
                            <p className="text-sm font-bold text-slate-300 line-through">{s.title}</p>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={async () => { await updateSeries(s.id, { is_deleted: false }); showToast('Seri geri yüklendi!', 'success'); }}
                              className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                            >
                              Geri Yükle
                            </button>
                            <button
                              type="button"
                              onClick={async () => { await deleteSeries(s.id); showToast('Kalıcı olarak silindi!', 'error'); }}
                              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                            >
                              Kalıcı Sil
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="py-16 text-center text-xs text-slate-500">Çöp kutusu boş.</div>
              )}
            </div>
          )}

          {/* ── MODULES (ALL EXISTING UPLOAD / EDIT / USER / PROMO / MODERATION LOGIC 100% PRESERVED) ── */}
          {safeActiveNav === 'announcements' && <AnnouncementsPanel showToast={showToast} />}
          {safeActiveNav === 'supportDesk' && <AdminSupportDesk />}
          {safeActiveNav === 'users' && <UsersPanel showToast={showToast} />}
          {safeActiveNav === 'tickets' && <TicketsPanel showToast={showToast} />}
          {safeActiveNav === 'errorDecoder' && <ErrorDecoderPanel />}
          {safeActiveNav === 'pages' && <PageManagement showToast={showToast} />}
          {safeActiveNav === 'messages' && <InboxPanel showToast={showToast} />}
          {safeActiveNav === 'add' && <QuickAddForm seriesList={series} showToast={showToast} />}
          {safeActiveNav === 'chapterEditor' && (
            <div className="adm-card overflow-hidden">
              <ChapterEditor seriesList={activeSeriesList} showToast={showToast} />
            </div>
          )}
          {safeActiveNav === 'schedule' && <ScheduleManager showToast={showToast} />}
          {safeActiveNav === 'suggestions' && <SuggestionsPanel />}
          {safeActiveNav === 'promoCodes' && <PromoCodesPanel showToast={showToast} />}
          {safeActiveNav === 'moderation' && <ModerationPanel showToast={showToast} />}

          {/* ── GENEL AYARLAR ── */}
          {safeActiveNav === 'settings' && (
            <div className="max-w-3xl space-y-5">
              <div className="adm-card p-6 space-y-6">
                <div>
                  <h2 className="text-lg font-black text-white flex items-center gap-2">
                    <Globe className="text-indigo-400" size={18} /> Platform &amp; Bakım Ayarları
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">Canlı yayın erişimini ve sistem bakım durumunu buradan kontrol et.</p>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-black/35 p-4">
                  <div>
                    <p className="text-sm font-bold text-white">Bakım Modu</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Açıkken normal ziyaretçiler geri sayım ekranını görür; yalnızca yöneticiler ve testerlar siteye erişir.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={maintBusy}
                    onClick={handleToggleMaintenanceQuick}
                    className={`relative h-7 w-14 shrink-0 rounded-full transition-colors p-1 ${maintenanceMode ? 'bg-amber-500' : 'bg-white/15'}`}
                  >
                    <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${maintenanceMode ? 'translate-x-7' : 'translate-x-0'}`} />
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                      <Activity size={13} /> Sistem Sağlığı
                    </div>
                    <p className="mt-1.5 text-xl font-black text-white">Çevrimiçi</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Veritabanı, medya ve bildirim kanalları aktif.</p>
                  </div>
                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-indigo-400">
                      <Check size={13} /> Yayın Kodu
                    </div>
                    <p className="mt-1.5 text-xl font-black text-white">Erken Erişim</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">9 Ocak Cumartesi · 20:00 (TSİ) hedefi kilitli.</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-rose-300">Yerel Önbellek</div>
                    <p className="text-[11px] text-slate-400">Oturumunu kapatmadan bu tarayıcıdaki katalog önbelleğini temizler.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        sessionStorage.clear();
                        Object.keys(localStorage).forEach((k) => { if (!k.startsWith('sb-')) localStorage.removeItem(k); });
                      } catch {}
                      showToast('Yerel önbellek temizlendi.', 'success');
                    }}
                    className="rounded-xl border border-rose-500/30 bg-rose-500/12 px-4 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25 transition"
                  >
                    Önbelleği Temizle
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── COMMAND PALETTE (CTRL+K) ── */}
      {cmdOpen && createPortal(
        <div className="adm-cmd-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setCmdOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-label="Hızlı Geçiş" className="adm-cmd-dialog">
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-4 py-3">
              <Search size={15} className="text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Bölüm, seri, kullanıcı, bakım ara…"
                className="w-full !bg-transparent !border-0 !p-0 !shadow-none text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />
              <button type="button" onClick={() => setCmdOpen(false)} className="text-slate-400 hover:text-white">
                <X size={15} />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto py-1.5">
              {filteredCommands.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => { navigateSection(item.id); setCmdOpen(false); }}
                    className={`adm-cmd-item ${safeActiveNav === item.id ? 'is-selected' : ''}`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon size={15} className="text-indigo-300" />
                      <span>{item.label}</span>
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{item.group}</span>
                  </button>
                );
              })}
              {filteredCommands.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-500">Eşleşen yönetim modülü bulunamadı.</div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── TOAST ── */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 right-6 z-[260] flex items-center gap-3 rounded-2xl border px-5 py-3 shadow-2xl bg-[#10121e] ${
            toast.type === 'error'
              ? 'border-rose-500/45 text-rose-200'
              : toast.type === 'info'
                ? 'border-sky-500/45 text-sky-200'
                : 'border-emerald-500/45 text-emerald-200'
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${toast.type === 'error' ? 'bg-rose-400' : toast.type === 'info' ? 'bg-sky-400' : 'bg-emerald-400'}`} />
          <span className="text-xs font-extrabold">{toast.msg}</span>
        </div>
      )}

      {/* ── EDITING SERIES MODAL ── */}
      {editingSeries && createPortal(
        <div
          className="fixed inset-0 z-[240] overflow-y-auto bg-black/82 backdrop-blur-md"
          onClick={(e) => { if (e.target === e.currentTarget) setEditingSeries(null); }}
        >
          <div className="min-h-screen flex items-center justify-center py-12 px-4">
            <div className="w-full max-w-4xl rounded-2xl border border-white/12 bg-[#0f111a] overflow-hidden shadow-2xl">
              <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
                <h3 className="text-lg font-black text-white truncate">Seri Düzenle · {editingSeries.title}</h3>
                <button type="button" onClick={() => setEditingSeries(null)} className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.05] text-slate-400 hover:text-white">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveSeries} className="p-6 space-y-6" noValidate>
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-extrabold text-slate-400 uppercase mb-1.5 tracking-wider">Başlık</label>
                      <input type="text" value={editingSeries.title} onChange={(e) => setEditingSeries({ ...editingSeries, title: e.target.value })}
                        className="w-full rounded-xl border border-white/10 px-4 py-2.5 text-sm text-white" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold text-slate-400 uppercase mb-1.5 tracking-wider">Yazar</label>
                      <input type="text" value={editingSeries.author || ''} onChange={(e) => setEditingSeries({ ...editingSeries, author: e.target.value })}
                        className="w-full rounded-xl border border-white/10 px-4 py-2.5 text-sm text-white" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold text-slate-400 uppercase mb-1.5 tracking-wider">Açıklama</label>
                      <textarea rows={5} value={editingSeries.description || ''} onChange={(e) => setEditingSeries({ ...editingSeries, description: e.target.value })}
                        className="w-full rounded-xl border border-white/10 px-4 py-2.5 text-sm text-white resize-none" />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-extrabold text-slate-400 uppercase mb-1.5 tracking-wider">Kapak Görseli</label>
                      <div className="flex gap-3.5 items-start">
                        <img src={editingSeries.cover} className="w-20 h-28 rounded-xl object-cover border border-white/10 shrink-0" alt="" />
                        <div className="flex-1 space-y-2">
                          <input type="text" value={editingSeries.cover} onChange={(e) => setEditingSeries({ ...editingSeries, cover: e.target.value })}
                            className="w-full rounded-xl border border-white/10 px-3 py-2 text-xs text-white" placeholder="Görsel URL" />
                          <label className="flex items-center justify-center gap-2 w-full py-2 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 font-bold text-xs rounded-xl cursor-pointer transition border border-indigo-400/30">
                            <Upload size={13} /> PC&apos;den Yükle
                            <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              showToast('Kapak yükleniyor…', 'info');
                              const url = await uploadAdminImage(file, 'cover');
                              if (url) {
                                setEditingSeries({ ...editingSeries, cover: url });
                                showToast('Kapak başarıyla yüklendi!', 'success');
                              }
                            }} />
                          </label>
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold text-slate-400 uppercase mb-1.5 tracking-wider">
                        Arka Plan (Vitrin) URL
                      </label>
                      <div className="flex gap-3.5 items-start">
                        {editingSeries.hero_bg ? <img src={editingSeries.hero_bg} className="w-28 h-16 rounded-xl object-cover border border-white/10 shrink-0" alt="Hero" /> : null}
                        <div className="flex-1 space-y-2">
                          <input type="text" value={editingSeries.hero_bg || ''} onChange={(e) => setEditingSeries({ ...editingSeries, hero_bg: e.target.value })}
                            className="w-full rounded-xl border border-white/10 px-3 py-2 text-xs text-white" placeholder="Boş bırakırsanız vitrinden kalkar" />
                          <label className="flex items-center justify-center gap-2 w-full py-2 bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 font-bold text-xs rounded-xl cursor-pointer transition border border-sky-400/30">
                            <Upload size={13} /> PC&apos;den Yükle
                            <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              showToast('Arka plan yükleniyor…', 'info');
                              const url = await uploadAdminImage(file, 'hero');
                              if (url) {
                                setEditingSeries({ ...editingSeries, hero_bg: url });
                                showToast('Arka plan başarıyla yüklendi!', 'success');
                              }
                            }} />
                          </label>
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[11px] font-extrabold text-slate-400 uppercase mb-1.5 tracking-wider">Puan</label>
                        <input type="number" step="0.1" value={editingSeries.rating} onChange={(e) => setEditingSeries({ ...editingSeries, rating: Number(e.target.value) })}
                          className="w-full rounded-xl border border-white/10 px-3.5 py-2.5 text-sm text-white" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-extrabold text-slate-400 uppercase mb-1.5 tracking-wider">Durum</label>
                        <select value={editingSeries.status} onChange={(e) => setEditingSeries({ ...editingSeries, status: e.target.value })}
                          className="w-full rounded-xl border border-white/10 px-3.5 py-2.5 text-sm text-white">
                          <option value="Devam Ediyor">Devam Ediyor</option>
                          <option value="Tamamlandı">Tamamlandı</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="pt-4 border-t border-white/[0.08] flex justify-end gap-2.5">
                  <button type="button" onClick={() => setEditingSeries(null)} className="adm-btn-ghost">Vazgeç</button>
                  <button type="submit" className="adm-btn-primary px-6">
                    <Save size={15} /> Değişiklikleri Kaydet
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
