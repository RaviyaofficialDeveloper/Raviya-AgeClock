/**
 * Raviya AgeClock — Birthday & Personal Branding Setup Controller
 */

(function () {
  'use strict';

  const cfg = window.AGECLOCK_CONFIG || {};
  const { Auth, DB, UI } = window.AgeClock;
  const Upload = window.AgeClockUpload;
  UI.renderModeBanner();

  const pageLoader = document.getElementById('pageLoader');
  const setupMain = document.getElementById('setupMain');
  const setupForm = document.getElementById('setupForm');
  const alertEl = document.getElementById('setupAlert');
  const saveBtn = document.getElementById('saveSetupBtn');
  const logoutBtn = document.getElementById('logoutBtn');

  const nameInput = document.getElementById('displayName');
  const birthDateInput = document.getElementById('birthDate');
  const birthTimeInput = document.getElementById('birthTime');
  const timezoneSelect = document.getElementById('timezone');

  const previewBgImg = document.getElementById('previewBgImg');
  const previewLogoImg = document.getElementById('previewLogoImg');
  const previewName = document.getElementById('previewName');
  const previewDate = document.getElementById('previewDate');
  const previewDays = document.getElementById('previewDays');

  let currentUser = null;
  let existingProfile = null;
  let selectedLogoFile = null;
  let selectedBgFile = null;
  let logoRemoved = false;
  let bgRemoved = false;

  // Set max birth date to today to help prevent typos
  birthDateInput.max = new Date().toISOString().split('T')[0];

  function refreshPreview() {
    previewName.textContent = nameInput.value.trim() || 'Your Name';
    const bDate = birthDateInput.value;
    if (!bDate) {
      previewDate.textContent = 'Select your birth date';
      previewDays.textContent = '—';
      return;
    }
    const res = window.AgeEngine.calculateAge({
      birthDate: bDate,
      birthTime: birthTimeInput.value || null,
      timezone: timezoneSelect.value,
    });
    if (!res.valid) return;
    previewDate.textContent = res.formattedBirthDate;
    previewDays.textContent = window.AgeEngine.formatNumber(res.daysMode.days);
  }

  async function init() {
    const session = await Auth.requireAuth({ redirectTo: 'login.html' });
    if (!session) return;
    currentUser = session.user;

    UI.populateTimezones(timezoneSelect, cfg.DEFAULT_TIMEZONE || 'Asia/Colombo');

    try {
      existingProfile = await DB.getProfile(currentUser.id);
      if (existingProfile) {
        nameInput.value = existingProfile.display_name || '';
        birthDateInput.value = existingProfile.birth_date || '';
        birthTimeInput.value = existingProfile.birth_time ? String(existingProfile.birth_time).slice(0, 5) : '';
        UI.populateTimezones(timezoneSelect, existingProfile.timezone);

        if (existingProfile.logo_path) {
          const url = await Upload.getAssetUrl(existingProfile.logo_path);
          if (url) {
            document.getElementById('logoThumb').src = url;
            document.getElementById('logoThumb').classList.remove('hidden');
            document.getElementById('logoPlaceholder').classList.add('hidden');
            document.getElementById('logoRemoveBtn').classList.remove('hidden');
            previewLogoImg.src = url;
          }
        }
        if (existingProfile.background_path) {
          const url = await Upload.getAssetUrl(existingProfile.background_path);
          if (url) {
            document.getElementById('bgThumb').src = url;
            document.getElementById('bgThumb').classList.remove('hidden');
            document.getElementById('bgPlaceholder').classList.add('hidden');
            document.getElementById('bgRemoveBtn').classList.remove('hidden');
            previewBgImg.src = url;
          }
        }
      }
    } catch (err) {
      UI.showAlert(alertEl, UI.friendlyError(err), 'error');
    }

    // Bind live preview listeners
    [nameInput, birthDateInput, birthTimeInput, timezoneSelect].forEach((el) => {
      el.addEventListener('input', refreshPreview);
      el.addEventListener('change', refreshPreview);
    });
    refreshPreview();

    // Bind Logo Uploader
    Upload.bindUploadBox({
      inputEl: document.getElementById('logoInput'),
      boxEl: document.getElementById('logoBox'),
      thumbEl: document.getElementById('logoThumb'),
      placeholderEl: document.getElementById('logoPlaceholder'),
      removeBtn: document.getElementById('logoRemoveBtn'),
      kind: 'logo',
      onSelect: (file, objectUrl) => {
        selectedLogoFile = file;
        logoRemoved = false;
        previewLogoImg.src = objectUrl;
      },
      onRemove: () => {
        selectedLogoFile = null;
        logoRemoved = true;
        previewLogoImg.src = cfg.DEFAULT_LOGO_URL || 'assets/logo/ageclock-mark.svg';
      },
    });

    // Bind Background Uploader
    Upload.bindUploadBox({
      inputEl: document.getElementById('bgInput'),
      boxEl: document.getElementById('bgBox'),
      thumbEl: document.getElementById('bgThumb'),
      placeholderEl: document.getElementById('bgPlaceholder'),
      removeBtn: document.getElementById('bgRemoveBtn'),
      kind: 'background',
      onSelect: (file, objectUrl) => {
        selectedBgFile = file;
        bgRemoved = false;
        previewBgImg.src = objectUrl;
      },
      onRemove: () => {
        selectedBgFile = null;
        bgRemoved = true;
        previewBgImg.src = cfg.DEFAULT_BG_URL || 'assets/images/default-bg.jpg';
      },
    });

    pageLoader.classList.add('hidden');
    setupMain.classList.remove('hidden');
  }

  setupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    UI.clearAlert(alertEl);

    const displayName = nameInput.value.trim();
    const birthDate = birthDateInput.value;
    const birthTime = birthTimeInput.value || null;
    const timezone = timezoneSelect.value || cfg.DEFAULT_TIMEZONE || 'Asia/Colombo';

    if (!displayName) {
      UI.showAlert(alertEl, 'Please enter your name.', 'error');
      nameInput.focus();
      return;
    }
    if (!birthDate) {
      UI.showAlert(alertEl, 'Please select your date of birth.', 'error');
      birthDateInput.focus();
      return;
    }

    UI.setButtonLoading(saveBtn, true, 'Saving profile…');
    try {
      let logoPath = existingProfile ? existingProfile.logo_path : null;
      let bgPath = existingProfile ? existingProfile.background_path : null;

      if (selectedLogoFile) {
        logoPath = await Upload.uploadAsset(currentUser.id, selectedLogoFile, 'logo', logoPath);
      } else if (logoRemoved && logoPath) {
        await Upload.deleteAsset(logoPath);
        logoPath = null;
      }

      if (selectedBgFile) {
        bgPath = await Upload.uploadAsset(currentUser.id, selectedBgFile, 'background', bgPath);
      } else if (bgRemoved && bgPath) {
        await Upload.deleteAsset(bgPath);
        bgPath = null;
      }

      await DB.upsertProfile({
        id: currentUser.id,
        display_name: displayName,
        birth_date: birthDate,
        birth_time: birthTime,
        timezone,
        logo_path: logoPath,
        background_path: bgPath,
      });

      window.location.href = 'dashboard.html';
    } catch (err) {
      UI.showAlert(alertEl, UI.friendlyError(err), 'error');
      UI.setButtonLoading(saveBtn, false);
    }
  });

  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await Auth.signOut();
      window.location.href = 'login.html';
    });
  }

  init();
})();
