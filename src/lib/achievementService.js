import { supabase } from './supabaseClient';
import { getLevelInfo } from './gamification';

/**
 * 🌌 MAHORAPEAK KOZMİK BAŞARIM SİSTEMİ — ACHIEVEMENT ENGINE
 */

const CATEGORIES = {
  READING: 'Okuma',
  STREAK: 'İstikrar',
  GENRE: 'Tür',
  SOCIAL: 'Sosyal',
  RANK: 'Rütbe',
  LEGENDARY: 'Efsanevi'
};

const COUNTER_FIELDS = {
  answer: ['answers_count', 'answer_count'],
  profile_edit: ['profile_edits_count', 'profile_edit_count'],
  special: ['special_achievements_count', 'special_count'],
  special_time: ['special_time_reads', 'monday_8_read_count'],
  review: ['reviews_count', 'review_count'],
  fast_read: ['fast_reads_count', 'fast_read_count'],
  re_read: ['reread_count', 're_reads_count'],
  custom_list: ['custom_lists_count', 'lists_count'],
  no_skip: ['no_skip_count', 'no_skip_reads'],
  morning_streak: ['morning_read_days', 'morning_streak'],
  shares: ['shares_count', 'share_count'],
  series_complete: ['completed_series_count', 'series_completed'],
  friends: ['friends_count'],
  social_group: ['social_groups_count', 'social_group_count'],
  noon_read: ['noon_read_count', 'noon_reads'],
  author_count: ['authors_read_count', 'author_count'],
  avg_daily: ['avg_daily_chapters'],
  weekend_chapters: ['weekend_chapters'],
  influence: ['influence_count'],
  list_count: ['custom_lists_count', 'lists_count'],
  pages_in_one_go: ['max_pages_in_one_go'],
  rank_hold: ['rank_hold_days'],
  weekly_chapters: ['weekly_chapters'],
  mobile_read: ['mobile_chapters_read'],
  holiday_read: ['holiday_pages_read'],
  profile_views: ['profile_views'],
  comment_likes: ['comment_likes_received'],
  leaderboard: ['leaderboard_rank'],
  session_time: ['longest_read_session_minutes'],
  long_term_streak: ['longest_streak', 'max_streak'],
  daily_max: ['max_daily_chapters'],
  total_days: ['total_active_days'],
  precise_time: ['precise_time_reads'],
  pc_read: ['desktop_chapters_read'],
  browse_count: ['series_browsed'],
  daily_xp: ['daily_xp'],
  total_pages: ['total_pages_read', 'total_pages'],
  total_xp: ['xp', 'total_xp'],
};

const numberFrom = (profile, fields) => {
  for (const field of fields) {
    const value = Number(profile?.[field]);
    if (Number.isFinite(value)) return value;
  }
  return null;
};

function genreKeyForAchievement(achievement) {
  const text = `${achievement?.name || ''} ${achievement?.description || ''}`.toLocaleLowerCase('tr-TR');
  const genres = [
    ['slice of life', ['slice of life', 'dilim hayat', 'sakin hik']],
    ['historical', ['historical', 'tarihi', 'tarih']],
    ['horror', ['horror', 'korku']],
    ['sci-fi', ['sci-fi', 'bilim kurgu']],
    ['romance', ['romance', 'romantik']],
    ['adventure', ['adventure', 'macera']],
    ['isekai', ['isekai']],
    ['shonen', ['shonen']],
    ['seinen', ['seinen']],
    ['action', ['aksiyon', 'action']],
    ['psychological', ['psikolojik']],
    ['school', ['school', 'okul']],
    ['comedy', ['komedi', 'comedy']],
    ['drama', ['dram']],
    ['supernatural', ['doğaüstü', 'supernatural']],
    ['martial arts', ['dövüş sanat']],
    ['sports', ['spor']],
  ];
  return genres.find(([, terms]) => terms.some(term => text.includes(term)))?.[0] || null;
}

/** Return a real progress value when this achievement has a tracked metric. */
export function getAchievementProgressValue(achievement, profile, { unlockedCount = 0, totalCount = 0 } = {}) {
  const type = achievement?.requirement_type;
  const target = Number(achievement?.requirement_value) || 0;
  const levelInfo = getLevelInfo(profile?.xp || profile?.total_xp || 0, profile?.is_elite, profile?.active_plan_id);

  switch (type) {
    case 'total_chapters': return Number(profile?.total_chapters_read) || 0;
    case 'streak': return Math.max(Number(profile?.max_streak) || 0, Number(profile?.reading_streak) || 0, Number(profile?.current_streak) || 0);
    case 'level': return levelInfo.level;
    case 'rank_name': return profile?.rank_name === 'Ulusal Seviye Avcı' || levelInfo.level >= 100 ? 1 : 0;
    case 'rank_up': return levelInfo.level >= 10 ? Math.max(1, numberFrom(profile, ['rank_up_count']) || 0) : 0;
    case 'is_elite': return profile?.is_elite || profile?.active_plan_id ? 1 : 0;
    case 'discord_link':
    case 'discord_sync': return profile?.discord_id || profile?.discord_user_id ? 1 : 0;
    case 'discord_rank': return profile?.discord_rank || profile?.discord_role_id ? 1 : 0;
    case 'discord_rank_count': return numberFrom(profile, ['discord_rank_count', 'discord_roles_count']) ?? (profile?.discord_rank ? 1 : 0);
    case 'comments': return Number(profile?.comments_count) || 0;
    case 'likes': return Number(profile?.likes_count) || 0;
    case 'ratings': return Number(profile?.ratings_count) || 0;
    case 'genre_chapters': {
      const key = genreKeyForAchievement(achievement);
      const stats = profile?.genre_stats || {};
      const match = Object.entries(stats).find(([name]) => key && name.toLocaleLowerCase('tr-TR').includes(key));
      return match ? Number(match[1]) || 0 : 0;
    }
    case 'genre_count': {
      const key = genreKeyForAchievement(achievement);
      const stats = profile?.genre_series_stats || profile?.genre_count_stats || {};
      const match = Object.entries(stats).find(([name]) => key && name.toLocaleLowerCase('tr-TR').includes(key));
      return match ? Number(match[1]) || 0 : 0;
    }
    case 'diverse_genres': return Object.keys(profile?.genre_stats || {}).length;
    case 'account_age': {
      const age = Number(profile?.account_age_days);
      if (Number.isFinite(age)) return age;
      const createdAt = profile?.created_at || profile?.createdAt;
      return createdAt ? Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000)) : 0;
    }
    case 'completion_rate': return totalCount > 0 && unlockedCount >= totalCount - 1 ? target : unlockedCount;
    default: return numberFrom(profile, COUNTER_FIELDS[type] || []);
  }
}

export function achievementRequirementMet(achievement, profile, options = {}) {
  const current = getAchievementProgressValue(achievement, profile, options);
  return current !== null && current >= (Number(achievement?.requirement_value) || 0);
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
    const newUnlocks = [];

    const currentStats = { ...profile, ...updates, ...supplementalUpdates };

    for (const ach of achievements) {
      if (unlockedIds.has(ach.id)) continue;

      const met = achievementRequirementMet(ach, currentStats);

      if (met) {
        newUnlocks.push({
          user_id: userId,
          achievement_id: ach.id
        });
      }
    }

    // 4. Yeni başarımları veritabanına işle
    if (newUnlocks.length > 0) {
      const { error: insError } = await supabase.from('user_achievements').insert(newUnlocks);
      if (!insError) {
        return newUnlocks; // UI'da bildirim göstermek için dön
      }
    }

    return [];
  } catch (err) {
    console.error('[AchievementService] Hata:', err);
    return [];
  }
}

/**
 * Kullanıcının mevcut tüm istatistiklerini tarar ve hak ettiği başarıları topluca mühürler.
 * (Örn: Seviye 100 olan birinin eski seviye başarılarını otomatik alması için)
 */
export async function syncAllAchievements(userId) {
  if (!userId) return;

  try {
    const { data: profile } = await supabase.rpc('mahora_my_profile');
    const { data: unlocked } = await supabase.from('user_achievements').select('achievement_id').eq('user_id', userId);
    const { data: achievements } = await supabase.from('achievements').select('*');

    if (!profile || !achievements) return;

    const unlockedIds = new Set((unlocked || []).map(a => String(a.achievement_id)));
    const newUnlocks = [];

    const unlockedCount = unlockedIds.size;

    for (const ach of achievements) {
      if (unlockedIds.has(String(ach.id))) continue;

      const met = achievementRequirementMet(ach, profile, { unlockedCount, totalCount: achievements.length });

      if (met) {
        newUnlocks.push({ user_id: userId, achievement_id: ach.id });
      }
    }

    if (newUnlocks.length > 0) {
      await supabase.from('user_achievements').insert(newUnlocks);
      return newUnlocks;
    }
  } catch (err) {
    console.error('[AchievementService] Sync hatası:', err);
  }
}
