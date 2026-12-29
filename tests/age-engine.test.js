'use strict';

const assert = require('assert');
const eng = require('../public/js/age-engine.js');

// 1. Standard birthday example (Raviya)
const r1 = eng.calculateAge({
  birthDate: '2007-11-27',
  birthTime: null,
  timezone: 'Asia/Colombo',
  nowOverride: '2026-12-30T01:12:01+05:30',
});
assert.strictEqual(r1.valid, true);
assert.strictEqual(r1.isFuture, false);
assert.strictEqual(r1.daysMode.days, 6973);
assert.strictEqual(r1.yearsMode.years, 19);
assert.strictEqual(r1.yearsMode.months, 1);
assert.strictEqual(r1.yearsMode.days, 3);
assert.strictEqual(r1.stats.monthsSince, 229);
assert.strictEqual(r1.stats.weeksSince, 996);

// 2. Exact leap-year anniversary
const r2 = eng.calculateAge({
  birthDate: '2000-02-29',
  birthTime: '12:00',
  timezone: 'UTC',
  nowOverride: '2024-02-29T12:00:00Z',
});
assert.strictEqual(r2.yearsMode.years, 24);
assert.strictEqual(r2.yearsMode.months, 0);
assert.strictEqual(r2.yearsMode.days, 0);
assert.strictEqual(r2.yearsMode.hours, 0);
assert.strictEqual(r2.daysMode.days, 8766);

// 3. Timezone independence (Colombo vs New York at same UTC instant)
const ny = eng.calculateAge({
  birthDate: '2007-11-27',
  birthTime: '00:00',
  timezone: 'America/New_York',
  nowOverride: '2026-12-29T19:42:01Z',
});
assert.strictEqual(ny.daysMode.days, 6972);

// 4. Future date guard
const fut = eng.calculateAge({
  birthDate: '2035-01-01',
  timezone: 'Asia/Colombo',
  nowOverride: '2026-12-30T01:12:01+05:30',
});
assert.strictEqual(fut.isFuture, true);
assert.strictEqual(fut.daysMode.days, 0);

console.log('ALL AGE ENGINE TESTS PASSED (4/4)');
