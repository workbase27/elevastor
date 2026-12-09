/* Animated List: port em JavaScript puro do componente Animated List (shadcn/ui, base Magic UI).
   Uso: <ul class="al-list" data-animated-list data-delay="1400"> <li>…</li> … </ul>  (a velocidade +10% é aplicada no próprio script)
   - Os itens entram um a um pelo topo, com mola (escala + opacidade); o mais novo fica no topo.
   - Os itens já visíveis deslizam suavemente para baixo (efeito "layout" do original).
   - Loop contínuo: ao chegar no último modelo, volta ao primeiro sem parar nem limpar a lista.
     Só são mantidos os itens da área visível; os que passam da parte de baixo são removidos.
   - Pausa quando sai da tela e respeita "reduzir movimento" (mostra a lista pronta, sem animação). */
(() => {
  const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SPEED = 1.1;                       // +10% de velocidade em relação ao original
  const ENTER = { duration: 520 / SPEED, easing: "cubic-bezier(.34, 1.4, .64, 1)" };
  const SHIFT = { duration: 420 / SPEED, easing: "cubic-bezier(.22, 1, .36, 1)" };

  function mount(list) {
    const templates = [...list.children].map((li) => li.cloneNode(true));
    const delay = Number(list.dataset.delay) || 1400;
    const capacity = Number(list.dataset.capacity) || 5; // itens mantidos no DOM (visíveis + 1 oculto)
    if (!templates.length) return;
    list.removeAttribute("aria-hidden");

    let next = 0, timer = null, running = false, visible = true;

    const schedule = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };

    // Estado estático: os modelos, mais novo no topo.
    const renderStatic = () => {
      list.replaceChildren(...templates.slice(0, capacity).reverse().map((t) => t.cloneNode(true)));
    };

    // Insere no topo, remove o que ficou além da área visível e anima o deslocamento.
    const insertTop = (el) => {
      while (list.children.length >= capacity) list.lastElementChild.remove();
      const before = new Map([...list.children].map((c) => [c, c.getBoundingClientRect().top]));
      list.prepend(el);
      el.animate([{ transform: "scale(0.6)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { ...ENTER, fill: "backwards" });
      before.forEach((top, child) => {
        const dy = top - child.getBoundingClientRect().top;
        if (Math.abs(dy) > 0.5) child.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], SHIFT);
      });
    };

    const tick = () => {
      if (!running) return;
      insertTop(templates[next].cloneNode(true));
      next = (next + 1) % templates.length;   // loop contínuo
      schedule(tick, delay / SPEED);
    };

    const start = () => {
      if (running || reduceQuery.matches) return;
      running = true;
      schedule(tick, list.children.length ? delay / SPEED : 350);
    };

    const stop = () => { running = false; clearTimeout(timer); };

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !reduceQuery.matches) start(); else stop();
      }, { threshold: 0.2 }).observe(list);
    }

    reduceQuery.addEventListener?.("change", () => {
      stop();
      if (reduceQuery.matches) renderStatic();
      else { list.replaceChildren(); next = 0; if (visible) start(); }
    });

    if (reduceQuery.matches) renderStatic();
    else list.replaceChildren(); // começa vazia; a alimentação inicia quando o card aparece
  }

  const init = () => document.querySelectorAll("[data-animated-list]").forEach(mount);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
