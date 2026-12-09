/* ===== Tela de carregamento da Elevastor =====
   Uma única tela (#page-loading, no topo do index.html) usada em dois momentos:
   1. Carregamento inicial da página: some sozinha quando a página termina de carregar.
      Nesse momento é só visual (pointer-events: none) e nunca trava cliques ou rolagem.
   2. Ações do sistema (login, cadastro, salvar, gerar QR Code...): window.ElevLoading.start(msg)
      mostra a mensagem enquanto a ação é processada; window.ElevLoading.end() avisa que terminou.
      Depois do fim, a tela espera 1 segundo e sai com transição de opacidade.
   Chamadas aninhadas são contadas: a tela só sai quando a última ação termina. */
(function () {
  var HOLD = 1000;     // espera após a conclusão da ação
  var FADE = 300;      // duração da transição de opacidade (igual ao CSS)
  var SAFETY = 20000;  // limite de segurança: a tela nunca fica presa
  var INITIAL_SAFETY = 8000;

  var el = document.getElementById("page-loading");
  if (!el) return;
  var text = el.querySelector(".page-loading-text");
  var depth = 0, holdT = 0, hideT = 0, safetyT = 0;
  // Chegando direto em #cadastro (ex.: link "Criar uma conta" do blog): sem tela de carregamento inicial.
  var skipInitial = location.hash === "#cadastro";
  if (skipInitial) el.hidden = true;

  function clearTimers() { clearTimeout(holdT); clearTimeout(hideT); clearTimeout(safetyT); }

  function fadeOut() {
    clearTimers();
    el.classList.remove("is-blocking");
    el.classList.add("is-done");
    hideT = setTimeout(function () { el.hidden = true; }, FADE + 20);
  }

  function show(msg) {
    clearTimers();
    text.textContent = msg || "Carregando...";
    el.hidden = false;
    el.classList.remove("is-done");
    el.classList.add("is-blocking"); // evita clique duplo enquanto a ação é processada
    safetyT = setTimeout(function () { depth = 0; fadeOut(); }, SAFETY);
  }

  window.ElevLoading = {
    start: function (msg) { depth++; show(msg); },
    end: function () {
      depth = Math.max(0, depth - 1);
      if (depth > 0) return;
      clearTimeout(holdT);
      holdT = setTimeout(fadeOut, HOLD);
    },
  };

  // Carregamento inicial
  function initialDone() { if (depth === 0) fadeOut(); }
  if (!skipInitial) {
    if (document.readyState === "complete") initialDone();
    else window.addEventListener("load", initialDone, { once: true });
    setTimeout(initialDone, INITIAL_SAFETY);
  }
})();
