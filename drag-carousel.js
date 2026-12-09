// ===== Elevastor — carrossel horizontal com arraste e inércia =====
// Comportamento compartilhado pela landing page (Avaliações) e pelo blog:
// rolagem contínua lenta, arraste com o mouse que acompanha a mão com suavidade
// e continua deslizando ao soltar, perdendo velocidade aos poucos.
// Uso: ElevastorCarousel(elementoViewport, { isActive: () => true })
// O viewport precisa conter um ".rv-track" com os cartões.
window.ElevastorCarousel = function (vp, opts = {}) {

  if (!vp) return;
  const isActive = opts.isActive || (() => true);
  const track = vp.querySelector(".rv-track");
  // Duplica os cartões para a rolagem não ter fim
  [...track.children].forEach((c) => { const k = c.cloneNode(true); k.setAttribute("aria-hidden", "true"); track.append(k); });
  const half = () => (track.scrollWidth + parseFloat(getComputedStyle(track).columnGap || "0")) / 2;
  let target = 0; // posição-alvo do arrasto (o carrossel acompanha com leve atraso)
  const wrap = () => { const h = half(); if (vp.scrollLeft >= h) { vp.scrollLeft -= h; target -= h; } else if (vp.scrollLeft <= 0) { vp.scrollLeft += h; target += h; } };
  vp.addEventListener("scroll", wrap, { passive: true });
  vp.scrollLeft = 1;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let touching = false, dragging = false, pos = vp.scrollLeft, last = 0;
  const speed = 28; // pixels por segundo
  const tick = (t) => {
    if (last && !touching && !dragging && !vp.matches(":focus-visible") && !still && isActive()) {
      pos += speed * (t - last) / 1000;
      if (pos >= half()) pos -= half();
      vp.scrollLeft = pos;
    } else pos = vp.scrollLeft;
    last = t; requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  vp.addEventListener("touchstart", () => { touching = true; }, { passive: true });
  ["touchend", "touchcancel"].forEach((event) => vp.addEventListener(event, () => { touching = false; pos = vp.scrollLeft; }, { passive: true }));
  // Arrastar com o mouse: acompanha a mão com suavidade e continua deslizando
  // após soltar, perdendo velocidade de forma gradual (momentum scrolling).
  const DRAG_DELAY = 1.16;
  let downX = null, startLeft = 0, settling = 0, momentum = 0, lastT = 0;
  const settle = (t) => {
    const dt = Math.min(48, lastT ? t - lastT : 16); lastT = t;
    const diff = target - vp.scrollLeft;
    if (still || Math.abs(diff) < 0.5) {
      vp.scrollLeft = target; settling = 0; lastT = 0;
      if (downX === null) { dragging = false; pos = vp.scrollLeft; }
      return;
    }
    vp.scrollLeft += diff * (1 - Math.exp(-dt / ((downX === null ? 110 : 75) * DRAG_DELAY)));
    settling = requestAnimationFrame(settle);
  };
  const stopMomentum = () => { if (momentum) cancelAnimationFrame(momentum); momentum = 0; };
  const startMomentum = (initialVelocity) => {
    stopMomentum();
    let velocity = initialVelocity;
    let previous = performance.now();
    const coast = (now) => {
      const dt = Math.min(32, now - previous); previous = now;
      // Retenção alta no início e desaceleração longa para uma sensação de leveza.
      velocity *= Math.pow(.997, dt);
      target -= velocity * dt;
      if (!settling) settling = requestAnimationFrame(settle);
      if (Math.abs(velocity) > .012) momentum = requestAnimationFrame(coast);
      else { momentum = 0; if (downX === null) dragging = false; }
    };
    momentum = requestAnimationFrame(coast);
  };
  vp.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    stopMomentum();
    vp.setPointerCapture?.(e.pointerId);
    dragging = true; downX = e.clientX; startLeft = vp.scrollLeft; target = startLeft; vel = 0; lastMove = 0;
    vp.classList.add("is-dragging");
  });
  let vel = 0, lastX = 0, lastMove = 0; // velocidade do cursor em pixels por milissegundo
  window.addEventListener("pointermove", (e) => {
    if (downX === null) return;
    const now = performance.now(), dtm = now - lastMove;
    if (lastMove && dtm > 0) vel = vel * 0.6 + ((e.clientX - lastX) / dtm) * 0.4;
    lastX = e.clientX; lastMove = now;
    target = startLeft - (e.clientX - downX); if (!settling) settling = requestAnimationFrame(settle);
  });
  const endDrag = () => {
    if (downX === null) return; downX = null; vp.classList.remove("is-dragging");
    const fresh = performance.now() - lastMove < 90;
    if (fresh && !still && Math.abs(vel) > .015) startMomentum(vel);
    vel = 0; lastMove = 0;
    if (!settling) { if (Math.abs(target - vp.scrollLeft) > 0.5) settling = requestAnimationFrame(settle); else { dragging = false; pos = vp.scrollLeft; } }
  };
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  vp.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault(); vp.scrollLeft += (e.key === "ArrowRight" ? 1 : -1) * 360; pos = vp.scrollLeft;
  });
};
