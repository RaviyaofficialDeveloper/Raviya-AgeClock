/**
 * Raviya AgeClock — Authentication Controller (MongoDB + JWT Cookie Backend)
 * Supports Login, Register, Forgot/Reset Password, and Demo → Account Import.
 */

(function () {
  'use strict';

  const API = window.AgeClockAPI;
  const UI = window.AgeClockUI;
  const DemoStore = window.DemoStore;

  UI.bindPasswordToggles();

  const params = new URLSearchParams(window.location.search);
  const wantImportDemo = params.get('importDemo') === '1';
  const resetToken = params.get('resetToken');
  const verifiedStatus = params.get('verified');

  const alertEl = document.getElementById('authAlert');
  const importBanner = document.getElementById('importBanner');

  // Preserve importDemo query across Login/Register cross-links
  if (wantImportDemo && DemoStore && DemoStore.hasDemo()) {
    importBanner?.classList.remove('hidden');
    const regLink = document.getElementById('registerLink');
    const logLink = document.getElementById('loginLink');
    if (regLink) regLink.href = 'register.html?importDemo=1';
    if (logLink) logLink.href = 'login.html?importDemo=1';
  }

  // Show service status if MongoDB isn't configured yet
  API.health()
    .then((health) => {
      UI.renderServiceNoticeIfNeeded(document.getElementById('serviceNotice'), health, false);
    })
    .catch(() => {});

  if (verifiedStatus === 'invalid' || verifiedStatus === 'expired') {
    UI.showAlert(alertEl, 'That email verification link is invalid or has expired.', 'warning');
  }

  async function postAuthRedirect() {
    if (wantImportDemo && DemoStore && DemoStore.hasDemo()) {
      try {
        const res = await DemoStore.importDemoToAccount();
        if (res.imported && res.birthday) {
          if (res.imageWarnings && res.imageWarnings.length) {
            UI.showToast('Demo birthday imported (images skipped — check Cloudinary config).', 'info', 4200);
          }
          window.location.href = `dashboard.html?id=${encodeURIComponent(res.birthday.id)}&imported=1`;
          return;
        }
      } catch (err) {
        UI.showToast(`Demo import failed: ${err.message}. Your local demo data is still safe.`, 'error', 5000);
      }
    }
    window.location.href = 'dashboard.html';
  }

  // ------------------------------------------------------------------
  // LOGIN PAGE
  // ------------------------------------------------------------------
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    const forgotPanel = document.getElementById('forgotPanel');
    const resetTokenPanel = document.getElementById('resetTokenPanel');

    // If ?resetToken=... is present, switch to Set New Password panel
    if (resetToken && resetTokenPanel) {
      loginForm.classList.add('hidden');
      resetTokenPanel.classList.remove('hidden');
      document.getElementById('resetTokenForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        UI.clearAlert(alertEl);
        const p1 = document.getElementById('newResetPassword').value;
        const p2 = document.getElementById('confirmResetPassword').value;
        if (p1.length < 8) return UI.showAlert(alertEl, 'Password must be at least 8 characters.', 'error');
        if (p1 !== p2) return UI.showAlert(alertEl, 'Passwords do not match.', 'error');

        const btn = document.getElementById('saveResetPwdBtn');
        UI.setButtonLoading(btn, true, 'Updating…');
        try {
          const res = await API.auth.resetPassword({ token: resetToken, password: p1 });
          UI.showAlert(alertEl, res.message, 'success');
          resetTokenPanel.classList.add('hidden');
          loginForm.classList.remove('hidden');
        } catch (err) {
          UI.showAlert(alertEl, err.message, 'error');
        } finally {
          UI.setButtonLoading(btn, false);
        }
      });
    }

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      UI.clearAlert(alertEl);

      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;
      const btn = document.getElementById('loginSubmitBtn');

      if (!email || !password) {
        return UI.showAlert(alertEl, 'Please enter both your email address and password.', 'error');
      }

      UI.setButtonLoading(btn, true, 'Signing in…');
      try {
        await API.auth.login({ email, password });
        await postAuthRedirect();
      } catch (err) {
        UI.showAlert(alertEl, err.message, 'error');
        UI.setButtonLoading(btn, false);
      }
    });

    document.getElementById('showResetBtn')?.addEventListener('click', () => {
      forgotPanel.classList.remove('hidden');
      const cur = document.getElementById('loginEmail').value.trim();
      if (cur) document.getElementById('resetEmail').value = cur;
      document.getElementById('resetEmail').focus();
    });

    document.getElementById('cancelResetBtn')?.addEventListener('click', () => {
      forgotPanel.classList.add('hidden');
      UI.clearAlert(alertEl);
    });

    document.getElementById('forgotForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      UI.clearAlert(alertEl);
      const email = document.getElementById('resetEmail').value.trim();
      if (!email) return UI.showAlert(alertEl, 'Please enter your email address.', 'error');

      const btn = document.getElementById('resetSubmitBtn');
      UI.setButtonLoading(btn, true, 'Sending…');
      try {
        const res = await API.auth.forgotPassword(email);
        const msg = res.emailConfigured === false
          ? 'SMTP email is not configured in .env yet — configure EMAIL_USER & EMAIL_PASS to send reset emails.'
          : res.message;
        UI.showAlert(alertEl, msg, res.emailConfigured === false ? 'warning' : 'success');
        forgotPanel.classList.add('hidden');
      } catch (err) {
        UI.showAlert(alertEl, err.message, 'error');
      } finally {
        UI.setButtonLoading(btn, false);
      }
    });
  }

  // ------------------------------------------------------------------
  // REGISTER PAGE
  // ------------------------------------------------------------------
  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    const pwdInput = document.getElementById('registerPassword');
    const strengthEl = document.getElementById('passwordStrength');
    const strengthLabel = document.getElementById('strengthLabel');

    pwdInput.addEventListener('input', () => {
      const val = pwdInput.value;
      let score = 0;
      if (val.length >= 8) score++;
      if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score++;
      if (/\d/.test(val)) score++;
      if (/[^A-Za-z0-9]/.test(val) || val.length >= 12) score++;

      strengthEl.className = 'password-strength';
      if (!val) strengthLabel.textContent = 'Use at least 8 characters with letters and numbers.';
      else if (score <= 1) { strengthEl.classList.add('weak'); strengthLabel.textContent = 'Weak password.'; }
      else if (score === 2) { strengthEl.classList.add('fair'); strengthLabel.textContent = 'Fair password.'; }
      else if (score === 3) { strengthEl.classList.add('good'); strengthLabel.textContent = 'Good password.'; }
      else { strengthEl.classList.add('strong'); strengthLabel.textContent = 'Strong password.'; }
    });

    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      UI.clearAlert(alertEl);

      const name = document.getElementById('registerName').value.trim();
      const email = document.getElementById('registerEmail').value.trim();
      const password = pwdInput.value;
      const confirm = document.getElementById('registerConfirm').value;
      const btn = document.getElementById('registerSubmitBtn');

      if (!name) return UI.showAlert(alertEl, 'Please enter your name.', 'error');
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return UI.showAlert(alertEl, 'Please enter a valid email address.', 'error');
      }
      if (password.length < 8) {
        return UI.showAlert(alertEl, 'Password must be at least 8 characters long.', 'error');
      }
      if (password !== confirm) {
        return UI.showAlert(alertEl, 'Passwords do not match.', 'error');
      }

      UI.setButtonLoading(btn, true, 'Creating account…');
      try {
        await API.auth.register({ name, email, password });
        await postAuthRedirect();
      } catch (err) {
        UI.showAlert(alertEl, err.message, 'error');
        UI.setButtonLoading(btn, false);
      }
    });
  }
})();
