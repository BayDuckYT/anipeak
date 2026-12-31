import { getLevelInfo } from './gamification.js';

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
    case 'rank_up': {
      const derivedRankUps = [10, 25, 50, 75, 100].filter((lv) => levelInfo.level >= lv).length;
      return Math.max(derivedRankUps, numberFrom(profile, ['rank_up_count']) || 0);
    }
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
 * Verilen profil için henüz açılmamış ama koşulu sağlanmış tüm başarımları hesaplar.
 */
export function evaluateNewUnlocks(achievements = [], unlockedIdsInput = [], profile = null, userId = null) {
  if (!profile || !Array.isArray(achievements) || achievements.length === 0) return [];
  const unlockedSet = new Set(Array.from(unlockedIdsInput).map((id) => String(id)));
  const totalCount = achievements.length;
  const newUnlocks = [];

  for (const ach of achievements) {
    if (unlockedSet.has(String(ach.id))) continue;
    const met = achievementRequirementMet(ach, profile, {
      unlockedCount: unlockedSet.size + newUnlocks.length,
      totalCount,
    });
    if (met) {
      newUnlocks.push(userId ? { user_id: userId, achievement_id: ach.id } : ach);
      unlockedSet.add(String(ach.id));
    }
  }

  return newUnlocks;
}
