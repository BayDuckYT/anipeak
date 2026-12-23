import { useState, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell, CheckCheck, Trash2, Pin, ExternalLink, Settings,
  Calendar, Check, Clock, ChevronRight, X, RefreshCw, AlertCircle, LoaderCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useApp } from '../context/AppContext.jsx';
import { getTypeMeta, NOTIF_TABS, groupByDay, timeAgo, resolveNotificationLink } from '../lib/notifications.js';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';

export default function NotificationCenter({ onClose, onAuthOpen }) {
  const [activeTab, setActiveTab] = useState('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const {
    user,
    notifications = [],
    unreadCount = 0,
    markAllRead,
    markNotificationRead,
    dismissNotification,
    clearAllNotifications,
    notificationsLoading,
    notificationsError,
    fetchNotifications,
  } = useAuth();
  const { series = [] } = useApp();
  const navigate = useNavigate();

  const currentTab = NOTIF_TABS.find((tab) => tab.id === activeTab) || NOTIF_TABS[0];
  const filtered = useMemo(
    () => notifications.filter(currentTab.match).filter((item) => !unreadOnly || !item.read),
    [notifications, currentTab, unreadOnly]
  );
  const groups = useMemo(() => groupByDay(filtered), [filtered]);

  const openNotification = useCallback(async (item) => {
    if (!item.read) await markNotificationRead(item.id);
    onClose?.();
    const target = resolveNotificationLink(item, series);
    if (!target) return;
    if (/^https?:\/\//i.test(target)) {
      window.open(target, '_blank', 'noopener,noreferrer');
      return;
    }
    navigate(target);
  }, [markNotificationRead, navigate, onClose, series]);

  const coverFor = (seriesId) => series.find((item) => String(item.id) === String(seriesId))?.cover;

  return (
    <section
      aria-label="Bildirim merkezi"
      className="mp-notification-center w-[min(35rem,calc(100vw-1rem))] max-h-[min(82vh,48rem)] flex flex-col overflow-hidden rounded-[1.6rem] border border-violet-300/15 bg-[#100c1b]/[.97] text-slate-200 shadow-[0_28px_90px_rgba(0,0,0,.72)] backdrop-blur-2xl"
    >
      <header className="relative border-b border-white/[.07] bg-[radial-gradient(ellipse_at_top_left,rgba(139,92,246,.18),transparent_58%)] px-4 pb-3.5 pt-4 sm:px-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-500/25 to-fuchsia-500/10 text-violet-200 shadow-[0_8px_25px_rgba(139,92,246,.15)]">
              <Bell size={19} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-black tracking-tight text-white">Bildirim Merkezi</h2>
                {unreadCount > 0 && <span className="rounded-full border border-fuchsia-300/20 bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-extrabold text-fuchsia-200">{unreadCount} okunmamış</span>}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400">Duyurular, seri güncellemeleri ve topluluk hareketleri</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {user && unreadCount > 0 && (
              <button type="button" onClick={() => markAllRead()} title="Tümünü okundu işaretle" aria-label="Tümünü okundu işaretle" className="grid h-9 w-9 place-items-center rounded-xl text-violet-200 transition hover:bg-violet-400/10 hover:text-white">
                <CheckCheck size={16} />
              </button>
            )}
            {user && notifications.length > 0 && (
              <button type="button" onClick={() => { if (window.confirm('Sabitlenmişler dışındaki bildirimler kaldırılsın mı?')) clearAllNotifications(); }} title="Bildirimleri temizle" aria-label="Bildirimleri temizle" className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300">
                <Trash2 size={15} />
              </button>
            )}
            {user && (
              <button type="button" onClick={() => fetchNotifications()} disabled={notificationsLoading} title="Yenile" aria-label="Bildirimleri yenile" className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-white/[.06] hover:text-white disabled:opacity-50">
                <RefreshCw size={15} className={notificationsLoading ? 'animate-spin' : ''} />
              </button>
            )}
            <button type="button" onClick={onClose} title="Kapat" aria-label="Bildirim merkezini kapat" className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-white/[.08] hover:text-white">
              <X size={17} />
            </button>
          </div>
        </div>

        {user && (
          <div className="mt-4 flex items-center justify-between gap-3">
            <div role="tablist" aria-label="Bildirim kategorisi" className="flex min-w-0 flex-1 gap-1 overflow-x-auto rounded-xl border border-white/[.06] bg-black/25 p-1">
              {NOTIF_TABS.map((tab) => {
                const count = notifications.filter(tab.match).filter((item) => !item.read).length;
                const selected = activeTab === tab.id;
                return (
                  <button key={tab.id} type="button" role="tab" aria-selected={selected} onClick={() => setActiveTab(tab.id)} className={`flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold transition ${selected ? 'bg-violet-400/15 text-white shadow-sm ring-1 ring-violet-300/15' : 'text-slate-400 hover:bg-white/[.04] hover:text-slate-200'}`}>
                    {tab.label}{count > 0 && <span className={`min-w-4 rounded-full px-1 text-[9px] leading-4 ${selected ? 'bg-violet-300/20 text-violet-100' : 'bg-white/[.07] text-slate-400'}`}>{count}</span>}
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => setUnreadOnly((value) => !value)} aria-pressed={unreadOnly} className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-2 text-[10px] font-bold transition ${unreadOnly ? 'bg-violet-400/15 text-violet-200' : 'text-slate-500 hover:text-slate-200'}`}>
              <CheckCheck size={13} /> <span className="hidden sm:inline">Okunmamış</span>
            </button>
          </div>
        )}
      </header>

      {notificationsError && user && (
        <div role="alert" className="mx-3 mt-3 flex items-start gap-2.5 rounded-xl border border-amber-400/20 bg-amber-400/[.07] px-3 py-2.5 text-amber-100 sm:mx-4">
          <AlertCircle size={16} className="mt-0.5 shrink-0 text-amber-300" />
          <div className="min-w-0 flex-1"><p className="text-xs font-bold">Bildirim eşitlemesi tamamlanamadı</p><p className="mt-0.5 text-[11px] leading-relaxed text-amber-100/70">{notificationsError}</p></div>
          <button type="button" onClick={() => fetchNotifications()} disabled={notificationsLoading} className="shrink-0 rounded-lg border border-amber-300/15 px-2 py-1 text-[10px] font-bold hover:bg-amber-300/10 disabled:opacity-50">Yenile</button>
        </div>
      )}

      <div className="min-h-[17rem] flex-1 overflow-y-auto overscroll-contain">
        {!user ? (
          <div className="flex min-h-[19rem] flex-col items-center justify-center px-7 py-10 text-center">
            <div className="mb-4 grid h-16 w-16 place-items-center rounded-[1.4rem] border border-violet-300/15 bg-violet-400/10 text-violet-200"><Bell size={27} /></div>
            <h3 className="text-sm font-black text-white">Bildirimlerini yanında tut</h3>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-400">Seri güncellemelerini, yorum yanıtlarını ve duyuruları görmek için hesabına giriş yap.</p>
            <div className="mt-5 flex w-full max-w-xs gap-2">
              <button type="button" onClick={() => { onClose?.(); onAuthOpen?.('login'); }} className="flex-1 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2.5 text-xs font-black text-white shadow-lg shadow-violet-900/20">Giriş Yap</button>
              <button type="button" onClick={() => { onClose?.(); onAuthOpen?.('register'); }} className="flex-1 rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/[.08]">Kayıt Ol</button>
            </div>
          </div>
        ) : notificationsLoading && notifications.length === 0 ? (
          <div className="space-y-3 p-4" aria-label="Bildirimler yükleniyor">
            {[0, 1, 2].map((item) => <div key={item} className="flex animate-pulse gap-3 rounded-2xl border border-white/[.05] bg-white/[.025] p-3"><div className="h-11 w-11 rounded-xl bg-white/[.07]" /><div className="flex-1 space-y-2 pt-1"><div className="h-2.5 w-1/3 rounded bg-white/[.08]" /><div className="h-3 w-4/5 rounded bg-white/[.07]" /><div className="h-2.5 w-1/2 rounded bg-white/[.05]" /></div></div>)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex min-h-[17rem] flex-col items-center justify-center px-6 py-10 text-center">
            <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-emerald-300/10 bg-emerald-400/[.07] text-emerald-300"><Check size={22} /></div>
            <h3 className="text-sm font-bold text-slate-200">{unreadOnly ? 'Hepsi güncel' : 'Şimdilik sessiz'}</h3>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500">{unreadOnly ? 'Okunmamış bildirim kalmadı.' : activeTab === 'all' ? 'Yeni bir hareket olduğunda burada göreceksin.' : `${currentTab.label} kategorisinde henüz bildirim yok.`}</p>
            {notificationsLoading && <LoaderCircle size={16} className="mt-4 animate-spin text-violet-300" />}
          </div>
        ) : (
          <div className="px-2 pb-2 pt-1 sm:px-3">
            {groups.map((group) => (
              <section key={group.id} aria-label={group.label} className="mt-2">
                <div className="flex items-center justify-between px-2 pb-1.5 pt-2"><h3 className="text-[10px] font-black uppercase tracking-[.16em] text-slate-500">{group.label}</h3><span className="text-[10px] font-bold text-slate-600">{group.items.length}</span></div>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const meta = getTypeMeta(item.type);
                    const Icon = meta.icon;
                    const cover = item.imageUrl || coverFor(item.seriesId);
                    return (
                      <article key={item.id} className={`group relative rounded-2xl border transition ${item.read ? 'border-transparent hover:border-white/[.06] hover:bg-white/[.025]' : 'border-violet-300/[.10] bg-violet-400/[.045] hover:border-violet-300/20 hover:bg-violet-400/[.07]'}`}>
                        <button type="button" onClick={() => openNotification(item)} className="flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300/60">
                          {!item.read && <span aria-label="Okunmamış" className="absolute -left-0.5 top-5 h-2 w-2 rounded-full ring-4 ring-[#100c1b]" style={{ backgroundColor: meta.accent }} />}
                          <div className="relative mt-0.5 h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/30">
                            {cover ? <img src={getOptimizedImage(cover, 100)} alt="" onError={handleImageError} className="h-full w-full object-cover" /> : <div className={`grid h-full w-full place-items-center bg-gradient-to-br ${meta.gradient} text-white`}><Icon size={18} /></div>}
                            {cover && <span className="absolute bottom-0 right-0 rounded-tl-md bg-black/80 p-1" style={{ color: meta.accent }}><Icon size={11} /></span>}
                            {item.pinned && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-amber-300 p-1 text-slate-950"><Pin size={9} /></span>}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2"><span className="truncate text-[9px] font-black uppercase tracking-[.13em]" style={{ color: meta.accent }}>{meta.label}</span>{item.tracked && <span className="rounded-md border border-violet-300/15 bg-violet-400/10 px-1.5 py-0.5 text-[9px] font-bold text-violet-200">Takipte</span>}<span className="ml-auto flex shrink-0 items-center gap-1 text-[10px] text-slate-500"><Clock size={10} />{timeAgo(item.createdAt)}</span></div>
                            {item.title && <h4 className={`mt-1 line-clamp-1 text-[13px] font-bold ${item.read ? 'text-slate-200' : 'text-white'}`}>{item.title}</h4>}
                            <p className={`mt-0.5 line-clamp-2 text-xs leading-relaxed ${item.read ? 'text-slate-400' : 'text-slate-200'}`}>{item.text}</p>
                            <div className="mt-2 flex items-center gap-2">
                              {item.chapterNum !== null && item.chapterNum !== undefined && item.chapterNum !== '' && <span className="rounded-md bg-emerald-400/[.08] px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">Bölüm {item.chapterNum}</span>}
                              {item.priority === 'high' && <span className="rounded-md bg-rose-400/[.08] px-1.5 py-0.5 text-[9px] font-bold text-rose-300">Önemli</span>}
                              {resolveNotificationLink(item, series) && <span className="ml-auto flex items-center gap-1 text-[10px] font-bold text-violet-300 opacity-75 transition group-hover:opacity-100">Aç <ChevronRight size={12} /></span>}
                            </div>
                          </div>
                        </button>
                        <div className="absolute bottom-2 right-2 flex gap-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                          {!item.read && <button type="button" onClick={() => markNotificationRead(item.id)} aria-label="Okundu işaretle" title="Okundu işaretle" className="grid h-7 w-7 place-items-center rounded-lg border border-white/[.08] bg-[#171224] text-slate-400 hover:text-emerald-300"><Check size={13} /></button>}
                          {!item.pinned && <button type="button" onClick={() => dismissNotification(item.id)} aria-label="Bildirimi kaldır" title="Bildirimi kaldır" className="grid h-7 w-7 place-items-center rounded-lg border border-white/[.08] bg-[#171224] text-slate-400 hover:text-rose-300"><X size={13} /></button>}
                          {item.link && /^https?:\/\//i.test(item.link) && <ExternalLink size={12} className="sr-only" />}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {user && (
        <footer className="flex items-center justify-between border-t border-white/[.07] bg-black/20 px-3 py-2.5 sm:px-4">
          <Link to="/takvim" onClick={onClose} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] font-bold text-slate-400 transition hover:bg-white/[.04] hover:text-violet-200"><Calendar size={14} className="text-violet-300" /> Yayın takvimi</Link>
          <Link to="/settings?tab=bildirimler" onClick={onClose} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-bold text-slate-400 transition hover:bg-white/[.04] hover:text-white"><Settings size={14} /> Bildirim ayarları <ChevronRight size={13} /></Link>
        </footer>
      )}
    </section>
  );
}
