/**
 * Raviya AgeClock — Centralized Exact Live Age Calculation Engine
 * Single source of truth for DAYS mode, YEARS mode, and all 6 Life Statistics.
 *
 * Engine rules:
 *  - Powered by Luxon DateTime in the birthday's saved IANA timezone (e.g. Asia/Colombo).
 *  - Never uses bare `new Date("YYYY-MM-DD")` (avoids UTC/local shifting).
 *  - Missing birth time defaults to 00:00:00 (12:00 AM) in the saved timezone.
 *  - Elapsed totals (DAYS mode & Statistics) use floor-based exact elapsed seconds:
 *      weeks   = floor(elapsedSeconds / 604800)
 *      days    = floor(elapsedSeconds / 86400)
 *      hours   = floor(elapsedSeconds / 3600)
 *      minutes = floor(elapsedSeconds / 60)
 *      seconds = floor(elapsedSeconds)
 *  - Calendar breakdown (YEARS mode & Months Since) accounts for actual birth time.
 *    Leap-year policy (Feb 29): In non-leap years, Luxon clamps Feb 29 -> Feb 28 at
 *    the same birth time (anchored from the original birth date, never chained).
 *  - Never returns negative elapsed values for future birthdays.
 */

(function (global) {
  'use strict';

  const DEFAULT_TZ = 'Asia/Colombo';
  const SECONDS_PER_MINUTE = 60;
  const SECONDS_PER_HOUR = 3600;
  const SECONDS_PER_DAY = 86400;
  const SECONDS_PER_WEEK = 604800;

  function getLuxon() {
    if (global.luxon && global.luxon.DateTime) {
      return global.luxon;
    }
    return null;
  }

  /**
   * Normalizes and validates optional birthTime ("HH:mm" or "HH:mm:ss") to "HH:mm:ss".
   * Missing/empty values default to "00:00:00" (12:00 AM).
   */
  function normalizeBirthTime(birthTime) {
    if (!birthTime || typeof birthTime !== 'string' || !birthTime.trim()) {
      return { valid: true, timeStr: '00:00:00', hasBirthTime: false };
    }
    const match = birthTime.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (!match) {
      return { valid: false, timeStr: '00:00:00', hasBirthTime: false };
    }
    const hh = Number(match[1]);
    const mm = Number(match[2]);
    const ss = Number(match[3] || 0);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) {
      return { valid: false, timeStr: '00:00:00', hasBirthTime: false };
    }
    return {
      valid: true,
      timeStr: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`,
      hasBirthTime: true,
    };
  }

  /**
   * Validates a strict calendar date string YYYY-MM-DD (no JS Date auto-rollover).
   */
  function parseBirthDate(dateStr) {
    if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
      return null;
    }
    const [year, month, day] = dateStr.trim().split('-').map(Number);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return null;
    }
    return { year, month, day, normalized: dateStr.trim() };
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
   * Computes floor-based elapsed totals from elapsedSeconds (single formula set).
   */
  function computeElapsedTotals(elapsedSeconds) {
    const safeSec = Math.max(0, Math.floor(elapsedSeconds));
    const totalMinutes = Math.floor(safeSec / SECONDS_PER_MINUTE);
    const totalHours = Math.floor(safeSec / SECONDS_PER_HOUR);
    const totalDays = Math.floor(safeSec / SECONDS_PER_DAY);
    const totalWeeks = Math.floor(safeSec / SECONDS_PER_WEEK);

    return {
      daysMode: {
        days: totalDays,
        hours: Math.floor((safeSec % SECONDS_PER_DAY) / SECONDS_PER_HOUR),
        minutes: Math.floor((safeSec % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE),
        seconds: safeSec % SECONDS_PER_MINUTE,
      },
      totals: {
        weeksSince: totalWeeks,
        daysSince: totalDays,
        hoursSince: totalHours,
        minutesSince: totalMinutes,
        secondsSince: safeSec,
      },
    };
  }

  function buildSummaryText(years, months, totalDays) {
    if (years > 0) return `${years} ${years === 1 ? 'year' : 'years'} ago`;
    if (months > 0) return `${months} ${months === 1 ? 'month' : 'months'} ago`;
    if (totalDays > 0) return `${totalDays} ${totalDays === 1 ? 'day' : 'days'} ago`;
    return 'Born today';
  }

  /**
   * Builds a safe future-date result (no negative elapsed values).
   */
  function buildFutureResult({ zone, hasBirthTime, birthISO, formattedBirthDate, formattedBirthTime, futureMs }) {
    const remainingSec = Math.max(0, Math.ceil(Math.abs(futureMs) / 1000));
    const cd = computeElapsedTotals(remainingSec).daysMode;
    return {
      valid: true,
      isFuture: true,
      zone,
      hasBirthTime,
      birthISO,
      formattedBirthDate,
      formattedBirthTime,
      countdown: {
        days: cd.days,
        hours: cd.hours,
        minutes: cd.minutes,
        seconds: cd.seconds,
        totalSeconds: remainingSec,
      },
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

  /**
   * Primary age calculation (Luxon DateTime).
   * Single reference timestamp (`now`) drives every output field.
   */
  function calculateAge({ birthDate, birthTime, timezone, nowOverride } = {}) {
    const parsedDate = parseBirthDate(birthDate);
    if (!parsedDate) {
      return { valid: false, error: 'Please provide a valid date of birth.' };
    }

    const parsedTime = normalizeBirthTime(birthTime);
    if (!parsedTime.valid) {
      return { valid: false, error: 'Please provide a valid birth time (HH:mm).' };
    }

    const zone = resolveTimezone(timezone);
    const { timeStr, hasBirthTime } = parsedTime;
    const lx = getLuxon();

    if (!lx) {
      return calculateAgeNative({
        parsedDate,
        timeStr,
        hasBirthTime,
        zone,
        nowOverride,
      });
    }

    const { DateTime } = lx;
    const [hh, mm, ss] = timeStr.split(':').map(Number);

    // Construct exact birth instant in the saved IANA timezone (never via bare Date string)
    const birth = DateTime.fromObject(
      {
        year: parsedDate.year,
        month: parsedDate.month,
        day: parsedDate.day,
        hour: hh,
        minute: mm,
        second: ss,
        millisecond: 0,
      },
      { zone }
    );

    if (!birth.isValid) {
      return { valid: false, error: 'Invalid birth date or time.' };
    }

    // Single reference timestamp for the entire calculation
    let now;
    if (nowOverride !== undefined && nowOverride !== null) {
      if (DateTime.isDateTime(nowOverride)) {
        now = nowOverride.setZone(zone);
      } else if (nowOverride instanceof Date) {
        now = DateTime.fromJSDate(nowOverride, { zone });
      } else {
        now = DateTime.fromISO(String(nowOverride), { zone });
      }
      if (!now.isValid) {
        return { valid: false, error: 'Invalid reference timestamp.' };
      }
    } else {
      now = DateTime.now().setZone(zone);
    }

    const birthMs = birth.toMillis();
    const nowMs = now.toMillis();
    const elapsedMs = nowMs - birthMs;

    const formattedBirthDate = birth.toFormat('cccc, LLLL d, yyyy');
    const formattedBirthTime = hasBirthTime ? birth.toFormat('hh:mm a') : null;

    if (elapsedMs < 0) {
      return buildFutureResult({
        zone,
        hasBirthTime,
        birthISO: birth.toISO(),
        formattedBirthDate,
        formattedBirthTime,
        futureMs: elapsedMs,
      });
    }

    // 1. Floor-based elapsed totals (DAYS mode + 5 elapsed Life Statistics)
    const elapsedSeconds = Math.floor(elapsedMs / 1000);
    const { daysMode, totals } = computeElapsedTotals(elapsedSeconds);

    // 2. Calendar-based breakdown anchored from original `birth` (respects birth time & leap years)
    let years = now.year - birth.year;
    if (birth.plus({ years }).toMillis() > nowMs) {
      years -= 1;
    }
    if (years < 0) years = 0;

    const afterYears = birth.plus({ years });
    let months = (now.year - afterYears.year) * 12 + (now.month - afterYears.month);
    while (months > 0 && birth.plus({ years, months }).toMillis() > nowMs) {
      months -= 1;
    }
    while (birth.plus({ years, months: months + 1 }).toMillis() <= nowMs) {
      months += 1;
    }

    const afterMonths = birth.plus({ years, months });
    let days = Math.max(0, Math.floor(now.diff(afterMonths, 'days').days));
    while (days > 0 && birth.plus({ years, months, days }).toMillis() > nowMs) {
      days -= 1;
    }
    while (birth.plus({ years, months, days: days + 1 }).toMillis() <= nowMs) {
      days += 1;
    }

    const cursor = birth.plus({ years, months, days });
    const subSeconds = Math.max(0, Math.floor((nowMs - cursor.toMillis()) / 1000));
    const calHours = Math.floor(subSeconds / SECONDS_PER_HOUR);
    const calMinutes = Math.floor((subSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
    const calSeconds = subSeconds % SECONDS_PER_MINUTE;

    const monthsSince = years * 12 + months;

    return {
      valid: true,
      isFuture: false,
      zone,
      hasBirthTime,
      birthISO: birth.toISO(),
      nowISO: now.toISO(),
      formattedBirthDate,
      formattedBirthTime,
      daysMode,
      yearsMode: {
        years,
        months,
        days,
        hours: calHours,
        minutes: calMinutes,
        seconds: calSeconds,
      },
      stats: {
        monthsSince,
        weeksSince: totals.weeksSince,
        daysSince: totals.daysSince,
        hoursSince: totals.hoursSince,
        minutesSince: totals.minutesSince,
        secondsSince: totals.secondsSince,
      },
      summaryText: buildSummaryText(years, months, totals.daysSince),
    };
  }

  // ------------------------------------------------------------------
  // DST-safe & month-end-clamped native Intl fallback (if Luxon CDN offline)
  // ------------------------------------------------------------------
  function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function getPartsInZone(epochMs, tz) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false,
    }).formatToParts(new Date(epochMs));
    const map = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = Number(p.value);
    }
    if (map.hour === 24) map.hour = 0;
    return map;
  }

  /**
   * Resolves a wall-clock date/time in an IANA timezone to exact UTC epoch ms
   * using two-pass Intl offset convergence (handles DST accurately).
   */
  function zonedWallToEpochMs(year, month, day, hour, minute, second, tz) {
    const guessUtc = Date.UTC(year, month - 1, day, hour, minute, second);
    const p1 = getPartsInZone(guessUtc, tz);
    const asUtc1 = Date.UTC(p1.year, p1.month - 1, p1.day, p1.hour, p1.minute, p1.second);
    const offset1 = asUtc1 - guessUtc;
    const refined = guessUtc - offset1;

    const p2 = getPartsInZone(refined, tz);
    const asUtc2 = Date.UTC(p2.year, p2.month - 1, p2.day, p2.hour, p2.minute, p2.second);
    const offset2 = asUtc2 - refined;
    return guessUtc - offset2;
  }

  function addCalendarClamped(base, { years = 0, months = 0, days = 0 }, tz) {
    const totalMonths = base.year * 12 + (base.month - 1) + years * 12 + months;
    const targetYear = Math.floor(totalMonths / 12);
    const targetMonth = (totalMonths % 12) + 1;
    const clampedDay = Math.min(base.day, daysInMonth(targetYear, targetMonth));

    const anchorMs = zonedWallToEpochMs(
      targetYear,
      targetMonth,
      clampedDay,
      base.hour,
      base.minute,
      base.second,
      tz
    );
    if (!days) return anchorMs;

    const dayDate = new Date(Date.UTC(targetYear, targetMonth - 1, clampedDay + days));
    return zonedWallToEpochMs(
      dayDate.getUTCFullYear(),
      dayDate.getUTCMonth() + 1,
      dayDate.getUTCDate(),
      base.hour,
      base.minute,
      base.second,
      tz
    );
  }

  function calculateAgeNative({ parsedDate, timeStr, hasBirthTime, zone, nowOverride }) {
    const [hh, mm, ss] = timeStr.split(':').map(Number);
    const base = {
      year: parsedDate.year,
      month: parsedDate.month,
      day: parsedDate.day,
      hour: hh,
      minute: mm,
      second: ss,
    };

    const birthMs = zonedWallToEpochMs(base.year, base.month, base.day, base.hour, base.minute, base.second, zone);
    const nowDate = nowOverride !== undefined && nowOverride !== null ? new Date(nowOverride) : new Date();
    const nowMs = nowDate.getTime();
    if (Number.isNaN(nowMs)) {
      return { valid: false, error: 'Invalid reference timestamp.' };
    }

    const formattedBirthDate = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(base.year, base.month - 1, base.day)));

    const hour12 = hh % 12 === 0 ? 12 : hh % 12;
    const ampm = hh < 12 ? 'AM' : 'PM';
    const formattedBirthTime = hasBirthTime
      ? `${String(hour12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${ampm}`
      : null;

    const elapsedMs = nowMs - birthMs;
    if (elapsedMs < 0) {
      return buildFutureResult({
        zone,
        hasBirthTime,
        birthISO: new Date(birthMs).toISOString(),
        formattedBirthDate,
        formattedBirthTime,
        futureMs: elapsedMs,
      });
    }

    const elapsedSeconds = Math.floor(elapsedMs / 1000);
    const { daysMode, totals } = computeElapsedTotals(elapsedSeconds);

    const np = getPartsInZone(nowMs, zone);
    let years = np.year - base.year;
    if (addCalendarClamped(base, { years }, zone) > nowMs) years -= 1;
    if (years < 0) years = 0;

    let months = (np.year - (base.year + years)) * 12 + (np.month - base.month);
    if (months < 0) months = 0;
    while (months > 0 && addCalendarClamped(base, { years, months }, zone) > nowMs) months -= 1;
    while (addCalendarClamped(base, { years, months: months + 1 }, zone) <= nowMs) months += 1;

    const afterMonthsMs = addCalendarClamped(base, { years, months }, zone);
    let days = Math.max(0, Math.floor((nowMs - afterMonthsMs) / (SECONDS_PER_DAY * 1000)));
    while (days > 0 && addCalendarClamped(base, { years, months, days }, zone) > nowMs) days -= 1;
    while (addCalendarClamped(base, { years, months, days: days + 1 }, zone) <= nowMs) days += 1;

    const cursorMs = addCalendarClamped(base, { years, months, days }, zone);
    const subSeconds = Math.max(0, Math.floor((nowMs - cursorMs) / 1000));
    const calHours = Math.floor(subSeconds / SECONDS_PER_HOUR);
    const calMinutes = Math.floor((subSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
    const calSeconds = subSeconds % SECONDS_PER_MINUTE;

    return {
      valid: true,
      isFuture: false,
      zone,
      hasBirthTime,
      birthISO: new Date(birthMs).toISOString(),
      nowISO: new Date(nowMs).toISOString(),
      formattedBirthDate,
      formattedBirthTime,
      daysMode,
      yearsMode: {
        years,
        months,
        days,
        hours: calHours,
        minutes: calMinutes,
        seconds: calSeconds,
      },
      stats: {
        monthsSince: years * 12 + months,
        weeksSince: totals.weeksSince,
        daysSince: totals.daysSince,
        hoursSince: totals.hoursSince,
        minutesSince: totals.minutesSince,
        secondsSince: totals.secondsSince,
      },
      summaryText: buildSummaryText(years, months, totals.daysSince),
    };
  }

  function formatNumber(n) {
    return Number(n || 0).toLocaleString('en-US');
  }

  function pad2(n) {
    return String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0');
  }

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
    parseBirthDate,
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
