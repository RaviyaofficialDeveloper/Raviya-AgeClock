/**
 * Raviya AgeClock — Browser-Only Live Demo Builder Controller
 */

(function () {
  'use strict';

  const UI = window.AgeClockUI;
  const Engine = window.AgeEngine;
  const DemoStore = window.DemoStore;
  const Editor = window.ImageEditor;

  const form = document.getElementById('demoForm');
  const alertEl = document.getElementById('demoAlert');
  const createBtn = document.getElementById('createDemoBtn');
  const fillSampleBtn = document.getElementById('fillSampleBtn');
  const viewExistingDemoBtn = document.getElementById('viewExistingDemoBtn');
  const clearDemoBtn = document.getElementById('clearDemoBtn');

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
  const previewDate = document.getElementById('previewDate');
  const previewDays = document.getElementById('previewDays');

  birthDateInput.max = new Date().toISOString().split('T')[0];
  UI.populateTimezones(tzSelect, 'Asia/Colombo');

  // undefined = keep existing, null = removed, dataUrl string = newly cropped
  let logoDataUrl = undefined;
  let bgDataUrl = undefined;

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

  function refreshPreview() {
    previewName.textContent = nameInput.value.trim() || 'Your Name';
    if (!birthDateInput.value) {
      previewDate.textContent = 'Select your birth date';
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

  logoInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    Editor.open({
      file,
      kind: 'logo',
      onSave: ({ dataUrl }) => {
        logoDataUrl = dataUrl;
        showThumb('logo', dataUrl);
        UI.showToast('Demo logo saved locally!', 'success');
      },
      onCancel: () => { logoInput.value = ''; },
    });
  });

  bgInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    Editor.open({
      file,
      kind: 'background',
      onSave: ({ dataUrl }) => {
        bgDataUrl = dataUrl;
        showThumb('background', dataUrl);
        UI.showToast('Demo background saved locally!', 'success');
      },
      onCancel: () => { bgInput.value = ''; },
    });
  });

  logoRemoveBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    logoDataUrl = null;
    clearThumb('logo');
  });

  bgRemoveBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    bgDataUrl = null;
    clearThumb('background');
  });

  fillSampleBtn.addEventListener('click', () => {
    nameInput.value = 'Raviya Official Developer';
    relInput.value = 'My Birthday';
    birthDateInput.value = '2007-11-27';
    birthTimeInput.value = '';
    UI.populateTimezones(tzSelect, 'Asia/Colombo');
    refreshPreview();
  });

  clearDemoBtn.addEventListener('click', async () => {
    await DemoStore.clearDemo();
    logoDataUrl = null;
    bgDataUrl = null;
    clearThumb('logo');
    clearThumb('background');
    form.reset();
    relInput.value = 'My Birthday';
    viewExistingDemoBtn.classList.add('hidden');
    clearDemoBtn.classList.add('hidden');
    refreshPreview();
    UI.showToast('Demo data cleared from your browser.', 'info');
  });

  [nameInput, relInput, birthDateInput, birthTimeInput, tzSelect].forEach((el) => {
    el.addEventListener('input', refreshPreview);
    el.addEventListener('change', refreshPreview);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    UI.clearAlert(alertEl);

    const displayName = nameInput.value.trim();
    const birthDate = birthDateInput.value;

    if (!displayName) {
      UI.showAlert(alertEl, 'Please enter a name.', 'error');
      return nameInput.focus();
    }
    if (!birthDate) {
      UI.showAlert(alertEl, 'Please select a date of birth.', 'error');
      return birthDateInput.focus();
    }

    UI.setButtonLoading(createBtn, true, 'Creating…');
    try {
      await DemoStore.saveDemo({
        displayName,
        relationship: relInput.value.trim() || 'My Birthday',
        birthDate,
        birthTime: birthTimeInput.value || null,
        timezone: tzSelect.value || 'Asia/Colombo',
        logoDataUrl,
        backgroundDataUrl: bgDataUrl,
        keepExistingLogo: logoDataUrl !== null,
        keepExistingBackground: bgDataUrl !== null,
      });
      window.location.href = 'dashboard.html?mode=demo';
    } catch (err) {
      UI.showAlert(alertEl, err.message || 'Could not save demo data in browser storage.', 'error');
      UI.setButtonLoading(createBtn, false);
    }
  });

  async function init() {
    const existing = await DemoStore.getDemo();
    if (existing) {
      viewExistingDemoBtn.classList.remove('hidden');
      clearDemoBtn.classList.remove('hidden');
      nameInput.value = existing.displayName || '';
      relInput.value = existing.relationship || 'My Birthday';
      birthDateInput.value = existing.birthDate || '';
      birthTimeInput.value = existing.birthTime ? String(existing.birthTime).slice(0, 5) : '';
      UI.populateTimezones(tzSelect, existing.timezone);
      if (existing.logoUrl) showThumb('logo', existing.logoUrl);
      if (existing.backgroundUrl) showThumb('background', existing.backgroundUrl);
    }
    refreshPreview();
  }

  init();
})();
