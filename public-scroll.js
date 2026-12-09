// Rolagem pública compartilhada: uma única animação por vez, sem alterar o painel.
(function () {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  const stop = () => { cancelAnimationFrame(frame); frame = 0; };
  const scrollToSection = (id) => {
    const target = document.getElementById(id);
    if (!target) return;
    window.dispatchEvent(new Event('elevastor:scroll-stop'));
    stop();
    const start = window.scrollY;
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 96;
    const max = Math.max(0, root.scrollHeight - innerHeight);
    const end = id === 'inicio' ? 0 : Math.min(max, Math.max(0, target.getBoundingClientRect().top + start - margin));
    if (reduced.matches) { window.scrollTo(0, end); return; }
    const began = performance.now();
    const duration = Math.min(1600, Math.max(650, Math.abs(end - start) * .32));
    const tick = (now) => {
      const t = Math.min(1, (now - began) / duration);
      const eased = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      window.scrollTo(0, start + (end - start) * eased);
      frame = t < 1 ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
  };
  window.ElevPublicScroll = { stop, to: scrollToSection };
  ['wheel', 'touchstart', 'pointerdown'].forEach((name) => window.addEventListener(name, stop, { passive: true }));
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key) && !e.target.closest('input, textarea, select, [contenteditable]')) {
      stop(); window.dispatchEvent(new Event('elevastor:scroll-stop'));
    }
  });
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target === '_blank' || link.hasAttribute('download')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !url.hash) return;
    let id;
    try { id = decodeURIComponent(url.hash.slice(1)); } catch { return; }
    if (url.pathname !== location.pathname) {
      // O blog abre a landing no topo e só então inicia o deslizamento.
      if (url.pathname.endsWith('/index.html') && ['inicio', 'sobre', 'avaliacoes', 'duvidas', 'contato', 'recursos', 'como-funciona'].includes(id)) {
        try { sessionStorage.setItem('elevastor:public-anchor', id); } catch { return; }
        e.preventDefault(); location.href = url.pathname + url.search;
      }
      return;
    }
    const target = document.getElementById(id);
    const home = document.getElementById('view-home');
    if (!target || !target.matches('section[id]') || (home && home.hidden)) return;
    e.preventDefault();
    history.pushState(null, '', url.hash);
    scrollToSection(id);
  });
  if (!document.getElementById('view-home')) {
    const restore = () => scrollToSection(location.hash.slice(1));
    window.addEventListener('hashchange', restore);
    window.addEventListener('popstate', restore);
  }
  let pending = '';
  try { pending = sessionStorage.getItem('elevastor:public-anchor') || ''; sessionStorage.removeItem('elevastor:public-anchor'); } catch {}
  if (pending && document.getElementById(pending)) {
    history.replaceState(null, '', '#' + pending);
    window.scrollTo(0, 0);
  }
  const announcement = document.querySelector('.affiliate-announcement');
  if (announcement) {
    let previous = window.scrollY;
    const show = () => root.classList.add('has-affiliate-announcement');
    requestAnimationFrame(() => requestAnimationFrame(show));
    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      if (y > previous + 1) root.classList.remove('has-affiliate-announcement');
      else if (y <= 2) show();
      previous = y;
    }, { passive: true });
  }
})();
