/* Runs before first paint (tiny, render-blocking on purpose): enables JS styles and
   decides whether to show the splash: once per browser session, never with reduced motion. */
(function () {
  var d = document.documentElement;
  d.classList.add('js');
  try {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && !sessionStorage.getItem('bm-splash')) {
      d.classList.add('has-splash');
      sessionStorage.setItem('bm-splash', '1');
    }
  } catch (e) { /* storage disabled: skip splash */ }
})();
