import '../styles/auth-page.css';
import { useEffect, useState, useMemo, memo } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  Eye, EyeOff, Zap, CheckCircle, AlertTriangle, ArrowLeft,
  User, Mail, Lock, KeyRound, ShieldCheck, Sparkles, Compass, Layers, ArrowRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useApp } from '../context/AppContext.jsx';
import { isLocalPreview } from '../lib/localPreview.js';
import { getOptimizedImage, handleImageError } from '../utils/imageOpt.js';
import { supabase } from '../lib/supabaseClient.js';

const FALLBACK_COVERS = [
  '/featured/one-piece.webp',
  '/featured/solo-leveling.webp',
  '/featured/jujutsu-kaisen.webp',
  '/featured/coffee-thief.webp',
  '/welcome/one-piece-1600.webp',
  '/welcome/jujutsu-kaisen-1600.webp',
  '/welcome/solo-leveling-banner.webp',
  '/welcome/coffee-thief-banner.webp',
];

const TILE_WIDTHS = [320, 172, 276, 168, 305, 180, 260, 174, 295, 170];

const MangaCoverWall = memo(function MangaCoverWall({ seriesList }) {
  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;

  const rows = useMemo(() => {
    const imgWidth = isMobile ? 180 : 340;
    const maxCovers = isMobile ? 16 : 44;
    const covers = (seriesList || [])
      .filter((s) => !s.is_deleted && s.cover)
      .slice(0, maxCovers)
      .map((s) => getOptimizedImage(s.cover, imgWidth));

    const pool = covers.length >= 8 ? covers : [...covers, ...FALLBACK_COVERS, ...FALLBACK_COVERS];
    const rowCount = isMobile ? 3 : 5;
    const tilesPerRow = isMobile ? 6 : 10;

    return Array.from({ length: rowCount }, (_, rowIdx) => {
      const slice = [];
      for (let i = 0; i < tilesPerRow; i++) {
        const src = pool[(rowIdx * tilesPerRow + i) % pool.length];
        const width = isMobile
          ? Math.round(TILE_WIDTHS[(rowIdx * 3 + i) % TILE_WIDTHS.length] * 0.65)
          : TILE_WIDTHS[(rowIdx * 3 + i) % TILE_WIDTHS.length];
        slice.push({ key: `${rowIdx}-${i}`, src, width });
      }
      return {
        id: rowIdx,
        dir: rowIdx % 2 === 0 ? 'left' : 'right',
        dur: 68 + rowIdx * 9,
        items: [...slice, ...slice.map((it) => ({ ...it, key: `${it.key}-dup` }))],
      };
    });
  }, [seriesList, isMobile]);

  return (
    <div className="mpauth-wall-stage" aria-hidden="true">
      <div className="mpauth-wall-tilt">
        {rows.map((row) => (
          <div
            key={row.id}
            className={`mpauth-wall-row mpauth-wall-row--${row.dir}`}
            style={{ '--row-dur': `${row.dur}s` }}
          >
            {row.items.map((tile, tIdx) => (
              <div
                key={tile.key}
                className="mpauth-wall-tile"
                style={{ '--tile-w': `${tile.width}px` }}
              >
                <img
                  src={tile.src}
                  alt=""
                  width={tile.width}
                  height={isMobile ? 150 : 210}
                  loading={isMobile && tIdx > 3 ? 'lazy' : 'eager'}
                  decoding="async"
                  onError={handleImageError}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});

function evaluatePasswordStrength(pass) {
  if (!pass) return { score: 0, label: '', color: 'rgba(255,255,255,0.12)' };
  let score = 1;
  if (pass.length >= 8) score += 1;
  if (/[A-Z]/.test(pass) && /[0-9]/.test(pass)) score += 1;
  if (score === 1) return { score: 1, label: 'Zayıf', color: '#ef4444' };
  if (score === 2) return { score: 2, label: 'Orta', color: '#f59e0b' };
  return { score: 3, label: 'Güçlü', color: '#14b8a6' };
}

export default function AuthPage({ adminOnly = false, defaultMode = 'login' }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const nextPath = adminOnly ? '/admin' : searchParams.get('next') || '/';

  const { login, signup, loginWithDiscord, resetPassword, verifyOtp, isEditor, isMod, loading: authLoading } = useAuth();
  const { maintenanceMode, sortedSeries = [], series = [] } = useApp();

  const catalogForWall = sortedSeries.length ? sortedSeries : series;

  const isEffectiveMaintenance = !isLocalPreview && maintenanceMode;
  const canRegister = !adminOnly && !isEffectiveMaintenance;

  const urlMode = searchParams.get('mode') || defaultMode;
  const resolvedInitialTab = canRegister && urlMode === 'register' ? 'register' : 'login';

  const [tab, setTab] = useState(resolvedInitialTab);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ username: '', email: '', password: '', password2: '', otpCode: '' });

  useEffect(() => {
    const requested = searchParams.get('mode') || defaultMode;
    if (requested === 'register' && canRegister) {
      setTab('register');
      setError('');
      setSuccess(false);
    } else if (requested === 'login') {
      setTab('login');
      setError('');
      setSuccess(false);
    }
  }, [searchParams, defaultMode, canRegister]);

  useEffect(() => {
    if (!canRegister && tab === 'register') setTab('login');
  }, [canRegister, tab]);

  useEffect(() => {
    if (adminOnly && !authLoading && (isEditor || isMod)) navigate('/admin', { replace: true });
  }, [adminOnly, authLoading, isEditor, isMod, navigate]);

  const strength = useMemo(() => evaluatePasswordStrength(form.password), [form.password]);

  const switchAuthTab = (nextTab) => {
    setTab(nextTab);
    setError('');
    setSuccess(false);
    if (!adminOnly && (nextTab === 'login' || nextTab === 'register')) {
      const params = new URLSearchParams(searchParams);
      params.set('mode', nextTab);
      setSearchParams(params, { replace: true });
    }
  };

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSuccessRedirect = () => {
    setTimeout(() => {
      navigate(nextPath, { replace: true });
    }, 1400);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (tab === 'register' && !canRegister) {
      setTab('login');
      setError('Kayıtlar bakım tamamlandığında yeniden açılacak.');
      return;
    }

    if (tab === 'forgot') {
      if (form.email.trim().length < 3) {
        setError('Geçerli bir e-posta adresi girin.');
        return;
      }
      setLoading(true);
      try {
        const result = await resetPassword(form.email);
        if (result?.email) setForm((prev) => ({ ...prev, email: result.email }));
        setTab('verify_otp');
      } catch (err) {
        setError(err.message || 'Sıfırlama kodu gönderilemedi.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (tab === 'verify_otp' || tab === 'verify_register_otp') {
      if (!form.otpCode || form.otpCode.trim().length < 8) {
        setError('Lütfen 8 haneli doğrulama kodunu eksiksiz girin.');
        return;
      }
      setLoading(true);
      try {
        const type = tab === 'verify_register_otp' ? 'signup' : 'recovery';
        await verifyOtp(form.email, form.otpCode.trim(), type);
        setSuccess(true);
        setTimeout(() => {
          if (tab === 'verify_register_otp') handleSuccessRedirect();
          else navigate('/reset-password', { replace: true });
        }, 1400);
      } catch {
        setError('Kod geçersiz veya süresi dolmuş.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (tab === 'register' && !form.email.includes('@')) {
      setError('Kayıt olmak için geçerli bir e-posta adresi girin.');
      return;
    }
    if (tab === 'login' && form.email.trim().length < 3) {
      setError('Kullanıcı adı veya e-posta adresinizi girin.');
      return;
    }
    if (form.password.length < 6) {
      setError('Şifre en az 6 karakter olmalıdır.');
      return;
    }
    if (tab === 'register' && form.password !== form.password2) {
      setError('Girdiğiniz şifreler eşleşmiyor.');
      return;
    }
    if (tab === 'register' && form.username.trim().length < 3) {
      setError('Kullanıcı adı en az 3 karakter olmalıdır.');
      return;
    }

    setLoading(true);
    try {
      let data;
      if (tab === 'register') {
        data = await signup(form.email.trim(), form.password, form.username.trim());
      } else {
        data = await login(form.email.trim(), form.password);
      }

      if (adminOnly) {
        const { data: profile, error: profileError } = await supabase.rpc('mahora_my_profile');
        const role = String(profile?.role || profile?.rol || '').trim();
        const allowedRoles = ['Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Editör', 'Moderatör'];
        if (profileError || !allowedRoles.includes(role)) {
          await supabase.auth.signOut();
          throw new Error('Bu giriş yalnızca yetkili yönetim ekibi için açıktır.');
        }
      }

      if (tab === 'register' && !data?.session) {
        setTab('verify_register_otp');
        return;
      }

      setSuccess(true);
      handleSuccessRedirect();
    } catch (err) {
      console.error('Auth Error:', err);
      if (err.message === 'Failed to fetch') {
        setError('Bağlantı engellendi! AdBlocker, VPN veya tarayıcı kalkanlarını kapatıp tekrar deneyin.');
      } else if (err.message === 'Invalid login credentials') {
        setError('Kullanıcı adı/e-posta veya şifre hatalı.');
      } else if (err.message === 'Email not confirmed') {
        setError('E-posta adresi henüz doğrulanmamış. Lütfen gelen kutunuzu kontrol edin.');
      } else {
        setError(err.message || 'Bir hata oluştu. Lütfen tekrar deneyin.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDiscordLogin = async () => {
    try {
      setLoading(true);
      setError('');
      if (loginWithDiscord) await loginWithDiscord();
      else window.open('https://discord.gg/mahorapeak', '_blank');
    } catch (err) {
      setError(err.message || 'Discord ile giriş başlatılamadı.');
    } finally {
      setLoading(false);
    }
  };

  const censorEmail = (email) => {
    if (!email || !email.includes('@')) return email;
    const [name, domain] = email.split('@');
    if (name.length <= 1) return `${name[0]}***@${domain}`;
    return `${name[0]}***${name[name.length - 1]}@${domain}`;
  };

  const activeMode = adminOnly ? 'admin' : tab === 'register' ? 'register' : 'login';

  const headline = adminOnly
    ? 'Yönetici Girişi'
    : tab === 'login'
      ? 'Tekrar Hoş Geldin'
      : tab === 'register'
        ? 'Aramıza Katıl'
        : tab === 'confirm_email'
          ? 'Son Bir Adım Kaldı'
          : tab === 'verify_otp' || tab === 'verify_register_otp'
            ? 'Kodu Doğrula'
            : 'Şifreni Yenile';

  const subline = adminOnly
    ? 'MahoraPeak yönetim ve editör ekibine özel doğrulamalı giriş.'
    : tab === 'login'
      ? 'Okuma geçmişin, XP rütben ve favori serilerin seni bekliyor.'
      : tab === 'register'
        ? 'Ücretsiz hesabını oluştur, 4K AI manga dünyasına adım at.'
        : tab === 'verify_otp' || tab === 'verify_register_otp'
          ? `${censorEmail(form.email)} adresine gelen 8 haneli kodu gir.`
          : 'Hesabına kayıtlı e-posta adresine tek kullanımlık kod gönderelim.';

  const stageTitle = adminOnly
    ? ['Yönetim', 'Kontrol Kapısı']
    : tab === 'register'
      ? ['Efsaneler Arasına', 'Adım At.']
      : ['Kaldığın Sayfa', 'Seni Bekliyor.'];

  const stageDesc = adminOnly
    ? 'Yalnızca yetkili ekip hesapları yönetim paneline erişebilir. Tüm oturumlar rol doğrulamasıyla korunur.'
    : tab === 'register'
      ? 'Saniyeler içinde hesabını oluştur; özel yazı tipleri, Oracle kişisel keşif motoru ve 4K AI okuyucuyla kendi okur profilini kur.'
      : 'Web, Android ve Windows arasında anlık bulut senkronizasyonuyla kaldığın bölümden kesintisiz devam et.';

  const stagePerks = adminOnly
    ? [
        { icon: ShieldCheck, text: 'Rol Doğrulamalı Erişim' },
        { icon: Lock, text: 'Şifreli Oturum' },
      ]
    : tab === 'register'
      ? [
          { icon: Sparkles, text: '4K AI & +387 Efekt' },
          { icon: Compass, text: 'Oracle Kişisel Keşif' },
          { icon: Layers, text: 'XP & Rütbe Sistemi' },
        ]
      : [
          { icon: Sparkles, text: '4K AI Ultra Netlik' },
          { icon: Layers, text: 'Bulut Senkronizasyonu' },
          { icon: ShieldCheck, text: 'Sıfır Reklam' },
        ];

  return (
    <div className="mpauth-root" data-mode={activeMode}>
      {/* TAM EKRAN 3D EĞİMLİ CANLI MAHORAPEAK SERİ DUVARI */}
      <MangaCoverWall seriesList={catalogForWall} />
      <div className="mpauth-wall-scrim" aria-hidden="true" />

      {/* ── SOL BÖLÜM: EDİTORYAL VİTRİN (3D DUVAR ÜZERİNDE) ── */}
      <section className="mpauth-stage" aria-label="MahoraPeak tanıtımı">
        <div className="mpauth-kanji-rail" aria-hidden="true">頂点 • MAHORAPEAK • 次世代マンガ</div>

        <div className="mpauth-stage-top">
          <button
            type="button"
            className="mpauth-brand-btn"
            onClick={() => navigate('/')}
            aria-label="MahoraPeak Ana Sayfa"
          >
            <img src="/mahorapeak-noel-wordmark-480.webp?v=1" alt="MahoraPeak" width="360" height="120" />
          </button>

          <button
            type="button"
            className="mpauth-back-pill"
            onClick={() => navigate(adminOnly ? '/' : nextPath)}
          >
            <ArrowLeft size={14} />
            <span>{adminOnly ? 'Siteye Dön' : 'Ana Sayfa'}</span>
          </button>
        </div>

        <div className="mpauth-stage-bottom">
          <div className="mpauth-stage-kicker">
            <Sparkles size={13} />
            <span>{adminOnly ? 'Yetkili Ekip Portalı' : tab === 'register' ? 'Yeni Okur Kaydı' : 'MahoraPeak Evreni'}</span>
          </div>

          <h2 className="mpauth-stage-title">
            {stageTitle[0]}<br />
            <span className="mpauth-stage-accent">{stageTitle[1]}</span>
          </h2>

          <p className="mpauth-stage-desc">{stageDesc}</p>

          <div className="mpauth-perks">
            {stagePerks.map(({ icon: PIcon, text }) => (
              <span key={text} className="mpauth-perk">
                <PIcon size={14} /> {text}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── SAĞ BÖLÜM: FORM KASASI ── */}
      <section className="mpauth-vault" aria-label="Hesap işlemleri">
        <div className="mpauth-mobile-top">
          <button
            type="button"
            className="mpauth-brand-btn"
            onClick={() => navigate('/')}
            aria-label="Ana Sayfa"
          >
            <img src="/mahorapeak-noel-wordmark-480.webp?v=1" alt="MahoraPeak" width="126" height="42" style={{ height: 42 }} />
          </button>
          <button
            type="button"
            className="mpauth-back-pill"
            onClick={() => navigate(adminOnly ? '/' : nextPath)}
          >
            <ArrowLeft size={14} /> Geri
          </button>
        </div>

        <div className="mpauth-card">
          {adminOnly ? (
            <div className="mpauth-admin-badge">
              <ShieldCheck size={14} /> Sadece Yetkili Yöneticiler
            </div>
          ) : (
            canRegister && (tab === 'login' || tab === 'register') && (
              <div className="mpauth-tabs" role="tablist" aria-label="Giriş veya Kayıt seçimi">
                <button
                  type="button"
                  role="tab"
                  className="mpauth-tab"
                  aria-selected={tab === 'login'}
                  onClick={() => switchAuthTab('login')}
                >
                  Giriş Yap
                </button>
                <button
                  type="button"
                  role="tab"
                  className="mpauth-tab"
                  aria-selected={tab === 'register'}
                  onClick={() => switchAuthTab('register')}
                >
                  Kayıt Ol
                </button>
              </div>
            )
          )}

          <div className="mpauth-head">
            <h1>{headline}</h1>
            <p>{subline}</p>
          </div>

          {success || tab === 'confirm_email' ? (
            <div className="mpauth-success">
              <CheckCircle size={56} style={{ color: '#34d399', margin: '0 auto' }} />
              <h2>
                {(tab === 'verify_otp' || tab === 'verify_register_otp') && success
                  ? 'Kod Doğrulandı!'
                  : tab === 'confirm_email'
                    ? 'E-postanı Doğrula'
                    : 'Evrene Hoş Geldin!'}
              </h2>
              <p>
                {tab === 'confirm_email'
                  ? 'E-posta adresine bir doğrulama bağlantısı gönderdik. Gelen kutunu kontrol et.'
                  : tab === 'verify_otp' && success
                    ? 'Şifre sıfırlama ekranına yönlendiriliyorsun…'
                    : 'İşlem başarılı, yönlendiriliyorsun…'}
              </p>
              {tab === 'confirm_email' && (
                <button type="button" className="mpauth-submit" onClick={() => switchAuthTab('login')}>
                  Giriş Ekranına Dön
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mpauth-form">
              {tab === 'register' && (
                <div className="mpauth-field">
                  <label htmlFor="auth-username">Kullanıcı Adı</label>
                  <div className="mpauth-input-wrap">
                    <User size={16} className="mpauth-input-icon" />
                    <input
                      id="auth-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      required
                      value={form.username}
                      onChange={handleChange}
                      placeholder="Örn: ShadowReader"
                      className="mpauth-input"
                    />
                  </div>
                </div>
              )}

              {tab !== 'verify_otp' && tab !== 'verify_register_otp' && (
                <div className="mpauth-field">
                  <label htmlFor="auth-email">
                    {tab === 'login' ? 'Kullanıcı Adı veya E-posta' : 'E-posta Adresi'}
                  </label>
                  <div className="mpauth-input-wrap">
                    <Mail size={16} className="mpauth-input-icon" />
                    <input
                      id="auth-email"
                      name="email"
                      type={tab === 'login' ? 'text' : 'email'}
                      autoComplete={tab === 'login' ? 'username' : 'email'}
                      required
                      value={form.email}
                      onChange={handleChange}
                      placeholder={tab === 'login' ? 'Kullanıcı adın veya e-postan' : 'ornek@mail.com'}
                      className="mpauth-input"
                    />
                  </div>
                </div>
              )}

              {(tab === 'verify_otp' || tab === 'verify_register_otp') && (
                <div className="mpauth-field">
                  <label htmlFor="auth-otp" style={{ textAlign: 'center' }}>8 Haneli Doğrulama Kodu</label>
                  <div className="mpauth-input-wrap">
                    <input
                      id="auth-otp"
                      name="otpCode"
                      type="text"
                      maxLength="8"
                      required
                      value={form.otpCode}
                      onChange={handleChange}
                      placeholder="••••••••"
                      className="mpauth-input mpauth-input--otp"
                    />
                  </div>
                </div>
              )}

              {tab !== 'forgot' && tab !== 'verify_otp' && tab !== 'verify_register_otp' && (
                <div className="mpauth-field">
                  <label htmlFor="auth-password">Şifre</label>
                  <div className="mpauth-input-wrap">
                    <Lock size={16} className="mpauth-input-icon" />
                    <input
                      id="auth-password"
                      name="password"
                      type={showPass ? 'text' : 'password'}
                      autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                      required
                      value={form.password}
                      onChange={handleChange}
                      placeholder="En az 6 karakter"
                      className="mpauth-input mpauth-input--pass"
                    />
                    <button
                      type="button"
                      className="mpauth-eye"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>

                  {tab === 'register' && form.password.length > 0 && (
                    <div className="mpauth-strength" aria-live="polite">
                      <div className="mpauth-strength-bars">
                        {[1, 2, 3].map((step) => (
                          <span
                            key={step}
                            style={{ background: strength.score >= step ? strength.color : undefined }}
                          />
                        ))}
                      </div>
                      <span className="mpauth-strength-label" style={{ color: strength.color }}>
                        {strength.label}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {tab === 'register' && (
                <div className="mpauth-field">
                  <label htmlFor="auth-password2">Şifre Tekrarı</label>
                  <div className="mpauth-input-wrap">
                    <KeyRound size={16} className="mpauth-input-icon" />
                    <input
                      id="auth-password2"
                      name="password2"
                      type={showPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={form.password2}
                      onChange={handleChange}
                      placeholder="Şifreni tekrar gir"
                      className="mpauth-input"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="mpauth-error" role="alert">
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{error}</span>
                </div>
              )}

              {tab === 'login' && (
                <div className="mpauth-row-between">
                  <label className="mpauth-check">
                    <input type="checkbox" id="remember" defaultChecked />
                    <span>Beni hatırla</span>
                  </label>
                  {!adminOnly && (
                    <button
                      type="button"
                      className="mpauth-link-btn"
                      onClick={() => { setTab('forgot'); setError(''); }}
                    >
                      Şifremi unuttum
                    </button>
                  )}
                </div>
              )}

              {tab === 'register' && (
                <p className="mpauth-terms">
                  Kayıt olarak{' '}
                  <Link to="/kullanim-sartlari" target="_blank" rel="noopener noreferrer">
                    Kullanım Şartları
                  </Link>
                  ’nı kabul etmiş sayılırsın.
                </p>
              )}

              <button type="submit" className="mpauth-submit" disabled={loading}>
                {loading ? (
                  <Zap size={18} className="mpauth-spin" />
                ) : (
                  <>
                    <span>
                      {adminOnly
                        ? 'Yönetici Girişi Yap'
                        : tab === 'login'
                          ? 'Giriş Yap'
                          : tab === 'register'
                            ? 'Hesap Oluştur'
                            : tab === 'verify_otp' || tab === 'verify_register_otp'
                              ? 'Kodu Doğrula'
                              : 'Sıfırlama Kodu Gönder'}
                    </span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>

              {canRegister && (tab === 'login' || tab === 'register') && (
                <>
                  <div className="mpauth-divider">veya</div>

                  <button
                    type="button"
                    className="mpauth-discord"
                    onClick={handleDiscordLogin}
                    disabled={loading}
                  >
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                    </svg>
                    <span>Discord ile devam et</span>
                  </button>

                  <p className="mpauth-switch-note">
                    {tab === 'login' ? (
                      <>
                        Henüz hesabın yok mu?{' '}
                        <button type="button" className="mpauth-link-btn" onClick={() => switchAuthTab('register')}>
                          Kayıt Ol
                        </button>
                      </>
                    ) : (
                      <>
                        Zaten hesabın var mı?{' '}
                        <button type="button" className="mpauth-link-btn" onClick={() => switchAuthTab('login')}>
                          Giriş Yap
                        </button>
                      </>
                    )}
                  </p>
                </>
              )}

              {(tab === 'forgot' || tab === 'verify_otp' || tab === 'verify_register_otp') && (
                <div style={{ textAlign: 'center', paddingTop: 4 }}>
                  <button
                    type="button"
                    className="mpauth-link-btn"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => switchAuthTab('login')}
                  >
                    <ArrowLeft size={14} /> Giriş Ekranına Dön
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
