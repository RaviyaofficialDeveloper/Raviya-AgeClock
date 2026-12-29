/**
 * Raviya AgeClock — My Countdowns Controller
 */

(function () {
  'use strict';

  const API = window.AgeClockAPI;
  const UI = window.AgeClockUI;
  const Engine = window.AgeEngine;

  UI.bindMobileMenu();

  const pageLoader = document.getElementById('pageLoader');
  const mainEl = document.getElementById('countdownsMain');
  const grid = document.getElementById('countdownsGrid');
  const emptyState = document.getElementById('emptyState');
  const toolbar = document.getElementById('toolbar');
  const searchInput = document.getElementById('searchInput');
  const sortSelect = document.getElementById('sortSelect');
  const countBadge = document.getElementById('countBadge');

  const deleteModal = document.getElementById('deleteModal');
  const deleteModalDesc = document.getElementById('deleteModalDesc');
  const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');

  let birthdays = [];
  let pendingDeleteId = null;

  function renderCards() {
    const q = searchInput.value.trim().toLowerCase();
    const sortBy = sortSelect.value;

    let items = birthdays.filter((b) => {
      if (!q) return true;
      return (
        (b.displayName || '').toLowerCase().includes(q) ||
        (b.relationship || '').toLowerCase().includes(q) ||
        (b.birthDate || '').includes(q)
      );
    });

    items.sort((a, b) => {
      if (sortBy === 'name') return a.displayName.localeCompare(b.displayName);
      if (sortBy === 'birthDateAsc') return a.birthDate.localeCompare(b.birthDate);
      if (sortBy === 'birthDateDesc') return b.birthDate.localeCompare(a.birthDate);
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

    countBadge.textContent = `${birthdays.length} ${birthdays.length === 1 ? 'birthday' : 'birthdays'}`;

    if (birthdays.length === 0) {
      grid.innerHTML = '';
      toolbar.classList.add('hidden');
      emptyState.classList.remove('hidden');
      return;
    }

    toolbar.classList.remove('hidden');
    emptyState.classList.add('hidden');

    if (items.length === 0) {
      grid.innerHTML = '';
      const msg = document.createElement('p');
      msg.className = 'form-hint';
      msg.style.gridColumn = '1 / -1';
      msg.style.textAlign = 'center';
      msg.style.padding = '36px 0';
      msg.textContent = `No birthdays match "${searchInput.value.trim()}".`;
      grid.appendChild(msg);
      return;
    }

    grid.innerHTML = '';
    items.forEach((b) => {
      const calc = Engine.calculateAge({
        birthDate: b.birthDate,
        birthTime: b.birthTime,
        timezone: b.timezone,
      });

      const card = document.createElement('article');
      card.className = 'bday-card';

      const hero = document.createElement('div');
      hero.className = 'bday-card-hero';
      hero.addEventListener('click', () => {
        window.location.href = `dashboard.html?id=${encodeURIComponent(b.id)}`;
      });

      const bg = document.createElement('img');
      bg.className = 'bday-card-bg';
      bg.src = b.backgroundUrl || 'assets/images/default-bg.jpg';
      bg.alt = '';
      hero.appendChild(bg);

      const scrim = document.createElement('div');
      scrim.className = 'bday-card-scrim';
      hero.appendChild(scrim);

      const overlay = document.createElement('div');
      overlay.className = 'bday-card-overlay';

      const logo = document.createElement('img');
      logo.className = 'bday-card-logo';
      logo.src = b.logoUrl || 'assets/logo/ageclock-mark.svg';
      logo.alt = `${b.displayName} logo`;
      overlay.appendChild(logo);

      const name = document.createElement('div');
      name.className = 'bday-card-name';
      name.textContent = b.displayName;
      overlay.appendChild(name);

      if (b.relationship) {
        const rel = document.createElement('div');
        rel.className = 'bday-card-rel';
        rel.textContent = b.relationship;
        overlay.appendChild(rel);
      }

      hero.appendChild(overlay);
      card.appendChild(hero);

      const body = document.createElement('div');
      body.className = 'bday-card-body';

      const meta = document.createElement('div');
      meta.className = 'bday-card-meta';
      const dateSpan = document.createElement('span');
      dateSpan.textContent = calc.valid ? calc.formattedBirthDate : b.birthDate;
      const tzSpan = document.createElement('span');
      tzSpan.style.fontFamily = 'var(--font-mono)';
      tzSpan.style.fontSize = '0.72rem';
      tzSpan.textContent = b.timezone || 'Asia/Colombo';
      meta.appendChild(dateSpan);
      meta.appendChild(tzSpan);
      body.appendChild(meta);

      const ageGrid = document.createElement('div');
      ageGrid.className = 'bday-card-age';

      const daysBox = document.createElement('div');
      daysBox.className = 'bday-age-stat';
      daysBox.innerHTML = `<strong class="tabular">${Engine.formatNumber(calc.daysMode?.days || 0)}</strong><span>Days Old</span>`;

      const yearsBox = document.createElement('div');
      yearsBox.className = 'bday-age-stat';
      const yrText = calc.yearsMode ? `${calc.yearsMode.years}y ${calc.yearsMode.months}m` : '—';
      yearsBox.innerHTML = `<strong class="tabular">${yrText}</strong><span>Years Mode</span>`;

      ageGrid.appendChild(daysBox);
      ageGrid.appendChild(yearsBox);
      body.appendChild(ageGrid);

      const actions = document.createElement('div');
      actions.className = 'bday-card-actions';

      const viewLink = document.createElement('a');
      viewLink.href = `dashboard.html?id=${encodeURIComponent(b.id)}`;
      viewLink.className = 'btn btn-primary btn-sm';
      viewLink.textContent = 'View';

      const editLink = document.createElement('a');
      editLink.href = `birthday-form.html?id=${encodeURIComponent(b.id)}`;
      editLink.className = 'btn btn-secondary btn-sm';
      editLink.textContent = 'Edit';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => openDeleteModal(b));

      actions.appendChild(viewLink);
      actions.appendChild(editLink);
      actions.appendChild(delBtn);
      body.appendChild(actions);

      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  function openDeleteModal(b) {
    pendingDeleteId = b.id;
    deleteModalDesc.textContent = `Permanently delete "${b.displayName}" and its custom logo and background photo? This cannot be undone.`;
    deleteModal.classList.remove('hidden');
  }

  cancelDeleteBtn.addEventListener('click', () => {
    pendingDeleteId = null;
    deleteModal.classList.add('hidden');
  });

  deleteModal.addEventListener('click', (e) => {
    if (e.target === deleteModal) {
      pendingDeleteId = null;
      deleteModal.classList.add('hidden');
    }
  });

  confirmDeleteBtn.addEventListener('click', async () => {
    if (!pendingDeleteId) return;
    UI.setButtonLoading(confirmDeleteBtn, true, 'Deleting…');
    try {
      await API.birthdays.remove(pendingDeleteId);
      birthdays = birthdays.filter((item) => item.id !== pendingDeleteId);
      pendingDeleteId = null;
      deleteModal.classList.add('hidden');
      renderCards();
      UI.showToast('Birthday deleted.', 'success');
    } catch (err) {
      UI.showToast(err.message, 'error');
    } finally {
      UI.setButtonLoading(confirmDeleteBtn, false);
    }
  });

  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    try { await API.auth.logout(); } catch {}
    window.location.href = 'login.html';
  });

  searchInput.addEventListener('input', renderCards);
  sortSelect.addEventListener('change', renderCards);

  async function init() {
    try {
      const health = await API.health();
      UI.renderServiceNoticeIfNeeded(document.getElementById('serviceNotice'), health, false);
    } catch {}

    try {
      await API.auth.me();
    } catch {
      window.location.replace('login.html');
      return;
    }

    try {
      const res = await API.birthdays.list();
      birthdays = res.birthdays || [];
    } catch (err) {
      UI.showToast(err.message, 'error');
    }

    renderCards();
    pageLoader.classList.add('hidden');
    mainEl.classList.remove('hidden');
  }

  init();
})();
