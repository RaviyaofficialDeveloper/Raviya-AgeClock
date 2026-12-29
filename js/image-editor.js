/**
 * Raviya AgeClock — Interactive Logo & Background Photo Editor
 * Powered by Cropper.js
 *
 * Features: Crop, Resize, Move/Drag, Zoom In/Out, Rotate L/R, Reset,
 * Live Preview, Cancel, Save Changes.
 * Never uploads before user clicks "Save Changes".
 */

(function (global) {
  'use strict';

  const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

  let modalEl = null;
  let cropper = null;
  let activeOpts = null;
  let currentObjectUrl = null;

  function ensureModal() {
    if (modalEl) return modalEl;

    modalEl = document.createElement('div');
    modalEl.className = 'editor-backdrop hidden';
    modalEl.id = 'ageclockImageEditor';
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    modalEl.setAttribute('aria-labelledby', 'editorTitle');

    modalEl.innerHTML = `
      <div class="editor-modal">
        <div class="editor-header">
          <div>
            <h3 id="editorTitle">Edit Image</h3>
            <p id="editorSubtitle">Drag to reposition, scroll or use buttons to zoom, then Save Changes.</p>
          </div>
          <button type="button" class="editor-close-btn" id="editorCloseBtn" aria-label="Close editor">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <div class="editor-body">
          <div class="editor-canvas-wrap">
            <img id="editorTargetImg" src="" alt="Image to edit" />
          </div>

          <aside class="editor-side">
            <div>
              <div class="editor-preview-label" style="margin-bottom:8px;">Live Preview</div>
              <div id="editorPreviewBox" class="editor-preview-box"></div>
            </div>

            <div id="editorRatioGroup" class="editor-ratio-group">
              <div class="editor-preview-label">Aspect Ratio</div>
              <div class="editor-ratio-pills">
                <button type="button" class="ratio-pill active" data-ratio="1.7777777">16:9</button>
                <button type="button" class="ratio-pill" data-ratio="1.3333333">4:3</button>
                <button type="button" class="ratio-pill" data-ratio="free">Free</button>
              </div>
            </div>

            <p class="editor-hint" id="editorHint">
              Changes are only saved when you click <strong>Save Changes</strong>.
            </p>
          </aside>
        </div>

        <div class="editor-toolbar">
          <button type="button" class="editor-tool-btn" data-action="zoom-in" title="Zoom In">＋ Zoom In</button>
          <button type="button" class="editor-tool-btn" data-action="zoom-out" title="Zoom Out">－ Zoom Out</button>
          <button type="button" class="editor-tool-btn" data-action="rotate-left" title="Rotate Left">↺ Rotate L</button>
          <button type="button" class="editor-tool-btn" data-action="rotate-right" title="Rotate Right">↻ Rotate R</button>
          <button type="button" class="editor-tool-btn" data-action="move-mode" title="Move Image">✋ Move</button>
          <button type="button" class="editor-tool-btn" data-action="crop-mode" title="Crop Box">⬒ Crop</button>
          <button type="button" class="editor-tool-btn" data-action="reset" title="Reset">⟲ Reset</button>
        </div>

        <div class="editor-footer">
          <button type="button" class="btn btn-secondary btn-sm" id="editorCancelBtn">Cancel</button>
          <button type="button" class="btn btn-primary btn-sm" id="editorSaveBtn">Save Changes</button>
        </div>
      </div>
    `;

    document.body.appendChild(modalEl);

    const closeAll = () => close(true);
    modalEl.querySelector('#editorCloseBtn').addEventListener('click', closeAll);
    modalEl.querySelector('#editorCancelBtn').addEventListener('click', closeAll);

    // Toolbar actions
    modalEl.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!cropper) return;
        const action = btn.getAttribute('data-action');
        if (action === 'zoom-in') cropper.zoom(0.15);
        else if (action === 'zoom-out') cropper.zoom(-0.15);
        else if (action === 'rotate-left') cropper.rotate(-90);
        else if (action === 'rotate-right') cropper.rotate(90);
        else if (action === 'move-mode') cropper.setDragMode('move');
        else if (action === 'crop-mode') cropper.setDragMode('crop');
        else if (action === 'reset') cropper.reset();
      });
    });

    // Background aspect ratio selector
    modalEl.querySelectorAll('[data-ratio]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!cropper) return;
        modalEl.querySelectorAll('[data-ratio]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const val = btn.getAttribute('data-ratio');
        cropper.setAspectRatio(val === 'free' ? NaN : Number(val));
      });
    });

    // Save Changes button
    modalEl.querySelector('#editorSaveBtn').addEventListener('click', handleSave);

    // Close on Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalEl && !modalEl.classList.contains('hidden')) {
        close(true);
      }
    });

    return modalEl;
  }

  function destroyCropper() {
    if (cropper) {
      cropper.destroy();
      cropper = null;
    }
    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
      currentObjectUrl = null;
    }
  }

  function close(cancelled = false) {
    destroyCropper();
    if (modalEl) modalEl.classList.add('hidden');
    document.body.style.overflow = '';
    if (cancelled && activeOpts && typeof activeOpts.onCancel === 'function') {
      activeOpts.onCancel();
    }
    activeOpts = null;
  }

  function handleSave() {
    if (!cropper || !activeOpts) return;

    const saveBtn = modalEl.querySelector('#editorSaveBtn');
    const isLogo = activeOpts.kind === 'logo';
    const mimeOut = isLogo ? 'image/png' : 'image/webp';
    const quality = isLogo ? 1 : 0.86;
    const ext = isLogo ? 'png' : 'webp';

    saveBtn.disabled = true;
    saveBtn.textContent = 'Processing…';

    try {
      const canvas = cropper.getCroppedCanvas({
        width: isLogo ? 512 : 1600,
        height: isLogo ? 512 : undefined,
        maxWidth: isLogo ? 512 : 1920,
        maxHeight: isLogo ? 512 : 1080,
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high',
        fillColor: isLogo ? 'transparent' : '#05070c',
      });

      if (!canvas) throw new Error('Could not crop this image. Please try another file.');

      const dataUrl = canvas.toDataURL(mimeOut, quality);
      canvas.toBlob(
        (blob) => {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save Changes';
          if (!blob) {
            global.AgeClockUI?.showToast('Failed to process image.', 'error');
            return;
          }
          const file = new File([blob], `${activeOpts.kind}.${ext}`, { type: mimeOut });
          const cb = activeOpts.onSave;
          close(false);
          if (typeof cb === 'function') cb({ file, blob, dataUrl });
        },
        mimeOut,
        quality
      );
    } catch (err) {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Changes';
      global.AgeClockUI?.showToast(err.message || 'Image processing failed.', 'error');
    }
  }

  /**
   * Opens the interactive editor modal for a selected image File.
   */
  function open({ file, kind = 'background', onSave, onCancel }) {
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      global.AgeClockUI?.showToast('Please select a JPG, JPEG, PNG, or WebP image.', 'error');
      return;
    }

    const maxBytes = kind === 'logo' ? 4 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      global.AgeClockUI?.showToast(
        `Image is too large (max ${Math.round(maxBytes / 1048576)} MB before cropping).`,
        'error'
      );
      return;
    }

    if (typeof global.Cropper !== 'function') {
      global.AgeClockUI?.showToast('Image editor library failed to load. Please refresh the page.', 'error');
      return;
    }

    const el = ensureModal();
    destroyCropper();
    activeOpts = { file, kind, onSave, onCancel };

    const isLogo = kind === 'logo';
    el.querySelector('#editorTitle').textContent = isLogo ? 'Edit Personal Logo' : 'Edit Background Photo';
    el.querySelector('#editorSubtitle').textContent = isLogo
      ? 'Square crop with transparency preserved — move, zoom, or rotate.'
      : 'Frame your hero background nicely — move, zoom, rotate, or switch ratio.';

    const previewBox = el.querySelector('#editorPreviewBox');
    previewBox.classList.toggle('logo-shape', isLogo);

    const ratioGroup = el.querySelector('#editorRatioGroup');
    ratioGroup.classList.toggle('hidden', isLogo);

    // Reset ratio pill UI
    el.querySelectorAll('[data-ratio]').forEach((b, idx) => b.classList.toggle('active', idx === 0));

    const imgEl = el.querySelector('#editorTargetImg');
    currentObjectUrl = URL.createObjectURL(file);
    imgEl.src = currentObjectUrl;

    el.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    imgEl.onload = () => {
      if (cropper) cropper.destroy();
      cropper = new global.Cropper(imgEl, {
        aspectRatio: isLogo ? 1 : 16 / 9,
        viewMode: 1,
        dragMode: 'move',
        autoCropArea: isLogo ? 0.85 : 0.92,
        restore: false,
        guides: true,
        center: true,
        highlight: false,
        cropBoxMovable: true,
        cropBoxResizable: true,
        toggleDragModeOnDblclick: true,
        preview: previewBox,
      });
    };
  }

  global.ImageEditor = { open, close };
})(typeof window !== 'undefined' ? window : globalThis);
