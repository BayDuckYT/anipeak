import { supabase } from './supabaseClient';
import {
  getAchievementProgressValue,
  achievementRequirementMet,
  evaluateNewUnlocks,
} from './achievementEvaluator.js';

export { getAchievementProgressValue, achievementRequirementMet, evaluateNewUnlocks };

async function persistUnlocks(client, rows) {
  if (!rows.length) return [];
  const { error: upsertErr } = await client
    .from('user_achievements')
    .upsert(rows, { onConflict: 'user_id,achievement_id', ignoreDuplicates: true });

  if (!upsertErr) return rows;

  const inserted = [];
  for (const row of rows) {
    const { error: singleErr } = await client.from('user_achievements').insert(row);
    if (!singleErr || singleErr.code === '23505') {
      if (!singleErr) inserted.push(row);
    } else {
      console.warn('[AchievementService] Mühür eklenemedi:', row.achievement_id, singleErr.message);
    }
  }
  return inserted;
}

/**
 * Kullanıcının istatistiklerini günceller ve başarımları kontrol eder
 */
export async function trackActivity(userId, type, value = 1, extra = {}) {
  if (!userId) return;

  try {
    // 1. Mevcut istatistikleri ve kazanılmış başarıları çek
    const { data: profile, error: pError } = await supabase
      .rpc('mahora_my_profile');

    if (pError) throw pError;

    const { data: unlocked, error: uError } = await supabase
      .from('user_achievements')
      .select('achievement_id')
      .eq('user_id', userId);

    if (uError) throw uError;

    const unlockedIds = new Set(unlocked.map(a => a.achievement_id));
    const updates = {};
    const supplementalUpdates = {};
    let shouldUpdateProfile = false;

    // 2. Aksiyon tipine göre istatistikleri güncelle
    switch (type) {
      case 'read_chapter':
        updates.total_chapters_read = (profile.total_chapters_read || 0) + 1;
        
        // Streak Kontrolü
        const today = new Date().toISOString().split('T')[0];
        const lastActive = profile.last_read_date || profile.last_active_date;
        const existingStreak = Math.max(Number(profile.reading_streak) || 0, Number(profile.current_streak) || 0);
        
        if (lastActive !== today) {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yesterdayStr = yesterday.toISOString().split('T')[0];
          
          if (lastActive === yesterdayStr) {
            updates.current_streak = existingStreak + 1;
          } else {
            updates.current_streak = 1;
          }
          updates.last_active_date = today;
          updates.last_read_date = today;
          updates.reading_streak = updates.current_streak;
          if (updates.current_streak > (profile.max_streak || 0)) {
            updates.max_streak = updates.current_streak;
          }
        }
        
        // Tür İstatistikleri
        if (extra.genres && Array.isArray(extra.genres)) {
          const stats = profile.genre_stats || {};
          extra.genres.forEach(g => {
            const genre = String(g || '').trim();
            if (genre) stats[genre] = (stats[genre] || 0) + 1;
          });
          updates.genre_stats = stats;
        }

        if (Number(extra.pages) > 0) {
          supplementalUpdates.total_pages_read = (Number(profile.total_pages_read) || 0) + Number(extra.pages);
        }

        shouldUpdateProfile = true;
        break;

      case 'comment':
        updates.comments_count = (profile.comments_count || 0) + 1;
        shouldUpdateProfile = true;
        break;

      case 'like':
        updates.likes_count = (profile.likes_count || 0) + 1;
        shouldUpdateProfile = true;
        break;

      case 'rating':
        supplementalUpdates.ratings_count = (profile.ratings_count || 0) + 1;
        shouldUpdateProfile = true;
        break;

      case 'level_up':
        // Seviye zaten profile yansıdığı için burada sadece kontrol tetiklenir
        break;
    }

    // Profili güncelle
    if (shouldUpdateProfile) {
      if (Object.keys(updates).length) {
        const { error } = await supabase.from('profiles').update(updates).eq('id', userId);
        if (error) throw error;
      }
      if (Object.keys(supplementalUpdates).length) {
        const { error: supplementalError } = await supabase.from('profiles').update(supplementalUpdates).eq('id', userId);
        if (supplementalError) console.warn('[AchievementService] Ek sayaç kaydedilemedi:', supplementalError.message);
      }
    }

    // 3. BAŞARIM KONTROLÜ (Tüm kilitli başarımları tara)
    const { data: achievements } = await supabase.from('achievements').select('*');
    const currentStats = { ...profile, ...updates, ...supplementalUpdates };
    const newUnlocks = evaluateNewUnlocks(achievements || [], unlockedIds, currentStats, userId);

    // 4. Yeni başarımları veritabanına güvenli şekilde işle
    if (newUnlocks.length > 0) {
      return await persistUnlocks(supabase, newUnlocks);
    }

    return [];
  } catch (err) {
    console.error('[AchievementService] Hata:', err);
    return [];
  }
}

/**
 * Kullanıcının mevcut tüm istatistiklerini tarar ve hak ettiği başarıları topluca mühürler.
 * (Örn: Seviye 90 olan birinin altındaki 10, 25, 50, 75 seviye & rütbe başarılarını otomatik alması için)
 */
export async function syncAllAchievements(userId, profileOverride = null) {
  if (!userId) return [];

  try {
    let profile = profileOverride;
    if (!profile) {
      const { data: rpcProfile, error: rpcErr } = await supabase.rpc('mahora_my_profile');
      if (!rpcErr && rpcProfile) {
        profile = Array.isArray(rpcProfile) ? rpcProfile[0] : rpcProfile;
      } else {
        const { data: directProfile } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
        profile = directProfile;
      }
    }

    const [{ data: unlocked }, { data: achievements }] = await Promise.all([
      supabase.from('user_achievements').select('achievement_id').eq('user_id', userId),
      supabase.from('achievements').select('*'),
    ]);

    if (!profile || !achievements?.length) return [];

    const unlockedIds = (unlocked || []).map((a) => String(a.achievement_id));
    const newUnlocks = evaluateNewUnlocks(achievements, unlockedIds, profile, userId);

    if (newUnlocks.length > 0) {
      return await persistUnlocks(supabase, newUnlocks);
    }
    return [];
  } catch (err) {
    console.error('[AchievementService] Sync hatası:', err);
    return [];
  }
}
