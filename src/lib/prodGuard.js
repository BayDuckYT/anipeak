/**
 * MahoraPeak Production DevTools & Console Hardening Guard
 * Yalnızca canlı production ortamında (localhost/local-preview dışında) çalışır.
 * Supabase üzerinden doğrulanmış yönetici hesaplarına (Baş Admin, Yönetici, Admin Yardımcısı)
 * F12, sağ tık ve konsol erişimini dinamik olarak açar.
 */

let guardInitialized = false;
let adminBypass = false;
let removeShieldFn = null;
let checkDevToolsFn = null;

export function setProdGuardAdminBypass(allowed) {
  adminBypass = Boolean(allowed);
  if (adminBypass) {
    removeShieldFn?.();
  } else {
    checkDevToolsFn?.();
  }
}

export function initProdGuard() {
  if (typeof window === 'undefined' || guardInitialized) return;
  if (!import.meta.env.PROD || import.meta.env.MODE === 'local-preview') return;

  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return;

  guardInitialized = true;

  // 1. Console metotlarını yönetici olmayanlar için sessize al (yöneticide native konsol çalışır)
  try {
    const methods = [
      'log', 'info', 'warn', 'error', 'debug', 'trace',
      'dir', 'dirxml', 'table', 'group', 'groupCollapsed',
      'groupEnd', 'time', 'timeEnd', 'profile', 'profileEnd', 'assert', 'count',
    ];
    for (const m of methods) {
      const orig = typeof window.console?.[m] === 'function'
        ? window.console[m].bind(window.console)
        : null;
      const gated = (...args) => {
        if (adminBypass && orig) return orig(...args);
        return undefined;
      };
      try {
        Object.defineProperty(window.console, m, {
          value: gated,
          writable: false,
          configurable: false,
        });
      } catch {
        try { window.console[m] = gated; } catch { /* ignore */ }
      }
    }
  } catch {
    // ignore
  }

  // 2. F12, Ctrl+Shift+I/J/C, Ctrl+U ve Cmd+Opt+I/J/C kısayollarını yönetici dışında engelle
  const blockKeys = (e) => {
    if (adminBypass) return undefined;
    const key = String(e.key || '').toUpperCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;

    if (
      key === 'F12' ||
      (ctrlOrMeta && e.shiftKey && ['I', 'J', 'C', 'K'].includes(key)) ||
      (ctrlOrMeta && e.altKey && ['I', 'J', 'C', 'U'].includes(key)) ||
      (ctrlOrMeta && !e.shiftKey && key === 'U')
    ) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    return undefined;
  };
  window.addEventListener('keydown', blockKeys, true);

  // 3. Sağ tık menüsünü yönetici ve metin alanları dışında engelle
  window.addEventListener(
    'contextmenu',
    (e) => {
      if (adminBypass) return;
      const target = e.target;
      const tag = target?.tagName?.toUpperCase?.() || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      e.preventDefault();
    },
    true
  );

  // 4. Masaüstünde docked DevTools açıldığında tam ekran koruma perdesi göster (yöneticide devre dışı)
  const isDesktopPointer = window.matchMedia?.('(pointer: fine)').matches;
  if (!isDesktopPointer) return;

  let shieldEl = null;
  const ensureShield = () => {
    if (adminBypass) return null;
    if (shieldEl && document.body.contains(shieldEl)) return shieldEl;
    shieldEl = document.createElement('div');
    shieldEl.setAttribute('role', 'alert');
    shieldEl.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:2147483647',
      'display:grid', 'place-items:center', 'padding:24px',
      'background:#07060b', 'color:#f8f7fc',
      'font-family:Inter,system-ui,sans-serif', 'text-align:center',
    ].join(';');
    shieldEl.innerHTML =
      '<div style="max-width:420px;padding:32px;border-radius:24px;border:1px solid rgba(167,139,250,0.3);background:#100e1a;box-shadow:0 24px 70px rgba(0,0,0,0.85)">' +
      '<div style="font-size:11px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#c4b5fd;margin-bottom:10px">MahoraPeak Güvenlik</div>' +
      '<div style="font-size:22px;font-weight:900;letter-spacing:-0.03em;margin-bottom:8px">Geliştirici Araçları Engellendi</div>' +
      '<p style="font-size:13px;line-height:1.6;color:#a6a1b8;margin:0">Okumaya devam etmek için lütfen tarayıcı geliştirici konsolunu (F12) kapatın.</p>' +
      '</div>';
    document.body.appendChild(shieldEl);
    return shieldEl;
  };

  const removeShield = () => {
    if (shieldEl && shieldEl.parentNode) {
      shieldEl.parentNode.removeChild(shieldEl);
      shieldEl = null;
    }
  };

  const checkDevTools = () => {
    if (adminBypass) {
      removeShield();
      return;
    }
    if (document.hidden) return;
    // Tarayıcı zoom'u yanlış pozitif üretmesin diye eşik 180px
    const widthGap = window.outerWidth - window.innerWidth;
    const heightGap = window.outerHeight - window.innerHeight;
    const isOpen = widthGap > 180 || heightGap > 180;
    if (isOpen) {
      ensureShield();
    } else {
      removeShield();
    }
  };

  removeShieldFn = removeShield;
  checkDevToolsFn = checkDevTools;

  window.addEventListener('resize', checkDevTools, { passive: true });
  window.setInterval(checkDevTools, 1400);
}
