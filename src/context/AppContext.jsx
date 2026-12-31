/**
 * AppContext — MahoraPeak Production Data Store
 * All data lives in Supabase. Zero localStorage.
 * Real-time channels keep UI in sync globally.
 */
import { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';
import { trackActivity } from '../lib/achievementService';
import { insertWithFallback } from '../lib/notifications.js';
import { isLocalPreview } from '../lib/localPreview.js';

// Respect the server's row limit even when it is below the requested page size.
async function fetchAllRows(makeQuery) {
  const rows = [];
  for (;;) {
    const { data, error } = await makeQuery().range(rows.length, rows.length + 999);
    if (error?.code === 'PGRST103' && rows.length) return rows;
    if (error) throw error;
    if (!data?.length) return rows;
    rows.push(...data);
    // Sayfa tam dolmadıysa gereksiz 2. roundtrip yapma (~790ms tasarruf)
    if (data.length < 1000) return rows;
  }
}

const SERIES_SWR_KEY = 'mp_series_swr_v1';

function readCachedSeries() {
  try {
    const raw = sessionStorage.getItem(SERIES_SWR_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCachedSeries(list) {
  try {
    const compact = list.slice(0, 200).map((s) => ({
      id: s.id,
      slug: s.slug,
      title: s.title,
      cover: s.cover,
      hero_bg: s.hero_bg,
      genre: s.genre,
      status: s.status,
      rating: s.rating,
      reads_num: s.reads_num,
      description: s.description ? String(s.description).slice(0, 220) : '',
      summary: s.summary ? String(s.summary).slice(0, 220) : '',
      created_at: s.created_at,
      updated_at: s.updated_at,
      is_deleted: s.is_deleted,
    }));
    sessionStorage.setItem(SERIES_SWR_KEY, JSON.stringify(compact));
  } catch {
    // sessionStorage quota/disabled
  }
}

// The metadata view includes locked chapters without exposing page URLs.
async function withChapterMetadata(run) {
  try {
    return await run('mahora_chapter_metadata');
  } catch (error) {
    if (!['PGRST205', '42P01'].includes(error.code)) throw error;
    return run('chapters');
  }
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const initialCachedSeries = useMemo(() => readCachedSeries(), []);
  const [loading,         setLoading]         = useState(() => initialCachedSeries.length === 0);
  const [catalogError, setCatalogError] = useState(false);
  const [series, setSeries] = useState(initialCachedSeries);
  const [chapters,        setChapters]        = useState(() => {
    try {
      // Eski devasa 10MB önbelleği temizle (Mobile TBT kurtarma)
      localStorage.removeItem('mahorapeak_chapters_cache');
    } catch (err) {
      void err;
    }
    return {};
  });
  const [announcements,   setAnnouncements]   = useState([]);
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [registeredUsersLoading, setRegisteredUsersLoading] = useState(false);
  const [registeredUsersError, setRegisteredUsersError] = useState(null);
  const [maintenanceMode, setMaintenanceMode] = useState(() => {
    try { return localStorage.getItem('mahorapeak_maintenance_mode') !== 'false'; } catch { return true; }
  });
  const [plans,           setPlans]           = useState([]);

  const fullChapterLists = useRef(new Set());
  const chapterRequests = useRef(new Map());
  const loadSeriesChaptersRef = useRef(null);
  const [chapterCounts, setChapterCounts] = useState({});

  const loadSeries = useCallback(async () => {
    const data = await fetchAllRows(() => supabase.from('series').select('*').order('id'));
    const uniqueData = Array.from(new Map(data.map(item => [item.id, item])).values());
    setSeries(uniqueData);
    writeCachedSeries(uniqueData);
    // Avoid writing the entire catalogue to synchronous localStorage.
    localStorage.removeItem('mahorapeak_series_cache');
  }, []);

  const loadChapterCounts = useCallback(async () => {
    try {
      const data = await fetchAllRows(() => supabase.from('mahora_chapter_counts')
        .select('series_id, chapter_count').order('series_id'));
      setChapterCounts(Object.fromEntries(data.map(row => [String(row.series_id), Number(row.chapter_count)])));
      return;
    } catch (error) {
      if (!['PGRST205', '42P01'].includes(error.code)) throw error;
    }
    // Compatibility with installations that have not applied the migration.
    const rows = await fetchAllRows(() => supabase.from('chapters').select('id, series_id').order('id'));
    const counts = {};
    for (const row of rows) {
      const key = String(row.series_id);
      counts[key] = (counts[key] || 0) + 1;
    }
    setChapterCounts(counts);
  }, []);

  const loadChapters = useCallback(async () => {
    try {
      const data = await withChapterMetadata(async table => {
        const { data, error } = await supabase.from(table)
          .select('id, series_id, number, title, is_premium, created_at')
          .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(100);
        if (error) throw error;
        return data || [];
      });
      const grouped = data.reduce((acc, ch) => {
        const key = String(ch.series_id);
        (acc[key] ||= []).push(ch);
        return acc;
      }, {});
      setChapters(prev => {
        const next = { ...prev };
        for (const [key, list] of Object.entries(grouped)) {
          if (!fullChapterLists.current.has(key)) next[key] = list;
        }
        return next;
      });
    } catch (err) {
      console.warn('[AppCtx] Son bölümler yüklenemedi:', err.message);
    }
  }, []);

  const loadAnnouncements = useCallback(async () => {
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30);
    if (error) throw error;
    if (data) setAnnouncements(data);
  }, []);

  // Only the admin screen requests the complete profile directory.
  const loadProfiles = useCallback(async () => {
    setRegisteredUsersLoading(true);
    setRegisteredUsersError(null);
    try {
      const data = await fetchAllRows(() => supabase.rpc('mahora_admin_profiles').order('id'));
      setRegisteredUsers(data);
      return data;
    } catch (error) {
      setRegisteredUsersError(error);
      throw error;
    } finally {
      setRegisteredUsersLoading(false);
    }
  }, []);

  const searchProfiles = useCallback(async (query) => {
    const term = String(query || '').trim();
    if (term.length < 2) return [];
    const { data, error } = await supabase.from('mahora_public_profiles')
      .select('id, username, avatar_url, role')
      .ilike('username', `%${term.replace(/[%_\\]/g, '')}%`).limit(30);
    if (error) throw error;
    return data || [];
  }, []);

  const loadMaintenance = useCallback(async () => {
    const { data } = await supabase
      .from('site_config')
      .select('value')
      .eq('key', 'maintenance')
      .single();
    if (data?.value) {
      const isEnabled = !!data.value.enabled;
      setMaintenanceMode(isEnabled);
      localStorage.setItem('mahorapeak_maintenance_mode', String(isEnabled));
    }
  }, []);

  const loadPlans = useCallback(async () => {
    const { data } = await supabase
      .from('pricing_plans')
      .select('*')
      .order('price', { ascending: true });
    if (data) setPlans(data);
  }, []);

  // ── Bootstrap all data (sequential to avoid exhausting Supabase free tier connection pool) ────
  useEffect(() => {
    const fetchWithRetry = async (fn, retries = 2, delayMs = 800) => {
      for (let i = 0; i <= retries; i++) {
        try {
          await fn();
          return;
        } catch (err) {
          if (i < retries) {
            await new Promise(r => setTimeout(r, delayMs * (i + 1)));
          } else {
             console.warn("[AppCtx] Fetch limit aşıldı, önbellek devrede:", err.message);
             // Return peacefully so boot continues and cache is used
          }
        }
      }
    };

    let cancelled = false;
    let secondaryTimer = null;
    let realtimeTimer = null;
    let channel = null;

    const boot = async () => {
      if (initialCachedSeries.length === 0) setLoading(true);
      // Kritik ilk yol: yalnızca maintenance + katalog (diğer sorgular LCP sonrası açılır)
      fetchWithRetry(loadMaintenance);
      try {
        await loadSeries();
        if (!cancelled) setCatalogError(false);
      } catch (error) {
        console.warn('[AppCtx] Katalog yüklenemedi:', error.message);
        if (!cancelled && initialCachedSeries.length === 0) setCatalogError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }

      // İkincil veriler (bölüm sayıları, duyurular, planlar) ilk boyamayı bloklamadan boşta çekilir
      const runSecondary = () => {
        if (cancelled) return;
        loadChapters();
        loadChapterCounts().catch(error => console.warn('[AppCtx] Bölüm sayıları yüklenemedi:', error.message));
        fetchWithRetry(loadAnnouncements);
        fetchWithRetry(loadPlans);
      };
      if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
        secondaryTimer = window.requestIdleCallback(runSecondary, { timeout: 1800 });
      } else {
        secondaryTimer = window.setTimeout(runSecondary, 900);
      }
    };

    boot();

    // Real-time WebSocket kanalını LCP sonrası başlat (mobilde ilk yükleme bant genişliğini korur)
    realtimeTimer = window.setTimeout(() => {
      if (cancelled) return;
      channel = supabase
        .channel('mahorapeak-global')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'series' }, payload => {
          setSeries(prev => {
            if (payload.eventType === 'DELETE') return prev.filter(s => s.id !== payload.old.id);
            const row = payload.new;
            if (!row?.id) return prev;
            return prev.some(s => s.id === row.id)
              ? prev.map(s => s.id === row.id ? { ...s, ...row } : s)
              : [...prev, row];
          });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'chapters' }, payload => {
          loadChapters();
          loadChapterCounts().catch(error => console.warn('[AppCtx]', error.message));
          const key = String(payload.new?.series_id || payload.old?.series_id || '');
          if (fullChapterLists.current.has(key)) {
            fullChapterLists.current.delete(key);
            loadSeriesChaptersRef.current?.(key);
          }
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' },
          () => loadAnnouncements())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pricing_plans' },
          () => loadPlans())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'site_config' },
          (payload) => {
            if (payload.new?.key === 'maintenance') {
              const isEnabled = !!payload.new.value?.enabled;
              setMaintenanceMode(isEnabled);
              localStorage.setItem('mahorapeak_maintenance_mode', String(isEnabled));
            }
          })
        .subscribe();
    }, 2200);

    return () => {
      cancelled = true;
      if (secondaryTimer !== null) {
        if (typeof window !== 'undefined' && typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(secondaryTimer);
        } else {
          window.clearTimeout(secondaryTimer);
        }
      }
      if (realtimeTimer !== null) window.clearTimeout(realtimeTimer);
      if (channel) supabase.removeChannel(channel);
    };
  }, [initialCachedSeries.length, loadSeries, loadChapters, loadChapterCounts, loadAnnouncements, loadMaintenance, loadPlans]);

  // ── Maintenance ──────────────────────────────────────────────────────
  const toggleMaintenance = useCallback(async (enabled) => {
    if (isLocalPreview) throw new Error('Bakım modu yerel önizlemede değiştirilemez.');
    const { error } = await supabase
      .from('site_config')
      .upsert({ key: 'maintenance', value: { enabled }, updated_at: new Date().toISOString() },
                { onConflict: 'key' });
    if (error) throw error;
    setMaintenanceMode(enabled);
    localStorage.setItem('mahorapeak_maintenance_mode', String(enabled));
    return enabled;
  }, []);

  // ── Chapters ─────────────────────────────────────────────────────────
  const getChapters = useCallback((seriesId) =>
    chapters[String(seriesId)] || [],
  [chapters]);

  // [PERFORMANS] İlgili serinin tüm bölümlerini sadece o seriye girildiğinde çeker
  const loadSeriesChapters = useCallback(async (seriesId) => {
    if (!seriesId) return [];
    const key = String(seriesId);
    if (fullChapterLists.current.has(key)) return null;
    if (chapterRequests.current.has(key)) return chapterRequests.current.get(key);
    const request = withChapterMetadata(table => fetchAllRows(() => supabase.from(table)
      .select('id, series_id, number, title, is_premium, created_at')
      .eq('series_id', seriesId).order('number', { ascending: false }).order('id')))
      .then(data => {
        fullChapterLists.current.add(key);
        setChapters(prev => ({ ...prev, [key]: data }));
        return data;
      }).catch(error => {
        console.warn('[AppCtx] Bölümler yüklenemedi:', error.message);
        return [];
      }).finally(() => chapterRequests.current.delete(key));
    chapterRequests.current.set(key, request);
    return request;
  }, []);
  loadSeriesChaptersRef.current = loadSeriesChapters;

  const addChapter = useCallback(async (seriesId, { number, title, pages = [], isPremium = false }) => {
    const { data, error } = await supabase
      .from('chapters')
      .insert([{ series_id: seriesId, number, title, pages, is_premium: isPremium }])
      .select()
      .single();

    if (error) {
      console.error('[AppContext] Bölüm Eklenemedi:', error);
      throw error;
    }

    if (data) {
      const target = series?.find(s => String(s.id) === String(seriesId));
      await supabase.from('announcements').insert([{
        type: 'chapter',
        text: `🔥 ${target?.title || 'Seri'}'nin ${number}. Bölümü Yayında!`,
        series_id: seriesId,
        chapter_num: number,
      }]);
    }
    return data;
  }, [series]);

  const updateChapter = useCallback(async (id, updates) => {
    await supabase.from('chapters').update(updates).eq('id', id);
  }, []);

  const deleteChapter = useCallback(async (id) => {
    await supabase.from('chapters').delete().eq('id', id);
  }, []);

  // ── Series ────────────────────────────────────────────────────────────
  const addSeries = useCallback(async (payload) => {
    // Schema defines genre as TEXT[]. Ensure we send an array.
    const genreArray = Array.isArray(payload.genre)
      ? payload.genre
      : (payload.genre ? [payload.genre] : []);

    // Generate a basic slug
    let baseSlug = payload.title ? payload.title.toLowerCase().replace(/['ğĞ'üÜ'şŞ'ıİ'öÖ'çÇ]/g, m => ({'ç':'c','Ç':'c','ğ':'g','Ğ':'g','ş':'s','Ş':'s','ü':'u','Ü':'u','ı':'i','İ':'i','ö':'o','Ö':'o'}[m])).replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '') : 'manga';

    const { data, error } = await supabase
      .from('series')
      .insert([{ ...payload, slug: baseSlug + '-' + Math.floor(Math.random() * 10000), genre: genreArray, reads_num: 0, rating: 0.0 }])
      .select()
      .single();

    if (error) {
      console.error('[AppContext] Seri Eklenemedi:', error);
      throw error;
    }

    if (data) {
      await supabase.from('announcements').insert([{
        type: 'series',
        text: `✨ Yeni Seri: "${payload.title}" Yayına Girdi!`,
        series_id: data.id,
      }]);
    }
    return data;
  }, []);

  const updateSeries = useCallback(async (id, updates) => {
    const { error } = await supabase.from('series').update(updates).eq('id', id);
    if (error) {
      console.error('[AppContext] Seri Güncellenemedi:', error);
      throw error;
    }
  }, []);

  const deleteSeries = useCallback(async (id) => {
    const { error } = await supabase.from('series').delete().eq('id', id);
    if (error) {
      console.error('[AppContext] Seri Silinemedi:', error);
      throw error;
    }
  }, []);

  const deleteAllTrash = useCallback(async () => {
    const { error } = await supabase.from('series').delete().eq('is_deleted', true);
    if (error) {
      console.error('[AppContext] Çöp Kutusu Temizlenemedi:', error);
      throw error;
    }
  }, []);

  const restoreAllTrash = useCallback(async () => {
    const { error } = await supabase.from('series').update({ is_deleted: false }).eq('is_deleted', true);
    if (error) {
      console.error('[AppContext] Çöp Kutusu Geri Yüklenemedi:', error);
      throw error;
    }
  }, []);

  const toggleTrend = useCallback(async (id) => {
    const target = series?.find(s => s.id === id);
    if (target) await supabase.from('series').update({ is_trending: !target.is_trending }).eq('id', id);
  }, [series]);

  const toggleStatus = useCallback(async (id) => {
    const target = series?.find(s => s.id === id);
    if (target) {
      const next = target.status === 'Devam Ediyor' ? 'Tamamlandı' : 'Devam Ediyor';
      await supabase.from('series').update({ status: next }).eq('id', id);
    }
  }, [series]);

  // ── Announcements ────────────────────────────────────────────────────
  const addAnnouncement = useCallback(async (content, maybeType = 'system') => {
    const payload = typeof content === 'string'
      ? { text: content.trim(), type: maybeType }
      : {
          text: (content.text || '').trim(),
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

    const basicKeys = ['text', 'type', 'series_id', 'chapter_num'];
    const data = await insertWithFallback(supabase, 'announcements', payload, basicKeys, (basic, full) => {
      if (full.title) basic.text = `[${full.title}] ${basic.text}`;
      return basic;
    });
    setAnnouncements(prev => [data, ...prev.filter(a => a.id !== data.id)]);
    return data;
  }, []);

  const updateAnnouncement = useCallback(async (id, updates) => {
    const { data, error } = await supabase.from('announcements').update(updates).eq('id', id).select().single();
    if (error) throw error;
    setAnnouncements(prev => prev.map(a => a.id === id ? { ...a, ...data } : a));
    return data;
  }, []);

  const deleteAnnouncement = useCallback(async (id) => {
    const { error } = await supabase.from('announcements').delete().eq('id', id);
    if (error) throw error;
    setAnnouncements(prev => prev.filter(a => a.id !== id));
  }, []);

  // ── Ratings ──────────────────────────────────────────────────────────
  const updateRating = useCallback(async (seriesId, userId, value) => {
    await supabase
      .from('ratings')
      .upsert({ series_id: seriesId, user_id: userId, value },
               { onConflict: 'series_id,user_id' });

    // 1. Yerel (Local) ortalamayı hesapla
    const { data: allRatings } = await supabase
      .from('ratings').select('value').eq('series_id', seriesId);

    if (allRatings?.length) {
      const localAvg = allRatings.reduce((a, r) => a + r.value, 0) / allRatings.length;
      
      // 2. Mevcut series verisini çek (global_rating için)
      const { data: seriesData } = await supabase
        .from('series').select('global_rating').eq('id', seriesId).single();
        
      const globalRating = seriesData?.global_rating || 8.0; // Varsayılan değer

      // 3. Hibrit formülü uygula: (Global * %40) + (Local * %60)
      const finalRating = (globalRating * 0.4) + (localAvg * 0.6);

      // 4. Veritabanını güncelle
      await supabase.from('series').update({ 
        local_rating: parseFloat(localAvg.toFixed(1)),
        rating: parseFloat(finalRating.toFixed(1)) 
      }).eq('id', seriesId);
    }
  }, []);

  // ── Comments ─────────────────────────────────────────────────────────
  const addComment = useCallback(async (seriesId, { userId, username, avatar_url, text, chapterNum, isSpoiler }) => {
    const sId = parseInt(seriesId);
    const cNum = (chapterNum !== undefined && chapterNum !== null) ? parseFloat(chapterNum) : null;
    
    const { error } = await supabase.from('comments').insert([{
      series_id:   sId,
      user_id:     userId,
      username,
      avatar_url,
      text,
      chapter_num: cNum,
      is_spoiler:  isSpoiler || false
    }]);
    if (!error) trackActivity(userId, 'comment');
    return { error };
  }, []);

  const deleteComment = useCallback(async (id) => {
    await supabase.from('comments').delete().eq('id', id);
  }, []);

  // ── User Management (Admin) ──────────────────────────────────────────
  const updateProfile = useCallback(async (userId, updates) => {
    try {
      // 1. Optimistik Güncelleme: Arayüzü anında değiştir
      setRegisteredUsers(prev => prev.map(u => u.id === userId ? { ...u, ...updates } : u));

      // 2. Veritabanını Güncelle
      const { data, error, status } = await supabase.from('profiles').update(updates).eq('id', userId).select('id');
      


      if (error) {
        console.error('[AppCtx] Profil güncellenirken hata:', error.message);
        loadProfiles(); // Eski haline dön
        throw error;
      }

      if (!data || data.length === 0) {
        console.warn('[AppCtx] Uyarı: Hiçbir satır güncellenmedi! RLS politikalarını kontrol edin.');
        loadProfiles();
        throw new Error('Veritabanı bu değişikliğe izin vermedi (RLS Engeli olabilir).');
      }
    } catch (err) {
      console.error('[AppCtx] UpdateProfile Kritik Hata:', err);
      throw err;
    }
  }, [loadProfiles]);

  const deleteProfile = useCallback(async (userId) => {
    if (isLocalPreview) throw new Error('Yerel önizleme salt okunur. Profil silme canlı yönetim panelinde yapılır.');
    const { data, error } = await supabase.from('profiles').delete().eq('id', userId).select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('Profil silinemedi; yönetici yetkisini ve veritabanı politikasını kontrol edin.');
    setRegisteredUsers(previous => previous.filter(profile => profile.id !== userId));
  }, []);

  // ── Derived ──────────────────────────────────────────────────────────
  const sortedSeries = useMemo(() =>
    series.filter(s => !s.is_deleted).sort((a, b) => Number(Boolean(b.is_trending)) - Number(Boolean(a.is_trending)) || (b.reads_num || 0) - (a.reads_num || 0) || Number(a.id) - Number(b.id)),
  [series]);

  const value = {
    loading,
    catalogError,
    retryCatalog: async () => {
      try { await loadSeries(); setCatalogError(false); }
      catch (error) { console.warn('[AppCtx]', error.message); setCatalogError(true); }
    },
    supabase,
    maintenanceMode,
    toggleMaintenance,
    // Series
    series,
    sortedSeries,
    addSeries,
    updateSeries,
    deleteSeries,
    toggleTrend,
    toggleStatus,
    // Chapters
    chapters,
    getChapters,
    loadSeriesChapters,
    addChapter,
    updateChapter,
    deleteChapter,
    // Announcements
    announcements,
    addAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    // Ratings & Comments
    updateRating,
    addComment,
    deleteComment,
    // Users
    registeredUsers,
    registeredUsersLoading,
    registeredUsersError,
    loadProfiles,
    searchProfiles,
    chapterCounts,
    updateProfile,
    deleteProfile,
    // Plans
    plans,
    loadPlans
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
