(() => {
  const nav = document.getElementById('qnav');
  if (!nav) return;

  const links = [...nav.querySelectorAll('a[data-target]')];
  const toggle = document.getElementById('qnavToggle');
  const KEY = 'mt-nav-collapsed';

  const setCollapsed = on => {
    document.body.classList.toggle('nav-collapsed', on);
    if (toggle) {
      toggle.textContent = on ? '»' : '«';
      toggle.setAttribute('aria-expanded', String(!on));
      toggle.setAttribute('aria-label', on ? 'Expand sidebar' : 'Collapse sidebar');
    }
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
  };

  let saved = false;
  try { saved = localStorage.getItem(KEY) === '1'; } catch (e) {}
  setCollapsed(saved);
  if (toggle) toggle.addEventListener('click', () => setCollapsed(!document.body.classList.contains('nav-collapsed')));

  const setActive = id => links.forEach(a => {
    const on = a.dataset.target === id;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });

  links.forEach(a => a.addEventListener('click', e => {
    const el = document.getElementById(a.dataset.target);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActive(a.dataset.target);
  }));

  // Highlight the section nearest the top of the screen while scrolling.
  const update = () => {
    let current = null;
    for (const a of links) {
      const el = document.getElementById(a.dataset.target);
      if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.35) current = a.dataset.target;
    }
    setActive(current);
  };
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
  }, { passive: true });
  update();
})();
