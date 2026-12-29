/**
 * Raviya AgeClock — Exact Live Age Calculation Engine
 * Powered by Luxon (with deterministic leap-year, month-length & timezone math)
 *
 * Modes:
 *  - DAYS: Total elapsed days + remaining hours, minutes, seconds
 *  - YEARS: Exact calendar years, months, days (+ live HH:MM:SS sub-ticker)
 */

(function (global) {
  'use strict';

  const DEFAULT_TZ = 'Asia/Colombo';

  function getLuxon() {
    if (global.luxon && global.luxon.DateTime) {
      return global.luxon;
    }
    return null;
  }

  /**
   * Normalizes optional birthTime ("HH:mm" or "HH:mm:ss") to "HH:mm:ss".
   */
  function normalizeBirthTime(birthTime) {
    if (!birthTime || typeof birthTime !== 'string' || !birthTime.trim()) {
      return '00:00:00';
    }
    const parts = birthTime.trim().split(':');
    const hh = String(parts[0] || '00').padStart(2, '0');
    const mm = String(parts[1] || '00').padStart(2, '0');
    const ss = String(parts[2] || '00').padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  /**
   * Validates an IANA timezone string using Luxon or Intl fallback.
   */
  function resolveTimezone(tz) {
    const candidate = (tz && String(tz).trim()) || DEFAULT_TZ;
    const lx = getLuxon();
    if (lx) {
      const test = lx.DateTime.now().setZone(candidate);
      return test.isValid ? candidate : DEFAULT_TZ;
    }
    try {
      Intl.DateTimeFormat(undefined, { timeZone: candidate });
      return candidate;
    } catch {
      return DEFAULT_TZ;
    }
  }

  /**
   * Exact age calculation using Luxon DateTime.
   * Accepts an optional nowOverride (Luxon DateTime or ISO string or Date) for testing.
   */
  function calculateAge({ birthDate, birthTime, timezone, nowOverride } = {}) {
    const lx = getLuxon();
    const zone = resolveTimezone(timezone);
    const timeStr = normalizeBirthTime(birthTime);
    const hasBirthTime = Boolean(birthTime && String(birthTime).trim());

    if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      return { valid: false, error: 'Please provide a valid date of birth.' };
    }

    if (!lx) {
      return calculateAgeNative({ birthDate, timeStr, hasBirthTime, zone, nowOverride });
    }

    const { DateTime } = lx;
    const birth = DateTime.fromISO(`${birthDate}T${timeStr}`, { zone });

    if (!birth.isValid) {
      return { valid: false, error: 'Invalid birth date or time.' };
    }

    let now;
    if (nowOverride) {
      if (DateTime.isDateTime(nowOverride)) {
        now = nowOverride.setZone(zone);
      } else if (nowOverride instanceof Date) {
        now = DateTime.fromJSDate(nowOverride, { zone });
      } else {
        now = DateTime.fromISO(String(nowOverride), { zone });
      }
    } else {
      now = DateTime.now().setZone(zone);
    }

    const elapsedMs = now.toMillis() - birth.toMillis();

    const formattedBirthDate = birth.toFormat('cccc, LLLL d, yyyy');
    const formattedBirthTime = hasBirthTime ? birth.toFormat('hh:mm a') : null;

    // Future birth date guard
    if (elapsedMs < 0) {
      return {
        valid: true,
        isFuture: true,
        zone,
        hasBirthTime,
        birthISO: birth.toISO(),
        formattedBirthDate,
        formattedBirthTime,
        daysMode: { days: 0, hours: 0, minutes: 0, seconds: 0 },
        yearsMode: { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0 },
        stats: {
          monthsSince: 0,
          weeksSince: 0,
          daysSince: 0,
          hoursSince: 0,
          minutesSince: 0,
          secondsSince: 0,
        },
        summaryText: 'Birth date is in the future',
      };
    }

    // 1. Exact elapsed totals (DAYS mode + Life Statistics)
    const totalSeconds = Math.floor(elapsedMs / 1000);
    const totalMinutes = Math.floor(totalSeconds / 60);
    const totalHours = Math.floor(totalMinutes / 60);
    const totalDays = Math.floor(totalHours / 24);
    const totalWeeks = Math.floor(totalDays / 7);

    const remHours = totalHours % 24;
    const remMinutes = totalMinutes % 60;
    const remSeconds = totalSeconds % 60;

    // 2. Exact calendar YEARS / MONTHS / DAYS calculation
    let years = now.year - birth.year;
    if (birth.plus({ years }).toMillis() > now.toMillis()) {
      years -= 1;
    }
    if (years < 0) years = 0;

    let afterYears = birth.plus({ years });
    let months = (now.year - afterYears.year) * 12 + (now.month - afterYears.month);
    while (months > 0 && birth.plus({ years, months }).toMillis() > now.toMillis()) {
      months -= 1;
    }
    while (birth.plus({ years, months: months + 1 }).toMillis() <= now.toMillis()) {
      months += 1;
    }

    let afterMonths = birth.plus({ years, months });
    let days = Math.max(0, Math.floor(now.diff(afterMonths, 'days').days));
    while (days > 0 && birth.plus({ years, months, days }).toMillis() > now.toMillis()) {
      days -= 1;
    }
    while (birth.plus({ years, months, days: days + 1 }).toMillis() <= now.toMillis()) {
      days += 1;
    }

    const cursor = birth.plus({ years, months, days });
    const subMs = Math.max(0, now.toMillis() - cursor.toMillis());
    const subTotalSeconds = Math.floor(subMs / 1000);
    const calHours = Math.floor(subTotalSeconds / 3600);
    const calMinutes = Math.floor((subTotalSeconds % 3600) / 60);
    const calSeconds = subTotalSeconds % 60;

    const totalMonths = years * 12 + months;

    // Summary line matching HowLongAgoGo style
    let summaryText;
    if (years > 0) {
      summaryText = `${years} ${years === 1 ? 'year' : 'years'} ago`;
    } else if (months > 0) {
      summaryText = `${months} ${months === 1 ? 'month' : 'months'} ago`;
    } else if (totalDays > 0) {
      summaryText = `${totalDays} ${totalDays === 1 ? 'day' : 'days'} ago`;
    } else {
      summaryText = 'Born today';
    }

    return {
      valid: true,
      isFuture: false,
      zone,
      hasBirthTime,
      birthISO: birth.toISO(),
      formattedBirthDate,
      formattedBirthTime,
      daysMode: {
        days: totalDays,
        hours: remHours,
        minutes: remMinutes,
        seconds: remSeconds,
      },
      yearsMode: {
        years,
        months,
        days,
        hours: calHours,
        minutes: calMinutes,
        seconds: calSeconds,
      },
      stats: {
        monthsSince: totalMonths,
        weeksSince: totalWeeks,
        daysSince: totalDays,
        hoursSince: totalHours,
        minutesSince: totalMinutes,
        secondsSince: totalSeconds,
      },
      summaryText,
    };
  }

  /**
   * Safety fallback if the Luxon CDN is unreachable (e.g. offline test).
   * Uses calendar fields in the target timezone when Intl supports it, and
   * derives exact remaining H:M:S from the elapsed day remainder.
   */
  function calculateAgeNative({ birthDate, timeStr, hasBirthTime, zone, nowOverride }) {
    const [y, m, d] = birthDate.split('-').map(Number);
    const [hh, mm, ss] = timeStr.split(':').map(Number);

    const getPartsInZone = (date, tz) => {
      try {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          year: 'numeric',
          month: 'numeric',
          day: 'numeric',
          hour: 'numeric',
          minute: 'numeric',
          second: 'numeric',
          hour12: false,
        }).formatToParts(date);
        const map = {};
        for (const p of parts) {
          if (p.type !== 'literal') map[p.type] = Number(p.value);
        }
        if (map.hour === 24) map.hour = 0;
        return map;
      } catch {
        return {
          year: date.getFullYear(),
          month: date.getMonth() + 1,
          day: date.getDate(),
          hour: date.getHours(),
          minute: date.getMinutes(),
          second: date.getSeconds(),
        };
      }
    };

    const nowDate = nowOverride ? new Date(nowOverride) : new Date();
    const np = getPartsInZone(nowDate, zone);

    // Compare calendar moments in UTC-normalized pseudo-epochs (exact clock difference in zone)
    const birthUTC = Date.UTC(y, m - 1, d, hh, mm, ss);
    const nowUTC = Date.UTC(np.year, np.month - 1, np.day, np.hour, np.minute, np.second);
    const elapsedMs = nowUTC - birthUTC;

    const formattedBirthDate = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, m - 1, d)));

    if (elapsedMs < 0) {
      return {
        valid: true,
        isFuture: true,
        zone,
        hasBirthTime,
        birthISO: new Date(birthUTC).toISOString(),
        formattedBirthDate,
        formattedBirthTime: hasBirthTime ? timeStr.slice(0, 5) : null,
        daysMode: { days: 0, hours: 0, minutes: 0, seconds: 0 },
        yearsMode: { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0 },
        stats: {
          monthsSince: 0,
          weeksSince: 0,
          daysSince: 0,
          hoursSince: 0,
          minutesSince: 0,
          secondsSince: 0,
        },
        summaryText: 'Birth date is in the future',
      };
    }

    const totalSeconds = Math.floor(elapsedMs / 1000);
    const totalMinutes = Math.floor(totalSeconds / 60);
    const totalHours = Math.floor(totalMinutes / 60);
    const totalDays = Math.floor(totalHours / 24);
    const totalWeeks = Math.floor(totalDays / 7);

    let years = np.year - y;
    let months = np.month - m;
    let days = np.day - d;

    if (
      np.hour < hh ||
      (np.hour === hh && np.minute < mm) ||
      (np.hour === hh && np.minute === mm && np.second < ss)
    ) {
      days -= 1;
    }
    if (days < 0) {
      months -= 1;
      const prevMonthEnd = new Date(Date.UTC(np.year, np.month - 1, 0));
      days += prevMonthEnd.getUTCDate();
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    const totalMonths = Math.max(0, years * 12 + months);

    return {
      valid: true,
      isFuture: false,
      zone,
      hasBirthTime,
      birthISO: new Date(birthUTC).toISOString(),
      formattedBirthDate,
      formattedBirthTime: hasBirthTime ? timeStr.slice(0, 5) : null,
      daysMode: {
        days: totalDays,
        hours: totalHours % 24,
        minutes: totalMinutes % 60,
        seconds: totalSeconds % 60,
      },
      yearsMode: {
        years: Math.max(0, years),
        months: Math.max(0, months),
        days: Math.max(0, days),
        hours: totalHours % 24,
        minutes: totalMinutes % 60,
        seconds: totalSeconds % 60,
      },
      stats: {
        monthsSince: totalMonths,
        weeksSince: totalWeeks,
        daysSince: totalDays,
        hoursSince: totalHours,
        minutesSince: totalMinutes,
        secondsSince: totalSeconds,
      },
      summaryText: years > 0 ? `${years} ${years === 1 ? 'year' : 'years'} ago` : `${totalDays} days ago`,
    };
  }

  function formatNumber(n) {
    return Number(n || 0).toLocaleString('en-US');
  }

  function pad2(n) {
    return String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0');
  }

  /**
   * Returns a curated list of common IANA time zones (with Asia/Colombo first).
   */
  function getCommonTimezones() {
    const curated = [
      'Asia/Colombo',
      'UTC',
      'Asia/Kolkata',
      'Asia/Dubai',
      'Asia/Singapore',
      'Asia/Tokyo',
      'Asia/Seoul',
      'Asia/Bangkok',
      'Asia/Kuala_Lumpur',
      'Asia/Dhaka',
      'Asia/Karachi',
      'Asia/Kathmandu',
      'Europe/London',
      'Europe/Paris',
      'Europe/Berlin',
      'Europe/Zurich',
      'Europe/Rome',
      'Europe/Moscow',
      'America/New_York',
      'America/Chicago',
      'America/Denver',
      'America/Los_Angeles',
      'America/Toronto',
      'America/Sao_Paulo',
      'Australia/Sydney',
      'Australia/Melbourne',
      'Pacific/Auckland',
    ];

    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected && !curated.includes(detected)) {
        curated.unshift(detected);
      }
    } catch {
      // Ignore
    }

    return curated;
  }

  const api = {
    calculateAge,
    normalizeBirthTime,
    resolveTimezone,
    formatNumber,
    pad2,
    getCommonTimezones,
  };

  global.AgeEngine = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
