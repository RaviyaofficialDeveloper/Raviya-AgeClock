'use strict';

const assert = require('assert');
const eng = require('../public/js/age-engine.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS: ${name}`);
}

console.log('Running Raviya AgeClock Age Calculation Engine Tests...\n');

// 1. User's exact benchmark: Nov 27, 2007 12:00 PM -> Dec 30, 2026 03:27:52 AM (Asia/Colombo)
test('Benchmark: 2007-11-27 12:00 PM -> 2026-12-30 03:27:52 AM Asia/Colombo', () => {
  const r = eng.calculateAge({
    birthDate: '2007-11-27',
    birthTime: '12:00',
    timezone: 'Asia/Colombo',
    nowOverride: '2026-12-30T03:27:52+05:30',
  });
  assert.strictEqual(r.valid, true);
  assert.strictEqual(r.isFuture, false);
  assert.strictEqual(r.formattedBirthTime, '12:00 PM');

  // Elapsed totals (DAYS mode & Statistics)
  assert.strictEqual(r.daysMode.days, 6972);
  assert.strictEqual(r.daysMode.hours, 15);
  assert.strictEqual(r.daysMode.minutes, 27);
  assert.strictEqual(r.daysMode.seconds, 52);

  assert.strictEqual(r.stats.secondsSince, 602436472);
  assert.strictEqual(r.stats.minutesSince, 10040607);
  assert.strictEqual(r.stats.hoursSince, 167343);
  assert.strictEqual(r.stats.daysSince, 6972);
  assert.strictEqual(r.stats.weeksSince, Math.floor(602436472 / 604800));
  assert.strictEqual(r.stats.monthsSince, 229);

  // Calendar breakdown (YEARS mode) — respects 12:00 PM birth time (does NOT round 2 -> 3)
  assert.strictEqual(r.yearsMode.years, 19);
  assert.strictEqual(r.yearsMode.months, 1);
  assert.strictEqual(r.yearsMode.days, 2);
  assert.strictEqual(r.yearsMode.hours, 15);
  assert.strictEqual(r.yearsMode.minutes, 27);
  assert.strictEqual(r.yearsMode.seconds, 52);
});

// 2. Default birth time (absent -> 12:00 AM / 00:00:00 in saved timezone)
test('Missing birthTime defaults to 12:00 AM (00:00:00)', () => {
  const r = eng.calculateAge({
    birthDate: '2007-11-27',
    birthTime: null,
    timezone: 'Asia/Colombo',
    nowOverride: '2026-12-30T03:27:52+05:30',
  });
  assert.strictEqual(r.hasBirthTime, false);
  assert.strictEqual(r.formattedBirthTime, null);
  assert.strictEqual(r.daysMode.days, 6973);
  assert.strictEqual(r.yearsMode.years, 19);
  assert.strictEqual(r.yearsMode.months, 1);
  assert.strictEqual(r.yearsMode.days, 3);
  assert.strictEqual(r.yearsMode.hours, 3);
  assert.strictEqual(r.yearsMode.minutes, 27);
  assert.strictEqual(r.yearsMode.seconds, 52);
});

// 3. Same-day birth time BEFORE vs AFTER current time
test('Same date: birth time after current time does not complete the day', () => {
  const before = eng.calculateAge({
    birthDate: '2007-11-27',
    birthTime: '12:00',
    timezone: 'Asia/Colombo',
    nowOverride: '2026-11-27T11:59:59+05:30',
  });
  assert.strictEqual(before.yearsMode.years, 18);
  assert.strictEqual(before.yearsMode.months, 11);
  assert.strictEqual(before.yearsMode.days, 30);
  assert.strictEqual(before.yearsMode.hours, 23);
  assert.strictEqual(before.yearsMode.minutes, 59);
  assert.strictEqual(before.yearsMode.seconds, 59);

  const exact = eng.calculateAge({
    birthDate: '2007-11-27',
    birthTime: '12:00',
    timezone: 'Asia/Colombo',
    nowOverride: '2026-11-27T12:00:00+05:30',
  });
  assert.strictEqual(exact.yearsMode.years, 19);
  assert.strictEqual(exact.yearsMode.months, 0);
  assert.strictEqual(exact.yearsMode.days, 0);
  assert.strictEqual(exact.yearsMode.hours, 0);
  assert.strictEqual(exact.yearsMode.minutes, 0);
  assert.strictEqual(exact.yearsMode.seconds, 0);
});

// 4. Leap-year birthday (Feb 29) in leap year & non-leap year (clamp Feb 29 -> Feb 28 policy)
test('Leap year Feb 29 anniversary policy (leap & non-leap years)', () => {
  const leap = eng.calculateAge({
    birthDate: '2000-02-29',
    birthTime: '12:00',
    timezone: 'UTC',
    nowOverride: '2024-02-29T12:00:00Z',
  });
  assert.strictEqual(leap.yearsMode.years, 24);
  assert.strictEqual(leap.yearsMode.months, 0);
  assert.strictEqual(leap.yearsMode.days, 0);
  assert.strictEqual(leap.daysMode.days, 8766);

  const nonLeapFeb28 = eng.calculateAge({
    birthDate: '2000-02-29',
    birthTime: '12:00',
    timezone: 'UTC',
    nowOverride: '2025-02-28T12:00:00Z',
  });
  assert.strictEqual(nonLeapFeb28.yearsMode.years, 25);
  assert.strictEqual(nonLeapFeb28.yearsMode.months, 0);
  assert.strictEqual(nonLeapFeb28.yearsMode.days, 0);

  const nonLeapMar1 = eng.calculateAge({
    birthDate: '2000-02-29',
    birthTime: '12:00',
    timezone: 'UTC',
    nowOverride: '2025-03-01T12:00:00Z',
  });
  assert.strictEqual(nonLeapMar1.yearsMode.years, 25);
  assert.strictEqual(nonLeapMar1.yearsMode.months, 0);
  assert.strictEqual(nonLeapMar1.yearsMode.days, 1);
});

// 5. Feb 28 & Mar 1 boundary
test('Feb 28 -> Mar 1 non-leap year vs leap year', () => {
  const rNonLeap = eng.calculateAge({
    birthDate: '2023-02-28',
    birthTime: '00:00',
    timezone: 'Asia/Colombo',
    nowOverride: '2023-03-01T00:00:00+05:30',
  });
  assert.strictEqual(rNonLeap.daysMode.days, 1);
  assert.strictEqual(rNonLeap.yearsMode.days, 1);

  const rLeap = eng.calculateAge({
    birthDate: '2024-02-28',
    birthTime: '00:00',
    timezone: 'Asia/Colombo',
    nowOverride: '2024-03-01T00:00:00+05:30',
  });
  assert.strictEqual(rLeap.daysMode.days, 2);
  assert.strictEqual(rLeap.yearsMode.days, 2);
});

// 6. Jan 31 -> Feb 28 / Feb 29 / Mar 1 (must NEVER produce negative days)
test('Jan 31 month-end transition across leap Feb and Mar 1', () => {
  const feb29 = eng.calculateAge({
    birthDate: '2024-01-31',
    birthTime: '00:00',
    timezone: 'UTC',
    nowOverride: '2024-02-29T00:00:00Z',
  });
  assert.strictEqual(feb29.yearsMode.months, 1);
  assert.strictEqual(feb29.yearsMode.days, 0);

  const mar1 = eng.calculateAge({
    birthDate: '2024-01-31',
    birthTime: '00:00',
    timezone: 'UTC',
    nowOverride: '2024-03-01T00:00:00Z',
  });
  assert.strictEqual(mar1.yearsMode.months, 1);
  assert.strictEqual(mar1.yearsMode.days, 1);
  assert.strictEqual(mar1.daysMode.days, 30);
});

// 7. Timezone independence: Asia/Colombo (+05:30) vs Asia/Singapore (+08:00) vs UTC vs America/New_York
test('Multiple IANA timezones at same UTC instant', () => {
  const instant = '2026-12-29T21:57:52Z'; // Colombo: Dec 30 03:27:52, Singapore: Dec 30 05:57:52, NY: Dec 29 16:57:52
  const col = eng.calculateAge({ birthDate: '2007-11-27', birthTime: '12:00', timezone: 'Asia/Colombo', nowOverride: instant });
  const sin = eng.calculateAge({ birthDate: '2007-11-27', birthTime: '12:00', timezone: 'Asia/Singapore', nowOverride: instant });
  const utc = eng.calculateAge({ birthDate: '2007-11-27', birthTime: '12:00', timezone: 'UTC', nowOverride: instant });
  const ny = eng.calculateAge({ birthDate: '2007-11-27', birthTime: '12:00', timezone: 'America/New_York', nowOverride: instant });

  assert.strictEqual(col.daysMode.days, 6972);
  assert.strictEqual(col.daysMode.hours, 15);
  assert.strictEqual(sin.daysMode.days, 6972);
  assert.strictEqual(sin.daysMode.hours, 17);
  assert.strictEqual(utc.daysMode.days, 6972);
  assert.strictEqual(utc.daysMode.hours, 9);
  assert.strictEqual(ny.daysMode.days, 6972);
  assert.strictEqual(ny.daysMode.hours, 4);
});

// 8. Daylight Saving Time (America/New_York spring forward 2024-03-10 is a 23-hour day)
test('DST spring-forward transition uses exact elapsed seconds (America/New_York)', () => {
  const r = eng.calculateAge({
    birthDate: '2024-03-10',
    birthTime: '00:00',
    timezone: 'America/New_York',
    nowOverride: '2024-03-11T00:00:00-04:00',
  });
  // Wall clock says 1 day, true physical elapsed time is 23 hours
  assert.strictEqual(r.stats.hoursSince, 23);
  assert.strictEqual(r.daysMode.days, 0);
  assert.strictEqual(r.daysMode.hours, 23);
  assert.strictEqual(r.yearsMode.days, 1);
});

// 9. Midnight boundary
test('Midnight boundary 23:59:59 -> 00:00:00', () => {
  const r1 = eng.calculateAge({
    birthDate: '2026-12-29',
    birthTime: '00:00',
    timezone: 'Asia/Colombo',
    nowOverride: '2026-12-29T23:59:59+05:30',
  });
  assert.strictEqual(r1.daysMode.days, 0);
  assert.strictEqual(r1.daysMode.hours, 23);
  assert.strictEqual(r1.daysMode.minutes, 59);
  assert.strictEqual(r1.daysMode.seconds, 59);

  const r2 = eng.calculateAge({
    birthDate: '2026-12-29',
    birthTime: '00:00',
    timezone: 'Asia/Colombo',
    nowOverride: '2026-12-30T00:00:00+05:30',
  });
  assert.strictEqual(r2.daysMode.days, 1);
  assert.strictEqual(r2.daysMode.hours, 0);
  assert.strictEqual(r2.daysMode.minutes, 0);
  assert.strictEqual(r2.daysMode.seconds, 0);
});

// 10. Future birthday guard (no negative values, provides countdown)
test('Future birth date produces zero elapsed values and positive countdown', () => {
  const fut = eng.calculateAge({
    birthDate: '2035-01-01',
    birthTime: '00:00',
    timezone: 'Asia/Colombo',
    nowOverride: '2026-12-30T03:27:52+05:30',
  });
  assert.strictEqual(fut.valid, true);
  assert.strictEqual(fut.isFuture, true);
  assert.strictEqual(fut.daysMode.days, 0);
  assert.strictEqual(fut.stats.secondsSince, 0);
  assert.ok(fut.countdown && fut.countdown.totalSeconds > 0);
});

// 11. Invalid calendar dates & invalid times are rejected cleanly
test('Invalid dates (e.g. 2023-02-29, 2024-13-01) and times (25:00) return valid: false', () => {
  assert.strictEqual(eng.calculateAge({ birthDate: '2023-02-29' }).valid, false);
  assert.strictEqual(eng.calculateAge({ birthDate: '2024-13-01' }).valid, false);
  assert.strictEqual(eng.calculateAge({ birthDate: '2007-11-27', birthTime: '25:00' }).valid, false);
});

console.log(`\nALL ${passed} AGE ENGINE TESTS PASSED!`);
