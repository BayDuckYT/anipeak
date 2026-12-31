import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const PerformanceContext = createContext(null);

const PERF_STORAGE_KEY = 'mp_low_perf_mode';

function readStoredPerfMode() {
  try {
    const val = localStorage.getItem(PERF_STORAGE_KEY);
    if (val === '1' || val === 'true') return true;
    if (val === '0' || val === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return null;
}

export function PerformanceProvider({ children }) {
  const [isLowPerformanceMode, setIsLowPerformanceModeState] = useState(() => {
    const stored = readStoredPerfMode();
    return stored !== null ? stored : false;
  });
  const [isLowPowerMode, setIsLowPowerMode] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const [connectionType, setConnectionType] = useState(() => navigator.connection?.effectiveType || 'unknown');

  const setIsLowPerformanceMode = (next) => {
    setIsLowPerformanceModeState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : Boolean(next);
      try {
        localStorage.setItem(PERF_STORAGE_KEY, resolved ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return resolved;
    });
  };

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(media.matches);
    media.addEventListener('change', update);
    update();
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const connection = navigator.connection;
    if (!connection) return;
    const update = () => {
      setConnectionType(connection.effectiveType || 'unknown');
      if (readStoredPerfMode() === null) {
        setIsLowPerformanceModeState(Boolean(connection.saveData || ['slow-2g', '2g'].includes(connection.effectiveType)));
      }
    };
    update();
    connection.addEventListener('change', update);
    return () => connection.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    let active = true;
    let battery;
    const update = () => { if (active && battery) setIsLowPowerMode(battery.level <= 0.2 && !battery.charging); };
    navigator.getBattery?.().then(value => {
      if (!active) return;
      battery = value;
      update();
      battery.addEventListener('levelchange', update);
      battery.addEventListener('chargingchange', update);
    }).catch(() => {});
    return () => {
      active = false;
      battery?.removeEventListener('levelchange', update);
      battery?.removeEventListener('chargingchange', update);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('mobile-mode', isMobile);
    return () => document.body.classList.remove('mobile-mode');
  }, [isMobile]);

  // Arka plan sekmesine geçildiğinde CSS animasyonları & oynayan videoları sessizce duraklat
  useEffect(() => {
    const pausedVideos = new Set();
    const onVisibilityChange = () => {
      const hidden = document.hidden;
      document.body.classList.toggle('mp-tab-hidden', hidden);
      if (hidden) {
        document.querySelectorAll('video').forEach((v) => {
          if (!v.paused) {
            pausedVideos.add(v);
            v.pause();
          }
        });
      } else {
        pausedVideos.forEach((v) => {
          if (document.body.contains(v)) v.play().catch(() => {});
        });
        pausedVideos.clear();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.body.classList.remove('mp-tab-hidden');
      pausedVideos.clear();
    };
  }, []);

  const value = useMemo(() => ({
    isLowPerformanceMode, isLowPowerMode, isMobile, connectionType,
    setIsLowPerformanceMode, fps: null
  }), [isLowPerformanceMode, isLowPowerMode, isMobile, connectionType]);

  return <PerformanceContext.Provider value={value}>{children}</PerformanceContext.Provider>;
}

export function usePerformance() {
  const context = useContext(PerformanceContext);
  if (!context) throw new Error('usePerformance must be used within a PerformanceProvider');
  return context;
}
