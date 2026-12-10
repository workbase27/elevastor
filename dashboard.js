// ===== Elevastor — painel (contas, Chamados e OS, Agenda, Clientes, Elevadores, Contratos, Perfil, Configurações) =====
// Todos os dados são reais, cadastrados pelo usuário e salvos no navegador (localStorage), separados por conta.
(function () {
  const PANELS = {
    dashboard: "Dashboard", chamados: "Chamados e OS", agenda: "Agenda", clientes: "Clientes",
    qrcodes: "Elevadores", contratos: "Contratos e cobrança", perfil: "Perfil", configuracoes: "Configurações",
  };
  window.DASH_ROUTES = Object.keys(PANELS);
  window.dashTitle = (h) => (h.startsWith("abrir/") ? "Abrir chamado" : PANELS[h]) + " — Elevastor";

  // ---------- Armazenamento ----------
  const raw = {
    get(k, def) { try { const v = JSON.parse(localStorage.getItem("elevastor:" + k)); return v ?? def; } catch { return def; } },
    set(k, v) { localStorage.setItem("elevastor:" + k, JSON.stringify(v)); },
    del(k) { localStorage.removeItem("elevastor:" + k); },
  };
  // Remove os dados de exemplo da versão anterior (uma única vez)
  if (!raw.get("v2", false)) { ["chamados", "elevadores", "clientes", "agendaOrder", "trackClosed", "perfil", "config"].forEach(raw.del); raw.set("v2", true); }

  let uid = raw.get("session", null);
  const store = {
    get: (k, def) => raw.get("u:" + uid + ":" + k, def),
    set: (k, v) => raw.set("u:" + uid + ":" + k, v),
  };

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const brl = (n) => (+n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => new Date(s + "T00:00:00");
  const br = (s) => (s ? s.split("-").reverse().join("/") : "—");
  const today = () => iso(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const pct = (v, t) => (t ? Math.round((v / t) * 100) : 0);
  const icPlus = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`;

  // ---------- Hash de senha ----------
  async function hash(text) {
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("elevastor:" + text));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    let h = 5381; for (const ch of "elevastor:" + text) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0; return "djb2-" + h.toString(16);
  }

  // Executa uma ação mostrando a tela de carregamento (loading.js) enquanto ela é processada.
  // Sem mensagem, roda direto (sem tela). Em caso de erro, a tela sai e um aviso é exibido.
  window.withLoader = async (fn, msg) => {
    if (!msg || !window.ElevLoading) return fn();
    window.ElevLoading.start(msg);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // garante que a tela apareça antes do processamento
      return await fn();
    } catch (err) {
      console.error(err); toast("Não foi possível concluir a ação. Tente novamente.", "bad"); return undefined;
    } finally { window.ElevLoading.end(); }
  };
  // Copia um texto para a área de transferência (com alternativa para navegadores sem a API)
  async function copyText(text) {
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch {}
    const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
    document.body.append(ta); ta.select(); let ok = false; try { ok = document.execCommand("copy"); } catch {} ta.remove(); return ok;
  }

  // ---------- Contas ----------
  const users = () => raw.get("users", []);
  const me = () => users().find((u) => u.id === uid) || null;
  const saveUser = (patch) => { const list = users(), i = list.findIndex((u) => u.id === uid); list[i] = { ...list[i], ...patch }; raw.set("users", list); };
  window.Auth = { get user() { return me(); } };

  const authMsg = (form, text) => { let p = form.querySelector(".form-msg"); if (!p) { p = document.createElement("p"); p.className = "form-msg"; form.append(p); } p.textContent = text; p.hidden = !text; };

  async function doLogin(form) {
    const email = form.email.value.trim().toLowerCase(), senha = form.senha.value;
    await withLoader(async () => {
      const h = await hash(senha), u = users().find((x) => x.email === email);
      if (!u || u.hash !== h) return authMsg(form, "E-mail ou senha incorretos.");
      uid = u.id; raw.set("session", uid); loadData(); authMsg(form, ""); form.reset(); location.hash = "dashboard";
    }, "Organizando sua conta...");
  }
  async function doSignup(form) {
    const nome = form.nome.value.trim(), email = form.email.value.trim().toLowerCase(), senha = form.senha.value;
    if (senha !== form.confirmar_senha.value) return authMsg(form, "As senhas não coincidem.");
    if (users().some((x) => x.email === email)) return authMsg(form, "Já existe uma conta com este e-mail.");
    await withLoader(async () => {
      const u = { id: "u" + Date.now().toString(36), nome, email, usuario: email.split("@")[0], empresa: "", tel: "", hash: await hash(senha), criado: new Date().toISOString() };
      raw.set("users", [...users(), u]); uid = u.id; raw.set("session", uid); loadData(); form.reset(); location.hash = "dashboard";
    });
  }
  document.getElementById("form-login").addEventListener("submit", (e) => { e.preventDefault(); doLogin(e.target); });
  document.getElementById("form-cadastro").addEventListener("submit", (e) => { e.preventDefault(); doSignup(e.target); });
  document.getElementById("forgot").addEventListener("click", (e) => { e.preventDefault(); modalReset(); });
  document.getElementById("terms").addEventListener("click", (e) => {
    e.preventDefault();
    open(`<h2>Termos de Uso — Elevastor</h2>
      <p class="terms-updated">Última atualização: Dezembro de 2026</p>
      <div class="terms terms-scroll" data-terms-scroll tabindex="0" aria-label="Leia os Termos de Uso até o final para liberar o fechamento">
        <section><h3>1. ACEITAÇÃO DOS TERMOS</h3><p>Ao realizar o cadastro, acessar ou utilizar a plataforma Elevastor, o usuário declara que leu, compreendeu e concorda com as disposições estabelecidas nestes Termos de Uso.</p><p>Caso não concorde com alguma das condições aqui estabelecidas, deverá interromper a utilização da plataforma.</p><p>A utilização contínua dos serviços representa a aceitação das condições vigentes.</p></section>
        <section><h3>2. SOBRE A PLATAFORMA</h3><p>A Elevastor é uma plataforma digital destinada à gestão de empresas especializadas em manutenção de elevadores, disponibilizando ferramentas para organização de clientes, equipamentos, chamados, ordens de serviço, contratos, funcionários, agendas e demais funcionalidades disponibilizadas pelo sistema.</p><p>A Elevastor atua exclusivamente como fornecedora de tecnologia e ferramentas de gestão, não executando diretamente serviços de manutenção, inspeção, reparação ou operação de elevadores.</p></section>
        <section><h3>3. CADASTRO E RESPONSABILIDADE DA CONTA</h3><p>O usuário é responsável por fornecer informações verdadeiras, completas e atualizadas durante o cadastro e a utilização da plataforma.</p><p>Cada empresa deverá zelar pela segurança de suas credenciais de acesso, sendo responsável pelo gerenciamento de seus usuários, funcionários e permissões concedidas.</p><p>A Elevastor poderá suspender, restringir ou encerrar contas que apresentem indícios de fraude, atividades ilícitas, uso indevido, violação destes termos ou ameaças à segurança e à integridade da plataforma.</p><p>Sempre que possível, o usuário será comunicado sobre medidas dessa natureza, ressalvadas situações que exijam providências imediatas.</p></section>
        <section><h3>4. RESPONSABILIDADE SOBRE OS DADOS INSERIDOS</h3><p>As informações cadastradas na plataforma são de responsabilidade do usuário ou da empresa contratante, incluindo dados de clientes, elevadores, contratos, funcionários, chamados, documentos e registros operacionais.</p><p>O usuário declara possuir autorização e fundamento legal adequado para inserir e administrar informações de terceiros na plataforma, responsabilizando-se pela legitimidade de seu tratamento.</p><p>A Elevastor não se responsabiliza pela veracidade, precisão ou atualização das informações inseridas pelos usuários.</p></section>
        <section><h3>5. SEGURANÇA, ATAQUES CIBERNÉTICOS E PERDA DE DADOS</h3><p>A Elevastor adota medidas técnicas e administrativas destinadas à proteção das informações armazenadas em sua infraestrutura.</p><p>Entretanto, o usuário reconhece que nenhum sistema conectado à internet está completamente livre de riscos de segurança.</p><p>Poderão ocorrer situações como ataques cibernéticos, invasões, acessos não autorizados, falhas de infraestrutura, corrupção de arquivos, indisponibilidade de servidores e perda ou comprometimento de informações.</p><p>A Elevastor não poderá ser responsabilizada automaticamente por perdas decorrentes exclusivamente de eventos externos, inevitáveis ou atribuíveis a terceiros, desde que não haja descumprimento de obrigações legais ou falha pela qual a plataforma deva responder.</p><p>A plataforma adotará, dentro de suas possibilidades técnicas e obrigações legais, as medidas cabíveis para investigar incidentes, minimizar seus impactos e buscar a recuperação das informações afetadas.</p><p>O usuário reconhece que a utilização da plataforma não representa garantia absoluta de preservação permanente dos dados e deverá manter cópias próprias de informações essenciais sempre que possível.</p></section>
        <section><h3>6. DISPONIBILIDADE E INTERRUPÇÕES DO SERVIÇO</h3><p>A Elevastor busca manter seus serviços disponíveis e funcionando adequadamente. Entretanto, não garante disponibilidade ininterrupta ou funcionamento livre de falhas.</p><p>Poderão ocorrer interrupções temporárias decorrentes de manutenções, atualizações, problemas técnicos, falhas de fornecedores, instabilidades de rede, ataques cibernéticos ou acontecimentos fora do controle razoável da empresa.</p><p>Sempre que possível, manutenções programadas serão comunicadas previamente aos usuários.</p></section>
        <section><h3>7. RESPONSABILIDADE OPERACIONAL</h3><p>A Elevastor disponibiliza ferramentas de organização e gerenciamento, não substituindo a avaliação técnica, a atuação de profissionais habilitados ou a responsabilidade operacional das empresas contratantes.</p><p>A responsabilidade pela execução de manutenções, inspeções, reparos, atendimento de emergências e segurança dos equipamentos permanece com os respectivos responsáveis pela prestação desses serviços.</p><p>O registro de um chamado, agendamento ou ordem de serviço na plataforma não representa garantia de atendimento, execução ou solução imediata de qualquer ocorrência.</p><p>A Elevastor não deve ser utilizada como único meio de comunicação em situações de emergência que exijam atendimento imediato.</p></section>
        <section><h3>8. USO INDEVIDO DA PLATAFORMA</h3><p>É proibido utilizar a Elevastor para:</p><ul><li>Realizar atividades fraudulentas ou ilícitas.</li><li>Tentar acessar contas, informações ou ambientes sem autorização.</li><li>Explorar vulnerabilidades ou comprometer a segurança do sistema.</li><li>Distribuir códigos maliciosos ou executar atividades que prejudiquem a plataforma.</li><li>Compartilhar credenciais de maneira indevida.</li><li>Utilizar a infraestrutura para finalidades diferentes daquelas previstas no serviço.</li></ul><p>A violação dessas condições poderá resultar em restrição, suspensão ou encerramento da conta, sem prejuízo das medidas legais cabíveis.</p></section>
        <section><h3>9. PLANOS, PAGAMENTOS E COBRANÇAS</h3><p>A utilização de funcionalidades pagas estará sujeita aos valores, condições e características do plano contratado.</p><p>A Elevastor poderá disponibilizar planos gratuitos, períodos promocionais, testes ou condições comerciais específicas.</p><p>Os preços, funcionalidades e condições de contratação poderão ser atualizados, mediante comunicação aos clientes e observância das condições contratuais e da legislação aplicável.</p><p>O não pagamento poderá resultar na suspensão ou limitação de acesso às funcionalidades contratadas, respeitadas as obrigações legais e contratuais.</p></section>
        <section><h3>10. CANCELAMENTO E ENCERRAMENTO</h3><p>O usuário poderá solicitar o cancelamento de sua assinatura conforme as condições estabelecidas em seu plano.</p><p>A Elevastor poderá encerrar a disponibilização de serviços ou funcionalidades, observando os direitos dos usuários, os compromissos contratuais e as exigências legais aplicáveis.</p><p>Em caso de encerramento de conta, a disponibilização, retenção e eventual exclusão dos dados observarão a Política de Privacidade e os prazos legais aplicáveis.</p></section>
        <section><h3>11. PROPRIEDADE INTELECTUAL</h3><p>A marca Elevastor, sua identidade visual, software, interface, funcionalidades, estrutura, elementos gráficos e demais componentes da plataforma são protegidos pelas normas de propriedade intelectual.</p><p>É proibida a reprodução, distribuição, comercialização, cópia ou exploração não autorizada desses elementos.</p><p>As informações e os conteúdos inseridos pelos usuários permanecem sujeitos aos direitos de seus respectivos titulares.</p></section>
        <section><h3>12. PRIVACIDADE E PROTEÇÃO DE DADOS</h3><p>O tratamento de dados pessoais realizado pela Elevastor observará a legislação aplicável, especialmente a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018).</p><p>As informações sobre coleta, utilização, armazenamento, compartilhamento, retenção e direitos dos titulares estarão descritas na Política de Privacidade da plataforma.</p></section>
        <section><h3>13. ALTERAÇÕES DOS TERMOS</h3><p>A Elevastor poderá atualizar estes Termos de Uso para refletir mudanças na legislação, funcionalidades, serviços ou operações da plataforma.</p><p>As alterações relevantes serão comunicadas aos usuários por meios adequados.</p><p>A versão atualizada ficará disponível para consulta nos canais oficiais da Elevastor.</p></section>
        <section><h3>14. DISPOSIÇÕES GERAIS</h3><p>Caso alguma disposição destes termos seja considerada inválida ou inexigível, as demais disposições permanecerão em vigor, na medida permitida pela legislação.</p><p>A eventual tolerância da Elevastor quanto ao descumprimento de alguma condição não representará renúncia de direitos.</p></section>
        <section><h3>15. LEGISLAÇÃO APLICÁVEL E FORO</h3><p>Estes Termos de Uso serão interpretados de acordo com a legislação da República Federativa do Brasil.</p><p>Eventuais controvérsias serão submetidas ao foro legalmente competente, respeitadas as normas de competência e proteção aplicáveis aos usuários.</p></section>
        <p class="terms-brand">Plataforma de gestão para empresas de manutenção de elevadores.</p>
      </div>`);
    const termsScroll = mbody.querySelector("[data-terms-scroll]");
    const termsX = modal.querySelector(".modal-x");
    modal.classList.add("terms-locked");
    termsX.disabled = true;
    termsX.setAttribute("aria-disabled", "true");
    termsX.title = "Leia os termos até o final para liberar o fechamento";
    const unlockTerms = () => {
      if (termsScroll.scrollTop + termsScroll.clientHeight < termsScroll.scrollHeight - 8) return;
      modal.classList.remove("terms-locked");
      modal.classList.add("terms-read");
      termsX.disabled = false;
      termsX.removeAttribute("aria-disabled");
      termsX.title = "Fechar termos";
    };
    termsScroll.addEventListener("scroll", unlockTerms, { passive: true });
    unlockTerms();
  });
  function logout() { uid = null; raw.del("session"); }

  // ---------- Dados do usuário ----------
  let clientes = [], elevadores = [], chamados = [], visitas = [], contratos = [];
  // Dados operacionais começam vazios. Remove uma única vez os registros de demonstração
  // criados pela versão anterior, sem apagar dados de contas que nunca receberam exemplos.
  const DATA_KEYS = ["clientes", "elevadores", "chamados", "visitas", "contratos"];
  function cleanupOldDemoData() {
    if (!uid || store.get("demoCleanupDoneV1", false) || !store.get("demoSeeded", false)) return;
    [...DATA_KEYS, "agendaOrder", "demoSeeded", "elevSeq"].forEach((k) => raw.del("u:" + uid + ":" + k));
    store.set("demoCleanupDoneV1", true);
    store.set("demoCleanupPendingV1", true);
  }
  function loadData() {
    cleanupOldDemoData();
    clientes = store.get("clientes", []); elevadores = store.get("elevadores", []); chamados = store.get("chamados", []);
    visitas = store.get("visitas", []); contratos = store.get("contratos", []);
  }
  const save = () => { store.set("clientes", clientes); store.set("elevadores", elevadores); store.set("chamados", chamados); store.set("visitas", visitas); store.set("contratos", contratos); };
  const cli = (id) => clientes.find((c) => c.id === id) || { nome: "Cliente removido" };
  const elev = (id) => elevadores.find((e) => e.id === id);
  const nextNum = (arr, f) => Math.max(0, ...arr.map(f).filter((n) => !isNaN(n))) + 1;
  if (uid) loadData();

  const occ = ["Elevador parado", "Pessoa presa na cabine", "Barulho anormal", "Parada intermitente", "Porta não fecha", "Botoeira com defeito", "Desnivelamento", "Luz de cabine queimada", "Vibração excessiva", "Falta de energia", "Manutenção preventiva", "Outro"];
  const tecnicos = () => [...new Set([...chamados.map((c) => c.tecnico), ...visitas.map((v) => v.tecnico)].filter((t) => t && t !== "A definir"))];
  const tecList = () => `<datalist id="tec-list">${tecnicos().map((t) => `<option value="${esc(t)}">`).join("")}</datalist>`;

  // ---------- Helpers visuais ----------
  const pillCls = { Urgente: "", Alta: "alta", "Média": "media", Baixa: "baixa", Resolvido: "ok", Pago: "ok", Pendente: "media", Atrasado: "", Preventiva: "baixa", Corretiva: "media", Emergencial: "", Realizada: "ok", Prevista: "baixa", "Em andamento": "media" };
  const pill = (t) => `<span class="pill ${pillCls[t] ?? ""}">${esc(t)}</span>`;
  const statusOf = (c) => (c.status === "Resolvido" ? "Resolvido" : c.prioridade);
  const head = (t, sub, action = "") => `<div class="dash-head"><div><h1>${t}</h1><p>${sub}</p></div>${action}</div>`;
  const btn = (attr, label, cls = "btn-new") => `<button type="button" class="${cls}" ${attr}>${icPlus} ${label}</button>`;
  const emptyIcons = {
    clientes: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>',
    contratos: '<path d="M7 3h7l4 4v14H7z"/><path d="M10 12h5M10 16h5"/>',
    elevadores: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M12 3v18M8.5 10 10 8.5 11.5 10M8.5 14l1.5 1.5 1.5-1.5"/>',
  };
  const empty = (txt, action = "", img = "assets/empty-elevadores.png", cls = "") => {
    const k = (img.match(/empty-(\w+)\./) || [])[1], ic = emptyIcons[k] || emptyIcons.elevadores;
    return `<div class="card empty"><span class="empty-ico${cls ? " " + cls : ""}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${ic}</svg></span><p>${txt}</p>${action}</div>`;
  };
  // ---------- Gráfico de pizza 3D (SVG) ----------
  // Pizza inclinada com furo central e espessura, como na referência. Cada fatia é desenhada
  // em três partes: face superior (cor cheia), lateral externa e parede interna do furo (tons mais escuros).
  const PIE = { cx: 180, cy: 122, rx: 170, ry: 119, ir: 0.26, h: 28 };
  const TAU = Math.PI * 2, HALF = Math.PI / 2;
  const pieShapes = (parts) => {
    const { cx, cy, rx, ry, ir, h } = PIE, irx = rx * ir, iry = ry * ir;
    const sum = parts.reduce((s, p) => s + p.v, 0);
    const list = sum ? parts.filter((p) => p.v > 0) : [{ v: 1, c: "var(--pie-empty)" }];
    const tot = sum || 1, f = (n) => n.toFixed(2);
    const P = (a, X, Y, dy = 0) => `${f(cx + X * Math.sin(a))} ${f(cy - Y * Math.cos(a) + dy)}`;
    const arc = (a0, a1, X, Y, dy, sw) => `A${X} ${Y} 0 0 ${sw} ${P(a1, X, Y, dy)}`; // cada trecho tem no máx. 180°
    const clip = (a0, a1, [lo, hi]) => { const s = Math.max(a0, lo), e = Math.min(a1, hi); return e - s > 1e-4 ? [s, e] : null; };
    const FRONT = [[HALF, 3 * HALF]], BACK = [[0, HALF], [3 * HALF, TAU]];
    const inner = [], outer = [], top = [];
    let acc = 0;
    list.forEach((p) => {
      const s0 = acc; acc += (p.v / tot) * TAU;
      const n = Math.ceil((acc - s0) / (Math.PI * 0.99)), step = (acc - s0) / n;
      for (let i = 0; i < n; i++) {
        const a0 = s0 + i * step, a1 = a0 + step;
        BACK.map((r) => clip(a0, a1, r)).filter(Boolean).forEach(([s, e]) =>
          inner.push(`<path d="M${P(s, irx, iry)} ${arc(s, e, irx, iry, 0, 1)} L${P(e, irx, iry, h)} ${arc(e, s, irx, iry, h, 0)}Z" style="fill:color-mix(in oklab, ${p.c} 46%, #000)"/>`));
        FRONT.map((r) => clip(a0, a1, r)).filter(Boolean).forEach(([s, e]) =>
          outer.push(`<path d="M${P(s, rx, ry)} ${arc(s, e, rx, ry, 0, 1)} L${P(e, rx, ry, h)} ${arc(e, s, rx, ry, h, 0)}Z" style="fill:color-mix(in oklab, ${p.c} 64%, #000);stroke:color-mix(in oklab, ${p.c} 64%, #000);stroke-width:.6"/>`));
        top.push(`<path d="M${P(a0, rx, ry)} ${arc(a0, a1, rx, ry, 0, 1)} L${P(a1, irx, iry)} ${arc(a1, a0, irx, iry, 0, 0)}Z" style="fill:${p.c};stroke:${p.c};stroke-width:.6;stroke-linejoin:round"/>`);
      }
    });
    return inner.join("") + outer.join("") + top.join("");
  };
  const donut = (parts, total, label, cls = "donut-lg") => {
    const sum = parts.reduce((s, p) => s + p.v, 0);
    const aria = sum ? parts.map((p) => `${p.n}: ${p.v}`).join(", ") : "Sem dados";
    return `<div class="pie ${cls}"><svg viewBox="0 0 360 274" role="img" aria-label="${esc(label)}: ${esc(aria)}">
      <defs><clipPath id="pie-clip-${++pieN}"><path data-pie-clip d=""/></clipPath></defs>
      <g data-pie-g data-clip="pie-clip-${pieN}">${pieShapes(parts)}</g></svg><div class="pie-cap"><b>${total}</b> ${label}</div></div>`;
  };
  let pieN = 0;
  // Preenchimento progressivo: um recorte em forma de leque gira no sentido horário e revela o gráfico já pronto
  function animatePies(root) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.querySelectorAll(".pie").forEach((p) => {
      const g = p.querySelector("[data-pie-g]"), cp = p.querySelector("[data-pie-clip]"); if (!g || !cp) return;
      const { cx, cy, rx, ry, h } = PIE, L = rx * 1.6, k0 = ry / rx;
      const wedge = (a) => { let d = `M${cx} ${cy + h / 2}`; const n = Math.max(2, Math.ceil(a / 0.08));
        for (let i = 0; i <= n; i++) { const t = (a * i) / n; d += `L${(cx + L * Math.sin(t)).toFixed(1)} ${(cy + h / 2 - L * k0 * Math.cos(t)).toFixed(1)}`; } return d + "Z"; };
      const t0 = performance.now(), dur = 1300;
      g.setAttribute("clip-path", `url(#${g.dataset.clip})`); cp.setAttribute("d", wedge(0.0001));
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        if (k < 1) { cp.setAttribute("d", wedge(Math.max(0.0001, e * TAU))); if (g.isConnected) requestAnimationFrame(step); }
        else g.removeAttribute("clip-path");
      };
      requestAnimationFrame(step);
    });
  }
  const prioParts = (list) => [{ n: "Baixa", c: "var(--chart-low)" }, { n: "Média", c: "var(--chart-mid)" }, { n: "Alta", c: "var(--chart-high)" }, { n: "Urgente", c: "var(--chart-urgent)" }].map((p) => ({ ...p, v: list.filter((c) => c.prioridade === p.n).length }));
  const moreMenu = (items) => `<span class="client-more"><button type="button" class="more-btn" data-cli-menu aria-label="Mais opções" aria-haspopup="true"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button><div class="client-menu">${items}</div></span>`;
  // QR Code com a logo da Elevastor no centro (correção de erro nível H; os módulos sob a logo são limpos)
  const ELEV_LOGO = "data:image/png;base64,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";
  const qrModel = (text) => {
    const q = qrcode(0, "H"); q.addData(text); q.make();
    const n = q.getModuleCount(), box = 2 * Math.round((n * 0.21) / 2) + 1, o = (n - box) / 2, pad = 1; // área da logo (módulos, ímpar = centralizada)
    const inLogo = (r, c) => r >= o - pad && r < o + box + pad && c >= o - pad && c < o + box + pad;
    return { n, o, box, pad, dark: (r, c) => q.isDark(r, c) && !inLogo(r, c) };
  };
  const qrSvg = (text) => {
    const { n, o, box, dark } = qrModel(text), m = 2, size = n + m * 2; let d = "";
    for (let r = 0; r < n; r++) { let c = 0; while (c < n) { if (!dark(r, c)) { c++; continue; } const s = c; while (c < n && dark(r, c)) c++; d += `M${s + m} ${r + m}h${c - s}v1h${s - c}z`; } }
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/><image href="${ELEV_LOGO}" xlink:href="${ELEV_LOGO}" x="${o + m}" y="${o + m}" width="${box}" height="${box}"/></svg>`;
  };
  const qrUrl = (id) => location.href.split("#")[0] + "#abrir/" + uid + "/" + id;
  const fmtCh = (c) => { const d = new Date(c.criado); return { data: d.toLocaleDateString("pt-BR"), hora: d.toTimeString().slice(0, 5) }; };
  const contratoStatus = (c) => (c.pag === "Pago" ? "Pago" : c.venc < today() ? "Atrasado" : "Pendente");
  const needsBase = (what) => !clientes.length ? empty(`Cadastre um cliente antes de ${what}.`, `<a href="#clientes" class="btn-new btn-brand">Ir para Clientes</a>`, "assets/empty-elevadores.png", "empty-img-sm")
    : !elevadores.length ? empty(`Cadastre um elevador antes de ${what}.`, `<a href="#qrcodes" class="btn-new">Ir para Elevadores</a>`, "assets/empty-elevadores.png", "empty-img-sm") : "";

  // ---------- Telas ----------
  const views = {};
  let showAll = false, filtro = "Todos", busca = "", weekOffset = 0;

  views.dashboard = () => {
    const u = me(), t = today(), abertos = chamados.filter((c) => c.status !== "Resolvido");
    const urg = abertos.filter((c) => c.prioridade === "Urgente");
    const hoje = visitas.filter((v) => v.data === t), feitas = hoje.filter((v) => v.status === "Realizada").length;
    const lim = addDays(t, 30), vencer = contratos.filter((c) => c.pag !== "Pago" && c.venc >= t && c.venc <= lim);
    const d30 = Date.now() - 30 * 864e5, resolv = chamados.filter((c) => c.status === "Resolvido" && c.resolvido && new Date(c.resolvido).getTime() >= d30).length;
    const mes = t.slice(0, 7), vm = visitas.filter((v) => v.data.startsWith(mes));
    const vp = [{ n: "Preventivas", t: "Preventiva", c: "var(--chart-low)" }, { n: "Corretivas", t: "Corretiva", c: "var(--chart-mid)" }, { n: "Emergenciais", t: "Emergencial", c: "var(--chart-urgent)" }].map((p) => ({ ...p, v: vm.filter((v) => v.tipo === p.t).length }));
    const lista = abertos.filter((c) => c.prioridade === "Urgente" || c.prioridade === "Alta").slice(0, 6);
    const track = store.get("trackClosed", false);
    return head(`Olá, ${esc((u?.nome || "").split(" ")[0])}.`, "Acompanhe suas atividades em um só lugar.", btn("data-new", "Nova solicitação")) + `
      <div class="kpis">
        <div class="card kpi"><p>Chamados abertos</p><strong>${abertos.length}</strong><small>${urg.length} urgente${urg.length === 1 ? "" : "s"}</small></div>
        <div class="card kpi"><p>Visitas de hoje</p><strong>${hoje.length}</strong><small>Previstas: ${hoje.length - feitas} • Realizadas: ${feitas}</small></div>
        <div class="card kpi"><p>Contratos a vencer</p><strong>${vencer.length}</strong><small>nos próximos 30 dias</small></div>
        <div class="card kpi"><p>Resolvidos (30 dias)</p><strong>${resolv}</strong><small>chamados concluídos</small></div>
      </div>
      <div class="dash-row">
        ${track ? `<div class="card dash-chart"><div class="dc-head"><h2>Chamados e OS</h2></div><a href="#chamados" class="dc-body">${donut(prioParts(chamados), chamados.length, "Chamadas", "donut-ch")}
          <ul class="legend legend-ch">${prioParts(chamados).map((p) => `<li style="--c:${p.c}"><span class="lg-n">${p.n}</span><span class="lg-v">${p.v} (${pct(p.v, chamados.length)}%)</span></li>`).join("")}</ul></a></div>`
        : `<div class="card dash-chart dash-promo"><div class="dc-head"><h2>Chamados e OS</h2><button class="track-close" aria-label="Mostrar gráfico" data-track-close><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
          <div class="dc-body dc-promo-body"><img src="assets/chamados-icones-inicio.png" alt="Elevastor e chamados"><a href="#chamados" class="btn-track"><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>Acompanhar chamados</a></div></div>`}
        <a href="#agenda" class="card dash-chart visits"><div class="dc-head"><h2>Visitas este mês</h2></div>
          <div class="dc-body">${donut(vp, vm.length, "Visitas", "donut-ch")}
            <ul class="legend legend-ch">${vp.map((p) => `<li style="--c:${p.c}"><span class="lg-n">${p.n}</span><span class="lg-v">${p.v} (${pct(p.v, vm.length)}%)</span></li>`).join("")}</ul></div></a>
      </div>
      <div class="card urg"><div class="urg-head"><h2>Chamadas de urgência</h2><a href="#chamados">Ver todas <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div>
        <table><thead><tr><th>Protocolo</th><th>Ocorrência</th><th>Cliente</th><th>Horário</th><th>Status</th><th></th></tr></thead><tbody>
        ${lista.map((c) => `<tr><td>#${c.id}</td><td>${esc(c.ocorrencia)}</td><td>${esc(cli(c.cliente).nome)}</td><td>${fmtCh(c).hora}</td><td>${pill(statusOf(c))}</td><td><button class="link-btn" data-os="${c.id}">Ver OS</button></td></tr>`).join("") || `<tr><td colspan="6" class="muted">Nenhum chamado urgente ou de alta prioridade em aberto.</td></tr>`}
        </tbody></table></div>`;
  };

  views.chamados = () => {
    const parts = prioParts(chamados), total = chamados.length;
    const q = busca.toLowerCase();
    const list = chamados.filter((c) => (filtro === "Todos" || statusOf(c) === filtro) && (!q || (c.ocorrencia + " " + cli(c.cliente).nome + " " + c.id + " " + c.elevador + " " + (c.tecnico || "")).toLowerCase().includes(q)));
    const rows = showAll ? list : list.slice(0, 10);
    return head("Chamados e OS", "Acompanhe suas chamadas e ordens de serviço em um só lugar.", btn("data-new", "Nova OS", "btn-new btn-os")) + `
      <div class="ch-summary">${donut(parts, total, "Chamadas")}
        <ul class="legend legend-lg">${parts.map((p) => `<li style="--c:${p.c}"><span class="lg-n">${p.n}</span><span class="lg-v">${p.v} (${pct(p.v, total)}%)</span></li>`).join("")}</ul></div>
      <div class="card urg"><div class="urg-head"><h2>Chamadas Recentes</h2>
        <div class="tools"><input class="field field-sm" placeholder="Buscar protocolo, cliente…" value="${esc(busca)}" data-search>
        <select class="field field-sm" data-filter>${["Todos", "Urgente", "Alta", "Média", "Baixa", "Resolvido"].map((f) => `<option${f === filtro ? " selected" : ""}>${f}</option>`).join("")}</select>
        ${list.length > 10 ? `<a href="#chamados" data-toggle-all>${showAll ? "Ver menos" : `Ver todas (${list.length})`} <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>` : ""}</div></div>
        <table><thead><tr><th>Protocolo</th><th>Ocorrência</th><th>Cliente</th><th>Elevador</th><th>Horário</th><th>Data</th><th>Status</th><th></th></tr></thead><tbody>
        ${rows.map((c) => { const f = fmtCh(c); return `<tr><td>#${c.id}</td><td>${esc(c.ocorrencia)}</td><td>${esc(cli(c.cliente).nome)}</td><td>${esc(c.elevador)}</td><td>${f.hora}</td><td>${f.data}</td><td>${pill(statusOf(c))}</td><td><button class="link-btn" data-os="${c.id}">Ver OS</button></td></tr>`; }).join("") || `<tr><td colspan="8" class="muted">${total ? "Nenhum chamado encontrado." : "Nenhum chamado ainda. Clique em “Nova OS” ou compartilhe os QR Codes dos elevadores."}</td></tr>`}
        </tbody></table></div>`;
  };

  const weekStart = () => { const d = new Date(); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd + weekOffset * 7); return iso(d); };
  const dayVisits = (data) => { const ord = store.get("agendaOrder", {})[data] || [];
    return visitas.filter((v) => v.data === data).sort((x, y) => { const i = ord.indexOf(x.id), j = ord.indexOf(y.id); return i >= 0 && j >= 0 ? i - j : i >= 0 ? -1 : j >= 0 ? 1 : x.hora.localeCompare(y.hora); }); };
  views.agenda = () => {
    const ini = weekStart(), dias = [0, 1, 2, 3, 4, 5].map((n) => addDays(ini, n)), fim = dias[5];
    const sem = visitas.filter((v) => v.data >= ini && v.data <= fim), c = (t) => sem.filter((a) => a.tipo === t).length;
    const nomes = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    return head("Agenda", "Visitas programadas da equipe técnica.", btn("data-add-visit", "Agendar visita")) + `
      <div class="week-nav"><button class="btn-ghost btn-sm" data-week="-1">← Semana anterior</button><b>${br(ini).slice(0, 5)} a ${br(fim).slice(0, 5)}</b>${weekOffset ? `<button class="btn-ghost btn-sm" data-week="0">Hoje</button>` : ""}<button class="btn-ghost btn-sm" data-week="1">Próxima semana →</button></div>
      <div class="kpis"><div class="card kpi"><p>Visitas na semana</p><strong>${sem.length}</strong><small>${sem.filter((v) => v.status === "Realizada").length} realizadas</small></div>
      <div class="card kpi"><p>Preventivas</p><strong>${c("Preventiva")}</strong><small>conforme contrato</small></div>
      <div class="card kpi"><p>Corretivas</p><strong>${c("Corretiva")}</strong><small>a partir de chamados</small></div>
      <div class="card kpi"><p>Emergenciais</p><strong>${c("Emergencial")}</strong><small>atendimento imediato</small></div></div>
      <div class="week">${dias.map((d, i) => `<div class="card day${d === today() ? " is-today" : ""}"><h3>${nomes[i]} <span>${br(d).slice(0, 5)}</span></h3>
        <div class="day-list" data-day="${d}">${dayVisits(d).map((a) => `<div class="visit${a.status === "Realizada" ? " done" : ""}" data-key="${a.id}"><div class="visit-top"><b>${a.hora}</b>${pill(a.tipo)}</div><p>${esc(cli(a.cliente).nome)}</p><small>${esc(a.elevador)} • ${esc(a.tecnico)}</small></div>`).join("") || `<p class="day-empty">Sem visitas</p>`}</div></div>`).join("")}</div>`;
  };

  views.clientes = () => head("Clientes", "Condomínios e empresas atendidos pela sua equipe.", btn("data-add-cli", "Adicionar novo cliente", "btn-new btn-brand")) +
    (clientes.length ? `<div class="grid3">${clientes.map((c) => { const els = elevadores.filter((e) => e.cliente === c.id).length;
      const planoCls = { "Completo": "plan-blue", "Conservação": "plan-green", "Completo 24h": "plan-yellow" }[c.plano] || "plan-blue";
      return `<div class="card client"><div class="client-top"><h3 title="${esc(c.nome)}">${esc(c.nome)}</h3><span class="plan ${planoCls}">${c.plano === "Completo" ? "Plano Completo" : esc(c.plano)}</span></div>
      <p class="client-adm" title="${esc(c.sindico)}">Administradora: ${esc(c.sindico)}</p>
      <div class="client-foot"><span class="client-info"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg><span class="ci-t" title="${esc(c.end)}">${esc(c.end)}</span></span>
        <span class="client-info"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg><span class="ci-t" title="${esc(c.tel)}">${esc(c.tel)}</span></span>
        ${moreMenu(`<a href="#qrcodes">Ver elevadores${els ? ` (${els})` : ""}</a><button type="button" data-edit-cli="${c.id}">Editar</button><button type="button" class="danger" data-del-cli="${c.id}">Excluir</button>`)}</div></div>`; }).join("")}</div>`
    : empty("Nenhum cliente cadastrado ainda.", btn("data-add-cli", "Adicionar novo cliente", "btn-new btn-brand"), "assets/empty-clientes.png"));

  views.qrcodes = () => head("Elevadores", "Cadastre os elevadores e gere um QR Code único para cada elevador. O síndico escaneia e abre o chamado na hora.",
      `<div class="head-actions">${elevadores.length ? `<button type="button" class="btn-ghost" data-print-all>Imprimir todos</button>` : ""}${btn("data-add-elev", "Cadastrar elevador")}</div>`) +
    (elevadores.length ? `<div class="grid3">${elevadores.map((e) => `<div class="card qr-card"><div class="qr-thumb">${qrSvg(qrUrl(e.id))}</div>
      <div class="qr-info"><div class="qr-row"><span class="tag">${e.id}</span>${moreMenu(`<button type="button" data-dl="${e.id}">Baixar QR Code</button><button type="button" data-copy="${e.id}">Copiar link</button><a href="#abrir/${uid}/${e.id}">Testar</a><button type="button" class="danger" data-del-elev="${e.id}">Excluir</button>`)}</div>
        <h3 title="${esc(cli(e.cliente).nome)}">${esc(cli(e.cliente).nome)}</h3>
        <ul class="qr-meta"><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v17M14 9h5a1 1 0 0 1 1 1v11M2 21h20M8 7h2M8 11h2M8 15h2"/></svg><span title="${esc(e.local)}">${esc(e.local)}</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5"/></svg><span>${esc(e.paradas)} paradas${e.modelo ? ` · ${esc(e.modelo)}` : ""}</span></li></ul></div></div>`).join("")}</div>`
    : clientes.length ? empty("Nenhum elevador cadastrado. Cadastre o primeiro para gerar o QR Code.", btn("data-add-elev", "Cadastrar elevador"), "assets/empty-elevadores.png", "empty-img-lg") : needsBase("cadastrar elevadores"));

  views.contratos = () => {
    const t = today(), lim = addDays(t, 30), st = contratos.map((c) => ({ ...c, st: contratoStatus(c) }));
    const tot = st.reduce((s, c) => s + +c.valor, 0), pend = st.filter((c) => c.st !== "Pago"), atras = st.filter((c) => c.st === "Atrasado");
    const vencer = pend.filter((c) => c.venc >= t && c.venc <= lim);
    return head("Contratos e cobrança", "Contratos de manutenção ativos e situação das mensalidades.", clientes.length ? btn("data-add-ct", "Novo contrato") : "") + `
      <div class="kpis"><div class="card kpi"><p>Receita mensal</p><strong>${brl(tot)}</strong><small>${st.length} contrato${st.length === 1 ? "" : "s"} ativo${st.length === 1 ? "" : "s"}</small></div>
      <div class="card kpi"><p>A receber</p><strong>${brl(pend.reduce((s, c) => s + +c.valor, 0))}</strong><small>${pend.length} cobrança${pend.length === 1 ? "" : "s"} em aberto</small></div>
      <div class="card kpi"><p>Contratos a vencer</p><strong>${vencer.length}</strong><small>nos próximos 30 dias</small></div>
      <div class="card kpi"><p>Inadimplência</p><strong>${(tot ? (atras.reduce((s, c) => s + +c.valor, 0) / tot) * 100 : 0).toFixed(1).replace(".", ",")}%</strong><small>sobre a receita mensal</small></div></div>
      ${st.length ? `<div class="card urg"><div class="urg-head"><h2>Contratos</h2></div><table><thead><tr><th>Contrato</th><th>Cliente</th><th>Elevadores</th><th>Mensalidade</th><th>Vencimento</th><th>Pagamento</th><th></th></tr></thead><tbody>
      ${st.map((c) => `<tr><td>${c.id}</td><td>${esc(cli(c.cliente).nome)}</td><td>${elevadores.filter((e) => e.cliente === c.cliente).length}</td><td>${brl(c.valor)}</td><td>${br(c.venc)}</td><td>${pill(c.st)}</td><td class="row-actions">${c.st === "Pago" ? `<button class="link-btn" data-next-ct="${c.id}">Gerar próxima cobrança</button>` : `<button class="link-btn" data-pay="${c.id}">Marcar como pago</button>`}<button class="link-btn danger" data-del-ct="${c.id}">Excluir</button></td></tr>`).join("")}
      </tbody></table></div>` : clientes.length ? empty("Nenhum contrato cadastrado.", btn("data-add-ct", "Novo contrato"), "assets/empty-contratos.png") : empty("Cadastre um cliente antes de criar contratos.", `<a href="#clientes" class="btn-new btn-brand">Ir para Clientes</a>`, "assets/empty-contratos.png")}`;
  };

  views.perfil = () => { const p = me() || {};
    return head("Perfil", "Seus dados de acesso e da empresa.") + `<div class="card form-card pf-card"><label class="pf-photo" title="Alterar foto" aria-label="Alterar foto de perfil"><img src="${p.foto || "assets/avatar-default.png"}" alt="Foto de perfil"><span class="pf-edit" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></span><input type="file" accept="image/*" data-photo hidden></label>
      ${p.foto ? `<div class="pf-actions"><button type="button" class="btn-ghost danger" data-photo-del>Remover foto</button></div>` : ""}</div>
      <form class="card form-card" data-form="perfil">
      ${[["nome", "Nome", "text", true], ["usuario", "Usuário", "text", true], ["email", "E-mail", "email", true], ["empresa", "Empresa", "text", false], ["tel", "Telefone", "tel", false]].map(([k, l, t, r]) => `<label class="label"><span>${l}</span><input class="field" type="${t}" name="${k}" value="${esc(p[k])}"${r ? " required" : ""}></label>`).join("")}
      <button class="btn-new">Salvar alterações</button><p class="form-msg" hidden></p></form>
      <form class="card form-card" data-form="senha"><h2 class="form-title">Alterar senha</h2>
      <label class="label"><span>Senha atual</span><input class="field" type="password" name="atual" required></label>
      <label class="label"><span>Nova senha</span><input class="field" type="password" name="nova" minlength="8" required placeholder="Mínimo 8 caracteres"></label>
      <button class="btn-new">Alterar senha</button><p class="form-msg" hidden></p></form>`; };

  views.configuracoes = () => { const c = store.get("config", { push: false, urgente: true, som: true });
    const perm = "Notification" in window ? Notification.permission : "unsupported";
    const tema = window.dashTheme();
    return head("Configurações", "Aparência, notificações e dados da conta.") + `<div class="card form-card"><h2 class="form-title">Aparência</h2><p class="muted">Escolha como o painel aparece para você. A mudança vale só para a área interna.</p>
      <div class="theme-pick" role="radiogroup" aria-label="Tema do painel">${[["claro", "Claro", "light"], ["escuro", "Escuro", "dark"]].map(([v, l, c]) => `<label class="theme-opt"><input type="radio" name="tema" value="${v}" data-theme${tema === v ? " checked" : ""}><span class="theme-prev theme-prev-${c}" aria-hidden="true"><i></i><i></i></span><b>${l}</b></label>`).join("")}</div></div>
      <form class="card form-card" data-form="config"><h2 class="form-title">Notificações</h2>
      ${[["push", "Notificações no navegador para novos chamados"], ["urgente", "Destacar chamados urgentes com alerta na tela"], ["som", "Tocar som ao receber chamado"]].map(([k, l]) => `<label class="switch"><span>${l}</span><input type="checkbox" name="${k}"${c[k] ? " checked" : ""}><i></i></label>`).join("")}
      ${perm === "denied" ? `<p class="muted small">As notificações estão bloqueadas nas permissões do navegador.</p>` : perm === "unsupported" ? `<p class="muted small">Este navegador não suporta notificações.</p>` : ""}
      <button class="btn-new">Salvar</button><p class="form-msg" hidden></p></form>
      <div class="card form-card"><h2 class="form-title">Seus dados</h2><p class="muted">Faça uma cópia de segurança ou transfira seus dados para outro navegador.</p>
      <div class="head-actions wrap"><button class="btn-ghost" data-export>Exportar dados</button><label class="btn-ghost file-btn">Importar dados<input type="file" accept="application/json" data-import hidden></label><button class="btn-ghost danger" data-wipe>Apagar todos os dados</button></div></div>`; };

  // ---------- Abrir chamado (tela pública aberta pelo QR Code) ----------
  function renderAbrir(path) {
    let [owner, id] = path.includes("/") ? path.split("/") : [uid, path];
    const data = (k) => raw.get("u:" + owner + ":" + k, []);
    const els = data("elevadores"), clis = data("clientes"), e = els.find((x) => x.id === id), c = e && clis.find((x) => x.id === e.cliente);
    const v = document.getElementById("view-abrir");
    v.innerHTML = `<div class="abrir-box card pop"><img src="assets/logo-elevastor-azul.png" alt="Elevastor" class="abrir-logo">
      ${e ? `<h1>Abrir chamado</h1><p class="muted">Elevador identificado pelo QR Code:</p><div class="abrir-el"><span class="tag">${esc(e.id)}</span><b>${esc(c ? c.nome : "")}</b><span>${esc(e.local)}</span></div>
      <form data-form="abrir"><label class="label"><span>O que está acontecendo?</span><select class="field" name="ocorrencia">${occ.map((o) => `<option>${o}</option>`).join("")}</select></label>
      <label class="label"><span>Prioridade</span><select class="field" name="prioridade"><option>Urgente</option><option>Alta</option><option selected>Média</option><option>Baixa</option></select></label>
      <label class="label"><span>Seu nome</span><input class="field" name="nome" required placeholder="Nome do solicitante"></label>
      <label class="label"><span>Detalhes (opcional)</span><textarea class="field area" name="obs" rows="3" placeholder="Descreva o problema"></textarea></label>
      <button class="btn-submit">Enviar chamado</button></form>` : `<h1>QR Code inválido</h1><p class="muted">Elevador não encontrado neste dispositivo.</p>`}
      ${owner === uid && uid ? `<a href="#qrcodes" class="link-btn">Voltar ao painel</a>` : ""}</div>`;
    const f = v.querySelector("form");
    f && f.addEventListener("submit", (ev) => { ev.preventDefault(); const d = Object.fromEntries(new FormData(f));
      const list = data("chamados"), ch = { id: nextNum(list, (x) => x.id) + 1000 * !list.length, ocorrencia: d.ocorrencia, cliente: e.cliente, elevador: e.id, prioridade: d.prioridade, status: "Aberto", criado: new Date().toISOString(), tecnico: "A definir", solicitante: d.nome, obs: d.obs, origem: "QR Code" };
      list.unshift(ch); raw.set("u:" + owner + ":chamados", list); if (owner === uid) { chamados = list; notify(ch); }
      v.querySelector(".abrir-box").innerHTML = `<img src="assets/qr-call-icons.png" alt="" class="abrir-ok pop"><h1>Chamado #${ch.id} aberto!</h1><p class="muted">A equipe técnica já foi avisada. Obrigado, ${esc(d.nome)}.</p>${owner === uid ? `<a href="#chamados" class="btn-submit">Ver no painel</a>` : ""}`; });
  }

  function novoChamado(o) {
    const c = { id: chamados.length ? nextNum(chamados, (x) => x.id) : 1001, status: "Aberto", criado: new Date().toISOString(), tecnico: "A definir", origem: "Painel", ...o };
    chamados.unshift(c); save(); return c;
  }

  // ---------- Notificações ----------
  function beep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.setValueAtTime(0.15, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.5); o.start(); o.stop(a.currentTime + 0.5); } catch {} }
  function notify(c) {
    const cfg = store.get("config", { push: false, urgente: true, som: true }), txt = `#${c.id} — ${c.ocorrencia} (${cli(c.cliente).nome})`;
    if (cfg.som) beep();
    if (cfg.urgente && c.prioridade === "Urgente") toast("Chamado urgente: " + txt, "bad");
    else toast("Novo chamado: " + txt);
    if (cfg.push && "Notification" in window && Notification.permission === "granted") new Notification("Elevastor — novo chamado", { body: txt, icon: "assets/favicon-elevastor.png" });
  }
  // Chamados abertos pelo QR Code em outra aba/janela do mesmo navegador
  window.addEventListener("storage", (e) => {
    if (!uid || e.key !== "elevastor:u:" + uid + ":chamados") return;
    const old = new Set(chamados.map((c) => c.id)); loadData(); chamados.filter((c) => !old.has(c.id)).forEach(notify); refresh();
  });

  // ---------- Toast ----------
  const toasts = document.getElementById("toasts");
  function toastUndo(msg, undo) {
    const t = document.createElement("div"); t.className = "toast toast-undo"; t.innerHTML = `<span></span><button type="button">Desfazer</button>`; t.firstChild.textContent = msg;
    let done = false; const end = () => { if (done) return; done = true; t.classList.add("out"); setTimeout(() => t.remove(), 300); };
    t.querySelector("button").onclick = () => { if (done) return; undo(); end(); toast("Item restaurado."); };
    toasts.append(t); setTimeout(end, 6000);
  }
  // Executa uma exclusão guardando uma cópia dos dados para permitir "Desfazer"
  function deleteWithUndo(msg, fn) {
    const snap = JSON.stringify({ clientes, elevadores, chamados, visitas, contratos });
    fn(); save(); refresh();
    toastUndo(msg, () => { const d = JSON.parse(snap); ({ clientes, elevadores, chamados, visitas, contratos } = d); save(); refresh(); });
  }
  function toast(msg, kind = "") { const t = document.createElement("div"); t.className = "toast " + kind; t.textContent = msg; toasts.append(t); setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 300); }, 3500); }

  // ---------- Modal ----------
  const modal = document.getElementById("modal"), mbody = document.getElementById("modal-body");
  const open = (html) => { mbody.innerHTML = html; modal.classList.remove("terms-locked", "terms-read"); const termsX = modal.querySelector(".modal-x"); termsX.disabled = false; termsX.removeAttribute("aria-disabled"); termsX.title = ""; modal.hidden = false; modal.classList.remove("out"); requestAnimationFrame(() => modal.classList.add("in")); const f = mbody.querySelector("input:not([type=hidden]), select, textarea"); f && setTimeout(() => f.focus(), 60); };
  const close = () => { if (modal.hidden || modal.classList.contains("terms-locked")) return; modal.classList.remove("in"); modal.classList.add("out"); setTimeout(() => { modal.hidden = true; modal.classList.remove("out", "terms-read"); }, 320); };
  modal.addEventListener("click", (e) => { if (modal.classList.contains("terms-locked")) return; if (e.target === modal || e.target.closest("[data-close]")) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.classList.contains("terms-locked")) close(); });
  let pendingConfirm = null;
  const confirmBox = (title, text, fn, label = "Excluir") => { pendingConfirm = fn; open(`<h2>${title}</h2><p class="muted">${text}</p><div class="modal-actions"><button class="btn-ghost" data-close>Cancelar</button><button class="btn-new btn-danger" data-confirm>${label}</button></div>`); };

  function modalReset() {
    open(`<h2>Redefinir senha</h2><p class="muted">Informe o e-mail da conta criada neste navegador e escolha uma nova senha.</p><form data-form="reset" class="auth-form">
      <label class="label"><span>E-mail</span><input class="field" type="email" name="email" required></label>
      <label class="label"><span>Nome completo cadastrado</span><input class="field" name="nome" required></label>
      <label class="label"><span>Nova senha</span><input class="field" type="password" name="senha" minlength="8" required></label>
      <button class="btn-new">Redefinir senha</button><p class="form-msg" hidden></p></form>`);
  }

  async function modalQR(id) {
    const e = elev(id), url = qrUrl(id);
    const svg = await withLoader(() => qrSvg(url, 8), "Gerando QR Code..."); if (!svg) return;
    open(`<div class="qr-print" id="qr-print" data-id="${e.id}"><img src="assets/logo-elevastor-azul.png" alt="Elevastor" class="qr-logo logo-light"><img src="assets/logo-elevastor-branca.png" alt="Elevastor" class="qr-logo logo-dark"><div class="qr-big">${svg}</div>
      <p class="qr-cta">Elevador com problema? Escaneie e abra um chamado.</p><span class="tag">${e.id}</span><h3>${esc(cli(e.cliente).nome)}</h3><p class="muted">${esc(e.local)}</p></div>
      <div class="modal-actions"><button class="btn-ghost" data-dl="${id}">Baixar PNG</button><button class="btn-ghost" data-copy="${id}">Copiar link</button><button class="btn-new" data-print>Imprimir etiqueta</button></div>`);
  }
  async function downloadPNG(id) {
    const href = await withLoader(async () => {
      const { n, o, box, dark } = qrModel(qrUrl(id)), s = 12, m = 4, size = (n + m * 2) * s;
      const cv = document.createElement("canvas"); cv.width = size; cv.height = size + 60; const x = cv.getContext("2d");
      x.fillStyle = "#fff"; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = "#000";
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (dark(r, c)) x.fillRect((c + m) * s, (r + m) * s, s, s);
      const img = new Image(); img.src = ELEV_LOGO; await img.decode();
      x.drawImage(img, (o + m) * s, (o + m) * s, box * s, box * s);
      x.fillStyle = "#000"; x.font = 'bold 28px "Google Sans Flex", "Google Sans", Figtree, sans-serif'; x.textAlign = "center"; x.fillText(id, size / 2, size + 30); return cv.toDataURL("image/png");
    }, "Gerando QR Code..."); if (!href) return;
    const a = document.createElement("a"); a.download = `qrcode-${id}.png`; a.href = href; document.body.append(a); a.click(); a.remove(); toast(`QR Code do ${id} baixado.`);
  }
  function printHTML(inner) {
    const w = window.open("", "_blank"); if (!w) return toast("Permita pop-ups para imprimir.", "bad");
    w.document.write(`<html><head><title>QR Codes — Elevastor</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,300..700&family=Figtree:wght@400;500;600;700&display=swap"><style>body{font-family:"Google Sans Flex","Google Sans",Figtree,system-ui,sans-serif;margin:0}.lbl{display:inline-block;width:6.5cm;margin:.4cm;padding:.4cm;border:1px dashed #999;text-align:center;vertical-align:top;page-break-inside:avoid}svg{width:5cm;height:5cm}img{height:14px}h3{margin:.2cm 0 0;font-size:14px}p{margin:.1cm 0;font-size:11px;color:#555}.tag{font-weight:bold}</style></head><body>${inner}<script>onload=()=>print()<\/script></body></html>`);
    w.document.close();
  }
  const label = (e) => `<div class="lbl"><img src="${location.href.split("#")[0].replace(/[^/]*$/, "")}assets/logo-elevastor-azul.png">${qrSvg(qrUrl(e.id), 4)}<p>Escaneie e abra um chamado</p><span class="tag">${e.id}</span><h3>${esc(cli(e.cliente).nome)}</h3><p>${esc(e.local)}</p></div>`;

  const prioSel = (sel = "Média") => `<select class="field" name="prioridade">${["Urgente", "Alta", "Média", "Baixa"].map((p) => `<option${p === sel ? " selected" : ""}>${p}</option>`).join("")}</select>`;
  const elevSel = (sel) => `<select class="field" name="elevador" required>${elevadores.map((e) => `<option value="${e.id}"${e.id === sel ? " selected" : ""}>${e.id} — ${esc(cli(e.cliente).nome)} (${esc(e.local)})</option>`).join("")}</select>`;
  const cliSel = (sel) => `<select class="field" name="cliente" required>${clientes.map((c) => `<option value="${c.id}"${c.id === sel ? " selected" : ""}>${esc(c.nome)}</option>`).join("")}</select>`;
  const blocked = () => { const b = needsBase("abrir chamados ou agendar visitas"); if (b) { open(`<h2>Quase lá</h2>${b.replace("card empty", "empty")}`); return true; } return false; };

  function modalNova() {
    if (blocked()) return;
    open(`<h2>Nova solicitação</h2><form data-form="nova" class="auth-form">
      <label class="label"><span>Elevador</span>${elevSel()}</label>
      <label class="label"><span>Ocorrência</span><select class="field" name="ocorrencia">${occ.map((o) => `<option>${o}</option>`).join("")}</select></label>
      <label class="label"><span>Prioridade</span>${prioSel()}</label>
      <label class="label"><span>Técnico responsável</span><input class="field" name="tecnico" list="tec-list" placeholder="A definir">${tecList()}</label>
      <label class="label"><span>Detalhes</span><textarea class="field area" name="obs" rows="3"></textarea></label>
      <button class="btn-new">Criar chamado</button></form>`);
  }
  function modalElev() {
    if (!clientes.length) return open(`<h2>Cadastrar elevador</h2>${needsBase("cadastrar elevadores").replace("card empty", "empty")}`);
    open(`<h2>Cadastrar elevador</h2><form data-form="elev" class="auth-form">
      <label class="label"><span>Cliente</span>${cliSel()}</label>
      <label class="label"><span>Identificação / local</span><input class="field" name="local" required placeholder="Ex.: Torre B — Social"></label>
      <label class="label"><span>Fabricante / modelo</span><input class="field" name="modelo" required placeholder="Ex.: Atlas Schindler 3300"></label>
      <label class="label"><span>Paradas</span><input class="field" name="paradas" type="number" min="2" value="8" required></label>
      <button class="btn-new">Cadastrar e gerar QR Code</button></form>`);
  }
  function modalCli(id) {
    const c = clientes.find((x) => x.id === id) || {};
    open(`<h2>${id ? "Editar cliente" : "Adicionar novo cliente"}</h2><form data-form="cli" class="auth-form"><input type="hidden" name="id" value="${esc(id || "")}">
      <label class="label"><span>Nome do cliente</span><input class="field" name="nome" required value="${esc(c.nome)}" placeholder="Ex.: Condomínio Bela Vista"></label>
      <label class="label"><span>Administradora / responsável</span><input class="field" name="sindico" required value="${esc(c.sindico)}"></label>
      <label class="label"><span>Telefone</span><input class="field" type="tel" name="tel" required value="${esc(c.tel)}" placeholder="(11) 90000-0000"></label>
      <label class="label"><span>Endereço</span><input class="field" name="end" required value="${esc(c.end)}"></label>
      <label class="label"><span>Plano</span><select class="field" name="plano">${["Completo", "Conservação", "Completo 24h"].map((p) => `<option${p === c.plano ? " selected" : ""}>${p}</option>`).join("")}</select></label>
      <button class="btn-new btn-brand">${id ? "Salvar alterações" : "Adicionar cliente"}</button></form>`);
  }
  function modalVisit(id, data) {
    if (blocked()) return;
    const v = visitas.find((x) => x.id === id) || { data: data || today(), hora: "08:00", tipo: "Preventiva" };
    open(`<h2>${id ? "Visita" : "Agendar visita"}</h2>${id ? `<p class="muted">Status: ${pill(v.status)}</p>` : ""}<form data-form="visit" class="auth-form"><input type="hidden" name="id" value="${esc(id || "")}">
      <label class="label"><span>Elevador</span>${elevSel(v.elevador)}</label>
      <div class="two"><label class="label"><span>Data</span><input class="field" type="date" name="data" required value="${v.data}"></label>
      <label class="label"><span>Horário</span><input class="field" type="time" name="hora" required value="${v.hora}"></label></div>
      <label class="label"><span>Tipo</span><select class="field" name="tipo">${["Preventiva", "Corretiva", "Emergencial"].map((t) => `<option${t === v.tipo ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="label"><span>Técnico</span><input class="field" name="tecnico" required list="tec-list" value="${esc(v.tecnico)}">${tecList()}</label>
      <label class="label"><span>Observações</span><textarea class="field area" name="obs" rows="2">${esc(v.obs)}</textarea></label>
      <button class="btn-new">${id ? "Salvar alterações" : "Agendar"}</button></form>
      ${id ? `<div class="modal-actions">${v.status === "Realizada" ? `<button class="btn-ghost" data-visit-status="${id}">Marcar como prevista</button>` : `<button class="btn-new btn-brand" data-visit-status="${id}">Marcar como realizada</button>`}<button class="btn-ghost danger" data-del-visit="${id}">Excluir</button></div>` : ""}`);
  }
  function modalCt(id) {
    const c = contratos.find((x) => x.id === id) || {};
    open(`<h2>Novo contrato</h2><form data-form="ct" class="auth-form">
      <label class="label"><span>Cliente</span>${cliSel(c.cliente)}</label>
      <label class="label"><span>Mensalidade (R$)</span><input class="field" type="number" name="valor" min="0" step="0.01" required></label>
      <label class="label"><span>Próximo vencimento</span><input class="field" type="date" name="venc" required value="${addDays(today(), 30)}"></label>
      <label class="label"><span>Pagamento</span><select class="field" name="pag"><option>Pendente</option><option>Pago</option></select></label>
      <button class="btn-new">Criar contrato</button></form>`);
  }
  function modalOS(id) {
    const c = chamados.find((x) => x.id === +id); if (!c) return; const e = elev(c.elevador), f = fmtCh(c);
    open(`<h2>Ordem de serviço #${c.id}</h2><dl class="os">
      <dt>Ocorrência</dt><dd>${esc(c.ocorrencia)}</dd><dt>Cliente</dt><dd>${esc(cli(c.cliente).nome)}</dd>
      <dt>Elevador</dt><dd>${esc(c.elevador)}${e ? " — " + esc(e.local) : ""}</dd><dt>Aberto em</dt><dd>${f.data} às ${f.hora}</dd>
      <dt>Origem</dt><dd>${esc(c.origem || "Painel")}${c.solicitante ? " • " + esc(c.solicitante) : ""}</dd>
      ${c.resolvido ? `<dt>Resolvido em</dt><dd>${new Date(c.resolvido).toLocaleString("pt-BR").slice(0, 17)}</dd>` : ""}<dt>Status</dt><dd>${pill(statusOf(c))}</dd></dl>
      <form data-form="os" class="auth-form os-form"><input type="hidden" name="id" value="${c.id}">
      <div class="two"><label class="label"><span>Prioridade</span>${prioSel(c.prioridade)}</label>
      <label class="label"><span>Técnico</span><input class="field" name="tecnico" list="tec-list" value="${esc(c.tecnico === "A definir" ? "" : c.tecnico)}" placeholder="A definir">${tecList()}</label></div>
      <label class="label"><span>Detalhes / anotações</span><textarea class="field area" name="obs" rows="3">${esc(c.obs)}</textarea></label>
      <button class="btn-ghost">Salvar OS</button></form>
      <div class="modal-actions">${c.status === "Resolvido" ? `<button class="btn-ghost" data-reopen="${c.id}">Reabrir</button>` : `<button class="btn-new" data-resolve="${c.id}">Marcar como resolvido</button>`}<button class="btn-ghost danger" data-del-ch="${c.id}">Excluir</button></div>`);
  }

  // ---------- Exportar / importar ----------
  const KEYS = ["clientes", "elevadores", "chamados", "visitas", "contratos", "config", "agendaOrder", "trackClosed", "tema", "elevSeq", "demoSeeded"];
  function exportData() {
    const d = { app: "elevastor", versao: 2, exportado: new Date().toISOString() }; KEYS.forEach((k) => (d[k] = store.get(k, null)));
    const a = document.createElement("a"); a.download = `elevastor-dados-${today()}.json`; a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" })); a.click(); toast("Dados exportados.");
  }
  async function importData(file) {
    await withLoader(async () => {
      try { const d = JSON.parse(await file.text()); if (d.app !== "elevastor") throw 0; KEYS.forEach((k) => d[k] != null && store.set(k, d[k])); loadData(); toast("Dados importados com sucesso."); refresh(); }
      catch { toast("Arquivo inválido.", "bad"); }
    }, "Importando dados...");
  }

  // ---------- Eventos ----------
  let justDragged = false;
  document.addEventListener("click", (ev) => {
    if (ev.target.closest && ev.target.closest("[data-photo-del]")) { const old = me().foto; saveUser({ foto: null }); refresh(); paintUser(); toastUndo("Foto removida.", () => { saveUser({ foto: old }); refresh(); paintUser(); }); return; }
    const vis = ev.target.closest(".day-list .visit");
    if (vis && !justDragged) return modalVisit(vis.dataset.key);
    const mb = ev.target.closest("[data-cli-menu]");
    document.querySelectorAll(".client-menu.open").forEach((m) => { if (!mb || m.previousElementSibling !== mb) m.classList.remove("open"); });
    if (mb) { mb.nextElementSibling.classList.toggle("open"); return; }
    const t = ev.target.closest("button, a"); if (!t) return;
    const d = t.dataset;
    if ("new" in d) modalNova();
    else if ("addElev" in d) modalElev();
    else if ("addCli" in d) modalCli();
    else if (d.editCli) modalCli(d.editCli);
    else if ("addVisit" in d) modalVisit(null, weekOffset ? weekStart() : today());
    else if ("addCt" in d) modalCt();
    else if (d.week) { weekOffset = d.week === "0" ? 0 : weekOffset + +d.week; refresh(); }
    else if (d.qr) modalQR(d.qr);
    else if (d.dl) downloadPNG(d.dl);
    else if (d.copy) { const id = d.copy; copyText(qrUrl(id)).then((ok) => toast(ok ? `Link do ${id} copiado.` : "Não foi possível copiar o link.", ok ? "" : "bad")); }
    else if ("print" in d) printHTML(label(elev(document.getElementById("qr-print").dataset.id)));
    else if ("printAll" in d) withLoader(() => printHTML(elevadores.map(label).join("")), "Gerando QR Codes...");
    else if (d.os) modalOS(d.os);
    else if (d.resolve || d.reopen) { const c = chamados.find((x) => x.id === +(d.resolve || d.reopen)); c.status = d.resolve ? "Resolvido" : "Aberto"; c.resolvido = d.resolve ? new Date().toISOString() : null; save(); close(); toast(d.resolve ? `Chamado #${c.id} resolvido.` : `Chamado #${c.id} reaberto.`); refresh(); }
    else if (d.delCh) confirmBox("Excluir chamado", `O chamado #${d.delCh} será removido permanentemente.`, () => deleteWithUndo("Chamado excluído.", () => { chamados = chamados.filter((x) => x.id !== +d.delCh); }));
    else if (d.pay) withLoader(async () => { const c = contratos.find((x) => x.id === d.pay); c.pag = "Pago"; c.pagoEm = today(); save(); toast(`Pagamento de ${c.id} registrado.`); await refresh(); }, "Registrando pagamento...");
    else if (d.nextCt) withLoader(async () => { const c = contratos.find((x) => x.id === d.nextCt), dt = parse(c.venc); dt.setMonth(dt.getMonth() + 1); c.venc = iso(dt); c.pag = "Pendente"; save(); toast(`Nova cobrança para ${br(c.venc)}.`); await refresh(); }, "Gerando cobrança...");
    else if (d.delCt) confirmBox("Excluir contrato", `O contrato ${d.delCt} será removido.`, () => deleteWithUndo("Contrato excluído.", () => { contratos = contratos.filter((x) => x.id !== d.delCt); }));
    else if (d.delCli) { const n = elevadores.filter((e) => e.cliente === d.delCli).length;
      confirmBox("Excluir cliente", `${esc(cli(d.delCli).nome)} será removido${n ? `, junto com ${n} elevador(es), visitas e contratos vinculados` : ""}. Os chamados ficam no histórico.`, () => deleteWithUndo("Cliente excluído.", () => {
        clientes = clientes.filter((c) => c.id !== d.delCli); elevadores = elevadores.filter((e) => e.cliente !== d.delCli); visitas = visitas.filter((v) => v.cliente !== d.delCli); contratos = contratos.filter((c) => c.cliente !== d.delCli); })); }
    else if (d.delElev) confirmBox("Excluir elevador", `O elevador ${d.delElev} e seu QR Code deixarão de funcionar.`, () => deleteWithUndo("Elevador excluído.", () => { elevadores = elevadores.filter((e) => e.id !== d.delElev); visitas = visitas.filter((v) => v.elevador !== d.delElev); }));
    else if (d.delVisit) confirmBox("Excluir visita", "Esta visita será removida da agenda.", () => deleteWithUndo("Visita excluída.", () => { visitas = visitas.filter((v) => v.id !== d.delVisit); }));
    else if (d.visitStatus) { const v = visitas.find((x) => x.id === d.visitStatus); v.status = v.status === "Realizada" ? "Prevista" : "Realizada"; save(); close(); toast(v.status === "Realizada" ? "Visita marcada como realizada." : "Visita marcada como prevista."); refresh(); }
    else if ("confirm" in d) { const fn = pendingConfirm; pendingConfirm = null; close(); fn && fn(); refresh(); }
    else if ("trackClose" in d) { store.set("trackClosed", true); refresh(); }
    else if ("toggleAll" in d) { ev.preventDefault(); showAll = !showAll; refresh(); }
    else if ("export" in d) exportData();
    else if ("wipe" in d) confirmBox("Excluir conta e apagar dados", "Esta ação excluirá permanentemente sua conta do Elevastor e todos os dados associados no Supabase. Não será possível recuperar o acesso. Deseja continuar?", () => {
      const accountId = uid;
      void withLoader(async () => {
        if (!window.ElevastorDeleteAccount) throw new Error("A exclusão de conta não está disponível. Atualize a página e tente novamente.");
        await window.ElevastorDeleteAccount(accountId);
        KEYS.forEach((k) => raw.del("u:" + accountId + ":" + k));
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key?.startsWith("elevastor:u:" + accountId + ":")) localStorage.removeItem(key);
        }
        const remainingUsers = users().filter((u) => u.id !== accountId);
        raw.set("users", remainingUsers);
        raw.del("session");
        raw.del("remember");
        uid = null;
        try { await window.ElevastorSupabase?.auth.signOut({ scope: "local" }); } catch {}
        location.replace(location.pathname + location.search);
      }, "Apagando dados...");
    }, "Excluir conta e dados");
    else if (d.nav === "inicio") { logout(); }
    else if ("menu" in d) document.getElementById("view-dashboard").classList.toggle("side-open");
    else return;
  });
  document.addEventListener("input", (ev) => { if (ev.target.matches("[data-search]")) { busca = ev.target.value; refresh(); const s = document.querySelector("[data-search]"); s.focus(); s.setSelectionRange(busca.length, busca.length); } });
  document.addEventListener("change", (ev) => {
    if (ev.target.matches && ev.target.matches("[data-photo]")) { const file = ev.target.files[0]; ev.target.value = ""; if (!file || !file.type.startsWith("image/")) return;
      withLoader(() => new Promise((res, rej) => { const img = new Image();
        img.onload = () => { const s = Math.min(img.width, img.height), cv = document.createElement("canvas"); cv.width = cv.height = 256;
          const cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, 256, 256); cx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256); URL.revokeObjectURL(img.src);
          saveUser({ foto: cv.toDataURL("image/jpeg", 0.85) }); toast("Foto de perfil atualizada."); refresh().then(() => { paintUser(); res(); }, rej); };
        img.onerror = () => { URL.revokeObjectURL(img.src); rej(new Error("Imagem inválida")); };
        img.src = URL.createObjectURL(file); }), "Atualizando foto..."); return; }
    if (ev.target.matches("[data-filter]")) { filtro = ev.target.value; refresh(); }
    if (ev.target.matches("[data-import]") && ev.target.files[0]) importData(ev.target.files[0]);
  });
  const msg = (f, text, ok = true) => { const p = f.querySelector(".form-msg"); if (!p) return; p.textContent = text; p.className = "form-msg " + (ok ? "ok" : "err"); p.hidden = false; };
  // Mensagem da tela de carregamento para cada formulário do painel
  const SUBMIT_MSG = { nova: "Criando chamado...", elev: "Gerando QR Code...", cli: "Salvando informações...", visit: "Agendando visita...", ct: "Criando contrato...", os: "Salvando informações...", perfil: "Salvando informações...", senha: "Salvando informações...", reset: "Redefinindo senha...", config: "Salvando informações..." };
  document.addEventListener("submit", async (ev) => {
    const f = ev.target, k = f.dataset.form; if (!k || k === "abrir") return; ev.preventDefault(); const d = Object.fromEntries(new FormData(f));
    // Notificações: a permissão do navegador é pedida antes, para a tela de carregamento não cobrir a escolha
    if (k === "config") { f.querySelectorAll("input[type=checkbox]").forEach((i) => (d[i.name] = i.checked));
      if (d.push && "Notification" in window && Notification.permission === "default") { const p = await Notification.requestPermission(); if (p !== "granted") d.push = false; } }
    await withLoader(async () => {
      if (k === "nova") { const e = elev(d.elevador); const c = novoChamado({ ocorrencia: d.ocorrencia, cliente: e.cliente, elevador: e.id, prioridade: d.prioridade, tecnico: d.tecnico.trim() || "A definir", obs: d.obs }); close(); toast(`Chamado #${c.id} criado.`); location.hash === "#chamados" ? await refresh() : (location.hash = "chamados"); }
      if (k === "elev") { const seq = Math.max(store.get("elevSeq", 0), ...elevadores.map((e) => +e.id.slice(3) || 0)) + 1; store.set("elevSeq", seq); const id = "EL-" + String(seq).padStart(3, "0");
        elevadores.push({ id, cliente: d.cliente, local: d.local.trim(), modelo: d.modelo.trim(), paradas: d.paradas }); save(); await refresh(); await modalQR(id); }
      if (k === "cli") { const data = { nome: d.nome.trim(), sindico: d.sindico.trim(), tel: d.tel.trim(), end: d.end.trim(), plano: d.plano };
        if (d.id) Object.assign(clientes.find((c) => c.id === d.id), data); else clientes.push({ id: "C" + pad(nextNum(clientes, (c) => +c.id.slice(1))), ...data });
        save(); close(); toast(d.id ? "Cliente atualizado." : "Cliente adicionado."); await refresh(); }
      if (k === "visit") { const e = elev(d.elevador), data = { data: d.data, hora: d.hora, tipo: d.tipo, elevador: e.id, cliente: e.cliente, tecnico: d.tecnico.trim(), obs: d.obs };
        if (d.id) Object.assign(visitas.find((v) => v.id === d.id), data); else visitas.push({ id: "V" + Date.now().toString(36), status: "Prevista", ...data });
        save(); close(); toast(d.id ? "Visita atualizada." : "Visita agendada."); if (location.hash !== "#agenda") location.hash = "agenda"; else await refresh(); }
      if (k === "ct") { const y = new Date().getFullYear(), id = `CT-${y}-${pad(nextNum(contratos.filter((c) => c.id.startsWith("CT-" + y)), (c) => +c.id.split("-")[2])).padStart(3, "0")}`;
        contratos.push({ id, cliente: d.cliente, valor: +d.valor, venc: d.venc, pag: d.pag }); save(); close(); toast(`Contrato ${id} criado.`); await refresh(); }
      if (k === "os") { const c = chamados.find((x) => x.id === +d.id); c.prioridade = d.prioridade; c.tecnico = d.tecnico.trim() || "A definir"; c.obs = d.obs; save(); close(); toast(`OS #${c.id} atualizada.`); await refresh(); }
      if (k === "perfil") { const email = d.email.trim().toLowerCase();
        if (users().some((u) => u.email === email && u.id !== uid)) return msg(f, "Este e-mail já está em uso por outra conta.", false);
        saveUser({ nome: d.nome.trim(), usuario: d.usuario.trim(), email, empresa: d.empresa.trim(), tel: d.tel.trim() }); paintUser(); msg(f, "Alterações salvas."); }
      if (k === "senha") { if ((await hash(d.atual)) !== me().hash) return msg(f, "Senha atual incorreta.", false); saveUser({ hash: await hash(d.nova) }); f.reset(); msg(f, "Senha alterada."); }
      if (k === "reset") { const list = users(), u = list.find((x) => x.email === d.email.trim().toLowerCase() && x.nome.trim().toLowerCase() === d.nome.trim().toLowerCase());
        if (!u) return msg(f, "Não encontramos uma conta com esses dados neste navegador.", false); u.hash = await hash(d.senha); raw.set("users", list); close(); toast("Senha redefinida. Entre com a nova senha."); }
      if (k === "config") { store.set("config", d); await refresh(); msg(document.querySelector('[data-form="config"]'), "Configurações salvas."); }
    }, SUBMIT_MSG[k]);
  });

  // Arrastar visitas: reorganiza no mesmo dia ou move para outro dia da semana
  document.addEventListener("pointerdown", (ev) => {
    const card = ev.target.closest(".day-list .visit"); if (!card || ev.button !== 0) return;
    const from = card.parentElement, sx = ev.clientX, sy = ev.clientY, r0 = card.getBoundingClientRect();
    let drag = false, ph, target = from, tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, lastT = 0;
    const follow = (t) => { const dt = Math.min(48, lastT ? t - lastT : 16); lastT = t; const k = 1 - Math.exp(-dt / 55); cx += (tx - cx) * k; cy += (ty - cy) * k; card.style.transform = `translate(${cx}px, ${cy}px)`; raf = requestAnimationFrame(follow); };
    const listAt = (x, y) => { const el = document.elementFromPoint(x, y); const day = el && el.closest(".day"); return day ? day.querySelector(".day-list") : null; };
    const move = (e) => {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!drag) { if (Math.hypot(dx, dy) < 5) return; drag = true;
        ph = document.createElement("div"); ph.className = "visit-ph"; ph.style.height = r0.height + "px"; from.insertBefore(ph, card);
        card.classList.add("dragging"); card.style.width = r0.width + "px"; card.style.left = r0.left + "px"; card.style.top = r0.top + "px"; document.documentElement.classList.add("is-dragging");
        document.body.append(card); raf = requestAnimationFrame(follow); } // fica acima de tudo enquanto é arrastado
      e.preventDefault();
      tx = dx; ty = dy;
      const l = listAt(e.clientX, e.clientY); if (l) target = l;
      document.querySelectorAll(".day.drop-over").forEach((d) => d.classList.remove("drop-over")); target.closest(".day").classList.add("drop-over");
      const empty = target.querySelector(".day-empty"); if (empty) empty.hidden = true;
      document.querySelectorAll(".day-list").forEach((dl) => { const em = dl.querySelector(".day-empty"); if (em && dl !== target) em.hidden = dl.querySelectorAll(".visit:not(.dragging)").length > 0; });
      const sibs = [...target.querySelectorAll(".visit:not(.dragging)")];
      const before = sibs.find((s) => { const r = s.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; }) || null;
      if (ph.parentElement !== target || ph.nextElementSibling !== before) target.insertBefore(ph, before);
    };
    const up = () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up);
      cancelAnimationFrame(raf);
      if (!drag) return; justDragged = true; setTimeout(() => (justDragged = false), 50);
      document.documentElement.classList.remove("is-dragging"); document.querySelectorAll(".day.drop-over").forEach((d) => d.classList.remove("drop-over"));
      target.insertBefore(card, ph); ph.remove(); card.classList.remove("dragging"); card.removeAttribute("style");
      const v = visitas.find((x) => x.id === card.dataset.key), nd = target.dataset.day, o = store.get("agendaOrder", {});
      [from, target].forEach((l) => (o[l.dataset.day] = [...l.querySelectorAll(".visit")].map((x) => x.dataset.key)));
      store.set("agendaOrder", o);
      if (v && v.data !== nd) { v.data = nd; save(); toast(`Visita movida para ${br(nd)}.`); refresh(); } };
    document.addEventListener("pointermove", move, { passive: false }); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
  });

  // Sidebar: recolher/expandir e ajustar largura
  (() => {
    const dash = document.getElementById("view-dashboard"), side = dash.querySelector(".dash-side"), tg = side.querySelector(".dash-toggle"), rz = side.querySelector(".dash-resize");
    const w = raw.get("sideWidth", 236); side.style.setProperty("--side-w", w + "px");
    const setCol = (c) => { dash.classList.toggle("side-collapsed", c); tg.setAttribute("aria-label", c ? "Expandir menu" : "Recolher menu"); raw.set("sideCollapsed", c); };
    setCol(raw.get("sideCollapsed", false));
    tg.addEventListener("click", () => { if (dash.classList.contains("side-open")) return dash.classList.remove("side-open"); setCol(!dash.classList.contains("side-collapsed")); });
    side.addEventListener("click", (e) => { if (e.target.closest(".dash-nav a")) dash.classList.remove("side-open"); });
    dash.querySelector(".side-backdrop").addEventListener("click", () => dash.classList.remove("side-open"));
    rz.addEventListener("pointerdown", (e) => { e.preventDefault(); if (dash.classList.contains("side-collapsed")) setCol(false);
      const left = side.getBoundingClientRect().left; document.documentElement.classList.add("resizing");
      const mv = (m) => { const nw = Math.round(Math.min(420, Math.max(200, m.clientX - left))); side.style.setProperty("--side-w", nw + "px"); raw.set("sideWidth", nw); };
      const up = () => { document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); document.documentElement.classList.remove("resizing"); };
      document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up); });
    rz.addEventListener("dblclick", () => { side.style.setProperty("--side-w", "236px"); raw.set("sideWidth", 236); });
  })();

  function paintUser() { const u = me(); if (!u) return; const a = document.querySelector(".pf-photo img"); if (a) a.src = u.foto || "assets/avatar-default.png"; }

  let current = "dashboard", animNext = true;
  async function refresh() {
    const el = document.querySelector(`[data-panel="${current}"]`); if (!el || !views[current] || !uid) return;
    const html = views[current](); // troca de tela é direta, sem tela de carregamento
    const routed = animNext, prevK = kpiMem[current] || [];
    el.innerHTML = html;
    animNext = false; const anim = false;
    el.classList.toggle("charts-in", anim);
    if (anim) { animateCharts(el); clearTimeout(el._animT); el._animT = setTimeout(() => el.classList.remove("charts-in"), 1400); }
    dropIn(el, routed);
    if (routed) animatePies(el);
    // Valores que mudaram (KPIs) contam do número anterior até o novo
    const ks = [...el.querySelectorAll(".kpi strong")]; kpiMem[current] = ks.map((n) => n.textContent);
    if (!routed) ks.forEach((n, i) => { if (prevK[i] != null && prevK[i] !== n.textContent) tweenValue(n, prevK[i], n.textContent); });
  }
  // A troca de tela é direta, sem animação.
  const DROP_ALL = ".dash-head, .card, .client, .qr-card, .visit", DROP_LEAF = ".kpi, .client, .qr-card, .visit, tbody tr, .empty";
  const seen = {};
  function dropIn(el) { seen[current] = new Set([...el.querySelectorAll(DROP_LEAF)].map((n) => n.outerHTML)); }
  const kpiMem = {};
  const parseNum = (t) => { const m = String(t).match(/^(\D*)(\d[\d.]*(?:,\d+)?)(\D*)$/); return m ? { pre: m[1], dec: (m[2].split(",")[1] || "").length, v: parseFloat(m[2].replace(/\./g, "").replace(",", ".")), suf: m[3] } : null; };
  function tweenValue(n, from, to) {
    const a = parseNum(from), b = parseNum(to);
    if (!a || !b || a.pre !== b.pre || a.suf !== b.suf || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now(), dur = 600, fmt = (v) => b.pre + v.toLocaleString("pt-BR", { minimumFractionDigits: b.dec, maximumFractionDigits: b.dec }) + b.suf;
    n.textContent = fmt(a.v);
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); n.textContent = k < 1 ? fmt(a.v + (b.v - a.v) * e) : to; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  // Animação dos números (KPIs e centro dos gráficos) ao carregar
  function animateCharts(root) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.querySelectorAll(".kpi strong, .pie b").forEach((n) => {
      const txt = n.textContent, m = txt.match(/^(\D*)([\d.]+(?:,\d+)?)(\D*)$/); if (!m) return;
      const dec = (m[2].split(",")[1] || "").length, target = parseFloat(m[2].replace(/\./g, "").replace(",", "."));
      if (!target) return;
      const t0 = performance.now(), dur = 900;
      n.textContent = m[1] + (0).toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3];
      const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3), v = target * e;
        n.textContent = k < 1 ? m[1] + v.toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3] : txt;
        if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }
  // ---------- Tema do painel (claro / escuro), salvo por conta ----------
  window.dashTheme = () => (uid ? store.get("tema", "claro") : "claro");
  window.applyTheme = () => {
    const inside = !document.getElementById("view-dashboard").hidden;
    document.documentElement.classList.toggle("theme-dark", inside && window.dashTheme() === "escuro");
  };
  document.addEventListener("change", (e) => {
    const r = e.target.closest("[data-theme]"); if (!r || !uid) return;
    store.set("tema", r.value); window.applyTheme();
  });

  window.renderDash = (hash) => {
    close();
    if (hash.startsWith("abrir/")) return renderAbrir(hash.slice(6));
    if (current !== hash) { showAll = false; busca = ""; filtro = "Todos"; }
    animNext = true; current = hash; paintUser();
    document.querySelectorAll("[data-panel]").forEach((p) => { const on = p.dataset.panel === hash; p.hidden = !on;  });
    document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === hash));
    document.getElementById("crumb").textContent = PANELS[hash];
    window.applyTheme();
    refresh();
  };
})();
