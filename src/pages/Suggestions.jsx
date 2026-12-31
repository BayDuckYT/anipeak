import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, MessageSquare, Send, User } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext.jsx';
import { useSEO } from '../hooks/useSEO';

export default function Suggestions() {
  const { user } = useAuth();
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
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
    title: 'Öneriler | MahoraPeak',
    description: 'MahoraPeak için seri, özellik ve iyileştirme önerilerini doğrudan ekibimize gönder.',
    url: 'https://mahorapeak.com.tr/oneriler',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      subject: 'Kullanıcı Önerisi',
      message: formData.message.trim(),
    };
    if (!payload.name || !payload.email || payload.message.length < 5) {
      setErrorMsg('Lütfen ad, e-posta ve en az 5 karakterli bir öneri yaz.');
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
        message: '',
      });
    } catch {
      setErrorMsg('Önerin şu an kaydedilemedi. Lütfen birazdan tekrar dene.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#07060b] pt-24 pb-20 px-4 sm:px-6 text-slate-100">
      <div className="max-w-3xl mx-auto">
        <header className="text-center mb-10">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-violet-400/25 bg-violet-500/10 text-violet-300">
            <MessageSquare size={26} />
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
            Kullanıcı <span className="bg-gradient-to-r from-violet-300 to-sky-300 bg-clip-text text-transparent">Öneri</span> Hattı
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-400 max-w-xl mx-auto">
            Görmek istediğin yeni serileri veya site geliştirme fikirlerini yaz, Erken Erişim yol haritamıza birlikte yön verelim.
          </p>
        </header>

        <section className="rounded-3xl border border-white/[0.09] bg-[#0f0d18] p-6 sm:p-10 shadow-2xl">
          {success ? (
            <div className="flex flex-col items-center justify-center text-center py-10">
              <div className="grid h-16 w-16 place-items-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 mb-5">
                <CheckCircle2 size={34} />
              </div>
              <h2 className="text-2xl font-black text-white">Önerin Kaydedildi</h2>
              <p className="text-sm text-slate-400 mt-2 max-w-sm">
                Katkın için teşekkürler! Ekibimiz önerini inceleyip değerlendirmeye alacak.
              </p>
              <button
                type="button"
                onClick={() => setSuccess(false)}
                className="mt-6 rounded-xl border border-white/15 bg-white/[0.06] px-6 py-2.5 text-xs font-extrabold text-white hover:bg-white/10 transition"
              >
                Yeni Öneri Gönder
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
                  <label htmlFor="sug-name" className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">
                    <User size={12} className="text-violet-400" /> Adınız
                  </label>
                  <input
                    id="sug-name"
                    required
                    type="text"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full rounded-xl border border-white/10 bg-[#08070f] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none"
                    placeholder="Adınız veya kullanıcı adınız"
                  />
                </div>
                <div>
                  <label htmlFor="sug-email" className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">
                    <Mail size={12} className="text-sky-400" /> E-posta
                  </label>
                  <input
                    id="sug-email"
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
                <label htmlFor="sug-msg" className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">
                  Öneriniz Nedir?
                </label>
                <textarea
                  id="sug-msg"
                  required
                  rows={5}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-[#08070f] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none resize-none"
                  placeholder="Eklenmesini istediğin seri, özellik veya geri bildirimin…"
                />
              </div>

              <button
                disabled={loading}
                type="submit"
                className="w-full min-h-12 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 text-white font-extrabold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Send size={16} />
                {loading ? 'Gönderiliyor…' : 'Öneriyi Gönder'}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
