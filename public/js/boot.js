/* Runs before first paint (tiny, render-blocking on purpose):
   - applies the light/dark theme (saved choice, else the system setting) so there is no flash
   - enables JS styles
   - decides whether to show the splash: once per browser session, never with reduced motion. */
(function () {
  var d = document.documentElement;
  d.classList.add('js');
  var theme = null;
  try { theme = localStorage.getItem('bm-theme'); } catch (e) { /* storage disabled */ }
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  d.setAttribute('data-theme', theme);
  try {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && !sessionStorage.getItem('bm-splash')) {
      d.classList.add('has-splash');
      sessionStorage.setItem('bm-splash', '1');
    }
  } catch (e) { /* storage disabled: skip splash */ }
})();
