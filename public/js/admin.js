(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', () => {
    // Confirm destructive actions
    document.querySelectorAll('form[data-confirm]').forEach((f) =>
      f.addEventListener('submit', (e) => { if (!confirm(f.dataset.confirm)) e.preventDefault(); }));
    document.querySelectorAll('[data-confirm-btn]').forEach((b) =>
      b.addEventListener('click', (e) => { if (!confirm(b.dataset.confirmBtn)) e.preventDefault(); }));

    // Auto-submit filter selects
    document.querySelectorAll('[data-autosubmit]').forEach((s) => s.addEventListener('change', () => s.form.submit()));

    // Mobile sidebar
    const side = document.querySelector('[data-side]');
    document.querySelector('[data-side-toggle]')?.addEventListener('click', () => side.classList.toggle('is-open'));

    // Image upload previews + drag highlight
    document.querySelectorAll('input[type=file][data-preview]').forEach((input) => {
      const out = document.querySelector(input.dataset.preview);
      const drop = input.closest('.drop');
      ['dragenter', 'dragover'].forEach((ev) => input.addEventListener(ev, () => drop?.classList.add('is-over')));
      ['dragleave', 'drop'].forEach((ev) => input.addEventListener(ev, () => drop?.classList.remove('is-over')));
      input.addEventListener('change', () => {
        out.replaceChildren();
        [...input.files].forEach((file) => {
          if (!file.type.startsWith('image/')) return;
          const img = document.createElement('img');
          img.src = URL.createObjectURL(file); img.alt = file.name;
          img.onload = () => URL.revokeObjectURL(img.src);
          out.appendChild(img);
        });
        const span = drop?.querySelector('span');
        if (span && input.files.length) span.firstChild.textContent = `${input.files.length} image(s) selected`;
      });
    });

    // Warn about unsaved changes on long forms
    document.querySelectorAll('form.form').forEach((f) => {
      let dirty = false;
      f.addEventListener('input', () => { dirty = true; });
      f.addEventListener('submit', () => { dirty = false; });
      window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); } });
    });
  });
})();
