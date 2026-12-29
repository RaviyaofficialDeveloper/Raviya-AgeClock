/**
 * Raviya AgeClock — Add / Edit Birthday Controller
 * Integrates Cropper.js Image Editor (no upload before Save Changes + form submit).
 */

(function () {
  'use strict';

  const API = window.AgeClockAPI;
  const UI = window.AgeClockUI;
  const Engine = window.AgeEngine;
  const Editor = window.ImageEditor;

  UI.bindMobileMenu();

  const params = new URLSearchParams(window.location.search);
  const editId = params.get('id');

  const pageLoader = document.getElementById('pageLoader');
  const formMain = document.getElementById('formMain');
  const form = document.getElementById('birthdayForm');
  const alertEl = document.getElementById('formAlert');
  const saveBtn = document.getElementById('saveBtn');

  const nameInput = document.getElementById('displayName');
  const relInput = document.getElementById('relationship');
  const birthDateInput = document.getElementById('birthDate');
  const birthTimeInput = document.getElementById('birthTime');
  const tzSelect = document.getElementById('timezone');

  const logoInput = document.getElementById('logoInput');
  const logoThumb = document.getElementById('logoThumb');
  const logoPlaceholder = document.getElementById('logoPlaceholder');
  const logoRemoveBtn = document.getElementById('logoRemoveBtn');

  const bgInput = document.getElementById('bgInput');
  const bgThumb = document.getElementById('bgThumb');
  const bgPlaceholder = document.getElementById('bgPlaceholder');
  const bgRemoveBtn = document.getElementById('bgRemoveBtn');

  const previewBgImg = document.getElementById('previewBgImg');
  const previewLogoImg = document.getElementById('previewLogoImg');
  const previewName = document.getElementById('previewName');
  const previewRel = document.getElementById('previewRel');
  const previewDate = document.getElementById('previewDate');
  const previewDays = document.getElementById('previewDays');

  birthDateInput.max = new Date().toISOString().split('T')[0];

  let existing = null;
  let pendingLogoFile = null;
  let pendingBgFile = null;
  let removeLogoFlag = false;
  let removeBgFlag = false;

  function refreshPreview() {
    previewName.textContent = nameInput.value.trim() || 'Person Name';
    const rel = relInput.value.trim();
    previewRel.textContent = rel;
    previewRel.classList.toggle('hidden', !rel);

    if (!birthDateInput.value) {
      previewDate.textContent = 'Select birth date';
      previewDays.textContent = '—';
      return;
    }
    const calc = Engine.calculateAge({
      birthDate: birthDateInput.value,
      birthTime: birthTimeInput.value || null,
      timezone: tzSelect.value,
    });
    if (!calc.valid) return;
    previewDate.textContent = calc.formattedBirthDate;
    previewDays.textContent = Engine.formatNumber(calc.daysMode.days);
  }

  function showThumb(kind, src) {
    if (kind === 'logo') {
      logoThumb.src = src;
      logoThumb.classList.remove('hidden');
      logoPlaceholder.classList.add('hidden');
      logoRemoveBtn.classList.remove('hidden');
      previewLogoImg.src = src;
    } else {
      bgThumb.src = src;
      bgThumb.classList.remove('hidden');
      bgPlaceholder.classList.add('hidden');
      bgRemoveBtn.classList.remove('hidden');
      previewBgImg.src = src;
    }
  }

  function clearThumb(kind) {
    if (kind === 'logo') {
      logoInput.value = '';
      logoThumb.src = '';
      logoThumb.classList.add('hidden');
      logoPlaceholder.classList.remove('hidden');
      logoRemoveBtn.classList.add('hidden');
      previewLogoImg.src = 'assets/logo/ageclock-mark.svg';
    } else {
      bgInput.value = '';
      bgThumb.src = '';
      bgThumb.classList.add('hidden');
      bgPlaceholder.classList.remove('hidden');
      bgRemoveBtn.classList.add('hidden');
      previewBgImg.src = 'assets/images/default-bg.jpg';
    }
  }

  logoInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    Editor.open({
      file,
      kind: 'logo',
      onSave: ({ file: croppedFile, dataUrl }) => {
        pendingLogoFile = croppedFile;
        removeLogoFlag = false;
        showThumb('logo', dataUrl);
        UI.showToast('Logo cropped! Save birthday to upload.', 'info');
      },
      onCancel: () => {
        logoInput.value = '';
      },
    });
  });

  bgInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    Editor.open({
      file,
      kind: 'background',
      onSave: ({ file: croppedFile, dataUrl }) => {
        pendingBgFile = croppedFile;
        removeBgFlag = false;
        showThumb('background', dataUrl);
        UI.showToast('Background cropped! Save birthday to upload.', 'info');
      },
      onCancel: () => {
        bgInput.value = '';
      },
    });
  });

  logoRemoveBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    pendingLogoFile = null;
    removeLogoFlag = true;
    clearThumb('logo');
  });

  bgRemoveBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    pendingBgFile = null;
    removeBgFlag = true;
    clearThumb('background');
  });

  [nameInput, relInput, birthDateInput, birthTimeInput, tzSelect].forEach((el) => {
    el.addEventListener('input', refreshPreview);
    el.addEventListener('change', refreshPreview);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    UI.clearAlert(alertEl);

    const payload = {
      displayName: nameInput.value.trim(),
      relationship: relInput.value.trim(),
      birthDate: birthDateInput.value,
      birthTime: birthTimeInput.value || null,
      timezone: tzSelect.value || 'Asia/Colombo',
    };

    if (!payload.displayName) {
      UI.showAlert(alertEl, 'Please enter a name.', 'error');
      return nameInput.focus();
    }
    if (!payload.birthDate) {
      UI.showAlert(alertEl, 'Please select a date of birth.', 'error');
      return birthDateInput.focus();
    }

    UI.setButtonLoading(saveBtn, true, 'Saving…');
    try {
      let saved;
      if (editId) {
        const res = await API.birthdays.update(editId, payload);
        saved = res.birthday;
      } else {
        const res = await API.birthdays.create(payload);
        saved = res.birthday;
      }

      const warnings = [];
      if (pendingLogoFile) {
        try {
          await API.birthdays.uploadLogo(saved.id, pendingLogoFile);
        } catch (err) {
          warnings.push(`Logo upload failed: ${err.message}`);
        }
      } else if (removeLogoFlag && existing && existing.logoUrl) {
        await API.birthdays.deleteLogo(saved.id).catch(() => {});
      }

      if (pendingBgFile) {
        try {
          await API.birthdays.uploadBackground(saved.id, pendingBgFile);
        } catch (err) {
          warnings.push(`Background upload failed: ${err.message}`);
        }
      } else if (removeBgFlag && existing && existing.backgroundUrl) {
        await API.birthdays.deleteBackground(saved.id).catch(() => {});
      }

      if (warnings.length) {
        UI.showAlert(
          alertEl,
          `Birthday saved, but: ${warnings.join(' | ')}`,
          'warning'
        );
        UI.setButtonLoading(saveBtn, false);
        setTimeout(() => {
          window.location.href = `dashboard.html?id=${encodeURIComponent(saved.id)}`;
        }, 2400);
        return;
      }

      window.location.href = `dashboard.html?id=${encodeURIComponent(saved.id)}`;
    } catch (err) {
      UI.showAlert(alertEl, err.message, 'error');
      UI.setButtonLoading(saveBtn, false);
    }
  });

  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    try { await API.auth.logout(); } catch {}
    window.location.href = 'login.html';
  });

  async function init() {
    try {
      const health = await API.health();
      UI.renderServiceNoticeIfNeeded(document.getElementById('serviceNotice'), health, true);
    } catch {}

    try {
      await API.auth.me();
    } catch {
      window.location.replace('login.html');
      return;
    }

    UI.populateTimezones(tzSelect, 'Asia/Colombo');

    if (editId) {
      document.title = 'Edit Birthday — Raviya AgeClock';
      document.getElementById('formBadge').textContent = 'Edit Birthday';
      document.getElementById('formTitle').textContent = 'Edit Birthday Details';
      document.getElementById('formSubtitle').textContent = 'Update this person’s birth details, logo, or background image independently.';
      saveBtn.textContent = 'Save Changes';

      try {
        const res = await API.birthdays.get(editId);
        existing = res.birthday;
        nameInput.value = existing.displayName || '';
        relInput.value = existing.relationship || '';
        birthDateInput.value = existing.birthDate || '';
        birthTimeInput.value = existing.birthTime ? String(existing.birthTime).slice(0, 5) : '';
        UI.populateTimezones(tzSelect, existing.timezone);

        if (existing.logoUrl) showThumb('logo', existing.logoUrl);
        if (existing.backgroundUrl) showThumb('background', existing.backgroundUrl);
      } catch (err) {
        UI.showAlert(alertEl, err.message || 'Could not load birthday record.', 'error');
      }
    }

    refreshPreview();
    pageLoader.classList.add('hidden');
    formMain.classList.remove('hidden');
  }

  init();
})();
