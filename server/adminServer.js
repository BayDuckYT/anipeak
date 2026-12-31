import express from 'express';
import cors from 'cors';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import multer from 'multer';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';
import { setupSecurityEngine, strictAuthLimiter } from './securityEngine.js';

dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), 'scraper', '.env'), override: false });

// SİSTEM AYARI: Dinleyici sınırını kaldır
process.setMaxListeners(0);

const app = express();
const PORT = 3001;
const LOGS_DIR = path.join(process.cwd(), 'admin', 'logs');
const SUGGESTIONS_FILE = path.join(LOGS_DIR, 'suggestions.txt');
const AVATARS_DIR = path.join(process.cwd(), 'public', 'assets', 'avatars');

// Log dizinlerini kontrol et
if (!fs.existsSync(LOGS_DIR)) {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
}
if (!fs.existsSync(SUGGESTIONS_FILE)) {
    fs.writeFileSync(SUGGESTIONS_FILE, '');
}

// INFINITY-GUARD - Siber Güvenlik Motorunu Başlat
setupSecurityEngine(app);
app.use(express.json({ limit: '128kb' }));
// Every management route requires a verified Supabase administrator session.
const serviceUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminClient = serviceUrl && serviceKey
    ? createClient(serviceUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;

app.use('/api/admin', async (req, res, next) => {
    if (!adminClient) return res.status(503).json({ error: 'Yönetim servisi yapılandırılmadı.' });
    const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: 'Oturum gerekli.' });
    try {
        const { data: auth, error: authError } = await adminClient.auth.getUser(token);
        if (authError || !auth?.user) return res.status(401).json({ error: 'Oturum doğrulanamadı.' });
        const { data: profile, error } = await adminClient.from('profiles').select('role').eq('id', auth.user.id).maybeSingle();
        if (error || !['Baş Admin', 'Yönetici'].includes(profile?.role)) {
            return res.status(403).json({ error: 'Yönetici yetkisi gerekli.' });
        }
        next();
    } catch {
        return res.status(503).json({ error: 'Oturum doğrulanamadı.' });
    }
});
app.use(express.static('public')); // Statik dosyaları servis et

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

// [PROFİL] - Avatar Yükleme
app.post('/api/admin/upload-avatar', upload.single('avatar'), async (req, res) => {
    console.log("📥 [AVATAR] Yeni yükleme isteği alındı.");
    try {
        if (!req.file) {
            console.warn("⚠️ [AVATAR] İstekte dosya bulunamadı.");
            return res.status(400).json({ error: 'Dosya seçilmedi.' });
        }
        
        console.log(`🖼️ [AVATAR] Dosya alındı: ${req.file.originalname} (${req.file.size} bytes)`);

        // Klasör kontrolü
        if (!fs.existsSync(AVATARS_DIR)) {
            console.log("📁 [AVATAR] Upload dizini oluşturuluyor...");
            fs.mkdirSync(AVATARS_DIR, { recursive: true });
        }

        const fileName = `avatar_${Date.now()}.webp`;
        const filePath = path.join(AVATARS_DIR, fileName);

        console.log("⚙️ [AVATAR] Görsel işleniyor (Sharp)...");
        await sharp(req.file.buffer)
            .resize(512, 512, { fit: 'cover' })
            .webp({ quality: 80 })
            .toFile(filePath);

        const relativeUrl = `/assets/avatars/${fileName}`;
        console.log(`✅ [AVATAR] Başarıyla kaydedildi: ${fileName}`);
        res.json({ success: true, url: relativeUrl });
    } catch (err) {
        console.error('❌ [AVATAR-HATASI]:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// [SİSTEM] - Taslak Durumu (Git Status)
app.get('/api/admin/staging', (req, res) => {
    try {
        const status = execSync('git status -s').toString();
        res.json({ success: true, status: status || 'Sistem Durumu: Her şey güncel.' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// [SİSTEM] - Değişiklik Önerisi
app.post('/api/admin/propose', (req, res) => {
    const { title } = req.body;
    if (!title) return res.status(400).json({ error: 'Başlık eksik.' });
    
    try {
        const proposalFile = path.join(LOGS_DIR, 'proposed_changes.json');
        fs.writeFileSync(proposalFile, JSON.stringify({ title, date: new Date().toLocaleString('tr-TR') }));
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// [SİSTEM] - Öneriyi Getir
app.get('/api/admin/get-proposal', (req, res) => {
    try {
        const proposalFile = path.join(LOGS_DIR, 'proposed_changes.json');
        if (fs.existsSync(proposalFile)) {
            const data = JSON.parse(fs.readFileSync(proposalFile, 'utf8'));
            res.json(data);
        } else {
            res.json({ title: 'Yeni Değişiklik Tespit Edilmedi' });
        }
    } catch (err) {
        res.json({ title: 'Analiz Hatası' });
    }
});

// [SİSTEM] - Yayınlama (Git Push)
// Deployments can include unrelated local files. Run them through the release process.
app.post(['/api/admin/deploy', '/api/admin/rollback'], (_req, res) => {
    res.status(503).json({ error: 'Yayınlama işlemini sürüm yönetimi üzerinden yapın.' });
});

// [ÖNERİ] - Öneriyi Kaydet
app.post('/api/admin/suggest', (req, res) => {
    const { user, email, message } = req.body;
    if (!user || !message) return res.status(400).json({ error: 'Eksik veri: İsim ve mesaj gerekli.' });

    const date = new Date().toLocaleString('tr-TR');
    const entry = `[${date}][${user}][${email || 'E-posta Yok'}]: ${message}\n`;

    try {
        fs.appendFileSync(SUGGESTIONS_FILE, entry);
        res.json({ success: true, message: 'Öneriniz yönetime ulaştı!' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// [ÖNERİ] - Önerileri Oku
app.get('/api/admin/suggestions', (req, res) => {
    try {
        const content = fs.readFileSync(SUGGESTIONS_FILE, 'utf-8');
        res.json({ success: true, content });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// [PROXY] - Discord CDN Tüneli (VPN'siz erişim için)
app.get('/api/proxy', async (req, res) => {
    const targetUrl = req.query.url;
    let parsed;
    try { parsed = new URL(String(targetUrl || '')); } catch { return res.status(400).send('Geçersiz URL.'); }
    if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password ||
        !['cdn.discordapp.com', 'media.discordapp.net'].includes(parsed.hostname)) {
        return res.status(400).send('Bu adres desteklenmiyor.');
    }

    try {
        console.log(`🔗 [PROXY] İstek: ${targetUrl.substring(0, 50)}...`);
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 saniye timeout

        const response = await fetch(targetUrl, {
            signal: controller.signal,
            redirect: 'error',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.9',
                'Cache-Control': 'no-cache',
                'Pragma': 'no-cache',
                'Referer': 'https://discord.com/'
            }
        });


        if (!response.ok) throw new Error(`Discord Hatası: ${response.status} ${response.statusText}`);

        const contentType = (response.headers.get('content-type') || '').split(';')[0].toLowerCase();
        if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif', 'video/mp4', 'video/webm'].includes(contentType)) {
            clearTimeout(timeoutId);
            return res.status(415).send('Desteklenmeyen dosya türü.');
        }
        res.setHeader('Content-Type', contentType);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        
        // 24 Saatlik Önbellek Mühürlemesi
        res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=43200');

        if (Number(response.headers.get('content-length') || 0) > 20 * 1024 * 1024) {
            return res.status(413).send('Dosya çok büyük.');
        }
        const chunks = [];
        let size = 0;
        for await (const chunk of response.body) {
            size += chunk.length;
            if (size > 20 * 1024 * 1024) {
                controller.abort();
                return res.status(413).send('Dosya çok büyük.');
            }
            chunks.push(Buffer.from(chunk));
        }
        const buffer = Buffer.concat(chunks);
        clearTimeout(timeoutId);
        res.send(buffer);
    } catch (err) {
        console.error('❌ [PROXY-HATASI]:', err.message);
        res.status(500).send('Proxy üzerinden veri çekilemedi.');
    }
});

// [KULLANICI] - Şifre Değiştirme (Supabase Admin Auth API)
app.post('/api/admin/change-password', async (req, res) => {
    try {
        const { target_user_id, new_password } = req.body || {};
        if (!target_user_id || !new_password || new_password.length < 6) {
            return res.status(400).json({ error: 'target_user_id ve en az 6 karakterli new_password zorunludur.' });
        }
        const { createClient } = await import('@supabase/supabase-js');
        const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://yrcrgkdikkaeccikdzvw.supabase.co';
        const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
        
        const sbAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
        const { data, error } = await sbAdmin.auth.admin.updateUserById(target_user_id, {
            password: new_password
        });
        if (error) {
            return res.status(500).json({ error: error.message });
        }
        res.json({ success: true, user: data.user });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// [KULLANICI] - Profil Güncelleme (Auth & Profiles Senkronize)
app.post('/api/admin/update-user', async (req, res) => {
    try {
        const { target_user_id, updates } = req.body || {};
        if (!target_user_id || !updates) {
            return res.status(400).json({ error: 'target_user_id ve updates zorunludur.' });
        }
        const { createClient } = await import('@supabase/supabase-js');
        const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://yrcrgkdikkaeccikdzvw.supabase.co';
        const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

        const sbAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
        if (updates.email) {
            await sbAdmin.auth.admin.updateUserById(target_user_id, { email: updates.email });
        }

        const { data, error } = await sbAdmin.from('profiles').update(updates).eq('id', target_user_id).select();
        if (error) {
            return res.status(500).json({ error: error.message });
        }

        // XP, seviye veya plan güncellendiyse hedef kullanıcının hak ettiği tüm başarımları anında mühürle
        let unlockedAchievementsCount = 0;
        if (data?.[0] && (updates.xp !== undefined || updates.active_plan_id !== undefined || updates.is_elite !== undefined || updates.role !== undefined)) {
            try {
                const { evaluateNewUnlocks } = await import('../src/lib/achievementEvaluator.js');
                const [{ data: allAch }, { data: existingAch }] = await Promise.all([
                    sbAdmin.from('achievements').select('*'),
                    sbAdmin.from('user_achievements').select('achievement_id').eq('user_id', target_user_id),
                ]);
                const unlockedIds = (existingAch || []).map((r) => String(r.achievement_id));
                const toInsert = evaluateNewUnlocks(allAch || [], unlockedIds, data[0], target_user_id);
                if (toInsert.length > 0) {
                    const { error: upsertErr } = await sbAdmin
                        .from('user_achievements')
                        .upsert(toInsert, { onConflict: 'user_id,achievement_id', ignoreDuplicates: true });
                    if (upsertErr) {
                        for (const row of toInsert) {
                            await sbAdmin.from('user_achievements').insert(row);
                        }
                    }
                    unlockedAchievementsCount = toInsert.length;
                }
            } catch (achErr) {
                console.warn('[AdminServer] Başarım eşitleme uyarısı:', achErr.message);
            }
        }

        res.json({ success: true, data, unlockedAchievementsCount });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(PORT, process.env.HOST || '127.0.0.1', () => {
    console.log(`\n\x1b[35m%s\x1b[0m`, `⚓ MAHORAPEAK YÖNETİM MERKEZİ AKTİF ⚓`);
    console.log(`\x1b[36m%s\x1b[0m`, `Port: ${PORT}`);
    console.log(`\x1b[90m%s\x1b[0m`, `-----------------------------------------`);
});
