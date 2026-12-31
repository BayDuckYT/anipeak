import test from 'node:test';
import assert from 'node:assert/strict';
import { getAchievementPresentation } from '../src/data/achievementPresentation.js';

test('replaces awkward legacy achievement titles and descriptions', () => {
  const result = getAchievementPresentation({
    id: 'legacy-1',
    name: 'Pazartesi Sendromu Yok',
    description: "Pazartesi sabahı 08:00'de bölüm oku.",
    requirement_value: 1,
  });

  assert.equal(result.name, 'Pazartesi Nöbeti');
  assert.equal(result.description, 'Pazartesi günü saat 08.00’de bir bölüm oku.');
  assert.equal(result.id, 'legacy-1');
});

test('removes profanity from remaining legacy copy without changing clean titles', () => {
  const result = getAchievementPresentation({
    name: 'Yılın Okuru',
    description: 'Hesabın 1 yıllık oldu amk!',
  });

  assert.equal(result.name, 'Yılın Okuru');
  assert.equal(result.description, 'Hesabın 1 yıllık oldu!');
});
