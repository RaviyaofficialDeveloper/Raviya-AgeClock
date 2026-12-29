/**
 * Raviya AgeClock — Supabase Client & Unified Data Layer
 *
 * Uses Supabase Auth, Database (`public.profiles`), and Private Storage
 * (`ageclock-assets`) when real credentials are supplied in js/config.js.
 *
 * When credentials are still placeholders, transparently runs in Local Preview
 * Mode (localStorage + IndexedDB) so the entire 6-page flow can be previewed
 * and tested on mobile & desktop before connecting Supabase.
 */

(function (global) {
  'use strict';

  const cfg = global.AGECLOCK_CONFIG || {};
  const LOCAL_USERS_KEY = 'ageclock_preview_users_v1';
  const LOCAL_SESSION_KEY = 'ageclock_preview_session_v1';
  const LOCAL_PROFILES_KEY = 'ageclock_preview_profiles_v1';

  function isSupabaseConfigured() {
    const url = (cfg.SUPABASE_URL || '').trim();
    const key = (cfg.SUPABASE_PUBLISHABLE_KEY || '').trim();
    if (!url || !key) return false;
    if (url.includes('YOUR_SUPABASE') || key.includes('YOUR_SUPABASE')) return false;
    if (!/^https?:\/\//i.test(url)) return false;
    return true;
  }

  let supabaseClient = null;
  if (isSupabaseConfigured() && global.supabase && typeof global.supabase.createClient === 'function') {
    supabaseClient = global.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  const isPreviewMode = !supabaseClient;

  // ------------------------------------------------------------------
  // Local Preview Mode Helpers (only active when Supabase isn't set)
  // ------------------------------------------------------------------
  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function simpleUUID() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return 'local-' + Date.now() + '-' + Math.random().toString(16).slice(2, 10);
  }

  // Obfuscate local demo passwords slightly with SHA-256 (Web Crypto) when available
  async function hashPreviewPassword(password) {
    if (global.crypto && global.crypto.subtle) {
      const data = new TextEncoder().encode('ageclock-preview:' + password);
      const buf = await global.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    return btoa(unescape(encodeURIComponent(password)));
  }

  function getRedirectUrl(page) {
    const base = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
    return base + page;
  }

  // ------------------------------------------------------------------
  // Authentication API
  // ------------------------------------------------------------------
  const Auth = {
    isPreviewMode,
    client: supabaseClient,

    async getSession() {
      if (supabaseClient) {
        const { data, error } = await supabaseClient.auth.getSession();
        if (error) return null;
        return data.session || null;
      }
      const sess = readJSON(LOCAL_SESSION_KEY, null);
      return sess || null;
    },

    async getUser() {
      const session = await this.getSession();
      return session ? session.user : null;
    },

    async signUp(email, password) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (supabaseClient) {
        const { data, error } = await supabaseClient.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: getRedirectUrl('setup.html'),
          },
        });
        if (error) throw error;
        return {
          user: data.user,
          session: data.session,
          needsVerification: !data.session,
        };
      }

      // Local Preview Mode
      const users = readJSON(LOCAL_USERS_KEY, {});
      if (users[cleanEmail]) {
        throw new Error('An account with this email already exists in Preview Mode.');
      }
      const userId = simpleUUID();
      const passwordHash = await hashPreviewPassword(password);
      users[cleanEmail] = { id: userId, email: cleanEmail, passwordHash, created_at: new Date().toISOString() };
      writeJSON(LOCAL_USERS_KEY, users);

      const session = { user: { id: userId, email: cleanEmail }, preview: true };
      writeJSON(LOCAL_SESSION_KEY, session);
      return { user: session.user, session, needsVerification: false };
    },

    async signIn(email, password) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (supabaseClient) {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
        return { user: data.user, session: data.session };
      }

      const users = readJSON(LOCAL_USERS_KEY, {});
      const record = users[cleanEmail];
      if (!record) {
        throw new Error('No preview account found for this email. Create one first or use Quick Demo.');
      }
      const hash = await hashPreviewPassword(password);
      if (hash !== record.passwordHash) {
        throw new Error('Incorrect password.');
      }
      const session = { user: { id: record.id, email: record.email }, preview: true };
      writeJSON(LOCAL_SESSION_KEY, session);
      return { user: session.user, session };
    },

    async enterQuickDemo() {
      if (!isPreviewMode) {
        throw new Error('Quick Demo is only available before Supabase is connected.');
      }
      const demoId = 'demo-raviya-ageclock';
      const demoEmail = 'demo@cryptoraviya.com';
      const session = { user: { id: demoId, email: demoEmail }, preview: true, demo: true };
      writeJSON(LOCAL_SESSION_KEY, session);

      const profiles = readJSON(LOCAL_PROFILES_KEY, {});
      if (!profiles[demoId]) {
        profiles[demoId] = {
          id: demoId,
          display_name: 'Raviya Official Developer',
          birth_date: '2007-11-27',
          birth_time: null,
          timezone: 'Asia/Colombo',
          logo_path: null,
          background_path: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        writeJSON(LOCAL_PROFILES_KEY, profiles);
      }
      return session;
    },

    async signOut() {
      if (supabaseClient) {
        const { error } = await supabaseClient.auth.signOut();
        if (error) throw error;
        return;
      }
      localStorage.removeItem(LOCAL_SESSION_KEY);
    },

    async resetPassword(email) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (supabaseClient) {
        const { error } = await supabaseClient.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: getRedirectUrl('profile.html#password'),
        });
        if (error) throw error;
        return;
      }
      // Preview mode simulation
      return true;
    },

    async updatePassword(newPassword) {
      if (supabaseClient) {
        const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
        if (error) throw error;
        return;
      }
      const session = await this.getSession();
      if (!session) throw new Error('Not signed in.');
      if (session.demo) {
        throw new Error('Password change is disabled on the Quick Demo account.');
      }
      const users = readJSON(LOCAL_USERS_KEY, {});
      const record = users[session.user.email];
      if (record) {
        record.passwordHash = await hashPreviewPassword(newPassword);
        writeJSON(LOCAL_USERS_KEY, users);
      }
    },

    async requireAuth({ redirectTo = 'login.html' } = {}) {
      const session = await this.getSession();
      if (!session) {
        window.location.replace(redirectTo);
        return null;
      }
      return session;
    },
  };

  // ------------------------------------------------------------------
  // Database API (`public.profiles`)
  // ------------------------------------------------------------------
  const DB = {
    async getProfile(userId) {
      if (supabaseClient) {
        const { data, error } = await supabaseClient
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();
        if (error) throw error;
        return data || null;
      }
      const profiles = readJSON(LOCAL_PROFILES_KEY, {});
      return profiles[userId] || null;
    },

    async upsertProfile(profile) {
      const payload = {
        id: profile.id,
        display_name: String(profile.display_name || '').trim(),
        birth_date: profile.birth_date,
        birth_time: profile.birth_time ? profile.birth_time : null,
        timezone: profile.timezone || cfg.DEFAULT_TIMEZONE || 'Asia/Colombo',
        logo_path: profile.logo_path !== undefined ? profile.logo_path : null,
        background_path: profile.background_path !== undefined ? profile.background_path : null,
      };

      if (supabaseClient) {
        const { data, error } = await supabaseClient
          .from('profiles')
          .upsert(payload, { onConflict: 'id' })
          .select()
          .single();
        if (error) throw error;
        return data;
      }

      const profiles = readJSON(LOCAL_PROFILES_KEY, {});
      const existing = profiles[payload.id] || {};
      const nowISO = new Date().toISOString();
      const saved = {
        ...existing,
        ...payload,
        created_at: existing.created_at || nowISO,
        updated_at: nowISO,
      };
      profiles[payload.id] = saved;
      writeJSON(LOCAL_PROFILES_KEY, profiles);
      return saved;
    },

    async deleteAccountData(userId, email) {
      // 1. Delete uploaded logo & background assets
      if (global.AgeClockUpload && typeof global.AgeClockUpload.deleteAllUserAssets === 'function') {
        await global.AgeClockUpload.deleteAllUserAssets(userId);
      }

      if (supabaseClient) {
        // 2. Delete own profile row (RLS permits auth.uid() = id)
        const { error } = await supabaseClient.from('profiles').delete().eq('id', userId);
        if (error) throw error;

        // 3. Optional Edge Function for full auth.users deletion
        let authDeleted = false;
        if (cfg.DELETE_ACCOUNT_FUNCTION) {
          const session = await Auth.getSession();
          const resp = await fetch(cfg.DELETE_ACCOUNT_FUNCTION, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${session?.access_token || ''}`,
              'Content-Type': 'application/json',
            },
          });
          authDeleted = resp.ok;
        }

        await Auth.signOut();
        return { authDeleted };
      }

      // Local Preview Mode cleanup
      const profiles = readJSON(LOCAL_PROFILES_KEY, {});
      delete profiles[userId];
      writeJSON(LOCAL_PROFILES_KEY, profiles);

      if (email) {
        const users = readJSON(LOCAL_USERS_KEY, {});
        delete users[String(email).toLowerCase()];
        writeJSON(LOCAL_USERS_KEY, users);
      }
      await Auth.signOut();
      return { authDeleted: true };
    },
  };

  // ------------------------------------------------------------------
  // Shared UI Utilities
  // ------------------------------------------------------------------
  const UI = {
    renderModeBanner() {
      if (!isPreviewMode) return;
      if (document.querySelector('.mode-banner')) return;
      const banner = document.createElement('div');
      banner.className = 'mode-banner';
      banner.innerHTML =
        '<strong>Local Preview Mode</strong> — Data is saved in your browser while Supabase credentials are not yet configured in <code>js/config.js</code>.';
      document.body.insertBefore(banner, document.body.firstChild);
    },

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

    showToast(message, type = 'info', durationMs = 3200) {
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
        btn.dataset.originalText = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${loadingLabel}</span>`;
      } else {
        btn.disabled = false;
        if (btn.dataset.originalText) {
          btn.innerHTML = btn.dataset.originalText;
        }
      }
    },

    populateTimezones(selectEl, selectedZone) {
      if (!selectEl) return;
      const zones = global.AgeEngine
        ? global.AgeEngine.getCommonTimezones()
        : ['Asia/Colombo', 'UTC'];
      const target = selectedZone || cfg.DEFAULT_TIMEZONE || 'Asia/Colombo';
      selectEl.innerHTML = '';
      if (!zones.includes(target)) {
        zones.unshift(target);
      }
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
          const targetId = btn.getAttribute('data-toggle-password');
          const input = document.getElementById(targetId);
          if (!input) return;
          const isPassword = input.type === 'password';
          input.type = isPassword ? 'text' : 'password';
          btn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
          btn.setAttribute('aria-pressed', String(isPassword));
        });
      });
    },

    friendlyError(err) {
      if (!err) return 'Something went wrong. Please try again.';
      const msg = err.message || String(err);
      if (/invalid login credentials/i.test(msg)) return 'Invalid email or password.';
      if (/email not confirmed/i.test(msg)) {
        return 'Please verify your email address before signing in.';
      }
      if (/user already registered/i.test(msg)) {
        return 'An account with this email already exists. Try logging in instead.';
      }
      return msg;
    },
  };

  global.AgeClock = {
    isConfigured: isSupabaseConfigured(),
    isPreviewMode,
    client: supabaseClient,
    Auth,
    DB,
    UI,
  };
})(typeof window !== 'undefined' ? window : globalThis);
