import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const PerformanceContext = createContext(null);

export function PerformanceProvider({ children }) {
  const [isLowPerformanceMode, setIsLowPerformanceMode] = useState(false);
  const [isLowPowerMode, setIsLowPowerMode] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const [connectionType, setConnectionType] = useState(() => navigator.connection?.effectiveType || 'unknown');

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
      setIsLowPerformanceMode(Boolean(connection.saveData || ['slow-2g', '2g'].includes(connection.effectiveType)));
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
