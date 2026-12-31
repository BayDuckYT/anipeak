import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, Send, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext.jsx';
import { useSEO } from '../hooks/useSEO';

const CONTACT_CARDS = [
  { title: 'Genel İletişim & Destek', desc: 'MahoraPeak İletişim Masası', accent: 'text-sky-300 bg-sky-500/12 border-sky-400/25', icon: Mail },
  { title: 'Hukuk & DMCA Masası', desc: 'FSEK / 5651 Yasal İnceleme', accent: 'text-violet-300 bg-violet-500/12 border-violet-400/25', icon: ShieldCheck },
  { title: 'İşbirlikleri & Sponsorluk', desc: 'Partnerlik & Tanıtım', accent: 'text-rose-300 bg-rose-500/12 border-rose-400/25', icon: Sparkles },
  { title: 'Teknik & Hata Bildirimi', desc: 'Sistem Operasyon Birimi', accent: 'text-amber-300 bg-amber-500/12 border-amber-400/25', icon: Wrench },
];

export default function Contact() {
  const { user } = useAuth();
  const [formData, setFormData] = useState({ name: '', email: '', subject: 'Genel İletişim', message: '' });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    setFormData((prev) => ({
      ...prev,
      name: prev.name || user.username || '',
      email: prev.email || user.email || '',
    }));
  }, [user?.username, user?.email]);

  useSEO({
    title: 'İletişim | MahoraPeak',
    description: 'MahoraPeak ile iletişime geç. Soru, destek, DMCA ve işbirliği taleplerini doğrudan ilet.',
    url: 'https://mahorapeak.com.tr/iletisim',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      subject: formData.subject,
      message: formData.message.trim(),
    };
    if (!payload.name || !payload.email || payload.message.length < 5) {
      setErrorMsg('Lütfen ad, geçerli e-posta ve en az 5 karakterli bir mesaj gir.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.from('contact_messages').insert([payload]);
      if (error) throw error;
      setSuccess(true);
      setFormData({
        name: user?.username || '',
        email: user?.email || '',
        subject: 'Genel İletişim',
        message: '',
      });
    } catch {
      setErrorMsg('Mesaj şu an iletilemedi. İnternet bağlantını kontrol edip tekrar dene veya Discord üzerinden ulaş.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#07060b] pt-24 pb-20 px-4 sm:px-6 text-slate-100">
      <div className="max-w-6xl mx-auto">
        <header className="text-center mb-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] text-violet-200">
            <Mail size={13} /> MahoraPeak · İletişim Masası
          </span>
          <h1 className="mt-4 text-3xl sm:text-5xl font-black tracking-tight text-white">
            İletişim <span className="bg-gradient-to-r from-violet-300 to-sky-300 bg-clip-text text-transparent">Merkezi</span>
          </h1>
          <p className="mt-3 text-slate-400 max-w-xl mx-auto text-sm sm:text-base">
            Konunu seç ve mesajını bırak. Tüm talepler doğrudan ilgili MahoraPeak birimine aktarılır.
          </p>
        </header>

        <div className="grid lg:grid-cols-3 gap-6 items-start">
          <div className="space-y-3">
            {CONTACT_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-white/[0.08] bg-[#0f0d18] p-5 flex items-center gap-4"
                >
                  <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${card.accent}`}>
                    <Icon size={20} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-extrabold text-white">{card.title}</h2>
                    <p className="text-xs text-slate-400 mt-0.5">{card.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <section className="lg:col-span-2 rounded-3xl border border-white/[0.09] bg-[#0f0d18] p-6 sm:p-9 shadow-2xl">
            {success ? (
              <div className="flex flex-col items-center justify-center text-center py-10">
                <div className="grid h-16 w-16 place-items-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 mb-5">
                  <CheckCircle2 size={34} />
                </div>
                <h2 className="text-2xl font-black text-white">Mesajın İletildi</h2>
                <p className="text-sm text-slate-400 mt-2 max-w-sm">
                  İletişim ekibimiz talebini aldı. En kısa sürede belirttiğin e-posta adresine dönüş yapılacak.
                </p>
                <button
                  type="button"
                  onClick={() => setSuccess(false)}
                  className="mt-6 rounded-xl border border-white/15 bg-white/[0.06] px-6 py-2.5 text-xs font-extrabold text-white hover:bg-white/10 transition"
                >
                  Yeni Mesaj Gönder
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {errorMsg && (
                  <div role="alert" className="flex items-center gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-200">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">Adınız</label>
                    <input
                      id="contact-name"
                      required
                      type="text"
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                      className="w-full rounded-xl border border-white/10 bg-[#08070f] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none"
                      placeholder="Adınız veya kullanıcı adınız"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">E-posta</label>
                    <input
                      id="contact-email"
                      required
                      type="email"
                      value={formData.email}
                      onChange={e => setFormData({ ...formData, email: e.target.value })}
                      className="w-full rounded-xl border border-white/10 bg-[#08070f] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none"
                      placeholder="ornek@eposta.com"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-subject" className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">Konu</label>
                  <select
                    id="contact-subject"
                    value={formData.subject}
                    onChange={e => setFormData({ ...formData, subject: e.target.value })}
                    className="w-full rounded-xl border border-white/10 bg-[#08070f] px-4 py-3 text-sm text-white focus:border-violet-400/60 focus:outline-none"
                  >
                    <option value="Genel İletişim">Genel İletişim</option>
                    <option value="DMCA & Telif Hakkı Bildirimi">DMCA &amp; Telif Hakkı Bildirimi</option>
                    <option value="Yasal & Hukuki Tebligat">Yasal &amp; Hukuki Tebligat</option>
                    <option value="Teknik Destek & Hata">Teknik Destek &amp; Hata</option>
                    <option value="Öneri & Geri Bildirim">Öneri &amp; Geri Bildirim</option>
                    <option value="İşbirlikleri & Sponsorluk">İşbirlikleri &amp; Sponsorluk</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">Mesajınız</label>
                  <textarea
                    id="contact-message"
                    required
                    rows={5}
                    value={formData.message}
                    onChange={e => setFormData({ ...formData, message: e.target.value })}
                    className="w-full rounded-xl border border-white/10 bg-[#08070f] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none resize-none"
                    placeholder="İletmek istediğiniz mesajı yazın…"
                  />
                </div>

                <button
                  disabled={loading}
                  type="submit"
                  className="w-full min-h-12 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 text-white font-extrabold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Send size={16} />
                  {loading ? 'Gönderiliyor…' : 'Mesajı Gönder'}
                </button>
              </form>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
