/**
 * Raviya AgeClock — Individual Birthday Dashboard Controller
 * Supports both:
 *  - Authenticated Multi-Birthday Mode (`dashboard.html` or `dashboard.html?id=<id>`)
 *  - Browser-Only Live Demo Mode (`dashboard.html?mode=demo`)
 */

(function () {
  'use strict';

  const API = window.AgeClockAPI;
  const UI = window.AgeClockUI;
  const Engine = window.AgeEngine;
  const DemoStore = window.DemoStore;

  UI.bindMobileMenu();

  const MODE_KEY = 'ageclock_display_mode';
  const params = new URLSearchParams(window.location.search);
  const isDemoMode = params.get('mode') === 'demo';
  const requestedId = params.get('id');
  const justImported = params.get('imported') === '1';

  const pageLoader = document.getElementById('pageLoader');
  const emptyMain = document.getElementById('emptyMain');
  const dashboardMain = document.getElementById('dashboardMain');

  const heroBgImg = document.getElementById('heroBgImg');
  const heroLogoImg = document.getElementById('heroLogoImg');
  const heroBadgeText = document.getElementById('heroBadgeText');
  const heroName = document.getElementById('heroName');
  const heroRel = document.getElementById('heroRelationship');
  const heroBirthDate = document.getElementById('heroBirthDate');
  const heroTimezone = document.getElementById('heroTimezone');
  const heroSummary = document.getElementById('heroSummary');
  const futureBanner = document.getElementById('futureBanner');
  const dashboardMetaLabel = document.getElementById('dashboardMetaLabel');

  const daysGrid = document.getElementById('daysCounterGrid');
  const yearsGrid = document.getElementById('yearsCounterGrid');
  const yearsSubticker = document.getElementById('yearsSubticker');
  const modeDaysBtn = document.getElementById('modeDaysBtn');
  const modeYearsBtn = document.getElementById('modeYearsBtn');

  const els = {
    daysVal: document.getElementById('daysVal'),
    hoursVal: document.getElementById('hoursVal'),
    minutesVal: document.getElementById('minutesVal'),
    secondsVal: document.getElementById('secondsVal'),
    calYearsVal: document.getElementById('calYearsVal'),
    calYearsLabel: document.getElementById('calYearsLabel'),
    calMonthsVal: document.getElementById('calMonthsVal'),
    calMonthsLabel: document.getElementById('calMonthsLabel'),
    calDaysVal: document.getElementById('calDaysVal'),
    calDaysLabel: document.getElementById('calDaysLabel'),
    calTimeSub: document.getElementById('calTimeSub'),
    statMonths: document.getElementById('statMonths'),
    statWeeks: document.getElementById('statWeeks'),
    statDays: document.getElementById('statDays'),
    statHours: document.getElementById('statHours'),
    statMinutes: document.getElementById('statMinutes'),
    statSeconds: document.getElementById('statSeconds'),
  };

  let activeBirthday = null;
  let mode = localStorage.getItem(MODE_KEY) === 'years' ? 'years' : 'days';
  let timerId = null;
  let alignTimeoutId = null;

  function stopTicker() {
    if (alignTimeoutId) {
      clearTimeout(alignTimeoutId);
      alignTimeoutId = null;
    }
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function applyModeUI() {
    const isYears = mode === 'years';
    daysGrid.classList.toggle('hidden', isYears);
    yearsGrid.classList.toggle('hidden', !isYears);
    yearsSubticker.classList.toggle('hidden', !isYears);
    modeDaysBtn.classList.toggle('active', !isYears);
    modeDaysBtn.setAttribute('aria-selected', String(!isYears));
    modeYearsBtn.classList.toggle('active', isYears);
    modeYearsBtn.setAttribute('aria-selected', String(isYears));
  }

  function renderTick() {
    if (!activeBirthday) return;
    const res = Engine.calculateAge({
      birthDate: activeBirthday.birthDate,
      birthTime: activeBirthday.birthTime,
      timezone: activeBirthday.timezone,
    });
    if (!res.valid) return;

    if (res.isFuture && res.countdown) {
      futureBanner.textContent = `This birth date is in the future (${Engine.formatNumber(res.countdown.days)}d ${Engine.pad2(res.countdown.hours)}:${Engine.pad2(res.countdown.minutes)}:${Engine.pad2(res.countdown.seconds)} remaining).`;
    }
    futureBanner.classList.toggle('hidden', !res.isFuture);
    const birthLabel = res.formattedBirthTime
      ? `${res.formattedBirthDate} • ${res.formattedBirthTime}`
      : res.formattedBirthDate;
    heroBirthDate.textContent = birthLabel;
    heroTimezone.textContent = res.zone;
    heroSummary.textContent = res.summaryText;

    // DAYS mode
    els.daysVal.textContent = Engine.formatNumber(res.daysMode.days);
    els.hoursVal.textContent = Engine.pad2(res.daysMode.hours);
    els.minutesVal.textContent = Engine.pad2(res.daysMode.minutes);
    els.secondsVal.textContent = Engine.pad2(res.daysMode.seconds);

    // YEARS mode
    els.calYearsVal.textContent = Engine.formatNumber(res.yearsMode.years);
    els.calYearsLabel.textContent = res.yearsMode.years === 1 ? 'Year' : 'Years';
    els.calMonthsVal.textContent = String(res.yearsMode.months);
    els.calMonthsLabel.textContent = res.yearsMode.months === 1 ? 'Month' : 'Months';
    els.calDaysVal.textContent = String(res.yearsMode.days);
    els.calDaysLabel.textContent = res.yearsMode.days === 1 ? 'Day' : 'Days';
    els.calTimeSub.textContent = `${Engine.pad2(res.yearsMode.hours)}:${Engine.pad2(res.yearsMode.minutes)}:${Engine.pad2(res.yearsMode.seconds)}`;

    // 6 Life Statistics
    els.statMonths.textContent = Engine.formatNumber(res.stats.monthsSince);
    els.statWeeks.textContent = Engine.formatNumber(res.stats.weeksSince);
    els.statDays.textContent = Engine.formatNumber(res.stats.daysSince);
    els.statHours.textContent = Engine.formatNumber(res.stats.hoursSince);
    els.statMinutes.textContent = Engine.formatNumber(res.stats.minutesSince);
    els.statSeconds.textContent = Engine.formatNumber(res.stats.secondsSince);
  }

  function startTicker() {
    stopTicker();
    renderTick();
    const msToNextSecond = 1000 - (Date.now() % 1000);
    alignTimeoutId = setTimeout(() => {
      alignTimeoutId = null;
      renderTick();
      timerId = setInterval(renderTick, 1000);
    }, msToNextSecond);
  }

  function renderBirthdayContent(b) {
    activeBirthday = b;
    heroName.textContent = b.displayName || 'Raviya AgeClock';
    document.title = `${b.displayName} — Raviya AgeClock`;

    if (b.relationship) {
      heroRel.textContent = b.relationship;
      heroRel.classList.remove('hidden');
    } else {
      heroRel.classList.add('hidden');
    }

    heroLogoImg.src = b.logoUrl || 'assets/logo/ageclock-mark.svg';
    heroBgImg.src = b.backgroundUrl || 'assets/images/default-bg.jpg';
  }

  function renderSwitcher(list, currentId) {
    const bar = document.getElementById('switcherBar');
    const pills = document.getElementById('switcherPills');
    if (!list || list.length < 2) {
      bar.classList.add('hidden');
      return;
    }
    pills.innerHTML = '';
    list.forEach((item) => {
      const a = document.createElement('a');
      a.href = `dashboard.html?id=${encodeURIComponent(item.id)}`;
      a.className = `switcher-chip${item.id === currentId ? ' active' : ''}`;
      a.textContent = item.relationship ? `${item.displayName} (${item.relationship})` : item.displayName;
      pills.appendChild(a);
    });
    bar.classList.remove('hidden');
  }

  function bindModeButtons() {
    modeDaysBtn.addEventListener('click', () => {
      mode = 'days';
      localStorage.setItem(MODE_KEY, mode);
      applyModeUI();
      renderTick();
    });
    modeYearsBtn.addEventListener('click', () => {
      mode = 'years';
      localStorage.setItem(MODE_KEY, mode);
      applyModeUI();
      renderTick();
    });
  }

  async function initDemo() {
    document.getElementById('demoModeBar').classList.remove('hidden');
    document.getElementById('demoRegisterNavBtn').classList.remove('hidden');
    document.getElementById('brandHomeLink').href = 'index.html';
    heroBadgeText.textContent = 'Demo Live Age Counter';

    const demo = await DemoStore.getDemo();
    if (!demo) {
      window.location.replace('demo.html');
      return;
    }

    renderBirthdayContent(demo);
    dashboardMetaLabel.innerHTML = '<strong>DEMO MODE</strong> — Stored locally in your browser (localStorage + IndexedDB).';

    const editBtn = document.getElementById('editCurrentBtn');
    editBtn.href = 'demo.html';
    editBtn.textContent = 'Edit Demo Birthday';

    const myCountdownsBtn = document.getElementById('myCountdownsBtn');
    myCountdownsBtn.classList.add('hidden');

    const addAnotherBtn = document.getElementById('addAnotherBtn');
    addAnotherBtn.href = 'register.html?importDemo=1';
    addAnotherBtn.textContent = 'Save to Free Account';

    document.getElementById('clearDemoBtn').addEventListener('click', async () => {
      await DemoStore.clearDemo();
      window.location.href = 'index.html';
    });

    applyModeUI();
    bindModeButtons();
    pageLoader.classList.add('hidden');
    dashboardMain.classList.remove('hidden');
    startTicker();
  }

  async function initAuthenticated() {
    let user;
    try {
      const me = await API.auth.me();
      user = me.user;
    } catch {
      window.location.replace('login.html');
      return;
    }

    document.getElementById('appNav').classList.remove('hidden');
    document.getElementById('logoutBtn').classList.remove('hidden');
    document.getElementById('mobileMenuBtn').classList.remove('hidden');

    document.getElementById('logoutBtn').addEventListener('click', async () => {
      stopTicker();
      try { await API.auth.logout(); } catch {}
      window.location.href = 'login.html';
    });

    let list = [];
    try {
      const res = await API.birthdays.list();
      list = res.birthdays || [];
    } catch (err) {
      UI.showToast(err.message, 'error');
    }

    if (!list.length) {
      pageLoader.classList.add('hidden');
      emptyMain.classList.remove('hidden');
      return;
    }

    let selected = requestedId ? list.find((b) => b.id === requestedId) : list[0];
    if (!selected) selected = list[0];

    renderBirthdayContent(selected);
    renderSwitcher(list, selected.id);

    dashboardMetaLabel.innerHTML = `Signed in as <strong>${user.email}</strong> • ${list.length} saved ${list.length === 1 ? 'birthday' : 'birthdays'}`;
    document.getElementById('editCurrentBtn').href = `birthday-form.html?id=${encodeURIComponent(selected.id)}`;

    applyModeUI();
    bindModeButtons();
    pageLoader.classList.add('hidden');
    dashboardMain.classList.remove('hidden');
    startTicker();

    if (justImported) {
      UI.showToast('Demo birthday imported into your account!', 'success', 4000);
    }
    if (params.get('verified') === '1') {
      UI.showToast('Email address verified!', 'success', 3500);
    }
  }

  if (isDemoMode) {
    initDemo();
  } else {
    initAuthenticated();
  }
})();
