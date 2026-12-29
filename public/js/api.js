/**
 * Raviya AgeClock — Unified Backend REST API Client & UI Utilities
 * Talks to Node.js + Express + MongoDB backend using HTTP-only JWT cookies.
 */

(function (global) {
  'use strict';

  const API_BASE = '/api';

  async function request(endpoint, options = {}) {
    const isFormData = options.body instanceof FormData;
    const headers = isFormData
      ? { ...(options.headers || {}) }
      : { 'Content-Type': 'application/json', ...(options.headers || {}) };

    const resp = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
      credentials: 'include',
    });

    let data = {};
    try {
      data = await resp.json();
    } catch {
      data = {};
    }

    if (!resp.ok) {
      let message = data.message || `Request failed (${resp.status})`;
      // Friendly hint when opened via VS Code Live Server (port 5500) instead of Express (port 5000)
      const isStaticDevPort = ['5500', '5501', '5502'].includes(window.location.port);
      if ((resp.status === 405 || resp.status === 404) && !data.message && isStaticDevPort) {
        message =
          'This page is open on VS Code Live Server (port ' +
          window.location.port +
          '), which cannot run the backend API. Start the server with "npm start" and open http://localhost:5000 instead.';
      }
      const err = new Error(message);
      err.status = resp.status;
      err.code = data.code || null;
      throw err;
    }

    return data;
  }

  const API = {
    health: () => request('/health'),

    auth: {
      register: (payload) =>
        request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
      login: (payload) =>
        request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
      logout: () => request('/auth/logout', { method: 'POST' }),
      me: () => request('/auth/me'),
      forgotPassword: (email) =>
        request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
      resetPassword: (payload) =>
        request('/auth/reset-password', { method: 'POST', body: JSON.stringify(payload) }),
    },

    birthdays: {
      list: () => request('/birthdays'),
      get: (id) => request(`/birthdays/${encodeURIComponent(id)}`),
      create: (payload) =>
        request('/birthdays', { method: 'POST', body: JSON.stringify(payload) }),
      update: (id, payload) =>
        request(`/birthdays/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        }),
      remove: (id) =>
        request(`/birthdays/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      uploadLogo: (id, fileOrBlob) => {
        const fd = new FormData();
        fd.append('image', fileOrBlob, fileOrBlob.name || 'logo.png');
        return request(`/birthdays/${encodeURIComponent(id)}/logo`, { method: 'POST', body: fd });
      },
      deleteLogo: (id) =>
        request(`/birthdays/${encodeURIComponent(id)}/logo`, { method: 'DELETE' }),
      uploadBackground: (id, fileOrBlob) => {
        const fd = new FormData();
        fd.append('image', fileOrBlob, fileOrBlob.name || 'background.webp');
        return request(`/birthdays/${encodeURIComponent(id)}/background`, { method: 'POST', body: fd });
      },
      deleteBackground: (id) =>
        request(`/birthdays/${encodeURIComponent(id)}/background`, { method: 'DELETE' }),
    },

    profile: {
      get: () => request('/profile'),
      update: (payload) =>
        request('/profile', { method: 'PUT', body: JSON.stringify(payload) }),
      changePassword: (payload) =>
        request('/profile/password', { method: 'PUT', body: JSON.stringify(payload) }),
      deleteAccount: () => request('/profile', { method: 'DELETE' }),
    },
  };

  // Shared UI helpers
  const UI = {
    showAlert(container, message, type = 'error') {
      if (!container) return;
      container.className = `alert alert-${type}`;
      container.textContent = message;
      container.classList.remove('hidden');
    },

    clearAlert(container) {
      if (!container) return;
      container.classList.add('hidden');
      container.textContent = '';
    },

    showToast(message, type = 'info', durationMs = 3400) {
      let wrap = document.querySelector('.toast-container');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.className = 'toast-container';
        document.body.appendChild(wrap);
      }
      const el = document.createElement('div');
      el.className = `toast ${type}`;
      el.setAttribute('role', 'status');
      el.textContent = message;
      wrap.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(8px)';
        el.style.transition = 'all 0.25s ease';
        setTimeout(() => el.remove(), 260);
      }, durationMs);
    },

    setButtonLoading(btn, loading, loadingLabel = 'Please wait…') {
      if (!btn) return;
      if (loading) {
        if (!btn.dataset.originalHtml) btn.dataset.originalHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${loadingLabel}</span>`;
      } else {
        btn.disabled = false;
        if (btn.dataset.originalHtml) {
          btn.innerHTML = btn.dataset.originalHtml;
          delete btn.dataset.originalHtml;
        }
      }
    },

    populateTimezones(selectEl, selectedZone = 'Asia/Colombo') {
      if (!selectEl) return;
      const zones = global.AgeEngine
        ? global.AgeEngine.getCommonTimezones()
        : ['Asia/Colombo', 'UTC'];
      const target = selectedZone || 'Asia/Colombo';
      selectEl.innerHTML = '';
      if (!zones.includes(target)) zones.unshift(target);
      zones.forEach((tz) => {
        const opt = document.createElement('option');
        opt.value = tz;
        opt.textContent = tz.replace(/_/g, ' ');
        if (tz === target) opt.selected = true;
        selectEl.appendChild(opt);
      });
    },

    bindPasswordToggles() {
      document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-toggle-password');
          const input = document.getElementById(id);
          if (!input) return;
          const isPwd = input.type === 'password';
          input.type = isPwd ? 'text' : 'password';
          btn.setAttribute('aria-label', isPwd ? 'Hide password' : 'Show password');
          btn.setAttribute('aria-pressed', String(isPwd));
        });
      });
    },

    bindMobileMenu() {
      const btn = document.getElementById('mobileMenuBtn');
      const nav = document.getElementById('appNav');
      if (!btn || !nav) return;
      btn.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        btn.setAttribute('aria-expanded', String(open));
      });
      document.addEventListener('click', (e) => {
        if (!nav.contains(e.target) && !btn.contains(e.target)) {
          nav.classList.remove('open');
          btn.setAttribute('aria-expanded', 'false');
        }
      });
    },

    renderServiceNoticeIfNeeded(targetEl, health, needCloudinary = false) {
      if (!targetEl || !health || !health.services) return;
      const notes = [];
      if (!health.services.mongodb?.configured) {
        notes.push('MongoDB is not configured yet (add MONGODB_URI in .env).');
      } else if (!health.services.mongodb?.connected) {
        notes.push('MongoDB is currently disconnected. Check your MONGODB_URI and Atlas IP whitelist.');
      }
      if (needCloudinary && !health.services.cloudinary?.configured) {
        notes.push('Cloudinary image storage is not configured yet (add CLOUDINARY_* keys in .env to save account photos).');
      }
      if (!notes.length) {
        targetEl.classList.add('hidden');
        return;
      }
      targetEl.className = 'config-notice';
      targetEl.innerHTML = `<strong>Configuration needed:</strong> ${notes.join(' ')} <a href="demo.html" class="link-gold" style="margin-left:6px;">Use Local Live Demo →</a>`;
      targetEl.classList.remove('hidden');
    },
  };

  global.AgeClockAPI = API;
  global.AgeClockUI = UI;
})(typeof window !== 'undefined' ? window : globalThis);
