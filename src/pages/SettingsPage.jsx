import '../styles/settings-center.css';
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  AlertCircle, AlertOctagon, AlertTriangle, Bell, Bookmark, BookOpen,
  CalendarClock, Camera, Check, CheckCircle2, ExternalLink, Eye, EyeOff,
  Gauge, KeyRound, Laptop, Link as LinkIcon, Loader2, LogOut, MessageCircle,
  MonitorSmartphone, Moon, Palette, PartyPopper, RefreshCw, Save,
  Settings as SettingsIcon, Shield, ShieldAlert, ShieldCheck, Sliders,
  Sparkles, Sun, Trash2, Unlink, User, Volume1, Volume2, VolumeX, X, Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { usePerformance } from '../context/PerformanceContext.jsx';
import { useSEO } from '../hooks/useSEO';
import { uploadAvatar } from '../lib/imageService';
import { supabase } from '../lib/supabaseClient';
import { fetchMALProfile } from '../lib/malService';
import {
  browserPushSupported,
  isQuietTime,
  playNotificationSound,
  requestBrowserPermission,
  resolveNotifSettings,
} from '../lib/notifications.js';

// Kırpma kütüphanesini yalnızca kullanıcı görsel seçtiğinde yükle
const LazyCropper = lazy(() => import('react-easy-crop'));

const AVATAR_PRESETS = [
  { id: 'small', label: 'Küçük', desc: '128×128', w: 128, h: 128 },
  { id: 'medium', label: 'Orta', desc: '256×256', w: 256, h: 256 },
  { id: 'large', label: 'Büyük', desc: '512×512', w: 512, h: 512 },
  { id: 'original', label: 'Orijinal', desc: 'Tam Boyut', w: null, h: null },
];

const BANNER_PRESETS = [
  { id: 'small', label: 'Hafif', desc: '750×250', w: 750, h: 250 },
  { id: 'medium', label: 'Dengeli', desc: '1200×400', w: 1200, h: 400 },
  { id: 'large', label: 'HD', desc: '1500×500', w: 1500, h: 500 },
  { id: 'original', label: 'Orijinal', desc: 'Tam Boyut', w: null, h: null },
];

const VALID_TABS = ['hesap', 'bildirimler', 'gorunum', 'gizlilik', 'guvenlik', 'mal', 'danger'];

async function getCroppedImg(imageSrc, pixelCrop, targetW = null, targetH = null) {
  const image = new Image();
  image.setAttribute('crossOrigin', 'anonymous');
  image.src = imageSrc;
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
  });

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const outW = targetW || Math.round(pixelCrop.width);
  const outH = targetH || Math.round((outW * pixelCrop.height) / Math.max(1, pixelCrop.width));
  canvas.width = outW;
  canvas.height = outH;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, pixelCrop.x, pixelCrop.y, pixelCrop.width, pixelCrop.height, 0, 0, outW, outH);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Görsel dönüştürülemedi.'));
        return;
      }
      blob.name = `cropped_${Date.now()}.webp`;
      resolve(blob);
    }, 'image/webp', 0.9);
  });
}

function getPasswordStrength(pw = '') {
  if (!pw) return { score: 0, label: '', color: 'bg-zinc-700' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 1, label: 'Zayıf', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Orta', color: 'bg-amber-400' };
  if (score === 3) return { score: 3, label: 'Güçlü', color: 'bg-emerald-400' };
  return { score: 4, label: 'Çok Güçlü', color: 'bg-violet-400' };
}

const MENU_ITEMS = [
  { id: 'hesap', label: 'Profil Kimliği', icon: User, tone: 'text-violet-300' },
  { id: 'bildirimler', label: 'Bildirimler', icon: Bell, tone: 'text-sky-300' },
  { id: 'gorunum', label: 'Görünüm & Hız', icon: Palette, tone: 'text-pink-300' },
  { id: 'gizlilik', label: 'Gizlilik', icon: Eye, tone: 'text-emerald-300' },
  { id: 'guvenlik', label: 'Güvenlik', icon: Shield, tone: 'text-indigo-300' },
  { id: 'mal', label: 'MyAnimeList', icon: LinkIcon, tone: 'text-blue-300' },
];

export default function SettingsPage() {
  const { user, updateProfile, updatePassword, clearAllNotifications, logout } = useAuth();
  const { isLowPerformanceMode, setIsLowPerformanceMode } = usePerformance();

  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window === 'undefined') return 'hesap';
    const requested = new URLSearchParams(window.location.search).get('tab');
    return VALID_TABS.includes(requested) ? requested : 'hesap';
  });

  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState(null); // { type: 'success' | 'error' | 'info', title, desc? }
  const toastTimerRef = useRef(null);

  const notify = useCallback((title, type = 'success', desc = '') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ title, type, desc });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
  }, []);

  useSEO({
    title: 'Ayarlar | MahoraPeak',
    description: 'MahoraPeak hesap, bildirim, görünüm, performans ve gizlilik tercihlerini yönet.',
    url: 'https://mahorapeak.com.tr/settings',
  });

  // Form & Tercih State'leri
  const [usernameInput, setUsernameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [bioText, setBioText] = useState('');
  const [notifSettings, setNotifSettings] = useState(() => resolveNotifSettings(user?.notification_settings));
  const [privacySettings, setPrivacySettings] = useState({ publicProfile: true, showActivity: true });
  const [appearanceSettings, setAppearanceSettings] = useState({ theme: 'dark', animations: true });
  const [browserPermission, setBrowserPermission] = useState(() =>
    browserPushSupported() ? Notification.permission : 'unsupported'
  );

  // Şifre
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [showPw, setShowPw] = useState({ current: false, next: false, confirm: false });
  const [pwFeedback, setPwFeedback] = useState(null);

  // MyAnimeList
  const [malUsername, setMalUsername] = useState('');
  const [malChecking, setMalChecking] = useState(false);
  const [malPreview, setMalPreview] = useState(null);
  const [malError, setMalError] = useState('');

  // Tehlikeli Bölge Modalı
  const [dangerModal, setDangerModal] = useState({ isOpen: false, action: null, confirmText: '', error: '' });

  // Kırpma Modalı
  const [cropModal, setCropModal] = useState({
    isOpen: false,
    imageSrc: null,
    type: 'avatar',
    crop: { x: 0, y: 0 },
    zoom: 1,
    croppedAreaPixels: null,
    outputSize: 'medium',
  });

  // Tarayıcı izin durumunu senkronize et
  useEffect(() => {
    const syncPerm = () => setBrowserPermission(browserPushSupported() ? Notification.permission : 'unsupported');
    syncPerm();
    document.addEventListener('visibilitychange', syncPerm);
    return () => document.removeEventListener('visibilitychange', syncPerm);
  }, []);

  // Kullanıcı state'ini senkronize et
  useEffect(() => {
    if (!user) return;
    setUsernameInput(user.username || '');
    setEmailInput(user.email || '');
    setBioText(user.bio || '');
    setNotifSettings(resolveNotifSettings(user.notification_settings));
    setPrivacySettings({
      publicProfile: user.privacy_settings?.publicProfile !== false,
      showActivity: user.privacy_settings?.showActivity !== false,
    });
    setAppearanceSettings({
      ...(user.appearance_settings || {}),
      theme: user.appearance_settings?.theme || 'dark',
      animations: user.appearance_settings?.animations !== false,
    });
    setMalUsername(user.mal_username || '');
  }, [user?.id, user?.username, user?.email, user?.bio, user?.mal_username]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', nextTab);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore URL update issues
    }
  };

  const persistProfile = useCallback(async (fields, successTitle = 'Ayarlar kaydedildi', successDesc = '') => {
    setIsSaving(true);
    try {
      await updateProfile(fields);
      notify(successTitle, 'success', successDesc);
      return true;
    } catch (err) {
      const msg = err?.code === '23505'
        ? 'Bu kullanıcı adı başka bir üye tarafından kullanılıyor.'
        : (err?.message || 'Değişiklik kaydedilemedi.');
      notify('Kayıt başarısız', 'error', msg);
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [updateProfile, notify]);

  // ── 1. PROFIL KİMLİĞİ KAYITLARI ──
  const handleSaveIdentity = async (e) => {
    e?.preventDefault();
    const cleanUsername = usernameInput.trim();
    const cleanBio = bioText.trim();

    if (cleanUsername.length < 3 || cleanUsername.length > 24) {
      notify('Geçersiz kullanıcı adı', 'error', 'Kullanıcı adı 3 ile 24 karakter arasında olmalıdır.');
      return;
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(cleanUsername)) {
      notify('Geçersiz karakter', 'error', 'Kullanıcı adında yalnızca harf, rakam, nokta, tire ve alt çizgi kullanılabilir.');
      return;
    }

    const updates = {};
    if (cleanUsername !== (user?.username || '')) updates.username = cleanUsername;
    if (cleanBio !== (user?.bio || '')) updates.bio = cleanBio;

    if (Object.keys(updates).length === 0) {
      notify('Değişiklik yok', 'info', 'Profil bilgilerin zaten güncel.');
      return;
    }

    await persistProfile(updates, 'Profil kimliği güncellendi');
  };

  const handleUpdateEmail = async () => {
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      notify('Geçersiz e-posta', 'error', 'Lütfen geçerli bir e-posta adresi gir.');
      return;
    }
    if (cleanEmail === (user?.email || '').toLowerCase()) {
      notify('Değişiklik yok', 'info', 'E-posta adresin zaten aynı.');
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: cleanEmail });
      if (error) throw error;
      notify(
        'Doğrulama bağlantısı gönderildi',
        'success',
        `${cleanEmail} adresindeki onay bağlantısına tıklayınca e-postan güncellenir.`
      );
    } catch (err) {
      notify('E-posta güncellenemedi', 'error', err?.message || 'Lütfen daha sonra tekrar dene.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveBanner = async () => {
    const nextAppearance = {
      ...(user?.appearance_settings || appearanceSettings || {}),
      custom_banner_url: null,
    };
    setAppearanceSettings(nextAppearance);
    await persistProfile({ appearance_settings: nextAppearance }, 'Kapak görseli kaldırıldı');
  };

  const uploadOriginalGif = async (file, type) => {
    setIsSaving(true);
    try {
      const url = await uploadAvatar(file, type === 'avatar' ? 'avatar' : 'banner');
      if (!url) throw new Error('Görsel yüklenemedi.');
      if (type === 'avatar') {
        await persistProfile({ avatar_url: url }, 'Hareketli avatar güncellendi');
      } else {
        const nextAppearance = {
          ...(user?.appearance_settings || appearanceSettings || {}),
          custom_banner_url: url,
        };
        setAppearanceSettings(nextAppearance);
        await persistProfile({ appearance_settings: nextAppearance }, 'Hareketli kapak güncellendi');
      }
    } catch (err) {
      notify('GIF yüklenemedi', 'error', err?.message || 'Dosya boyutunu kontrol edip tekrar dene.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileSelect = (e, type) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 12 * 1024 * 1024) {
      notify('Dosya çok büyük', 'error', 'En fazla 12 MB boyutunda görsel yükleyebilirsin.');
      return;
    }

    if (file.type === 'image/gif' || /\.gif$/i.test(file.name || '')) {
      void uploadOriginalGif(file, type);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setCropModal({
        isOpen: true,
        imageSrc: reader.result,
        type,
        crop: { x: 0, y: 0 },
        zoom: 1,
        croppedAreaPixels: null,
        outputSize: 'medium',
      });
    };
    reader.readAsDataURL(file);
  };

  const handleCropComplete = async () => {
    if (!cropModal.imageSrc || !cropModal.croppedAreaPixels) return;
    setIsSaving(true);
    try {
      const isAvatar = cropModal.type === 'avatar';
      const presets = isAvatar ? AVATAR_PRESETS : BANNER_PRESETS;
      const preset = presets.find(p => p.id === cropModal.outputSize) || presets[1];
      const croppedBlob = await getCroppedImg(cropModal.imageSrc, cropModal.croppedAreaPixels, preset.w, preset.h);
      const url = await uploadAvatar(croppedBlob, isAvatar ? 'avatar' : 'banner');
      if (!url) throw new Error('Görsel yüklenemedi.');

      if (isAvatar) {
        await persistProfile({ avatar_url: url }, 'Profil fotoğrafı güncellendi');
      } else {
        const nextAppearance = {
          ...(user?.appearance_settings || appearanceSettings || {}),
          custom_banner_url: url,
        };
        setAppearanceSettings(nextAppearance);
        await persistProfile({ appearance_settings: nextAppearance }, 'Kapak fotoğrafı güncellendi');
      }

      setCropModal(prev => ({ ...prev, isOpen: false, imageSrc: null }));
    } catch (err) {
      notify('Görsel kaydedilemedi', 'error', err?.message || 'Farklı bir görsel ile tekrar dene.');
    } finally {
      setIsSaving(false);
    }
  };

  // ── 2. BİLDİRİM TOGGLE (ANINDA KAYIT + ROLLBACK) ──
  const toggleNotif = async (key, nextVal, label = 'Bildirim tercihi kaydedildi') => {
    const previous = notifSettings;
    const updated = { ...notifSettings, [key]: nextVal };
    setNotifSettings(updated);
    const ok = await persistProfile({ notification_settings: updated }, label);
    if (!ok) setNotifSettings(previous);
  };

  const saveQuietHours = async (nextQuiet, label = 'Sessiz saatler güncellendi') => {
    const previous = notifSettings;
    const updated = { ...notifSettings, quietHours: nextQuiet };
    setNotifSettings(updated);
    const ok = await persistProfile({ notification_settings: updated }, label);
    if (!ok) setNotifSettings(previous);
  };

  // ── 3. GÖRÜNÜM & PERFORMANS (CANLI + ANINDA KAYIT) ──
  const updateAppearance = async (patch, label) => {
    const previous = appearanceSettings;
    const merged = {
      ...(user?.appearance_settings || {}),
      ...appearanceSettings,
      ...patch,
    };
    setAppearanceSettings(merged);
    if ('theme' in patch) {
      document.body.classList.toggle('amoled-mode', merged.theme === 'amoled');
    }
    if ('animations' in patch) {
      document.body.classList.toggle('no-animations', !merged.animations || isLowPerformanceMode);
    }
    const ok = await persistProfile({ appearance_settings: merged }, label);
    if (!ok) setAppearanceSettings(previous);
  };

  // ── 4. GİZLİLİK (ANINDA KAYIT) ──
  const togglePrivacy = async (key, label) => {
    const previous = privacySettings;
    const updated = { ...privacySettings, [key]: !privacySettings[key] };
    setPrivacySettings(updated);
    const ok = await persistProfile({ privacy_settings: updated }, label);
    if (!ok) setPrivacySettings(previous);
  };

  // ── 5. ŞİFRE GÜNCELLEME ──
  const pwStrength = useMemo(() => getPasswordStrength(passwords.next), [passwords.next]);

  const handleChangePassword = async (e) => {
    e?.preventDefault();
    setPwFeedback(null);

    if (passwords.next.length < 6) {
      setPwFeedback({ type: 'error', text: 'Yeni şifre en az 6 karakter olmalıdır.' });
      return;
    }
    if (passwords.next !== passwords.confirm) {
      setPwFeedback({ type: 'error', text: 'Yeni şifre ve tekrar alanı birbiriyle eşleşmiyor.' });
      return;
    }
    if (passwords.current && passwords.current === passwords.next) {
      setPwFeedback({ type: 'error', text: 'Yeni şifre mevcut şifrenden farklı olmalıdır.' });
      return;
    }

    setIsSaving(true);
    try {
      // Mevcut şifre girildiyse önce gerçek doğrulama yap
      if (passwords.current && user?.email) {
        const { error: verifyErr } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: passwords.current,
        });
        if (verifyErr) {
          setPwFeedback({ type: 'error', text: 'Mevcut şifren hatalı. Kontrol edip tekrar dene.' });
          setIsSaving(false);
          return;
        }
      }

      const res = await updatePassword(passwords.next);
      if (res?.error) throw res.error;
      setPasswords({ current: '', next: '', confirm: '' });
      setPwFeedback({ type: 'success', text: 'Şifren başarıyla güncellendi.' });
      notify('Şifre güncellendi', 'success');
    } catch (err) {
      const msg = err?.message || 'Şifre değiştirilemedi.';
      setPwFeedback({ type: 'error', text: msg });
      notify('Şifre değiştirilemedi', 'error', msg);
    } finally {
      setIsSaving(false);
    }
  };

  // ── 6. MYANIMELIST DOĞRULA & BAĞLA ──
  const handleVerifyAndSaveMAL = async (e) => {
    e?.preventDefault();
    const clean = malUsername.trim();
    setMalError('');
    if (!clean) {
      setMalError('Lütfen bir MyAnimeList kullanıcı adı gir.');
      return;
    }

    setMalChecking(true);
    try {
      const profile = await fetchMALProfile(clean);
      if (!profile) {
        setMalPreview(null);
        setMalError('Bu kullanıcı adı MyAnimeList üzerinde bulunamadı. Yazımı kontrol et.');
        return;
      }
      setMalPreview(profile);
      await persistProfile({ mal_username: profile.username || clean }, 'MyAnimeList hesabı bağlandı');
    } catch {
      setMalError('MyAnimeList sunucusuna ulaşılamadı. Birazdan tekrar dene.');
    } finally {
      setMalChecking(false);
    }
  };

  const handleUnlinkMAL = async () => {
    setMalUsername('');
    setMalPreview(null);
    setMalError('');
    await persistProfile({ mal_username: null }, 'MyAnimeList bağlantısı kaldırıldı');
  };

  // ── 7. TEHLİKELİ BÖLGE İŞLEMLERİ ──
  const handleDangerAction = async () => {
    const { action, confirmText } = dangerModal;
    setDangerModal(prev => ({ ...prev, error: '' }));

    if (action === 'delete_account' && confirmText.trim() !== 'HESABIMI SİL') {
      setDangerModal(prev => ({ ...prev, error: 'Onaylamak için tam olarak "HESABIMI SİL" yazmalısın.' }));
      return;
    }

    setIsSaving(true);
    try {
      if (action === 'clear_history') {
        localStorage.removeItem('reading_history');
        localStorage.removeItem('mahorapeak_reading_history');
        if (user?.id) {
          const { error: histErr } = await supabase.from('reading_history').delete().eq('user_id', user.id);
          if (histErr) throw histErr;
          // Eski tablo varsa sessizce temizle
          void supabase.from('reading_progress').delete().eq('user_id', user.id).then(() => {}, () => {});
        }
        notify('Okuma geçmişi sıfırlandı', 'success');
      } else if (action === 'clear_notifications') {
        if (clearAllNotifications) await clearAllNotifications();
        notify('Tüm bildirimler temizlendi', 'success');
      } else if (action === 'clear_cache') {
        // Supabase oturum anahtarlarını koruyarak uygulama önbelleğini temizle
        try {
          Object.keys(localStorage).forEach((k) => {
            if (!k.startsWith('sb-')) localStorage.removeItem(k);
          });
          sessionStorage.clear();
        } catch {
          // ignore
        }
        notify('Önbellek temizlendi', 'success', 'Sayfa yenileniyor…');
        window.setTimeout(() => window.location.reload(), 900);
      } else if (action === 'delete_account') {
        if (user?.id) {
          const { error: delErr } = await supabase
            .from('profiles')
            .update({ is_deleted: true, username: `deleted_${Date.now()}` })
            .eq('id', user.id);
          if (delErr) throw delErr;
        }
        setDangerModal({ isOpen: false, action: null, confirmText: '', error: '' });
        await logout();
        return;
      }

      setDangerModal({ isOpen: false, action: null, confirmText: '', error: '' });
    } catch (err) {
      setDangerModal(prev => ({ ...prev, error: err?.message || 'İşlem tamamlanamadı.' }));
    } finally {
      setIsSaving(false);
    }
  };

  const bannerUrl = user?.appearance_settings?.custom_banner_url || user?.banner_url || null;
  const identityDirty =
    usernameInput.trim() !== (user?.username || '') ||
    bioText.trim() !== (user?.bio || '');
  const emailDirty = emailInput.trim().toLowerCase() !== (user?.email || '').toLowerCase();
  const quietNow = isQuietTime(notifSettings);

  return (
    <main className="ms-page">
      <div className="ms-shell">
        {/* ══ HEADER ══ */}
        <header className="ms-header">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="ms-header-mark" aria-hidden="true">
              <SettingsIcon size={22} />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">Ayarlar</h1>
              <p className="text-xs sm:text-sm text-slate-400 truncate">
                Hesap, bildirim, görünüm ve gizlilik tercihlerini tek yerden yönet.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="ms-status-pill" role="status">
              {isSaving ? (
                <>
                  <Loader2 size={13} className="animate-spin text-violet-300" />
                  Kaydediliyor…
                </>
              ) : (
                <>
                  <ShieldCheck size={14} className="text-emerald-400" />
                  Otomatik Senkron
                </>
              )}
            </div>
            {user?.username && (
              <Link to={`/profil/${user.username}`} className="ms-btn-ghost">
                <span>Profilime Git</span>
                <ExternalLink size={13} />
              </Link>
            )}
          </div>
        </header>

        {/* ══ 2-COL LAYOUT ══ */}
        <div className="ms-layout">
          {/* SIDEBAR */}
          <aside className="ms-sidebar">
            <div className="ms-user-mini">
              <img
                src={user?.avatar_url || '/mahorapeak-noel-emblem-96.webp'}
                alt=""
                className="h-11 w-11 rounded-xl object-cover border border-white/15 bg-black shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-extrabold text-white">{user?.username || 'Kullanıcı'}</div>
                <div className="truncate text-[11px] text-slate-400">{user?.email || 'Üye'}</div>
              </div>
            </div>

            <nav aria-label="Ayar kategorileri" className="ms-nav">
              {MENU_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabChange(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`ms-nav-btn ${isActive ? 'is-active' : ''}`}
                  >
                    <span className={`ms-nav-icon ${isActive ? item.tone : 'text-slate-400'}`}>
                      <Icon size={16} />
                    </span>
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <div className="hidden lg:block my-1.5 border-t border-white/[0.07]" />

              <button
                type="button"
                onClick={() => handleTabChange('danger')}
                aria-current={activeTab === 'danger' ? 'page' : undefined}
                className={`ms-nav-btn is-danger ${activeTab === 'danger' ? 'is-active' : ''}`}
              >
                <span className="ms-nav-icon text-rose-400">
                  <ShieldAlert size={16} />
                </span>
                <span>Tehlikeli Bölge</span>
              </button>
            </nav>
          </aside>

          {/* ACTIVE PANEL */}
          <section key={activeTab} className="ms-panel">
            {/* ── 1. PROFİL KİMLİĞİ ── */}
            {activeTab === 'hesap' && (
              <div className="space-y-7">
                <div className="ms-section-head">
                  <h2>Profil Kimliği</h2>
                  <p>Avatar, kapak görseli, kullanıcı adı ve biyografi bilgilerini düzenle.</p>
                </div>

                {/* Banner & Avatar Preview Card */}
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#090910]">
                  <div className="relative h-36 sm:h-48 w-full bg-gradient-to-r from-[#1c1535] via-[#10101e] to-[#122238]">
                    {bannerUrl ? (
                      <img src={bannerUrl} alt="Profil kapağı" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-bold uppercase tracking-widest text-slate-500">
                        Özel Kapak Görseli Yok
                      </div>
                    )}

                    <div className="absolute right-3 top-3 flex items-center gap-2">
                      {bannerUrl && (
                        <button
                          type="button"
                          onClick={handleRemoveBanner}
                          disabled={isSaving}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/70 px-3 py-2 text-[11px] font-bold text-rose-200 hover:bg-rose-950/80 transition"
                        >
                          <Trash2 size={13} /> Kaldır
                        </button>
                      )}
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-black/75 px-3.5 py-2 text-[11px] font-bold text-white hover:bg-black transition">
                        <Camera size={13} />
                        <span>Kapak Yükle</span>
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleFileSelect(e, 'banner')} />
                      </label>
                    </div>
                  </div>

                  <div className="relative z-10 -mt-12 flex flex-col gap-4 px-5 pb-5 sm:-mt-14 sm:flex-row sm:items-end">
                    <div className="group relative h-24 w-24 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-2xl border-4 border-[#090910] bg-black shadow-xl">
                      <img
                        src={user?.avatar_url || '/mahorapeak-noel-emblem-96.webp'}
                        alt="Avatar"
                        className="h-full w-full object-cover"
                      />
                      <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center bg-black/65 text-white opacity-0 transition group-hover:opacity-100">
                        <Camera size={18} />
                        <span className="mt-1 text-[10px] font-bold">Değiştir</span>
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleFileSelect(e, 'avatar')} />
                      </label>
                    </div>

                    <div className="min-w-0 flex-1 pb-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-lg sm:text-xl font-black text-white">{user?.username}</h3>
                        <span className="rounded-full border border-violet-400/30 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-violet-200">
                          {user?.role || 'Üye'}
                        </span>
                        {user?.active_plan_id && (
                          <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                            {user.active_plan_id}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        GIF dosyaları hareketli olarak korunur; JPG/PNG/WebP görselleri kırparak yükleyebilirsin.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Kullanıcı Adı & Biyografi Formu */}
                <form onSubmit={handleSaveIdentity} className="ms-card space-y-5">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="ms-username" className="ms-label">Kullanıcı Adı</label>
                      <input
                        id="ms-username"
                        type="text"
                        value={usernameInput}
                        onChange={(e) => setUsernameInput(e.target.value)}
                        maxLength={24}
                        placeholder="kullanici_adi"
                        className="ms-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="ms-email" className="ms-label">E-posta Adresi</label>
                      <div className="flex gap-2">
                        <input
                          id="ms-email"
                          type="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="ornek@eposta.com"
                          className="ms-input flex-1"
                        />
                        {emailDirty && (
                          <button
                            type="button"
                            onClick={handleUpdateEmail}
                            disabled={isSaving}
                            className="ms-btn-ghost shrink-0 text-violet-200 border-violet-400/35"
                          >
                            Doğrula
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="ms-bio" className="ms-label mb-0">Biyografi</label>
                      <span className="text-[11px] font-mono text-slate-500">{bioText.length}/280</span>
                    </div>
                    <textarea
                      id="ms-bio"
                      rows={3}
                      maxLength={280}
                      value={bioText}
                      onChange={(e) => setBioText(e.target.value)}
                      placeholder="Profilinde görünecek kısa bir tanıtım yaz…"
                      className="ms-input resize-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
                    <span className="text-xs text-slate-400">
                      Kayıt tarihi: <strong className="text-slate-200">{user?.created_at ? new Date(user.created_at).toLocaleDateString('tr-TR') : '—'}</strong>
                    </span>
                    <button type="submit" disabled={isSaving || !identityDirty} className="ms-btn-primary">
                      {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                      Değişiklikleri Kaydet
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* ── 2. BİLDİRİM MERKEZİ ── */}
            {activeTab === 'bildirimler' && (
              <div className="space-y-7">
                <div className="ms-section-head">
                  <h2>Bildirim Merkezi</h2>
                  <p>Her anahtar anında kaydedilir; hangi olaylarda uyarı alacağını tam kontrol et.</p>
                </div>

                {/* Okuma & Seri */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <BookOpen size={14} className="text-emerald-400" /> Okuma &amp; Seri Alarmları
                  </h3>
                  <SettingToggle
                    icon={BookOpen}
                    title="Yeni Bölüm Bildirimleri"
                    desc="Serilere yeni bölüm eklendiğinde anında haberdar ol."
                    enabled={notifSettings.newChapter}
                    disabled={isSaving}
                    onToggle={() => toggleNotif('newChapter', !notifSettings.newChapter)}
                  />
                  <SettingToggle
                    icon={Bookmark}
                    title="Yalnızca Takip Ettiğim Seriler"
                    desc="Açıkken yeni bölüm duyuruları yalnızca takip listendeki serilerden gelir."
                    enabled={notifSettings.onlyTracked}
                    disabled={isSaving}
                    onToggle={() => toggleNotif('onlyTracked', !notifSettings.onlyTracked)}
                  />
                  <SettingToggle
                    icon={Sparkles}
                    title="Yeni Seri Eklemeleri"
                    desc="Kütüphaneye yeni bir manga veya manhwa eklendiğinde haber ver."
                    enabled={notifSettings.newSeries}
                    disabled={isSaving}
                    onToggle={() => toggleNotif('newSeries', !notifSettings.newSeries)}
                  />
                  <SettingToggle
                    icon={CalendarClock}
                    title="Yayın Takvimi Hatırlatıcıları"
                    desc="Takip ettiğin serilerin yayın günü geldiğinde hatırlatma al."
                    enabled={notifSettings.scheduleReminders}
                    disabled={isSaving}
                    onToggle={() => toggleNotif('scheduleReminders', !notifSettings.scheduleReminders)}
                  />
                </div>

                {/* Sosyal & Sistem */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <MessageCircle size={14} className="text-pink-400" /> Topluluk &amp; Platform
                  </h3>
                  <SettingToggle
                    icon={MessageCircle}
                    title="Yanıtlar, Beğeniler ve Etiketler"
                    desc="Yorumuna yanıt geldiğinde veya senden bahsedildiğinde bildirim al."
                    enabled={notifSettings.replies}
                    disabled={isSaving}
                    onToggle={() => toggleNotif('replies', !notifSettings.replies)}
                  />
                  <SettingToggle
                    icon={PartyPopper}
                    title="Etkinlikler &amp; XP Kampanyaları"
                    desc="Özel etkinlikler, çift XP dönemleri ve topluluk duyuruları."
                    enabled={notifSettings.events}
                    disabled={isSaving}
                    onToggle={() => toggleNotif('events', !notifSettings.events)}
                  />
                  <SettingToggle
                    icon={Zap}
                    title="Sistem &amp; Güncelleme Duyuruları"
                    desc="Planlı bakım ve yeni platform özellikleri hakkında bilgi al."
                    enabled={notifSettings.system}
                    disabled={isSaving}
                    onToggle={() => toggleNotif('system', !notifSettings.system)}
                  />
                </div>

                {/* İletim Kanalları */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <Sliders size={14} className="text-violet-400" /> İletim Kanalları
                  </h3>

                  <SettingToggle
                    icon={MonitorSmartphone}
                    title="Ekran İçi Anlık Bildirimler"
                    desc="Sitede gezinirken yeni gelen bildirimleri köşede göster."
                    enabled={notifSettings.toast}
                    disabled={isSaving}
                    onToggle={() => toggleNotif('toast', !notifSettings.toast)}
                  />

                  <div className="ms-row flex-wrap">
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${notifSettings.sound ? 'border-violet-400/40 bg-violet-500/15 text-violet-300' : 'border-white/10 bg-white/[0.03] text-slate-400'}`}>
                        {notifSettings.sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white">Bildirim Sesi</div>
                        <div className="text-xs text-slate-400">Yeni bildirim düştüğünde hafif bir uyarı sesi çalar.</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => playNotificationSound('high')}
                        className="ms-btn-ghost text-[11px] px-3"
                      >
                        <Volume1 size={13} /> Test Et
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-label="Bildirim Sesi"
                        aria-checked={Boolean(notifSettings.sound)}
                        disabled={isSaving}
                        onClick={() => toggleNotif('sound', !notifSettings.sound, 'Ses ayarı güncellendi')}
                        className="ms-switch"
                      >
                        <span className="ms-switch-thumb" />
                      </button>
                    </div>
                  </div>

                  <div className="ms-row flex-wrap">
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-sky-400/25 bg-sky-500/10 text-sky-300">
                        <Laptop size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white">Masaüstü / Tarayıcı Bildirimleri</div>
                        <div className="text-xs text-slate-400">Başka sekmedeyken yeni bildirimleri sistem uyarısı olarak gösterir.</div>
                      </div>
                    </div>
                    <div>
                      {browserPermission === 'default' && browserPushSupported() ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const perm = await requestBrowserPermission();
                            setBrowserPermission(perm);
                            if (perm === 'granted') {
                              await toggleNotif('browserPush', true, 'Tarayıcı bildirimleri açıldı');
                            }
                          }}
                          className="ms-btn-primary"
                        >
                          İzin Ver
                        </button>
                      ) : browserPermission === 'granted' ? (
                        <button
                          type="button"
                          role="switch"
                          aria-label="Tarayıcı Bildirimleri"
                          aria-checked={Boolean(notifSettings.browserPush)}
                          disabled={isSaving}
                          onClick={() => toggleNotif('browserPush', !notifSettings.browserPush)}
                          className="ms-switch"
                        >
                          <span className="ms-switch-thumb" />
                        </button>
                      ) : browserPermission === 'denied' ? (
                        <span className="inline-block rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-[11px] font-bold text-amber-200">
                          Tarayıcıdan engelli
                        </span>
                      ) : (
                        <span className="inline-block rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-semibold text-slate-400">
                          Desteklenmiyor
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Sessiz Saatler */}
                <div className="ms-card space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
                        <Moon size={18} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">Sessiz Saatler</span>
                          {quietNow && (
                            <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-200">
                              Şu an aktif
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">Seçtiğin saat aralığında sesler ve ekran içi uyarılar susturulur.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-label="Sessiz Saatler"
                      aria-checked={Boolean(notifSettings.quietHours?.enabled)}
                      disabled={isSaving}
                      onClick={() => saveQuietHours({ ...notifSettings.quietHours, enabled: !notifSettings.quietHours?.enabled })}
                      className="ms-switch"
                    >
                      <span className="ms-switch-thumb" />
                    </button>
                  </div>

                  {notifSettings.quietHours?.enabled && (
                    <div className="grid gap-3 border-t border-white/[0.07] pt-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="ms-quiet-start" className="ms-label">Başlangıç</label>
                        <input
                          id="ms-quiet-start"
                          type="time"
                          value={notifSettings.quietHours?.start || '23:00'}
                          onChange={(e) => saveQuietHours({ ...notifSettings.quietHours, start: e.target.value })}
                          className="ms-input"
                        />
                      </div>
                      <div>
                        <label htmlFor="ms-quiet-end" className="ms-label">Bitiş</label>
                        <input
                          id="ms-quiet-end"
                          type="time"
                          value={notifSettings.quietHours?.end || '08:00'}
                          onChange={(e) => saveQuietHours({ ...notifSettings.quietHours, end: e.target.value })}
                          className="ms-input"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── 3. GÖRÜNÜM & PERFORMANS ── */}
            {activeTab === 'gorunum' && (
              <div className="space-y-7">
                <div className="ms-section-head">
                  <h2>Görünüm &amp; Performans Motoru</h2>
                  <p>Tema, animasyon ve cihaz performans ayarlarını anında uygula.</p>
                </div>

                <div>
                  <span className="ms-label">Arayüz Teması</span>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => updateAppearance({ theme: 'dark' }, 'Cyber Gece teması seçildi')}
                      className={`ms-theme-card ${appearanceSettings.theme !== 'amoled' ? 'is-active' : ''}`}
                    >
                      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
                        <Moon size={19} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold text-white">Cyber Gece</div>
                        <div className="text-xs text-slate-400">Klasik koyu obsidyen &amp; mor atmosfer</div>
                      </div>
                      {appearanceSettings.theme !== 'amoled' && <CheckCircle2 size={18} className="text-violet-300 shrink-0" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => updateAppearance({ theme: 'amoled' }, 'AMOLED Saf Siyah aktif edildi')}
                      className={`ms-theme-card ${appearanceSettings.theme === 'amoled' ? 'is-active' : ''}`}
                    >
                      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/20 bg-black text-white">
                        <Sun size={19} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold text-white">AMOLED Saf Siyah</div>
                        <div className="text-xs text-slate-400">OLED ekranlar için tam #000000 pil tasarrufu</div>
                      </div>
                      {appearanceSettings.theme === 'amoled' && <CheckCircle2 size={18} className="text-violet-300 shrink-0" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <SettingToggle
                    icon={Zap}
                    title="Akıcı Arayüz Animasyonları"
                    desc="Kapalıyken sayfa geçişleri ve etkileşim efektleri sadeleştirilir."
                    enabled={appearanceSettings.animations !== false}
                    disabled={isSaving}
                    onToggle={() =>
                      updateAppearance(
                        { animations: !(appearanceSettings.animations !== false) },
                        appearanceSettings.animations !== false ? 'Animasyonlar azaltıldı' : 'Animasyonlar açıldı'
                      )
                    }
                  />

                  <SettingToggle
                    icon={Gauge}
                    title="Hafif Performans Modu (Bu Cihaz)"
                    desc="Hareketli video plaka ve ağır efektleri bu cihazda durdurarak mobil/PC hızını maksimize eder."
                    enabled={isLowPerformanceMode}
                    onToggle={() => {
                      const next = !isLowPerformanceMode;
                      setIsLowPerformanceMode(next);
                      notify(next ? 'Hafif Performans Modu açıldı' : 'Standart görsel kaliteye dönüldü', 'success');
                    }}
                  />
                </div>
              </div>
            )}

            {/* ── 4. GİZLİLİK (GÖLGE MODU) ── */}
            {activeTab === 'gizlilik' && (
              <div className="space-y-7">
                <div className="ms-section-head">
                  <h2>Gizlilik &amp; Gölge Modu</h2>
                  <p>Profilinin ve okuma geçmişinin diğer üyelere nasıl görüneceğini belirle.</p>
                </div>

                <div className="space-y-3">
                  <SettingToggle
                    icon={Eye}
                    title="Herkese Açık Profil"
                    desc="Kapattığında profil sayfan diğer kullanıcılara gizlenir (Gölge Modu)."
                    enabled={privacySettings.publicProfile}
                    disabled={isSaving}
                    onToggle={() => togglePrivacy('publicProfile', privacySettings.publicProfile ? 'Profil gizli moda alındı' : 'Profil herkese açıldı')}
                  />
                  <SettingToggle
                    icon={BookOpen}
                    title="Okuma Aktivitesini Göster"
                    desc="Kapattığında son okuduğun seriler profil ziyaretçilerinden gizlenir."
                    enabled={privacySettings.showActivity}
                    disabled={isSaving}
                    onToggle={() => togglePrivacy('showActivity', privacySettings.showActivity ? 'Okuma aktivitesi gizlendi' : 'Okuma aktivitesi görünür yapıldı')}
                  />
                </div>
              </div>
            )}

            {/* ── 5. GÜVENLİK & ŞİFRE ── */}
            {activeTab === 'guvenlik' && (
              <div className="space-y-7">
                <div className="ms-section-head">
                  <h2>Güvenlik &amp; Erişim</h2>
                  <p>Hesap şifreni güncelle veya mevcut oturumunu güvenle kapat.</p>
                </div>

                <form onSubmit={handleChangePassword} className="ms-card space-y-5">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 place-items-center rounded-xl border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
                      <KeyRound size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-white">Şifre Değiştir</h3>
                      <p className="text-xs text-slate-400">En az 6 karakterli güçlü bir şifre belirle.</p>
                    </div>
                  </div>

                  {pwFeedback && (
                    <div
                      role="alert"
                      className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                        pwFeedback.type === 'error'
                          ? 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                          : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                      }`}
                    >
                      {pwFeedback.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
                      <span>{pwFeedback.text}</span>
                    </div>
                  )}

                  <div>
                    <label htmlFor="ms-pw-cur" className="ms-label">Mevcut Şifre (Doğrulama için)</label>
                    <div className="relative">
                      <input
                        id="ms-pw-cur"
                        type={showPw.current ? 'text' : 'password'}
                        value={passwords.current}
                        onChange={(e) => setPasswords(p => ({ ...p, current: e.target.value }))}
                        placeholder="Mevcut şifren"
                        className="ms-input pr-11"
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        aria-label="Şifreyi göster"
                        onClick={() => setShowPw(s => ({ ...s, current: !s.current }))}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        {showPw.current ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="ms-pw-next" className="ms-label">Yeni Şifre</label>
                      <div className="relative">
                        <input
                          id="ms-pw-next"
                          type={showPw.next ? 'text' : 'password'}
                          value={passwords.next}
                          onChange={(e) => setPasswords(p => ({ ...p, next: e.target.value }))}
                          placeholder="Yeni şifre"
                          className="ms-input pr-11"
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          aria-label="Yeni şifreyi göster"
                          onClick={() => setShowPw(s => ({ ...s, next: !s.next }))}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                        >
                          {showPw.next ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="ms-pw-confirm" className="ms-label">Yeni Şifre (Tekrar)</label>
                      <div className="relative">
                        <input
                          id="ms-pw-confirm"
                          type={showPw.confirm ? 'text' : 'password'}
                          value={passwords.confirm}
                          onChange={(e) => setPasswords(p => ({ ...p, confirm: e.target.value }))}
                          placeholder="Yeni şifreyi doğrula"
                          className="ms-input pr-11"
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          aria-label="Tekrar şifresini göster"
                          onClick={() => setShowPw(s => ({ ...s, confirm: !s.confirm }))}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                        >
                          {showPw.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {passwords.next && (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] font-bold">
                        <span className="text-slate-400">Şifre gücü</span>
                        <span className="text-slate-200">{pwStrength.label}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`h-1.5 rounded-full transition-colors ${step <= pwStrength.score ? pwStrength.color : 'bg-white/10'}`}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <button type="submit" disabled={isSaving || !passwords.next} className="ms-btn-primary">
                      {isSaving ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
                      Şifreyi Güncelle
                    </button>
                  </div>
                </form>

                <div className="ms-row flex-wrap">
                  <div className="flex items-center gap-3.5">
                    <div className="grid h-10 w-10 place-items-center rounded-xl border border-emerald-400/25 bg-emerald-500/10 text-emerald-300">
                      <ShieldCheck size={18} />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Aktif Oturum</div>
                      <div className="text-xs text-slate-400">Bu tarayıcıdaki oturumunu tek tıkla kapatabilirsin.</div>
                    </div>
                  </div>
                  <button type="button" onClick={() => logout()} className="ms-btn-ghost text-rose-200 border-rose-500/30">
                    <LogOut size={14} /> Çıkış Yap
                  </button>
                </div>
              </div>
            )}

            {/* ── 6. MYANIMELIST ── */}
            {activeTab === 'mal' && (
              <div className="space-y-7">
                <div className="ms-section-head">
                  <h2>MyAnimeList Entegrasyonu</h2>
                  <p>MAL kullanıcı adını doğrula ve manga listeni profilinde sergile.</p>
                </div>

                <form onSubmit={handleVerifyAndSaveMAL} className="ms-card space-y-5">
                  <div className="flex items-center gap-3.5">
                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#2e51a2] font-black text-base italic text-white">
                      MAL
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-white">Canlı Hesap Bağlantısı</h3>
                      <p className="text-xs text-slate-400">Kaydetmeden önce Jikan API ile hesabın varlığını doğrular.</p>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ms-mal-user" className="ms-label">MyAnimeList Kullanıcı Adı</label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        id="ms-mal-user"
                        type="text"
                        value={malUsername}
                        onChange={(e) => { setMalUsername(e.target.value); setMalError(''); }}
                        placeholder="Örn: mahorareader"
                        className="ms-input flex-1"
                      />
                      <button type="submit" disabled={malChecking || isSaving} className="ms-btn-primary shrink-0">
                        {malChecking ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                        {malChecking ? 'Doğrulanıyor…' : 'Doğrula ve Bağla'}
                      </button>
                    </div>
                  </div>

                  {malError && (
                    <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                      <AlertCircle size={15} /> {malError}
                    </div>
                  )}

                  {(malPreview || user?.mal_username) && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-400/25 bg-[#2e51a2]/15 p-4">
                      <div className="flex items-center gap-3 min-w-0">
                        {malPreview?.images?.jpg?.image_url && (
                          <img
                            src={malPreview.images.jpg.image_url}
                            alt=""
                            className="h-11 w-11 rounded-xl object-cover border border-white/15"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                            <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                            <span className="truncate">{malPreview?.username || user?.mal_username}</span>
                          </div>
                          <div className="text-xs text-slate-300">
                            {malPreview?.statistics?.manga?.total_entries != null
                              ? `${malPreview.statistics.manga.total_entries} manga kaydı bulundu`
                              : 'Profilinde MAL sekmesi aktif'}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleUnlinkMAL}
                        disabled={isSaving}
                        className="ms-btn-ghost text-rose-200 border-rose-500/30"
                      >
                        <Unlink size={13} /> Bağlantıyı Kaldır
                      </button>
                    </div>
                  )}
                </form>
              </div>
            )}

            {/* ── 7. TEHLİKELİ BÖLGE ── */}
            {activeTab === 'danger' && (
              <div className="space-y-6">
                <div className="ms-section-head">
                  <h2 className="text-rose-200">Tehlikeli Bölge</h2>
                  <p>Bu işlemler kalıcı veri değişikliği yapar. Devam etmeden önce onay istenir.</p>
                </div>

                <div className="space-y-3">
                  <div className="ms-row flex-wrap">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-white">Okuma Geçmişini Sıfırla</div>
                      <div className="text-xs text-slate-400">Tüm bölüm ilerlemelerini ve okuma kayıtlarını siler.</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDangerModal({ isOpen: true, action: 'clear_history', confirmText: '', error: '' })}
                      className="ms-btn-ghost text-rose-200 border-rose-500/35"
                    >
                      <Trash2 size={13} /> Geçmişi Temizle
                    </button>
                  </div>

                  <div className="ms-row flex-wrap">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-white">Bildirim Kutusunu Boşalt</div>
                      <div className="text-xs text-slate-400">Gelen kutundaki tüm bildirim kayıtlarını siler.</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDangerModal({ isOpen: true, action: 'clear_notifications', confirmText: '', error: '' })}
                      className="ms-btn-ghost text-rose-200 border-rose-500/35"
                    >
                      <Trash2 size={13} /> Bildirimleri Sil
                    </button>
                  </div>

                  <div className="ms-row flex-wrap">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-white">Yerel Önbelleği Temizle</div>
                      <div className="text-xs text-slate-400">Oturumunu kapatmadan tarayıcı önbelleğini sıfırlayıp sayfayı yeniler.</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDangerModal({ isOpen: true, action: 'clear_cache', confirmText: '', error: '' })}
                      className="ms-btn-ghost"
                    >
                      <RefreshCw size={13} /> Önbelleği Temizle
                    </button>
                  </div>

                  <div className="rounded-2xl border border-rose-500/40 bg-rose-950/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-black text-rose-200">
                        <AlertOctagon size={16} /> Hesabı Kalıcı Olarak Kapat
                      </div>
                      <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                        Hesabın kalıcı olarak devre dışı bırakılır ve oturumun kapatılır. Bu işlem geri alınamaz.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDangerModal({ isOpen: true, action: 'delete_account', confirmText: '', error: '' })}
                      className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 px-5 text-xs font-black text-white transition hover:bg-rose-500"
                    >
                      Hesabı Sil
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* ══ TOAST ══ */}
      {toast && (
        <div role="status" className={`ms-toast ${toast.type === 'error' ? 'is-error' : ''}`}>
          <div
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${
              toast.type === 'error'
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {toast.type === 'error' ? <AlertCircle size={16} /> : <Check size={16} strokeWidth={3} />}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-white">{toast.title}</div>
            {toast.desc && <div className="text-[11px] text-slate-300">{toast.desc}</div>}
          </div>
          <button type="button" aria-label="Bildirimi kapat" onClick={() => setToast(null)} className="text-slate-400 hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {/* ══ DANGER MODAL ══ */}
      {dangerModal.isOpen && createPortal(
        <div className="ms-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setDangerModal({ isOpen: false, action: null, confirmText: '', error: '' }); }}>
          <section role="dialog" aria-modal="true" className="ms-modal p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-rose-500/35 bg-rose-500/15 text-rose-300">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-base font-black text-white">İşlemi Onayla</h3>
                <p className="text-xs text-rose-300">Bu işlem geri alınamaz.</p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-slate-300 mb-5">
              {dangerModal.action === 'clear_history' && 'Tüm okuma geçmişin ve bölüm ilerlemelerin kalıcı olarak silinecek.'}
              {dangerModal.action === 'clear_notifications' && 'Gelen kutundaki tüm bildirimler kalıcı olarak temizlenecek.'}
              {dangerModal.action === 'clear_cache' && 'Oturumun korunarak tarayıcı önbelleği temizlenecek ve sayfa yenilenecek.'}
              {dangerModal.action === 'delete_account' && 'Hesabını kalıcı olarak kapatmak için aşağıdaki alana tam olarak HESABIMI SİL yaz.'}
            </p>

            {dangerModal.action === 'delete_account' && (
              <input
                type="text"
                placeholder="HESABIMI SİL"
                value={dangerModal.confirmText}
                onChange={(e) => setDangerModal(p => ({ ...p, confirmText: e.target.value, error: '' }))}
                className="ms-input mb-4 font-mono border-rose-500/40"
              />
            )}

            {dangerModal.error && (
              <div role="alert" className="mb-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200">
                {dangerModal.error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDangerModal({ isOpen: false, action: null, confirmText: '', error: '' })}
                className="ms-btn-ghost"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleDangerAction}
                disabled={isSaving}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-extrabold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {isSaving && <Loader2 size={14} className="animate-spin" />}
                Onayla ve Uygula
              </button>
            </div>
          </section>
        </div>,
        document.body
      )}

      {/* ══ LAZY CROPPER MODAL ══ */}
      {cropModal.isOpen && createPortal(
        <div className="ms-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setCropModal(p => ({ ...p, isOpen: false })); }}>
          <section role="dialog" aria-modal="true" className="ms-modal max-w-xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <h3 className="text-sm font-black text-white">
                {cropModal.type === 'avatar' ? 'Profil Fotoğrafını Kırp' : 'Kapak Fotoğrafını Kırp (3:1)'}
              </h3>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setCropModal(p => ({ ...p, isOpen: false }))}
                className="text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="relative h-72 sm:h-80 w-full bg-black">
              <Suspense
                fallback={
                  <div className="grid h-full w-full place-items-center text-xs text-slate-400">
                    Kırpma aracı yükleniyor…
                  </div>
                }
              >
                <LazyCropper
                  image={cropModal.imageSrc}
                  crop={cropModal.crop}
                  zoom={cropModal.zoom}
                  aspect={cropModal.type === 'avatar' ? 1 : 3}
                  cropShape={cropModal.type === 'avatar' ? 'round' : 'rect'}
                  showGrid={false}
                  onCropChange={(crop) => setCropModal(p => ({ ...p, crop }))}
                  onCropComplete={(_, croppedAreaPixels) => setCropModal(p => ({ ...p, croppedAreaPixels }))}
                  onZoomChange={(zoom) => setCropModal(p => ({ ...p, zoom }))}
                />
              </Suspense>
            </div>

            <div className="space-y-4 border-t border-white/10 bg-[#0b0a14] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-3 text-xs font-bold text-slate-300 flex-1 min-w-[180px]">
                  <span>Yakınlaştır</span>
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={cropModal.zoom}
                    onChange={(e) => setCropModal(p => ({ ...p, zoom: Number(e.target.value) }))}
                    className="w-full accent-violet-500 cursor-pointer"
                  />
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {(cropModal.type === 'avatar' ? AVATAR_PRESETS : BANNER_PRESETS).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setCropModal(p => ({ ...p, outputSize: preset.id }))}
                      className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold transition ${
                        cropModal.outputSize === preset.id
                          ? 'border-violet-400/60 bg-violet-500/20 text-white'
                          : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                      }`}
                    >
                      {preset.label} · {preset.desc}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCropModal(p => ({ ...p, isOpen: false }))}
                  className="ms-btn-ghost"
                >
                  İptal
                </button>
                <button
                  type="button"
                  onClick={handleCropComplete}
                  disabled={isSaving}
                  className="ms-btn-primary"
                >
                  {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                  {isSaving ? 'Yükleniyor…' : 'Kırp ve Kaydet'}
                </button>
              </div>
            </div>
          </section>
        </div>,
        document.body
      )}
    </main>
  );
}

function SettingToggle({ icon: Icon, title, desc, enabled, onToggle, disabled = false }) {
  return (
    <div className="ms-row">
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <div
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition-colors ${
            enabled
              ? 'border-violet-400/35 bg-violet-500/15 text-violet-300'
              : 'border-white/10 bg-white/[0.03] text-slate-400'
          }`}
        >
          <Icon size={18} strokeWidth={1.8} />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-white">{title}</div>
          <div className="text-xs text-slate-400 leading-relaxed">{desc}</div>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-label={title}
        aria-checked={Boolean(enabled)}
        disabled={disabled}
        onClick={onToggle}
        className="ms-switch"
      >
        <span className="ms-switch-thumb" />
      </button>
    </div>
  );
}
