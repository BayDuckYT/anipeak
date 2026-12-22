import React from 'react';
import { Wallet, Sparkles, Gem, ShoppingBag, Ticket, History, ArrowUpRight, ArrowDownLeft, ArrowRight, Star, Layers, Clock } from 'lucide-react';
import './wallet-dashboard.css';

export default function WalletDashboard({ user, packages, onPurchase, onMarket, promoCode, setPromoCode, promoLoading, promoMsg, onPromo }) {
  const history = Array.isArray(user?.wallet_history) ? user.wallet_history : [];
  const balance = Number(user?.aura) || 0;
  const format = value => Number(value).toLocaleString('tr-TR');
  return (
    <div className="wallet-dashboard">
      <div className="wallet-dashboard-inner">
        <header className="wallet-intro">
          <div className="wallet-intro-copy">
            <div className="wallet-eyebrow"><Wallet size={15} /> MahoraPeak cüzdan</div>
            <h1>Cüzdanım</h1>
            <p>Aura bakiyeni, paketlerini ve son işlemlerini tek yerden yönet.</p>
            <button className="wallet-secondary" onClick={onMarket}><ShoppingBag size={16} /> Aura Market <ArrowRight size={15} /></button>
          </div>
          <div className="wallet-balance">
            <div className="wallet-balance-top"><span>Mevcut bakiye</span><Gem size={21} /></div>
            <div className="wallet-balance-value">{format(balance)} <small>Aura</small></div>
            <div className="wallet-balance-foot"><span className="wallet-dot" /> {user ? 'Hesap bakiyesi' : 'Giriş yaparak bakiyeni gör'}</div>
          </div>
        </header>

        <section className="wallet-section">
          <div className="wallet-section-title"><div><div className="wallet-eyebrow"><Layers size={15} /> Paketler</div><h2>Aura paketleri</h2></div></div>
          <div className="wallet-packages">
            {packages.map(pkg => (
              <article key={pkg.id} className={'wallet-package' + (pkg.popular ? ' popular' : '')}>
                <div className="wallet-package-top"><div className="wallet-gem"><Gem size={24} /></div>{pkg.popular && <span className="wallet-popular"><Star size={12} /> Öne çıkan</span>}</div>
                <h3>{format(pkg.aura)} <small>Aura</small></h3>
                <p>{pkg.bonus || 'Başlangıç paketi'}</p>
                <button onClick={() => onPurchase(pkg)}><span>{format(pkg.price)} TL</span><ArrowRight size={17} /></button>
              </article>
            ))}
          </div>
        </section>

        <section className="wallet-promo">
          <div className="wallet-promo-icon"><Ticket size={22} /></div>
          <div className="wallet-promo-copy"><h2>Aura kodu kullan</h2><p>Kodunu girerek Aura puanını bakiyene ekle.</p></div>
          <form onSubmit={e => { e.preventDefault(); onPromo(); }}>
            <input aria-label="Aura kodu" value={promoCode} onChange={e => setPromoCode(e.target.value)} placeholder="Aura kodu" />
            <button disabled={promoLoading || !promoCode.trim()}>{promoLoading ? 'Bekle...' : 'Kullan'}</button>
          </form>
          {promoMsg && <p role="status" className={'wallet-message ' + promoMsg.type}>{promoMsg.text}</p>}
        </section>

        <section className="wallet-section">
          <div className="wallet-section-title"><div><div className="wallet-eyebrow"><History size={15} /> Geçmiş</div><h2>Son işlemler</h2></div></div>
          <div className="wallet-history">
            {history.length ? history.map((item, index) => {
              const amount = String(item.amount ?? '');
              const incoming = amount.startsWith('+');
              const Icon = incoming ? ArrowDownLeft : ArrowUpRight;
              return <div className="wallet-history-row" key={item.id ?? index}>
                <div className={'wallet-history-icon ' + (incoming ? 'incoming' : '')}><Icon size={18} /></div>
                <div className="wallet-history-description"><strong>{item.action || 'Aura işlemi'}</strong><span><Clock size={12} /> {item.date || 'Tarih belirtilmemiş'}</span></div>
                <b className={incoming ? 'incoming' : ''}>{amount} <small>Aura</small></b>
              </div>;
            }) : <div className="wallet-empty"><History size={22} /><span>Henüz işlem geçmişi bulunmuyor.</span></div>}
          </div>
        </section>
      </div>
    </div>
  );
}
