/* Blue Mars: progressive enhancement only; the site works without JS. */
(() => {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const root = document.documentElement;

  // Light / dark theme (boot.js has already applied the initial one)
  const themeBtn = $('[data-theme-toggle]');
  const themeMeta = $('meta[name="theme-color"]');
  const syncTheme = () => {
    const dark = root.dataset.theme === 'dark';
    themeBtn?.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    themeBtn?.setAttribute('aria-pressed', String(dark));
    themeMeta?.setAttribute('content', dark ? '#070b18' : '#ffffff');
  };
  const applyTheme = (theme, save) => {
    const go = () => { root.dataset.theme = theme; syncTheme(); };
    if (document.startViewTransition && !reduce) {
      root.classList.add('theme-switching');
      document.startViewTransition(go).finished.finally(() => root.classList.remove('theme-switching'));
    } else go();
    if (save) { try { localStorage.setItem('bm-theme', theme); } catch { /* storage disabled */ } }
  };
  syncTheme();
  themeBtn?.addEventListener('click', () => applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true));
  // Follow the system setting until the visitor picks a theme themselves
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', (e) => {
    let saved = null;
    try { saved = localStorage.getItem('bm-theme'); } catch { /* storage disabled */ }
    if (!saved) applyTheme(e.matches ? 'dark' : 'light', false);
  });

  // Header: glass background once the page scrolls
  const header = $('[data-header]');
  const onScroll = () => header?.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Desktop dropdowns: hover/focus open them in CSS; the chevron button toggles for touch and keyboard
  const dds = $$('[data-dd]');
  const closeDd = (dd, keepHover) => {
    dd.classList.remove('is-open');
    $('.dd__btn', dd)?.setAttribute('aria-expanded', 'false');
    if (keepHover) dd.classList.add('is-closed');
  };
  dds.forEach((dd) => {
    const btn = $('.dd__btn', dd);
    btn?.addEventListener('click', () => {
      const open = !dd.classList.contains('is-open');
      dds.forEach((o) => o !== dd && closeDd(o));
      dd.classList.remove('is-closed');
      dd.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      if (!open) dd.classList.add('is-closed');
    });
    dd.addEventListener('mouseleave', () => { dd.classList.remove('is-closed'); if (!dd.contains(document.activeElement)) closeDd(dd); });
    dd.addEventListener('focusout', (e) => { if (!dd.contains(e.relatedTarget)) { closeDd(dd); dd.classList.remove('is-closed'); } });
  });

  // Hero "Sample drawings" menu (<details>): close on outside click
  const menus = $$('details[data-menu]');
  document.addEventListener('click', (e) => {
    dds.forEach((dd) => { if (!dd.contains(e.target)) closeDd(dd); });
    menus.forEach((m) => { if (m.open && !m.contains(e.target)) m.open = false; });
  });

  // Escape closes whatever is open and returns focus to its trigger
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    dds.forEach((dd) => {
      if (dd.contains(document.activeElement) || dd.classList.contains('is-open') || dd.matches(':hover')) {
        if (dd.contains(document.activeElement)) $('.dd__btn', dd)?.focus();
        closeDd(dd, true);
      }
    });
    menus.forEach((m) => { if (m.open) { m.open = false; $('summary', m)?.focus(); } });
  });

  // Mobile menu
  const burger = $('[data-burger]'), mnav = $('#mnav');
  if (burger && mnav) {
    const set = (open) => {
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      mnav.classList.toggle('is-open', open);
      header?.classList.toggle('is-menu', open);
      document.body.style.overflow = open ? 'hidden' : '';
    };
    burger.addEventListener('click', () => set(burger.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
    mnav.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    window.matchMedia('(min-width: 1181px)').addEventListener?.('change', (e) => { if (e.matches) set(false); });
  }

  // Background slideshow (home hero): crossfade; paused when hidden or with reduced motion
  $$('[data-slides]').forEach((box) => {
    const slides = $$('.slide', box);
    if (slides.length < 2 || reduce) return;
    let i = 0;
    setInterval(() => {
      if (document.hidden) return;
      slides[i].classList.remove('is-active');
      i = (i + 1) % slides.length;
      slides[i].classList.add('is-active');
    }, 6500);
  });

  // Scroll reveal, staggered within each row of siblings
  const reveals = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e) => {
        const sibs = $$(':scope > [data-reveal]', e.target.parentElement);
        e.target.style.setProperty('--rd', `${Math.min(sibs.indexOf(e.target), 5) * 70}ms`);
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
    reveals.forEach((el) => io.observe(el));
  } else reveals.forEach((el) => el.classList.add('is-in'));

  // Count-up for numeric stats
  const fmt = new Intl.NumberFormat('en-US');
  const countUp = (el) => {
    const target = Number(el.dataset.count);
    if (!Number.isFinite(target) || reduce) return;
    const t0 = performance.now(), dur = 1400;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = fmt.format(Math.round(target * (1 - Math.pow(1 - p, 4))));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if ('IntersectionObserver' in window) {
    const co = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { countUp(e.target); co.unobserve(e.target); }
    }), { threshold: 0.6 });
    $$('[data-count]').forEach((el) => co.observe(el));
  }

  // Pointer-follow glow on buttons and cards (fine pointers only)
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.addEventListener('pointermove', (e) => {
      const el = e.target.closest?.('.btn, .card');
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    }, { passive: true });
  }

  // Project gallery + lightbox
  const gallery = $('[data-gallery]');
  if (gallery) {
    const main = $('[data-gallery-main]', gallery);
    $$('[data-full]', gallery).forEach((btn) => btn.addEventListener('click', () => {
      const img = new Image();
      main.style.opacity = '0.3';
      img.onload = () => { main.src = btn.dataset.full; main.style.opacity = '1'; };
      img.src = btn.dataset.full;
      $$('[data-full]', gallery).forEach((b) => b.classList.toggle('is-active', b === btn));
    }));
    main.addEventListener('click', () => {
      if (main.src.endsWith('placeholder.svg')) return;
      const box = document.createElement('div');
      box.className = 'lightbox';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', 'Image preview');
      const big = document.createElement('img');
      big.src = main.src;
      big.alt = main.alt;
      box.append(big);
      document.body.append(box);
      const onKey = (e) => { if (e.key === 'Escape') close(); };
      const close = () => { box.remove(); document.removeEventListener('keydown', onKey); };
      box.addEventListener('click', close);
      document.addEventListener('keydown', onKey);
    });
  }

  // Forms: prevent double submit, show progress
  $$('form[data-form]').forEach((f) => f.addEventListener('submit', () => {
    const b = $('button[type=submit]', f);
    if (b) setTimeout(() => { b.disabled = true; b.firstChild.textContent = 'Sending… '; }, 0);
  }));
})();
