/**
 * Raviya AgeClock — Account Profile Management Controller
 */

(function () {
  'use strict';

  const API = window.AgeClockAPI;
  const UI = window.AgeClockUI;

  UI.bindMobileMenu();
  UI.bindPasswordToggles();

  const pageLoader = document.getElementById('pageLoader');
  const profileMain = document.getElementById('profileMain');
  const profileEmail = document.getElementById('profileEmail');
  const verifiedBadge = document.getElementById('verifiedBadge');
  const birthdayCountLink = document.getElementById('birthdayCountLink');
  const accountNameInput = document.getElementById('accountName');

  const profileForm = document.getElementById('profileForm');
  const profileAlert = document.getElementById('profileAlert');
  const saveProfileBtn = document.getElementById('saveProfileBtn');

  const passwordForm = document.getElementById('passwordForm');
  const passwordAlert = document.getElementById('passwordAlert');
  const changePasswordBtn = document.getElementById('changePasswordBtn');

  const deleteModal = document.getElementById('deleteModal');
  const openDeleteModalBtn = document.getElementById('openDeleteModalBtn');
  const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
  const deleteConfirmInput = document.getElementById('deleteConfirmInput');
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');

  async function init() {
    try {
      const res = await API.profile.get();
      profileEmail.textContent = res.user.email;
      accountNameInput.value = res.user.name || '';
      verifiedBadge.textContent = res.user.isEmailVerified ? 'Verified' : 'Unverified';
      verifiedBadge.style.color = res.user.isEmailVerified ? '#34d399' : '#fbbf24';
      const cnt = res.birthdayCount || 0;
      birthdayCountLink.textContent = `${cnt} saved ${cnt === 1 ? 'birthday' : 'birthdays'} →`;
    } catch {
      window.location.replace('login.html');
      return;
    }

    pageLoader.classList.add('hidden');
    profileMain.classList.remove('hidden');
  }

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    UI.clearAlert(profileAlert);
    const name = accountNameInput.value.trim();
    if (!name) return UI.showAlert(profileAlert, 'Name cannot be empty.', 'error');

    UI.setButtonLoading(saveProfileBtn, true, 'Saving…');
    try {
      await API.profile.update({ name });
      UI.showAlert(profileAlert, 'Account name updated!', 'success');
      UI.showToast('Profile saved.', 'success');
    } catch (err) {
      UI.showAlert(profileAlert, err.message, 'error');
    } finally {
      UI.setButtonLoading(saveProfileBtn, false);
    }
  });

  passwordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    UI.clearAlert(passwordAlert);
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPwd = document.getElementById('confirmNewPassword').value;

    if (!currentPassword) return UI.showAlert(passwordAlert, 'Please enter your current password.', 'error');
    if (newPassword.length < 8) return UI.showAlert(passwordAlert, 'New password must be at least 8 characters.', 'error');
    if (newPassword !== confirmPwd) return UI.showAlert(passwordAlert, 'Passwords do not match.', 'error');

    UI.setButtonLoading(changePasswordBtn, true, 'Updating…');
    try {
      await API.profile.changePassword({ currentPassword, newPassword });
      passwordForm.reset();
      UI.showAlert(passwordAlert, 'Password updated successfully!', 'success');
      UI.showToast('Password updated.', 'success');
    } catch (err) {
      UI.showAlert(passwordAlert, err.message, 'error');
    } finally {
      UI.setButtonLoading(changePasswordBtn, false);
    }
  });

  openDeleteModalBtn.addEventListener('click', () => {
    deleteConfirmInput.value = '';
    confirmDeleteBtn.disabled = true;
    deleteModal.classList.remove('hidden');
    deleteConfirmInput.focus();
  });

  cancelDeleteBtn.addEventListener('click', () => deleteModal.classList.add('hidden'));
  deleteModal.addEventListener('click', (e) => {
    if (e.target === deleteModal) deleteModal.classList.add('hidden');
  });

  deleteConfirmInput.addEventListener('input', () => {
    confirmDeleteBtn.disabled = deleteConfirmInput.value.trim() !== 'DELETE';
  });

  confirmDeleteBtn.addEventListener('click', async () => {
    if (deleteConfirmInput.value.trim() !== 'DELETE') return;
    UI.setButtonLoading(confirmDeleteBtn, true, 'Deleting…');
    try {
      await API.profile.deleteAccount();
      window.location.href = 'index.html';
    } catch (err) {
      UI.showToast(err.message, 'error');
      UI.setButtonLoading(confirmDeleteBtn, false);
      deleteModal.classList.add('hidden');
    }
  });

  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    try { await API.auth.logout(); } catch {}
    window.location.href = 'login.html';
  });

  init();
})();
