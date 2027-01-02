import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';
import { syncAllAchievements, trackActivity } from '../lib/achievementService';
import { getLevelInfo } from '../lib/gamification';
import { isLocalPreview, readLocalPreviewActiveMix, saveLocalPreviewActiveMix } from '../lib/localPreview.js';
import { setProdGuardAdminBypass } from '../lib/prodGuard.js';
import { useApp } from './AppContext.jsx';
import {
  resolveNotifSettings,
  normalizeAnnouncement,
  normalizePersonal,
  buildScheduleReminders,
  shouldShowNotification,
  sortNotifications,
  loadLocalList,
  saveLocalList,
  localDateString,
  insertWithFallback,
} from '../lib/notifications.js';

export { calculateRank, getLevelInfo } from '../lib/gamification';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [readingHistory, setReadingHistory] = useState([]);
  // ── Bildirim Motoru v2 durumları ───────────────────────────────────
  const [rawAnnouncements, setRawAnnouncements] = useState([]);
  const [rawPersonal, setRawPersonal]           = useState([]);
  const [scheduleToday, setScheduleToday]       = useState([]);
  const [readAnnIds, setReadAnnIds]             = useState([]);
  const [readLocalIds, setReadLocalIds]         = useState([]);
  const [readPersonalIds, setReadPersonalIds]   = useState([]);
  const [dismissedIds, setDismissedIds]         = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const [notifClock, setNotifClock]             = useState(() => Date.now());
  const seenNotifIdsRef = useRef(null);
  const notifFetchedRef = useRef(false);
  const notifRequestRef = useRef(0);
  const profileChannelRef = useRef(null);
  const profileRequestRef = useRef(0);
  const activeAuthUserIdRef = useRef(null);

  // ── Stable profile fetcher ─────────────────────────────────────────
  const fetchProfile = useCallback(async (authUser) => {
    const requestId = ++profileRequestRef.current;
    if (!authUser) { setUser(null); return; }

    try {
      // PROFIL ÇEKME İŞLEMİNE 5 SN TIMEOUT EKLENDİ (DAHA GÜVENLİ)
      const profilePromise = supabase.rpc('mahora_my_profile');
      // PROFIL ÇEKME İŞLEMİNE 5 SN TIMEOUT EKLENDİ (DAHA GÜVENLİ)
      const timeoutPromise = new Promise((resolve) => 
        setTimeout(() => resolve({ error: { message: 'Profil yükleme gecikti (Timeout)', code: 'TIMEOUT' } }), 5000)
      );

      let { data, error } = await Promise.race([profilePromise, timeoutPromise]);
      if (error && error.code !== 'TIMEOUT') {
        const fallback = await supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle();
        data = fallback.data;
        error = fallback.error;
      }

      if (error && error.code !== 'PGRST116') {
        if (error.code !== 'TIMEOUT') {
          console.warn('[Auth] Profil çekme uyarısı:', error.message);
        }
        throw new Error(error.message || 'Profil yüklenemedi');
      }

      // [YÖNETİCİ YETKİSİ] Güvenli Admin kontrolü
      const userRole = data?.role || 'Kullanıcı';
      
      // Adminler otomatik olarak Elite sayılır
      const is_elite = data?.is_elite || ['Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Editör', 'Tester', 'Moderatör'].includes(userRole);

      const localActiveMix = readLocalPreviewActiveMix(authUser.id);
      const merged = {
        ...authUser,
        username:    data?.username  || authUser?.user_metadata?.full_name || authUser?.email?.split('@')[0] || 'Kullanıcı',
        bio:         data?.bio || '',
        role:        userRole,
        avatar_url:  data?.avatar_url || authUser?.user_metadata?.avatar_url || null,
        avatar:      data?.avatar_url || authUser?.user_metadata?.avatar_url || null,
        premium:     data?.premium   || false,
        status:      data?.status    || 'Aktif',
        active_mix:      localActiveMix || data?.active_mix || { avatar: 'none', comment: 'none', nametag: 'none', aura: 'none', nameplate: 'none' },
        avatar_effect:   data?.avatar_effect   || 'none',
        comment_effect:  data?.comment_effect  || 'none',
        nametag_effect:  data?.nametag_effect  || 'none',
        unlocked_effects: data?.unlocked_effects || [],
        xp:              data?.xp ?? 0,
        aura:            data?.aura ?? 0,
        ...getLevelInfo(data?.xp ?? 0, is_elite),
        rank:            getLevelInfo(data?.xp ?? 0, is_elite, data?.active_plan_id).rank,
        mal_username:    data?.mal_username || null,
        badges:          data?.badges || [],
        active_decoration: data?.active_decoration || 'none',
        is_elite,
        muted_until: data?.muted_until || null,
        isMuted: data?.muted_until ? new Date(data.muted_until) > new Date() : false,
        active_plan_id:  data?.active_plan_id || null,
        discord_id:      data?.discord_id || null,
        discord_sync_code: data?.discord_sync_code || null,
        discord_sync_code_expires: data?.discord_sync_code_expires || null,
        faction:         data?.faction || null,
        used_promo_codes: data?.used_promo_codes || [],
        wallet_history: data?.wallet_history || [],
        appearance_settings: data?.appearance_settings || null,
        notification_settings: data?.notification_settings || null,
        read_notifications: Array.isArray(data?.read_notifications) ? data.read_notifications : [],
        privacy_settings: data?.privacy_settings || null,
      };

      if (requestId !== profileRequestRef.current) return null;
      setUser(merged);

      // Hak edilen seviye/rütbe/üyelik başarımlarını arka planda sessizce eşitle (LCP'yi etkilemez)
      const runBgAchSync = () => {
        if (requestId !== profileRequestRef.current) return;
        void syncAllAchievements(authUser.id, data || merged).catch(() => {});
      };
      if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(runBgAchSync, { timeout: 2500 });
      } else {
        setTimeout(runBgAchSync, 1400);
      }
      
      // Fetch reading history silently
      supabase.from('reading_history').select('*').eq('user_id', authUser.id).order('updated_at', { ascending: false }).then(({ data: histData, error: histError }) => {
        if (requestId !== profileRequestRef.current) return;
        if (!histError && histData) {
          const formattedHist = histData.map(h => ({
            manhwaId: String(h.series_id),
            lastChapter: h.last_read_chapter,
            updatedAt: new Date(h.updated_at).getTime()
          }));
          setReadingHistory(formattedHist);
        } else if (histError) {
          console.warn('[Auth] Okuma geçmişi alınamadı:', histError.message);
        }
      }).catch((historyError) => {
        if (requestId === profileRequestRef.current) {
          console.warn('[Auth] Okuma geçmişi alınamadı:', historyError.message);
        }
      });
      
      return merged;
    } catch (err) {
      // Sessiz hata yönetimi - Kullanıcıyı rahatsız etmeden fallback'e geç
      console.warn('[Auth] FetchProfile Fallback Devreye Girdi:', err.message);
      
      const fallbackUser = {
        ...authUser,
        username: authUser?.user_metadata?.full_name || authUser?.email?.split('@')[0] || 'Kullanıcı',
        role: 'Kullanıcı',
        is_elite: false,
        premium: false,
        avatar_url: authUser?.user_metadata?.avatar_url || null,
        active_mix: readLocalPreviewActiveMix(authUser.id) || { avatar: 'none', comment: 'none', nametag: 'none', aura: 'none', nameplate: 'none' },
        xp: 0
      };

      if (requestId !== profileRequestRef.current) return null;
      setUser(fallbackUser);
      return fallbackUser;
    }
  }, []);

  // [SİSTEM DUYURUSU] Unified notification sender (supports string or rich payload)
  const sendNotification = useCallback(async (content, maybeType = 'system') => {
    try {
      const payload = typeof content === 'string'
        ? { text: content.trim(), type: maybeType }
        : {
            text: String(content.text || content.message || content.body || '').trim(),
            type: content.type || maybeType || 'system',
            title: content.title || null,
            link: content.link || null,
            image_url: content.imageUrl || content.image_url || null,
            audience: content.audience || 'all',
            pinned: Boolean(content.pinned),
            priority: content.priority || (content.type === 'important' ? 'high' : 'normal'),
            expires_at: content.expiresAt ? new Date(content.expiresAt).toISOString() : null,
            series_id: content.seriesId || content.series_id || null,
            chapter_num: content.chapterNum ?? content.chapter_num ?? null,
          };

      const basicKeys = ['text', 'type', 'series_id', 'chapter_num', 'created_at'];
      await insertWithFallback(supabase, 'announcements', payload, basicKeys, (basic, full) => {
        if (full.title) basic.text = `[${full.title}] ${basic.text}`;
        return basic;
      });
    } catch (err) {
      console.error('[Auth] Bildirim gönderilemedi:', err);
      throw err;
    }
  }, []);

  // â”€â”€ Subscribe to own profile changes (role update, etc.) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const subscribeToProfile = useCallback((userId) => {
    if (profileChannelRef.current) {
      supabase.removeChannel(profileChannelRef.current);
    }

    profileChannelRef.current = supabase
      .channel(`profile-${userId}`)
      .on('postgres_changes', {
        event:  'UPDATE',
        schema: 'public',
        table:  'profiles',
        filter: `id=eq.${userId}`,
      }, (payload) => {
        supabase.auth.getUser().then(({ data }) => {
          if (data?.user?.id === userId) fetchProfile(data.user);
        });
      })
      .subscribe();
  }, [fetchProfile]);

  // ── Bildirim Motoru v2: veri çekme, realtime, türetilmiş liste ──────────────
  const appCtx = useApp();
  const allSeries = appCtx?.series || [];

  const notificationSettings = useMemo(
    () => resolveNotifSettings(user?.notification_settings),
    [user?.notification_settings]
  );
  const trackedSeriesIds = notificationSettings.scheduleSeriesIds;

  // Kullanıcı değişince yerel okundu / kaldırıldı listelerini yükle
  useEffect(() => {
    seenNotifIdsRef.current = null;
    notifFetchedRef.current = false;
    if (!user?.id) {
      notifRequestRef.current++;
      setNotificationsLoading(false);
      setRawAnnouncements([]); setRawPersonal([]); setScheduleToday([]);
      setReadAnnIds([]); setReadLocalIds([]); setReadPersonalIds([]); setDismissedIds([]);
      setNotificationsError('');
      return;
    }
    setReadLocalIds(loadLocalList(user.id, 'read'));
    setReadPersonalIds(loadLocalList(user.id, 'readPersonal').map(String));
    setDismissedIds(loadLocalList(user.id, 'dismissed'));
    setReadAnnIds(loadLocalList(user.id, 'readAnn').map(Number).filter(Number.isFinite));
  }, [user?.id]);

  // Sunucudaki okundu listesiyle birleştir (diğer cihazlardan gelen okumalar)
  useEffect(() => {
    const serverIds = (user?.read_notifications || []).map(Number);
    if (!serverIds.length) return;
    setReadAnnIds(prev => Array.from(new Set([...prev, ...serverIds])));
  }, [user?.read_notifications]);

  const fetchNotifications = useCallback(async () => {
    if (!user?.id) return;
    const userId = user.id;
    const requestId = ++notifRequestRef.current;
    setNotificationsLoading(true);
    setNotificationsError('');
    try {
      const [annRes, notifRes] = await Promise.all([
        supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(40),
        supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(50),
      ]);
      if (requestId !== notifRequestRef.current || user?.id !== userId) return;
      const errors = [];
      if (!annRes.error) setRawAnnouncements(annRes.data || []);
      else {
        errors.push('Duyurular alınamadı.');
        console.warn('[Notif] Duyurular alınamadı:', annRes.error.message);
      }
      if (!notifRes.error) setRawPersonal(notifRes.data || []);
      else {
        errors.push('Kişisel bildirimler alınamadı.');
        console.warn('[Notif] Kişisel bildirimler alınamadı:', notifRes.error.message);
      }
      setNotificationsError(errors.join(' '));
    } catch (err) {
      if (requestId === notifRequestRef.current && user?.id === userId) {
        setNotificationsError('Bildirimlere bağlanılamadı. İnternet bağlantını kontrol edip yeniden dene.');
        console.warn('[Notif] Bildirim isteği başarısız:', err?.message || err);
      }
    } finally {
      if (requestId === notifRequestRef.current && user?.id === userId) {
        notifFetchedRef.current = true;
        setNotificationsLoading(false);
      }
    }
  }, [user?.id]);

  // İlk yükleme + realtime abonelik: ilk boyama/LCP sonrası boşta başlatılır
  useEffect(() => {
    if (!user?.id) return undefined;
    let cancelled = false;
    let channel = null;
    let refresh = null;

    const start = () => {
      if (cancelled) return;
      fetchNotifications();

      channel = supabase
        .channel(`notif-center-${user.id}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'announcements' }, (p) => {
          setRawAnnouncements(prev => [p.new, ...prev.filter(a => a.id !== p.new.id)].slice(0, 60));
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'announcements' }, (p) => {
          setRawAnnouncements(prev => prev.map(a => (a.id === p.new.id ? { ...a, ...p.new } : a)));
        })
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'announcements' }, (p) => {
          setRawAnnouncements(prev => prev.filter(a => a.id !== p.old?.id));
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, (p) => {
          setRawPersonal(prev => [p.new, ...prev.filter(n => n.id !== p.new.id)].slice(0, 80));
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, (p) => {
          setRawPersonal(prev => prev.map(n => (n.id === p.new.id ? { ...n, ...p.new } : n)));
        })
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, (p) => {
          setRawPersonal(prev => prev.filter(n => n.id !== p.old?.id));
        })
        .subscribe();

      refresh = setInterval(fetchNotifications, 90_000);
    };

    const bootTimer = setTimeout(start, 2000);

    // Sekmeye geri dönünce tazele (realtime kopmuş olabilir)
    const onVisible = () => { if (document.visibilityState === 'visible') fetchNotifications(); };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      clearTimeout(bootTimer);
      if (channel) supabase.removeChannel(channel);
      document.removeEventListener('visibilitychange', onVisible);
      if (refresh) clearInterval(refresh);
    };
  }, [user?.id, fetchNotifications]);

  // Takvim hatırlatıcıları: takip edilen seri varsa bugünün programını çek
  const hasTracked = trackedSeriesIds.length > 0;
  useEffect(() => {
    if (!user?.id || !hasTracked) { setScheduleToday([]); return; }
    let cancelled = false;
    const loadSchedule = async () => {
      const { data, error } = await supabase
        .from('publishing_schedule')
        .select('*')
        .eq('release_date', localDateString());
      if (!cancelled && !error) setScheduleToday(data || []);
    };
    loadSchedule();
    const refresh = setInterval(loadSchedule, 15 * 60_000);
    return () => { cancelled = true; clearInterval(refresh); };
  }, [user?.id, hasTracked]);

  // Dakikalık saat: "şimdi yayında" geçişleri ve göreli zamanlar için
  useEffect(() => {
    if (!user?.id) return;
    const tick = setInterval(() => setNotifClock(Date.now()), 60_000);
    return () => clearInterval(tick);
  }, [user?.id]);

  const notifications = useMemo(() => {
    if (!user?.id) return [];
    const role = user.role;
    const isStaff = ['Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Editör', 'Moderatör'].includes(role);
    const isPremiumUser = Boolean(user.is_elite) || ['Pro', 'Hükümdar Gölgesi', 'Hükümdar', 'Aethe', 'Tester'].includes(role);
    const ctx = {
      settings: notificationSettings,
      tracked: new Set(trackedSeriesIds),
      isPremium: isPremiumUser,
      isStaff,
    };
    const dismissed = new Set(dismissedIds);
    const list = [
      ...rawAnnouncements.map(a => normalizeAnnouncement(a, readAnnIds)),
      ...rawPersonal.map((item) => ({
        ...normalizePersonal(item),
        read: Boolean(item.is_read) || readPersonalIds.includes(String(item.id)),
      })),
      ...buildScheduleReminders(scheduleToday, trackedSeriesIds, allSeries, readLocalIds, notifClock),
    ]
      .filter(n => !dismissed.has(n.id))
      .filter(n => shouldShowNotification(n, ctx))
      .map(n => ({ ...n, tracked: Boolean(n.seriesId && ctx.tracked.has(String(n.seriesId))) }));
    return sortNotifications(list).slice(0, 60);
  }, [user?.id, user?.role, user?.is_elite, notificationSettings, trackedSeriesIds, dismissedIds,
      rawAnnouncements, rawPersonal, scheduleToday, allSeries, readAnnIds, readLocalIds, readPersonalIds, notifClock]);

  const unreadCount = useMemo(() => notifications.filter(n => !n.read).length, [notifications]);

  // Yeni gelen bildirimleri yakala → toast / ses / tarayıcı bildirimi
  useEffect(() => {
    if (!user?.id || !notifFetchedRef.current) return;
    if (seenNotifIdsRef.current === null) {
      seenNotifIdsRef.current = new Set(notifications.map(n => n.id));
      return;
    }
    const seen = seenNotifIdsRef.current;
    const fresh = notifications.filter(n => !seen.has(n.id) && !n.read && n.createdAt > Date.now() - 10 * 60_000);
    notifications.forEach(n => seen.add(n.id));
    fresh.slice(0, 3).forEach(n => {
      window.dispatchEvent(new CustomEvent('notification-received', { detail: n }));
    });
  }, [notifications, user?.id]);

  // ── Gamification Logic ──────────────────────────────────────────────
  const calculateTitle = (xp = 0, is_elite = false, active_plan_id = null) => {
    return getLevelInfo(xp, is_elite, active_plan_id).rank;
  };

  const updateXP = useCallback(async (amount) => {
    if (!user?.id) return;

    const reward = Number(amount);
    if (!Number.isFinite(reward) || reward <= 0) return;
    const currentXP = Math.max(0, Math.floor(Number(user.xp) || 0));
    const newXP = currentXP + Math.floor(reward);
    if (newXP === currentXP) return;
    const newInfo = getLevelInfo(newXP, user.is_elite, user.active_plan_id);

    const { error } = await supabase
      .from('profiles')
      .update({ xp: newXP, rank: newInfo.rank })
      .eq('id', user.id);
    
    if (error) {
      console.error('[XP] Güncelleme hatası:', error);
    } else {
      const oldInfo = getLevelInfo(currentXP, user.is_elite, user.active_plan_id);
      const levelUp = newInfo.level > oldInfo.level;

      setUser(prev => ({ 
        ...prev, 
        xp: newXP, 
        ...newInfo
      }));

      // Sistem Mesajı Tetikleme (Solo Leveling Toast)
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('xp-gained', { 
          detail: { 
            amount, 
            newXP, 
            newRank: newInfo.rank,
            levelUp 
          } 
        }));
      }

      // Başarım kontrolü (Seviye bazlı)
      if (levelUp) {
        trackActivity(user.id, 'level_up');
      }
    }
  }, [user]);

  const addToHistory = useCallback((manhwaId, chapter) => {
    setReadingHistory(prev => {
      const key = String(manhwaId);
      const entry = { manhwaId: key, lastChapter: chapter, updatedAt: Date.now() };
      return [entry, ...prev.filter(item => String(item.manhwaId) !== key)];
    });
  }, []);

  const updateReadingProgress = useCallback(async (seriesId, chapterNum, readDetails = {}) => {
    if (!user?.id) return;
    const currentChapter = Number(chapterNum);
    if (!Number.isFinite(currentChapter) || currentChapter < 0) return;
    
    try {
      const { data: previousHistory, error: previousHistoryError } = await supabase
        .from('reading_history')
        .select('last_read_chapter')
        .eq('user_id', user.id)
        .eq('series_id', seriesId)
        .maybeSingle();
      if (previousHistoryError) throw previousHistoryError;

      const previousChapter = Number(previousHistory?.last_read_chapter);
      const progressAdvanced = Number.isFinite(currentChapter) &&
        (!Number.isFinite(previousChapter) || currentChapter > previousChapter);

      const historyValues = {
        last_read_chapter: Number.isFinite(previousChapter) ? Math.max(previousChapter, currentChapter) : currentChapter,
        updated_at: new Date().toISOString()
      };
      const historyWrite = previousHistory
        ? supabase.from('reading_history').update(historyValues).eq('user_id', user.id).eq('series_id', seriesId)
        : supabase.from('reading_history').insert({ user_id: user.id, series_id: seriesId, ...historyValues });
      const { error: histError } = await historyWrite;
        
      if (histError) throw histError;

      // ── 7 GÜNLÜK SERİ (STREAK) SİSTEMİ ───────────────────────
      const today = new Date().toISOString().split('T')[0];
      const lastReadDate = user.last_read_date;
      let newStreak = user.reading_streak || 0;
      let xpReward = progressAdvanced ? 10 : 0;

      if (lastReadDate !== today) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];

        if (lastReadDate === yesterdayStr) {
          newStreak += 1;
        } else {
          newStreak = 1; // Seri bozuldu veya yeni başladı
        }

        // Her 7 günlük seri dönümünde XP ödülü
        if (newStreak % 7 === 0) {
          xpReward += 100;
          trackActivity(user.id, 'achievement_unlock', 1, { name: 'Gizli Başarım', type: 'streak_7' });
        }

        await updateProfile({ 
          last_read_date: today,
          reading_streak: newStreak 
        });
      }

      // İlerleme ve seri ödülünü tek güncellemede yaz; eşzamanlı XP yazımları birbirini ezmesin.
      if (xpReward > 0) updateXP(xpReward);
      
      // Başarım takibi
      if (progressAdvanced) {
        trackActivity(user.id, 'read_chapter', 1, {
          seriesId,
          genres: Array.isArray(readDetails.genres) ? readDetails.genres : [],
          pages: Number(readDetails.pages) || 0,
        });
      }
    } catch (err) {
      console.error('[Auth] Reading progress update error:', {
        message: err?.message,
        code: err?.code,
        details: err?.details,
        hint: err?.hint,
        status: err?.status
      });
    }
  }, [user, updateXP]);

  // ── Bildirim aksiyonları ──────────────────────────────────────────────
  const persistAnnouncementReads = useCallback(async (nextIds) => {
    if (!user?.id) return true;
    const { error } = await supabase.from('profiles').update({ read_notifications: nextIds }).eq('id', user.id);
    if (error) {
      console.error('[Notif] Okundu bilgisi kaydedilemedi:', error);
      saveLocalList(user.id, 'readAnn', nextIds.map(String));
      setNotificationsError('Okundu bilgisi sunucuya yazılamadı; bu cihazda saklandı.');
      return false;
    }
    setUser(prev => {
      if (!prev) return prev;
      const next = { ...prev, read_notifications: nextIds };
      return next;
    });
    return true;
  }, [user?.id]);

  /** ids verilmezse görünen tüm bildirimleri okundu yapar. */
  const markAllRead = useCallback(async (ids = null) => {
    if (!user?.id) return false;
    const scope = new Set(ids || notifications.map(n => n.id));
    const targets = notifications.filter(n => scope.has(n.id) && !n.read);
    if (!targets.length) return true;

    const annIds = targets.filter(n => n.source === 'announcement').map(n => Number(n.originalId));
    const personalIds = targets.filter(n => n.source === 'personal').map(n => n.originalId);
    const localIds = targets.filter(n => n.source === 'schedule').map(n => n.id);

    // İyimser güncelleme
    const nextAnn = Array.from(new Set([...readAnnIds, ...annIds]));
    if (annIds.length) setReadAnnIds(nextAnn);
    if (personalIds.length) {
      const set = new Set(personalIds);
      setRawPersonal(prev => prev.map(p => (set.has(p.id) ? { ...p, is_read: true } : p)));
      setReadPersonalIds(prev => {
        const next = Array.from(new Set([...prev, ...personalIds.map(String)]));
        saveLocalList(user.id, 'readPersonal', next);
        return next;
      });
    }
    if (localIds.length) {
      setReadLocalIds(prev => {
        const next = Array.from(new Set([...prev, ...localIds]));
        saveLocalList(user.id, 'read', next);
        return next;
      });
    }

    const jobs = [];
    if (annIds.length) jobs.push(persistAnnouncementReads(nextAnn));
    if (personalIds.length) {
      jobs.push(supabase.from('notifications').update({ is_read: true }).in('id', personalIds).eq('user_id', user.id)
        .then(({ error }) => {
          if (error) {
            console.error('[Notif] Kişisel okundu hatası:', error);
            setNotificationsError('Okundu bilgisi sunucuya yazılamadı; bu cihazda saklandı.');
          }
          return !error;
        }));
    }
    const results = await Promise.all(jobs);
    return results.every(Boolean);
  }, [user?.id, notifications, readAnnIds, persistAnnouncementReads]);

  const markNotificationRead = useCallback(
    (notificationId) => markAllRead([notificationId]),
    [markAllRead]
  );

  /** Bildirimi kutudan kaldırır (yerel olarak gizler, kişiselse sunucudan da siler). */
  const dismissNotification = useCallback(async (notificationIds) => {
    if (!user?.id) return;
    const ids = Array.isArray(notificationIds) ? notificationIds : [notificationIds];
    const targets = notifications.filter(n => ids.includes(n.id));
    setDismissedIds(prev => {
      const next = Array.from(new Set([...prev, ...ids]));
      saveLocalList(user.id, 'dismissed', next);
      return next;
    });
    // Kaldırılanlar okunmuş sayılsın ki sayaç doğru kalsın
    await markAllRead(ids);
    const personalIds = targets.filter(n => n.source === 'personal').map(n => n.originalId);
    if (personalIds.length) {
      const { error } = await supabase.from('notifications').delete().in('id', personalIds).eq('user_id', user.id);
      if (!error) setRawPersonal(prev => prev.filter(p => !personalIds.includes(p.id)));
    }
  }, [user?.id, notifications, markAllRead]);

  const clearAllNotifications = useCallback(
    () => dismissNotification(notifications.filter(n => !n.pinned).map(n => n.id)),
    [dismissNotification, notifications]
  );

  // Supabase auth callbacks run outside the auth lock before querying profiles.
  useEffect(() => {
    let mounted = true;
    let generation = 0;
    let timer;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const current = ++generation;
      clearTimeout(timer);
      const nextUserId = session?.user?.id || null;
      if (activeAuthUserIdRef.current !== nextUserId) {
        activeAuthUserIdRef.current = nextUserId;
        profileRequestRef.current++;
        setReadingHistory([]);
      }
      if (!session?.user) {
        setUser(null);
        setReadingHistory([]);
        setLoading(false);
        localStorage.removeItem('mahorapeak_user_cache');
        localStorage.removeItem('mahorapeak_last_user_id');
        if (profileChannelRef.current) {
          supabase.removeChannel(profileChannelRef.current);
          profileChannelRef.current = null;
        }
        return;
      }
      timer = setTimeout(async () => {
        if (!mounted || current !== generation) return;
        try {
          await fetchProfile(session.user);
          if (mounted && current === generation) subscribeToProfile(session.user.id);
        } finally {
          if (mounted && current === generation) setLoading(false);
        }
      }, 0);
    });
    return () => {
      mounted = false;
      generation++;
      clearTimeout(timer);
      subscription.unsubscribe();
      if (profileChannelRef.current) {
        supabase.removeChannel(profileChannelRef.current);
        profileChannelRef.current = null;
      }
    };
  }, [fetchProfile, subscribeToProfile]);

  // ── Auth Actions ──────────────────────────────────────────────────────
  const withTimeout = (promise, timeoutMs = 20000) => {
    return Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Bağlantı zaman aşımına uğradı. Lütfen internetinizi veya Vercel ayarlarınızı kontrol edin.')), timeoutMs)
      )
    ]);
  };

  const login = async (identifier, password) => {
    try {
      const value = identifier.trim();
      if (!value.includes('@')) {
        const { data, error } = await withTimeout(supabase.functions.invoke('username-login', {
          body: { username: value, password }
        }));
        if (error || !data?.session) throw new Error('Kullanıcı adı veya şifre hatalı. Giriş hizmetini de kontrol edin.');
        const result = await supabase.auth.setSession(data.session);
        if (result.error) throw result.error;
        return result.data;
      }
      const { data, error } = await withTimeout(supabase.auth.signInWithPassword({ email: value, password }));
      if (error) throw error;
      return data;
    } catch (err) {
      console.error('[Auth] Login error:', err);
      if (err.message === 'Invalid login credentials') {
        throw new Error('Kullanıcı adı, e-posta veya şifre hatalı!');
      }
      throw err;
    }
  };

  const signup = async (email, password, username) => {
    try {
      const { data, error } = await withTimeout(supabase.auth.signUp({
        email,
        password,
        options: { data: { username } },
      }));
      if (error) throw error;
      return data;
    } catch (err) {
      console.error('[Auth] Signup error:', err);
      if (typeof window !== 'undefined') {
        window.__AUTH_ERROR__ = `Kayıt Hatası: ${err.message}`;
      }
      throw err;
    }
  };

  const loginWithGoogle = async () => {
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google' });
    if (error) throw error;
    return data;
  };

  const loginWithDiscord = async () => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'discord',
      options: { redirectTo: window.location.origin }
    });
    if (error) throw error;
    return data;
  };

  const resetPassword = async (identifier) => {
    try {
      let actualEmail = identifier;
      
      if (!identifier.includes('@')) throw new Error('E-posta adresini gir.');
      const { data, error } = await supabase.auth.resetPasswordForEmail(actualEmail, {
        redirectTo: `https://mahorapeak.com.tr/reset-password`,
      });
      if (error) {
        console.error('[Auth DEBUG] Reset Password Fail:', {
          message: error.message,
          status: error.status,
          code: error.code,
          hint: error.hint
        });
        throw error;
      }
      return { data, email: actualEmail };
    } catch (err) {
      console.error('[Auth] Reset password exception:', err);
      throw err;
    }
  };

  const verifyOtp = async (email, token, type = 'recovery') => {
    try {
      const { data, error } = await supabase.auth.verifyOtp({ email, token, type });
      if (error) {
        console.error('[Auth DEBUG] Verify OTP Fail:', error);
        throw error;
      }
      return data;
    } catch (err) {
      console.error('[Auth] Verify OTP exception:', err);
      throw err;
    }
  };

  const updatePassword = async (newPassword) => {
    try {
      const { data, error } = await supabase.auth.updateUser({
        password: newPassword
      });
      if (error) {
        console.error('[Auth DEBUG] Update Password Fail:', {
          message: error.message,
          status: error.status,
          code: error.code
        });
        throw error;
      }
      return data;
    } catch (err) {
      console.error('[Auth] Update password exception:', err);
      throw err;
    }
  };

  const updateProfile = useCallback(async (updates) => {
    if (!user?.id) return;
    if (isLocalPreview && Object.prototype.hasOwnProperty.call(updates, 'active_mix')) {
      if (!saveLocalPreviewActiveMix(user.id, updates.active_mix)) {
        throw new Error('Kozmetik seçimi bu tarayıcıya kaydedilemedi.');
      }
      setUser(prev => ({ ...prev, ...updates }));
      return;
    }
    const { data: savedProfile, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select('id')
      .maybeSingle();
    
    if (error) throw error;
    if (!savedProfile) throw new Error('Profil ayarları kaydedilemedi. Oturumunu yenileyip tekrar dene.');

    setUser(prev => {
      const next = { ...prev, ...updates };
      // [KRİTİK] Önbelleği anında güncelle ki sayfa yenilenince eski veri gelmesin
      return next;
    });
  }, [user?.id]);

  const updateNotificationSettings = useCallback(async (partial) => {
    if (!user?.id) return false;
    const current = resolveNotifSettings(user.notification_settings);
    const next = { ...current, ...partial };
    await updateProfile({ notification_settings: next });
    return true;
  }, [user?.id, user?.notification_settings, updateProfile]);

  const toggleTrackSeries = useCallback(async (seriesId) => {
    if (!user?.id || !seriesId) return false;
    const strId = String(seriesId);
    const current = resolveNotifSettings(user.notification_settings);
    const set = new Set(current.scheduleSeriesIds || []);
    const wasTracked = set.has(strId);
    if (wasTracked) set.delete(strId);
    else set.add(strId);
    const nextList = Array.from(set);
    await updateProfile({
      notification_settings: {
        ...current,
        scheduleSeriesIds: nextList,
      },
    });
    return !wasTracked;
  }, [user?.id, user?.notification_settings, updateProfile]);

  const logout = async () => {
    profileRequestRef.current++;
    // 1. İstemci (tarayıcı) tarafındaki HER ŞEYİ KESİNLİKLE SİL
    setUser(null);
    setReadingHistory([]);
    localStorage.removeItem('mahorapeak_user_cache');
    
    // 2. Sunucuya (Supabase) çıkış isteği yolla (Ağ kopuksa bile site çıkış yapmış gibi çalışmaya devam etsin)
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      window.location.href = '/';
    }
  };

  const redeemPromoCode = useCallback(async (code, type) => {
    if (!user?.id) throw new Error('Oturum açmalısın.');
    const { data, error } = await supabase.rpc('mahora_redeem_promo', {
      p_code: code.trim(), p_type: type
    });
    if (error) throw new Error(error.message || 'Kod kullanılamadı.');
    await fetchProfile(user);
    return data;
  }, [user, fetchProfile]);


  const hasRole = useCallback((roles) => {
    if (!user?.role) return false;
    return roles.includes(user.role);
  }, [user?.role]);

  const isOwner  = hasRole(['Baş Admin']);
  const isAdmin  = hasRole(['Baş Admin', 'Yönetici']);
  const isAdminOrAssistant = hasRole(['Baş Admin', 'Yönetici', 'Admin Yardımcısı']);
  const isMod    = hasRole(['Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Moderatör']);
  const isEditor = hasRole(['Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Editör']);
  const isTester = hasRole(['Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Editör', 'Tester']);
  const isPremium = Boolean(user?.premium || user?.is_elite) || hasRole(['Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Editör', 'Tester', 'Pro', 'Hükümdar Gölgesi', 'Hükümdar', 'Aethe']);

  useEffect(() => {
    setProdGuardAdminBypass(isAdminOrAssistant);
  }, [isAdminOrAssistant]);

  const value = {
    user,
    loading,
    login,
    logout,
    signup,
    loginWithGoogle,
    loginWithDiscord,
    isOwner,
    isAdmin,
    isMod,
    isEditor,
    isTester,
    isPremium,
    readingHistory,
    addToHistory,
    notifications,
    unreadCount,
    notificationsLoading,
    fetchNotifications,
    notificationsError,
    notificationSettings,
    trackedSeriesIds,
    sendNotification,
    markAllRead,
    markNotificationRead,
    dismissNotification,
    clearAllNotifications,
    updateNotificationSettings,
    toggleTrackSeries,
    updateXP,
    updateReadingProgress,
    calculateTitle,
    getLevelInfo,
    resetPassword,
    verifyOtp,
    updatePassword,
    updateProfile,
    redeemPromoCode
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

