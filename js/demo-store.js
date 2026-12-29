/**
 * Raviya AgeClock — Browser-Only Live Demo Store
 *
 * Strictly isolated from MongoDB & Cloudinary:
 *  - Metadata saved in localStorage
 *  - Cropped logo & background images saved in IndexedDB (no 5 MB quota crash!)
 *  - Persists across refreshes & browser restarts
 *  - Supports safe Demo → Registered Account import (only clears demo after verified import)
 */

(function (global) {
  'use strict';

  const DEMO_KEY = 'raviya_ageclock_demo_v2';
  const IDB_NAME = 'raviya_ageclock_demo_media';
  const IDB_STORE = 'images';

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB is unavailable in this browser.'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbPut(key, value) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbGet(key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbClear() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  function dataUrlToBlob(dataUrl) {
    const [meta, b64] = dataUrl.split(',');
    const mimeMatch = meta.match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const binary = atob(b64);
    const arr = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      arr[i] = binary.charCodeAt(i);
    }
    return new Blob([arr], { type: mime });
  }

  function readMeta() {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async function getDemo() {
    const meta = readMeta();
    if (!meta) return null;
    let logoUrl = null;
    let backgroundUrl = null;
    try {
      logoUrl = meta.hasLogo ? await idbGet('logo') : null;
      backgroundUrl = meta.hasBackground ? await idbGet('background') : null;
    } catch {
      // ignore read errors
    }
    return {
      ...meta,
      id: 'demo',
      isDemo: true,
      logoUrl,
      backgroundUrl,
    };
  }

  function hasDemo() {
    return Boolean(readMeta());
  }

  async function saveDemo({ displayName, relationship, birthDate, birthTime, timezone, logoDataUrl, backgroundDataUrl, keepExistingLogo = true, keepExistingBackground = true }) {
    const existing = readMeta() || {};
    let hasLogo = Boolean(existing.hasLogo && keepExistingLogo);
    let hasBackground = Boolean(existing.hasBackground && keepExistingBackground);

    if (logoDataUrl === null) {
      hasLogo = false;
    } else if (typeof logoDataUrl === 'string' && logoDataUrl.startsWith('data:')) {
      await idbPut('logo', logoDataUrl);
      hasLogo = true;
    }

    if (backgroundDataUrl === null) {
      hasBackground = false;
    } else if (typeof backgroundDataUrl === 'string' && backgroundDataUrl.startsWith('data:')) {
      await idbPut('background', backgroundDataUrl);
      hasBackground = true;
    }

    const record = {
      displayName: String(displayName || '').trim(),
      relationship: String(relationship || 'My Birthday').trim(),
      birthDate,
      birthTime: birthTime || null,
      timezone: timezone || 'Asia/Colombo',
      hasLogo,
      hasBackground,
      updatedAt: new Date().toISOString(),
    };

    localStorage.setItem(DEMO_KEY, JSON.stringify(record));
    return getDemo();
  }

  async function clearDemo() {
    localStorage.removeItem(DEMO_KEY);
    try {
      await idbClear();
    } catch {
      // ignore
    }
  }

  /**
   * Imports local demo birthday (+ optional images) into the authenticated user's
   * MongoDB + Cloudinary account. Only deletes local demo data AFTER import succeeds.
   */
  async function importDemoToAccount() {
    const demo = await getDemo();
    if (!demo) return { imported: false, reason: 'NO_DEMO_DATA' };

    const api = global.AgeClockAPI;
    const created = await api.birthdays.create({
      displayName: demo.displayName,
      relationship: demo.relationship || 'My Birthday',
      birthDate: demo.birthDate,
      birthTime: demo.birthTime || null,
      timezone: demo.timezone || 'Asia/Colombo',
    });

    const birthdayId = created.birthday.id;
    const imageWarnings = [];

    if (demo.logoUrl && demo.logoUrl.startsWith('data:')) {
      try {
        const blob = dataUrlToBlob(demo.logoUrl);
        await api.birthdays.uploadLogo(birthdayId, blob);
      } catch (err) {
        imageWarnings.push(`Logo not uploaded: ${err.message}`);
      }
    }

    if (demo.backgroundUrl && demo.backgroundUrl.startsWith('data:')) {
      try {
        const blob = dataUrlToBlob(demo.backgroundUrl);
        await api.birthdays.uploadBackground(birthdayId, blob);
      } catch (err) {
        imageWarnings.push(`Background not uploaded: ${err.message}`);
      }
    }

    // Clear local demo data ONLY after successful birthday document creation
    await clearDemo();
    return {
      imported: true,
      birthday: created.birthday,
      imageWarnings,
    };
  }

  global.DemoStore = {
    hasDemo,
    getDemo,
    saveDemo,
    clearDemo,
    importDemoToAccount,
  };
})(typeof window !== 'undefined' ? window : globalThis);
