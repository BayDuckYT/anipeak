import WalletDashboard from './WalletDashboard';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Wallet as WalletIcon, Sparkles, ShieldCheck, Zap, ArrowRight, CreditCard, Clock, History, ShoppingCart, Tag, AlertTriangle, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSEO } from '../hooks/useSEO';
import { supabase } from '../lib/supabaseClient';
import { useNavigate } from 'react-router-dom';

const AURA_PACKAGES = [
  { id: 1, aura: 25000, price: 25, popular: false, bonus: 0 },
  { id: 2, aura: 150000, price: 50, popular: false, bonus: '25K Bonus' },
  { id: 3, aura: 250000, price: 100, popular: true, bonus: '50K Bonus' },
  { id: 4, aura: 500000, price: 200, popular: false, bonus: '100K Bonus' },
  { id: 5, aura: 750000, price: 350, popular: false, bonus: '150K Bonus' },
  { id: 6, aura: 1250000, price: 500, popular: true, bonus: 'Yüksek Değer' }
];

export default function Wallet() {
  const { user, redeemPromoCode } = useAuth();
  const navigate = useNavigate();
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isGift, setIsGift] = useState(false);

  // Promo Kodu State'leri
  const [promoCode, setPromoCode] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoMsg, setPromoMsg] = useState(null);

  // İndirim Kuponu State'leri (Modal içi)
  const [discountCode, setDiscountCode] = useState('');
  const [discountLoading, setDiscountLoading] = useState(false);
  const [discountData, setDiscountData] = useState(null);
  const [discountMsg, setDiscountMsg] = useState(null);

  useEffect(() => {
    if (isModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isModalOpen]);

  useSEO({
    title: 'Cüzdanım - Aura Puanı',
    description: 'MahoraPeak sanal cüzdanınız. Aura Puanı bakiyenizi görüntüleyin ve yeni Aura Puanı satın alın.',
    url: 'https://mahorapeak.com.tr/cuzdan'
  });

  const handlePurchaseClick = (pkg) => {
    setSelectedPackage(pkg);
    setIsGift(false);
    setIsModalOpen(true);
  };

  const handleUsePromo = async () => {
    if (!user) {
      window.dispatchEvent(new CustomEvent('open-auth', { detail: 'login' }));
      return;
    }
    if (!promoCode.trim()) return;
    
    setPromoLoading(true);
    setPromoMsg(null);
    try {
      const result = await redeemPromoCode(promoCode, 'aura');
      setPromoMsg({ type: 'success', text: `${Number(result.amount).toLocaleString('tr-TR')} Aura eklendi.` });
      setPromoCode('');
    } catch (err) {
      setPromoMsg({ type: 'error', text: err.message });
    } finally {
      setPromoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#10111c]">
      <WalletDashboard user={user} packages={AURA_PACKAGES} onPurchase={handlePurchaseClick}
        onMarket={() => navigate('/market')} promoCode={promoCode} setPromoCode={setPromoCode}
        promoLoading={promoLoading} promoMsg={promoMsg} onPromo={handleUsePromo} />

      {/* Purchase Modal */}
      {createPortal(
        <AnimatePresence>
          {isModalOpen && selectedPackage && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { setIsModalOpen(false); setDiscountCode(''); setDiscountData(null); setDiscountMsg(null); }} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
            
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative z-10 w-full max-w-md max-h-[85vh] overflow-y-auto custom-scrollbar rounded-3xl bg-[#070511] border border-white/10 shadow-2xl"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-pink-500/20 blur-[50px] -translate-y-1/2 translate-x-1/2" />
              
              <div className="text-center space-y-4 relative z-10 p-8">
                <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center shadow-lg shadow-pink-500/30">
                  <CreditCard size={32} className="text-white" />
                </div>
                <h3 className="text-3xl font-black text-white uppercase tracking-tighter">Sipariş Oluştur</h3>
                <p className="text-slate-400 text-sm font-medium">
                  <strong className="text-white">{selectedPackage.aura.toLocaleString('tr-TR')} Aura Puanı</strong> satın almak üzeresiniz. İşlemi tamamlamak için lütfen Discord sunucumuza gelip destek talebi oluşturun.
                </p>
                
                <div className="bg-[#141414] border border-white/10 rounded-2xl p-6 my-6 shadow-inner">
                  <div className="flex justify-between items-center text-sm font-bold text-slate-400 mb-2">
                    <span>Paket:</span>
                    <span className="text-white">{selectedPackage.aura.toLocaleString('tr-TR')} Aura Puanı</span>
                  </div>
                  <div className="flex justify-between items-center text-xl font-black text-white">
                    <span>Tutar:</span>
                    {discountData ? (
                      <div className="flex flex-col items-end">
                        <span className="text-sm text-slate-500 line-through">{selectedPackage.price} TL</span>
                        <span className="text-pink-400">
                          {discountData.discount_type === 'percent' 
                            ? Math.max(0, Math.round(selectedPackage.price * (1 - discountData.discount_value / 100)))
                            : Math.max(0, selectedPackage.price - discountData.discount_value)
                          } TL
                        </span>
                        <span className="text-[9px] text-amber-400 font-bold mt-1">
                          {discountData.discount_type === 'percent' ? `%${discountData.discount_value} indirim` : `${discountData.discount_value} TL indirim`}
                        </span>
                      </div>
                    ) : (
                      <span className="text-pink-400">{selectedPackage.price} TL</span>
                    )}
                  </div>
                </div>

                {/* ── İNDİRİM KODU ALANI ── */}
                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 text-left">
                  <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <Tag size={12} /> İndirim Kodun Var Mı?
                  </p>
                  <div className="flex gap-2">
                    <input 
                      type="text"
                      value={discountCode}
                      onChange={(e) => setDiscountCode(e.target.value)}
                      placeholder="Örn: SEPETTE150"
                      className="flex-grow bg-[#070511] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm font-mono uppercase focus:border-amber-500/50 outline-none transition-all"
                    />
                    <button 
                      onClick={async () => {
                        if (!discountCode.trim()) return;
                        setDiscountLoading(true);
                        setDiscountMsg(null);
                        try {
                          const { data: dc, error } = await supabase.rpc('mahora_preview_discount', { p_code: discountCode.trim() });
                          if (error || !dc) throw new Error("Geçersiz veya bulunamayan kod.");
                          if (dc.expires_at && new Date(dc.expires_at) < new Date()) throw new Error("Bu kodun süresi dolmuş.");
                          if (dc.applies_to !== 'all' && dc.applies_to !== 'aura') throw new Error("Bu kod Aura paketleri için geçerli değil.");
                          if (dc.min_amount > 0 && selectedPackage.price < dc.min_amount) throw new Error(`Bu kod minimum ${dc.min_amount} TL tutarındaki siparişlerde geçerlidir.`);
                          
                          setDiscountData(dc);
                          setDiscountMsg({ type: 'success', text: 'İndirim kodu uygulandı!' });
                        } catch (err) {
                          setDiscountData(null);
                          setDiscountMsg({ type: 'error', text: err.message });
                        } finally {
                          setDiscountLoading(false);
                        }
                      }}
                      disabled={discountLoading}
                      className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      {discountLoading ? '...' : 'Uygula'}
                    </button>
                  </div>
                  {discountMsg && (
                    <div className={`mt-3 p-2.5 rounded-lg text-xs font-bold flex items-center gap-2 ${discountMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'}`}>
                      {discountMsg.type === 'success' ? <Check size={14} /> : <AlertTriangle size={14} />}
                      {discountMsg.text}
                    </div>
                  )}
                </div>

                {/* Hediye Et Checkbox */}
                <div className="my-6 px-2 text-left">
                  <label className="flex items-center gap-3 cursor-pointer group" onClick={() => setIsGift(!isGift)}>
                    <div className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-all ${isGift ? 'bg-gradient-to-r from-pink-500 to-purple-600 border-pink-500 text-white' : 'border-white/20 bg-white/5 group-hover:border-white/40'}`}>
                      {isGift && <ShieldCheck size={14} />}
                    </div>
                    <div>
                      <span className="block text-sm font-bold text-white group-hover:text-pink-300 transition-colors">Hediye Et (Başkası İçin Kod Al)</span>
                      <span className="block text-[10px] text-slate-500">Seçildiğinde Discord üzerinden bir hediye kodu oluşturulacaktır.</span>
                    </div>
                  </label>
                </div>

                <div className="flex gap-4">
                  <button onClick={() => { setIsModalOpen(false); setDiscountCode(''); setDiscountData(null); setDiscountMsg(null); }} className="flex-1 py-4 rounded-xl bg-white/5 text-slate-300 font-bold hover:bg-white/10 transition-all border border-white/10">
                    İptal
                  </button>
                  <a href="https://discord.gg/mahorapeak" target="_blank" rel="noopener noreferrer" className="flex-[2] py-4 rounded-xl bg-[#5865F2] text-white font-black hover:bg-[#4752C4] transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(88,101,242,0.3)]">
                    <svg width="20" height="20" viewBox="0 0 127.14 96.36" fill="currentColor"><path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.31,60,73.31,53s5-12.74,11.43-12.74S96.18,46,96.06,53,91.01,65.69,84.69,65.69Z"/></svg>
                    {isGift ? "HEDİYE KODU AL" : "DISCORD'A GİT"}
                  </a>
                </div>
              </div>
            </motion.div>
          </div>
        )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
