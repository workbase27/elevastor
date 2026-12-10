// ===== Elevastor — página inicial, acesso e navegação =====
document.documentElement.classList.add("js");

// ID do cliente OAuth do Google (Google Cloud Console → APIs e serviços → Credenciais).
// Deixe vazio para manter o "Entrar com Google" desativado.
const GOOGLE_CLIENT_ID = "";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// ---------- Aviso rápido ----------
function notice(msg, kind = "") {
  const box = document.getElementById("toasts");
  const t = document.createElement("div");
  t.className = "toast " + kind; t.textContent = msg; box.append(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 300); }, 4200);
}

// ---------- Formulários públicos (Edge Function; sem acesso direto às tabelas) ----------
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
$$("[data-lead]").forEach((form) => {
  const msg = $(".lead-msg", form);
  const success = form.nextElementSibling && form.nextElementSibling.classList.contains("lead-success") ? form.nextElementSibling : null;
  const fail = (field, text) => { field.setAttribute("aria-invalid", "true"); field.focus(); msg.textContent = text; msg.hidden = false; };
  form.addEventListener("input", (e) => { e.target.removeAttribute("aria-invalid"); msg.hidden = true; });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nome = form.nome.value.trim(), email = form.email.value.trim();
    if (nome.length < 2) return fail(form.nome, "Informe seu nome para continuar.");
    if (!emailOk(email)) return fail(form.email, "Informe um contato válido para falarmos com você.");
    try {
      await window.ElevastorPublicForms.submit({ kind: "lead", fullName: nome, email });
      form.reset();
      if (success) { form.hidden = true; success.hidden = false; }
    } catch {
      msg.textContent = "Não foi possível enviar agora. Tente novamente em alguns instantes.";
      msg.hidden = false;
    }
  });
});

// ---------- Suporte ----------
const supportForm = document.getElementById("form-suporte");
supportForm.addEventListener("input", (e) => {
  e.target.setCustomValidity("");
  supportForm.querySelector("[role=status]").hidden = true;
});
supportForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const fields = [...supportForm.querySelectorAll("input, textarea")];
  for (const field of fields) field.setCustomValidity(field.value.trim() ? "" : "Preencha este campo.");
  if (!supportForm.reportValidity()) return;
  const fullName = supportForm.querySelector('[name="nome"]')?.value.trim();
  const email = supportForm.querySelector('[name="email"]')?.value.trim();
  const message = supportForm.querySelector("textarea")?.value.trim();
  const status = supportForm.querySelector("[role=status]");
  try {
    await window.ElevastorPublicForms.submit({ kind: "support", fullName, email, message });
    supportForm.reset(); status.textContent = "Mensagem enviada. Obrigado pelo contato!"; status.hidden = false;
  } catch {
    status.textContent = "Não foi possível enviar agora. Tente novamente mais tarde."; status.hidden = false;
  }
});

// ---------- "Lembrar de mim" ----------
document.getElementById("form-login").addEventListener("submit", (e) => {
  try {
    localStorage.setItem("elevastor:remember", e.target.lembrar.checked ? "true" : "false");
    sessionStorage.setItem("elevastor:alive", "1");
  } catch {}
}, true);
document.getElementById("form-cadastro").addEventListener("submit", () => {
  try { localStorage.setItem("elevastor:remember", "true"); sessionStorage.setItem("elevastor:alive", "1"); } catch {}
}, true);

// ---------- Entrar com Google ----------
function googleSignIn(cred) {
  try {
    const b64 = cred.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const p = JSON.parse(decodeURIComponent(atob(b64).split("").map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join("")));
    if (!p.email || p.email_verified === false) return notice("Não foi possível confirmar seu e-mail do Google.", "bad");
    const email = p.email.toLowerCase();
    const users = JSON.parse(localStorage.getItem("elevastor:users") || "[]");
    let u = users.find((x) => x.email === email);
    if (!u) {
      u = { id: "u" + Date.now().toString(36), nome: p.name || email.split("@")[0], email, usuario: email.split("@")[0], empresa: "", tel: "", hash: "google:" + p.sub, google: true, criado: new Date().toISOString() };
      users.push(u); localStorage.setItem("elevastor:users", JSON.stringify(users));
    }
    localStorage.setItem("elevastor:session", JSON.stringify(u.id));
    localStorage.setItem("elevastor:remember", "true"); sessionStorage.setItem("elevastor:alive", "1");
    window.ElevLoading?.start("Organizando sua conta...");
    location.replace(location.pathname + location.search + "#dashboard"); location.reload();
  } catch { notice("Não foi possível entrar com o Google. Tente novamente.", "bad"); }
}
let gisReady = null;
function loadGoogle() {
  gisReady = gisReady || new Promise((ok, err) => {
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => { google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: (r) => googleSignIn(r.credential) }); ok(); };
    s.onerror = err; document.head.append(s);
  });
  return gisReady;
}
$$("[data-google]").forEach((btn) => btn.addEventListener("click", async () => {
  if (!GOOGLE_CLIENT_ID) return notice("O acesso com Google ainda não está ativo nesta versão. Use seu e-mail e senha.");
  if (location.protocol === "file:") return notice("Para entrar com Google, abra o site por um endereço http(s).", "bad");
  try {
    await loadGoogle();
    google.accounts.id.prompt((n) => { if (n.isNotDisplayed?.() || n.isSkippedMoment?.()) notice("Não foi possível abrir o Google. Verifique se os pop-ups estão liberados.", "bad"); });
  } catch { notice("Não foi possível carregar o Google. Verifique sua conexão.", "bad"); }
}));

// ---------- Navegação: #login e #cadastro abrem as telas de acesso; o resto leva à seção da página inicial ----------
const titles = {
  login: "Entrar — Elevastor",
  cadastro: "Criar conta — Elevastor",
  home: "Elevastor — Sua gestão de elevadores em um só lugar",
};
const home = document.getElementById("view-home");
const auth = document.getElementById("view-auth");
const dashView = document.getElementById("view-dashboard");
const abrirView = document.getElementById("view-abrir");

function route() {
  let hash = location.hash.slice(1);
  const logged = !!window.Auth.user;
  // Área interna exige login; quem já está logado vai direto ao painel
  if (window.DASH_ROUTES.includes(hash) && !logged) { location.replace("#login"); return; }
  if ((hash === "login" || hash === "cadastro") && logged) { location.replace("#dashboard"); return; }
  const isAuth = hash === "login" || hash === "cadastro";
  const isAbrir = hash.startsWith("abrir/");
  const isDash = window.DASH_ROUTES.includes(hash) || isAbrir;
  home.hidden = isAuth || isDash;
  dashView.hidden = !isDash || isAbrir;
  abrirView.hidden = !isAbrir;
  if (isDash) window.renderDash(hash);
  auth.hidden = !isAuth;
  document.documentElement.classList.toggle("is-public", !isDash);
  window.applyTheme();
  document.documentElement.classList.toggle("no-scroll", isAuth);
  document.getElementById("auth-login").hidden = hash !== "login";
  document.getElementById("auth-cadastro").hidden = hash !== "cadastro";
  document.title = isDash ? window.dashTitle(hash) : titles[isAuth ? hash : "home"];
  if (isAuth || isDash) { window.ElevPublicScroll.stop(); window.dispatchEvent(new Event("elevastor:scroll-stop")); window.scrollTo(0, 0); return; }
  const target = hash && document.getElementById(hash);
  if (target) window.ElevPublicScroll.to(hash); else window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
window.addEventListener("popstate", route);
route();

// ---------- Dúvidas frequentes: abrir e fechar cada pergunta ----------
document.querySelectorAll("[data-faq] .fq-q").forEach((btn) => {
  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", String(!open));
    
  });
});

// ---------- Avaliações: carrossel horizontal contínuo (lógica em drag-carousel.js) ----------
ElevastorCarousel(document.querySelector("[data-carousel]"), { isActive: () => !home.hidden });

// ---------- Landing page: arraste vertical com inércia ----------
// Em áreas livres da landing, o mouse se comporta como um gesto tátil: a página
// acompanha o arraste e conserva parte da velocidade quando o ponteiro é solto.
(function () {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ignoreDrag = "a, button, input, textarea, select, label, [data-carousel], [contenteditable='true']";
  let active = false, moved = false, pointerId = null, lastY = 0, lastTime = 0;
  let velocity = 0, targetScroll = 0, renderedScroll = 0, coastFrame = 0, previousFrame = 0, lastSet = -1, wheelMode = false;

  const stopCoast = () => { if (coastFrame) cancelAnimationFrame(coastFrame); coastFrame = 0; };
  const cancelDrag = () => {
    stopCoast(); active = false; moved = false; pointerId = null; velocity = 0; wheelMode = false;
    document.documentElement.classList.remove("is-page-dragging");
    targetScroll = renderedScroll = window.scrollY; lastSet = window.scrollY;
  };
  window.addEventListener("elevastor:scroll-stop", cancelDrag);
  window.addEventListener("blur", cancelDrag);
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelDrag(); });
  const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const clampScroll = (value) => Math.min(maxScroll(), Math.max(0, value));
  const startPhysics = () => {
    if (coastFrame) return;
    previousFrame = performance.now();
    const tick = (now) => {
      const dt = Math.min(32, Math.max(1, now - previousFrame)); previousFrame = now;
      if (!active) {
        // Desaceleração longa: mantém a patinação por alguns instantes sem ficar infinita.
        velocity *= Math.pow(.996, dt);
        targetScroll = clampScroll(targetScroll + velocity * dt);
      }
      // Um amortecimento curto cria o pequeno delay entre a mão e o conteúdo.
      const follow = 1 - Math.exp(-dt / (wheelMode && !active ? 95 : 72));
      renderedScroll += (targetScroll - renderedScroll) * follow;
      const bounded = clampScroll(renderedScroll);
      if (bounded !== renderedScroll) { renderedScroll = bounded; targetScroll = bounded; velocity = 0; }
      window.scrollTo(0, renderedScroll);
      lastSet = window.scrollY;
      const moving = Math.abs(targetScroll - renderedScroll) > .3 || Math.abs(velocity) > .012;
      if (active || moving) coastFrame = requestAnimationFrame(tick);
      else coastFrame = 0;
    };
    coastFrame = requestAnimationFrame(tick);
  };

  document.addEventListener("pointerdown", (event) => {
    // A barra nativa deve continuar recebendo seus próprios gestos, sem a física da página.
    if (event.clientX >= document.documentElement.clientWidth || event.clientY >= document.documentElement.clientHeight) { cancelDrag(); return; }
    if (event.pointerType !== "mouse" || event.button !== 0 || home.hidden || event.target.closest(ignoreDrag) || canScrollInside(event.target, 1) || canScrollInside(event.target, -1)) return;
    stopCoast(); wheelMode = false;
    active = true; moved = false; pointerId = event.pointerId; lastY = event.clientY; lastTime = performance.now(); velocity = 0;
    targetScroll = renderedScroll = window.scrollY;
    document.documentElement.classList.add("is-page-dragging");
    startPhysics();
  });
  document.addEventListener("pointermove", (event) => {
    if (!active || event.pointerId !== pointerId) return;
    if (event.buttons === 0) { release(event); return; }
    const now = performance.now(), dt = Math.max(1, now - lastTime), distance = lastY - event.clientY;
    if (Math.abs(distance) > .15) {
      if (!moved) {
        moved = true;
        document.body.setPointerCapture?.(event.pointerId);
      }
      velocity = Math.max(-2.6, Math.min(2.6, velocity * .72 + (distance / dt) * .28));
      targetScroll = clampScroll(targetScroll + distance);
      event.preventDefault();
    }
    lastY = event.clientY; lastTime = now;
  }, { passive: false });
  const release = (event) => {
    if (!active || (event.pointerId != null && event.pointerId !== pointerId)) return;
    const releasedId = pointerId;
    active = false; pointerId = null;
    if (releasedId != null && document.body.hasPointerCapture?.(releasedId)) document.body.releasePointerCapture(releasedId);
    document.documentElement.classList.remove("is-page-dragging");
    if (!moved || reducedMotion.matches || Math.abs(velocity) <= .018) velocity = 0;
    else targetScroll = clampScroll(targetScroll + velocity * 105);
    startPhysics();
  };
  document.addEventListener("pointerup", release);
  document.addEventListener("pointercancel", cancelDrag);
  document.body.addEventListener("lostpointercapture", () => { if (active) cancelDrag(); });
  document.addEventListener("click", (event) => {
    if (moved) { event.preventDefault(); event.stopPropagation(); moved = false; }
  }, true);

  // Rolagem normal (roda do mouse / touchpad) com a mesma suavidade e inércia do arraste.
  const canScrollInside = (el, dy) => {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const st = getComputedStyle(el);
      if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 1) {
        if (dy < 0 && el.scrollTop > 0) return true;
        if (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
      }
    }
    return false;
  };
  document.addEventListener("pointerdown", (event) => { if (event.target === document.documentElement) cancelDrag(); });
  document.addEventListener("wheel", (event) => {
    if (home.hidden || active || event.ctrlKey || event.defaultPrevented || reducedMotion.matches) return;
    if (document.documentElement.classList.contains("no-scroll")) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (canScrollInside(event.target, event.deltaY)) return;
    let dy = event.deltaY;
    if (event.deltaMode === 1) dy *= 16; else if (event.deltaMode === 2) dy *= window.innerHeight;
    if (!dy) return;
    event.preventDefault();
    if (!coastFrame) { targetScroll = renderedScroll = window.scrollY; }
    velocity = 0; wheelMode = true;
    targetScroll = clampScroll(targetScroll + dy);
    startPhysics();
  }, { passive: false });

  // Se a rolagem mudar por outro meio (links âncora, teclado, barra de rolagem), sincroniza.
  window.addEventListener("scroll", () => {
    if (active || Math.abs(window.scrollY - lastSet) <= 2) return;
    stopCoast(); velocity = 0; wheelMode = false;
    targetScroll = renderedScroll = window.scrollY; lastSet = window.scrollY;
  }, { passive: true });
})();

// ---------- Mostrar/ocultar senha ----------
(function () {
  document.querySelectorAll("[data-pass-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = btn.closest(".field-pass").querySelector("input");
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.classList.toggle("is-visible", show);
      btn.setAttribute("aria-label", show ? "Ocultar senha" : "Mostrar senha");
    });
  });
})();
