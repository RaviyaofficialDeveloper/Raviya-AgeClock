/**
 * Raviya AgeClock — Private Image Upload & Signed URL Manager
 *
 * Handles Personal Logo and Background Photo uploads separately:
 *  - Supabase Mode: uploads into private bucket `ageclock-assets/{userId}/{kind}.{ext}`
 *    and creates temporary signed URLs for authenticated viewing.
 *  - Preview Mode: stores image Data URLs in IndexedDB so large photos never hit
 *    localStorage's 5 MB quota.
 */

(function (global) {
  'use strict';

  const cfg = global.AGECLOCK_CONFIG || {};
  const BUCKET = cfg.STORAGE_BUCKET || 'ageclock-assets';
  const TTL = cfg.SIGNED_URL_TTL_SECONDS || 3600;
  const ALLOWED = cfg.ALLOWED_IMAGE_TYPES || ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

  const MIME_TO_EXT = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };

  // ------------------------------------------------------------------
  // IndexedDB store for Local Preview Mode images
  // ------------------------------------------------------------------
  const IDB_NAME = 'raviya_ageclock_assets';
  const IDB_STORE = 'images';

  function openIDB() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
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

  async function idbSet(key, value) {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbGet(key) {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbDelete(key) {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  function fileToDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });
  }

  // ------------------------------------------------------------------
  // Validation
  // ------------------------------------------------------------------
  function validateFile(file, kind) {
    if (!file) throw new Error('No file selected.');
    if (!ALLOWED.includes(file.type)) {
      throw new Error('Please upload a PNG, JPG, WebP, or GIF image.');
    }
    const maxBytes = kind === 'logo' ? (cfg.MAX_LOGO_SIZE_BYTES || 2 * 1024 * 1024) : (cfg.MAX_BG_SIZE_BYTES || 5 * 1024 * 1024);
    if (file.size > maxBytes) {
      const mb = (maxBytes / (1024 * 1024)).toFixed(0);
      throw new Error(`${kind === 'logo' ? 'Logo' : 'Background photo'} must be ${mb} MB or smaller.`);
    }
  }

  // ------------------------------------------------------------------
  // Upload / Signed URL / Delete
  // ------------------------------------------------------------------
  async function uploadAsset(userId, file, kind, previousPath = null) {
    validateFile(file, kind);
    const ext = MIME_TO_EXT[file.type] || 'png';
    const path = `${userId}/${kind}.${ext}`;
    const client = global.AgeClock && global.AgeClock.client;

    if (client) {
      // Remove previous file if extension changed (e.g., .png -> .jpg)
      if (previousPath && previousPath !== path && previousPath.startsWith(`${userId}/`)) {
        await client.storage.from(BUCKET).remove([previousPath]).catch(() => {});
      }

      const { error } = await client.storage.from(BUCKET).upload(path, file, {
        upsert: true,
        contentType: file.type,
        cacheControl: '3600',
      });
      if (error) throw error;
      return path;
    }

    // Local Preview Mode
    const dataUrl = await fileToDataURL(file);
    if (previousPath && previousPath !== path) {
      await idbDelete(previousPath).catch(() => {});
    }
    await idbSet(path, dataUrl);
    return path;
  }

  async function getAssetUrl(path) {
    if (!path) return null;
    const client = global.AgeClock && global.AgeClock.client;

    if (client) {
      const { data, error } = await client.storage.from(BUCKET).createSignedUrl(path, TTL);
      if (error || !data || !data.signedUrl) return null;
      return data.signedUrl;
    }

    try {
      return await idbGet(path);
    } catch {
      return null;
    }
  }

  async function deleteAsset(path) {
    if (!path) return;
    const client = global.AgeClock && global.AgeClock.client;

    if (client) {
      await client.storage.from(BUCKET).remove([path]).catch(() => {});
      return;
    }

    await idbDelete(path).catch(() => {});
  }

  async function deleteAllUserAssets(userId) {
    if (!userId) return;
    const client = global.AgeClock && global.AgeClock.client;

    if (client) {
      const { data } = await client.storage.from(BUCKET).list(userId).catch(() => ({ data: [] }));
      if (data && data.length) {
        const paths = data.map((item) => `${userId}/${item.name}`);
        await client.storage.from(BUCKET).remove(paths).catch(() => {});
      }
      return;
    }

    // Local Preview Mode cleanup across possible extensions
    const candidates = ['png', 'jpg', 'webp', 'gif'].flatMap((ext) => [
      `${userId}/logo.${ext}`,
      `${userId}/background.${ext}`,
    ]);
    await Promise.all(candidates.map((k) => idbDelete(k).catch(() => {})));
  }

  /**
   * Reusable helper to bind a drag-and-drop image picker box.
   */
  function bindUploadBox({ inputEl, boxEl, thumbEl, placeholderEl, removeBtn, kind, onSelect, onRemove }) {
    if (!inputEl) return;

    function handleFile(file) {
      try {
        validateFile(file, kind);
        const objectUrl = URL.createObjectURL(file);
        if (thumbEl) {
          thumbEl.src = objectUrl;
          thumbEl.classList.remove('hidden');
        }
        if (placeholderEl) placeholderEl.classList.add('hidden');
        if (removeBtn) removeBtn.classList.remove('hidden');
        if (typeof onSelect === 'function') onSelect(file, objectUrl);
      } catch (err) {
        if (global.AgeClock && global.AgeClock.UI) {
          global.AgeClock.UI.showToast(err.message, 'error');
        }
        inputEl.value = '';
      }
    }

    inputEl.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleFile(file);
    });

    if (boxEl) {
      ['dragenter', 'dragover'].forEach((evt) => {
        boxEl.addEventListener(evt, (e) => {
          e.preventDefault();
          boxEl.classList.add('dragover');
        });
      });
      ['dragleave', 'drop'].forEach((evt) => {
        boxEl.addEventListener(evt, (e) => {
          e.preventDefault();
          boxEl.classList.remove('dragover');
        });
      });
      boxEl.addEventListener('drop', (e) => {
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) handleFile(file);
      });
    }

    if (removeBtn) {
      removeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        inputEl.value = '';
        if (thumbEl) {
          thumbEl.src = '';
          thumbEl.classList.add('hidden');
        }
        if (placeholderEl) placeholderEl.classList.remove('hidden');
        removeBtn.classList.add('hidden');
        if (typeof onRemove === 'function') onRemove();
      });
    }
  }

  global.AgeClockUpload = {
    validateFile,
    uploadAsset,
    getAssetUrl,
    deleteAsset,
    deleteAllUserAssets,
    bindUploadBox,
  };
})(typeof window !== 'undefined' ? window : globalThis);
