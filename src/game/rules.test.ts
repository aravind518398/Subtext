import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignRolesAndWords,
  clampImposterCount,
  formatCountdown,
  generateRoomCode,
  normalizeRoomCode,
  parseCustomWordPairs,
  pickNonRepeatingPair,
  validatePlayerName,
} from './rules';

test('normalizeRoomCode strips spaces and uppercases characters', () => {
  assert.equal(normalizeRoomCode('  ab-12 c '), 'AB12C');
});

test('generateRoomCode produces 6-char unambiguous alphanumeric codes', () => {
  const code = generateRoomCode(() => 0.5);
  assert.equal(code.length, 6);
  assert.match(code, /^[A-Z2-9]{6}$/);
});

test('validatePlayerName rejects empty or too-short names and trims valid ones', () => {
  assert.equal(validatePlayerName('   ').valid, false);
  assert.equal(validatePlayerName('A').valid, false);
  const valid = validatePlayerName('  Alex   Rivera  ');
  assert.equal(valid.valid, true);
  assert.equal(valid.sanitized, 'Alex Rivera');
});

test('clampImposterCount guarantees majority players outnumber imposters', () => {
  assert.equal(clampImposterCount(3, 3), 1);
  assert.equal(clampImposterCount(2, 5), 2);
  assert.equal(clampImposterCount(5, 6), 2);
  assert.equal(clampImposterCount(0, 8), 1);
});

test('assignRolesAndWords deals words to all players and hides nothing unevenly', () => {
  const players = [
    { id: 'p1', name: 'Alice' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Charlie' },
    { id: 'p4', name: 'Dana' },
    { id: 'p5', name: 'Eli' },
  ];
  const { assignments, imposterIds } = assignRolesAndWords(
    players,
    1,
    { mainWord: 'Bicycle', imposterWord: 'Scooter' },
    () => 0.25
  );

  assert.equal(imposterIds.length, 1);
  assert.equal(Object.keys(assignments).length, 5);

  let imposterWordCount = 0;
  let mainWordCount = 0;
  for (const p of players) {
    if (assignments[p.id] === 'Scooter') imposterWordCount++;
    if (assignments[p.id] === 'Bicycle') mainWordCount++;
  }
  assert.equal(imposterWordCount, 1);
  assert.equal(mainWordCount, 4);
});

test('pickNonRepeatingPair avoids previously used words until pool is exhausted', () => {
  const pool = [
    { mainWord: 'Bicycle', imposterWord: 'Scooter' },
    { mainWord: 'Umbrella', imposterWord: 'Raincoat' },
  ];
  const used = new Set(['bicycle', 'scooter']);
  const picked = pickNonRepeatingPair(pool, used, () => 0);
  assert.deepEqual(picked, { mainWord: 'Umbrella', imposterWord: 'Raincoat' });
});

test('parseCustomWordPairs handles pipe, comma, slash, and hyphen delimiters', () => {
  const parsed = parseCustomWordPairs(
    'Espresso | Cold Brew\nSushi, Sashimi\nLaptop / Tablet\nWolf - Coyote\nInvalidLine'
  );
  assert.equal(parsed.length, 4);
  assert.deepEqual(parsed[0], { mainWord: 'Espresso', imposterWord: 'Cold Brew' });
  assert.deepEqual(parsed[3], { mainWord: 'Wolf', imposterWord: 'Coyote' });
});

test('formatCountdown formats seconds cleanly as MM:SS', () => {
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(65), '01:05');
  assert.equal(formatCountdown(180), '03:00');
});
