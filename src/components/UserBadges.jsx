import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, Gem, Ghost, Trophy, Sparkles, Shield } from 'lucide-react';
import aetheIconV2 from '../assets/aetheiconv2.webp';
import { useNavigate } from 'react-router-dom';

export default function UserBadges({ user, showCrown = false, showGem = true, className = '', iconSize = 12 }) {
  const navigate = useNavigate();
  const [hoveredBadge, setHoveredBadge] = useState(null);
  if (!user) return null;

  // Handle both flat user objects and nested profile objects
  const userData = user.profiles || user;
  const role = userData.role;
  const rank = userData.rank;
  const isElite = userData.is_elite || (rank && rank.includes('Elite'));
  const isStaff = ['Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Editör', 'Tester', 'Moderatör'].includes(role);
  const planId = userData.active_plan_id;
  const isHeadAdmin = role === 'Baş Admin' || role === 'Kurucu' || userData?.username === 'MAHORAPEAK' || userData?.username === 'MAHORA';
  const hasPlanBadge = ['aethe', 'shadow', 'ruler', 'pro'].includes(planId);
  const badgeSize = Math.max(14, Number(iconSize) || 12);

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    navigate('/elite-upgrade');
  };

  const getPremiumIcon = () => {
    if (planId === 'aethe') return (
       <div className="flex items-center justify-center shrink-0 overflow-visible" style={{ width: badgeSize + 5, height: badgeSize + 5 }}>
          <img src={aetheIconV2} alt="Aethe" className="w-full h-full object-contain scale-[1.2] drop-shadow-[0_0_7px_rgba(167,139,250,0.58)]" />
       </div>
    );
    if (planId === 'shadow') return (
       <div className="flex items-center justify-center shrink-0" style={{ width: badgeSize + 5, height: badgeSize + 5 }}>
          <img src="/plans/shadow.webp" alt="Shadow" width={badgeSize + 5} height={badgeSize + 5} loading="lazy" decoding="async" className="w-full h-full object-contain drop-shadow-[0_0_7px_rgba(168,85,247,0.55)]" />
       </div>
    );
    if (planId === 'ruler') return (
       <div className="flex items-center justify-center shrink-0" style={{ width: badgeSize + 5, height: badgeSize + 5 }}>
          <img src="/plans/ruler.webp" alt="Ruler" width={badgeSize + 5} height={badgeSize + 5} loading="lazy" decoding="async" className="w-full h-full object-contain drop-shadow-[0_0_7px_rgba(251,191,36,0.55)]" />
       </div>
    );
    if (planId === 'pro') return (
       <div className="flex items-center justify-center shrink-0" style={{ width: badgeSize + 5, height: badgeSize + 5 }}>
          <img src="/plans/pro.webp" alt="Pro" width={badgeSize + 5} height={badgeSize + 5} loading="lazy" decoding="async" className="w-full h-full object-contain drop-shadow-[0_0_7px_rgba(34,211,238,0.55)]" />
       </div>
    );
    return <Crown size={badgeSize} className="text-amber-400 drop-shadow-[0_0_7px_rgba(251,191,36,0.55)]" />;
  };

  const getPremiumLabel = () => {
    if (planId === 'aethe') return 'EFSANEVİ AETHE MÜHRÜ';
    if (planId === 'shadow') return 'HÜKÜMDAR GÖLGESİ';
    if (planId === 'ruler') return 'HÜKÜMDAR';
    if (planId === 'pro') return 'PRO ÜYE';
    return 'PREMIUM ÜYE';
  };

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      {showCrown && (hasPlanBadge || (isElite && !hasPlanBadge)) && (
        <motion.button
          onClick={handleClick}
          whileHover={{ scale: 1.2 }}
          whileTap={{ scale: 0.9 }}
          className="relative group cursor-pointer flex items-center justify-center p-0.5 outline-none"
          title={getPremiumLabel()}
          onMouseEnter={() => setHoveredBadge('plan')}
          onMouseLeave={() => setHoveredBadge(null)}
          onFocus={() => setHoveredBadge('plan')}
          onBlur={() => setHoveredBadge(null)}
        >
          {getPremiumIcon()}
          {hoveredBadge === 'plan' && (
            <span className="pointer-events-none absolute left-1/2 top-[calc(100%+6px)] z-[100] -translate-x-1/2 whitespace-nowrap rounded-lg border border-violet-300/30 bg-[#171323] px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-violet-100 shadow-xl">
              {getPremiumLabel()}
            </span>
          )}
        </motion.button>
      )}

      {isHeadAdmin && (
        <motion.div
          whileHover={{ scale: 1.2 }}
          className="relative group flex items-center justify-center p-0.5 outline-none"
          title="Baş yönetici rozeti"
          onMouseEnter={() => setHoveredBadge('admin')}
          onMouseLeave={() => setHoveredBadge(null)}
          onFocus={() => setHoveredBadge('admin')}
          onBlur={() => setHoveredBadge(null)}
          tabIndex={0}
        >
          <div className="flex items-center justify-center shrink-0" style={{ width: badgeSize + 3, height: badgeSize + 3 }}>
             <img src="/basadminicon.webp" alt="Yönetici" width={badgeSize + 3} height={badgeSize + 3} loading="lazy" decoding="async" className="w-full h-full object-contain drop-shadow-[0_0_7px_rgba(167,139,250,0.55)] mix-blend-screen" />
          </div>
          {hoveredBadge === 'admin' && (
            <span className="pointer-events-none absolute left-1/2 top-[calc(100%+6px)] z-[100] -translate-x-1/2 whitespace-nowrap rounded-lg border border-violet-300/30 bg-[#171323] px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-violet-100 shadow-xl">
              Baş yönetici rozeti
            </span>
          )}
        </motion.div>
      )}

      {showGem && isStaff && role !== 'Baş Admin' && role !== 'Kurucu' && !isElite && (
        <motion.button
          onClick={handleClick}
          whileHover={{ scale: 1.2 }}
          whileTap={{ scale: 0.9 }}
          className="relative group cursor-pointer flex items-center justify-center p-0.5 outline-none"
          title="Sistem Yetkilisi"
        >
          <Gem size={iconSize} className="text-cyan-400 animate-pulse drop-shadow-[0_0_8px_rgba(34,211,238,0.6)]" />
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-card-navy text-white text-[9px] font-black py-1.5 px-3 rounded-lg opacity-0 group-hover:opacity-100 transition-all pointer-events-none uppercase tracking-widest whitespace-nowrap border border-cyan-500/50 z-[100] shadow-2xl scale-90 group-hover:scale-100 origin-bottom">
            STAFF / YETKİLİ
          </div>
        </motion.button>
      )}

      {role === 'Moderatör' && (
        <motion.div
          whileHover={{ scale: 1.2 }}
          className="relative group cursor-pointer flex items-center justify-center p-0.5 outline-none"
        >
          <span className="text-[12px] drop-shadow-[0_0_8px_rgba(249,115,22,0.6)]">🛡️</span>
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-card-navy text-white text-[9px] font-black py-1.5 px-3 rounded-lg opacity-0 group-hover:opacity-100 transition-all pointer-events-none uppercase tracking-widest whitespace-nowrap border border-orange-500/50 z-[100] shadow-2xl scale-90 group-hover:scale-100 origin-bottom">
            MODERATÖR
          </div>
        </motion.div>
      )}
    </div>
  );
}
