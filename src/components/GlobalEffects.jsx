import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePerformance } from '../context/PerformanceContext';

export default function GlobalEffects() {
  const { user } = useAuth();
  const { isLowPerformanceMode, isLowPowerMode } = usePerformance();
  const theme = user?.appearance_settings?.theme;
  const animations = user?.appearance_settings?.animations !== false;

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      document.body.classList.toggle('amoled-mode', theme === 'amoled');
      document.body.classList.toggle('no-animations', !animations || isLowPerformanceMode || isLowPowerMode || motion.matches);
    };
    apply();
    motion.addEventListener('change', apply);
    return () => {
      motion.removeEventListener('change', apply);
      document.body.classList.remove('amoled-mode', 'no-animations');
    };
  }, [theme, animations, isLowPerformanceMode, isLowPowerMode]);

  return <div aria-hidden="true" className="mp-ambient-background" />;
}
