import test from 'node:test';
import assert from 'node:assert/strict';
import { getLevelInfo, getXPForLevel } from '../src/lib/gamification.js';
import { evaluateNewUnlocks, getAchievementProgressValue } from '../src/lib/achievementEvaluator.js';

const RANK_ACHIEVEMENTS = [
  { id: 'lv-10', name: 'Yükseliş Başladı', category: 'Rütbe', requirement_type: 'level', requirement_value: 10 },
  { id: 'lv-25', name: 'Çaylaklıktan Çıkış', category: 'Rütbe', requirement_type: 'level', requirement_value: 25 },
  { id: 'lv-50', name: 'Üstün Avcı', category: 'Rütbe', requirement_type: 'level', requirement_value: 50 },
  { id: 'lv-75', name: 'Kadim Güç', category: 'Rütbe', requirement_type: 'level', requirement_value: 75 },
  { id: 'lv-100', name: 'Mahora Hükümdarı', category: 'Rütbe', requirement_type: 'level', requirement_value: 100 },
  { id: 'rank-up-1', name: 'İlk Rütbe', category: 'Rütbe', requirement_type: 'rank_up', requirement_value: 1 },
  { id: 'rank-up-3', name: 'Rütbe Ustası', category: 'Rütbe', requirement_type: 'rank_up', requirement_value: 3 },
];

test('a level 90 profile automatically unlocks all level and rank achievements below 90', () => {
  const xpFor90 = getXPForLevel(90);
  const info = getLevelInfo(xpFor90);
  assert.equal(info.level, 90);

  const profile = { id: 'user-90', xp: xpFor90 };
  const unlocks = evaluateNewUnlocks(RANK_ACHIEVEMENTS, [], profile, profile.id);
  const ids = unlocks.map((u) => u.achievement_id);

  assert.deepEqual(ids, ['lv-10', 'lv-25', 'lv-50', 'lv-75', 'rank-up-1', 'rank-up-3']);
  assert.equal(ids.includes('lv-100'), false);
  assert.equal(getAchievementProgressValue(RANK_ACHIEVEMENTS[5], profile), 4);
});

test('a level 100 profile unlocks every level achievement including level 100 without duplicating already-owned ones', () => {
  const profile = { id: 'user-100', xp: getXPForLevel(100) };
  const alreadyUnlocked = ['lv-10', 'lv-25'];
  const unlocks = evaluateNewUnlocks(RANK_ACHIEVEMENTS, alreadyUnlocked, profile, profile.id);
  const ids = unlocks.map((u) => u.achievement_id);

  assert.deepEqual(ids, ['lv-50', 'lv-75', 'lv-100', 'rank-up-1', 'rank-up-3']);
});
