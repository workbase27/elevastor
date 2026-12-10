/* Elevastor + Supabase: autenticação e persistência remota */
(() => {
  const SUPABASE_URL = "https://araffvqmlryztaarucsa.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_XISXgG3fguNR6rl5dhJDZQ_kiV5BPGn";
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  window.ElevastorSupabase = client;
  const $ = (s) => document.querySelector(s);
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  let syncing = false, syncTimer = null;
  const notify = (message, kind = "") => {
    const box = $("#toasts");
    if (typeof window.notice === "function") return window.notice(message, kind);
    if (!box) return alert(message);
    const item = document.createElement("div");
    item.className = "toast " + kind; item.textContent = message; box.append(item);
    setTimeout(() => item.remove(), 4500);
  };
  const errorText = (error) => {
    const messages = {
      "Invalid login credentials": "E-mail ou senha incorretos.",
      "User already registered": "Já existe uma conta com este e-mail.",
      "Password should be at least 6 characters": "A senha deve ter pelo menos 6 caracteres."
    };
    return messages[error?.message] || error?.message || "Não foi possível concluir. Tente novamente.";
  };
  const localUsers = () => { try { return JSON.parse(localStorage.getItem("elevastor:users") || "[]"); } catch { return []; } };
  const activateLocalUser = async (user, remember = true) => {
    const meta = user.user_metadata || {};
    const localUser = {
      id: user.id, nome: meta.full_name || meta.name || user.email?.split("@")[0] || "Usuário",
      email: user.email || "", usuario: meta.username || user.email?.split("@")[0] || "",
      empresa: meta.company_name || "", tel: meta.phone || "", criado: user.created_at,
      supabase: true
    };
    const users = localUsers();
    const index = users.findIndex((u) => u.id === user.id);
    if (index < 0) users.push(localUser); else users[index] = { ...users[index], ...localUser };
    localStorage.setItem("elevastor:users", JSON.stringify(users));
    localStorage.setItem("elevastor:session", JSON.stringify(user.id));
    localStorage.setItem("elevastor:remember", remember ? "true" : "false");
    try { sessionStorage.setItem("elevastor:alive", "1"); } catch {}
    await client.from("profiles").upsert({
      id: user.id, full_name: localUser.nome, username: localUser.usuario,
      company_name: localUser.empresa || null, phone: localUser.tel || null
    }, { onConflict: "id" });
    await restoreCloudData(user.id);
    try { sessionStorage.setItem("elevastor:cloud-restored:" + user.id, "1"); } catch {}
    location.replace(location.pathname + location.search + "#dashboard");
    location.reload();
  };
  const snapshot = (userId) => {
    const prefix = "elevastor:u:" + userId + ":";
    const appData = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(prefix)) {
        try { appData[key.slice(prefix.length)] = JSON.parse(localStorage.getItem(key)); }
        catch { appData[key.slice(prefix.length)] = localStorage.getItem(key); }
      }
    }
    return appData;
  };
  async function restoreCloudData(userId) {
    const { data, error } = await client.from("user_settings").select("preferences").eq("user_id", userId).maybeSingle();
    if (error) { console.error("Supabase restore:", error); return; }
    const pendingKey = "elevastor:u:" + userId + ":demoCleanupPendingV1";
    if (localStorage.getItem(pendingKey) === "true") {
      const preferences = { ...(data?.preferences || {}), appData: {} };
      const { error: clearError } = await client.from("user_settings").upsert({
        user_id: userId, preferences, updated_at: new Date().toISOString()
      }, { onConflict: "user_id" });
      if (clearError) { console.error("Supabase demo cleanup:", clearError); return; }
      localStorage.removeItem(pendingKey);
      return;
    }
    const appData = data?.preferences?.appData || {};
    Object.entries(appData).forEach(([key, value]) => {
      localStorage.setItem("elevastor:u:" + userId + ":" + key, JSON.stringify(value));
    });
  }
  window.ElevastorClearCloudData = async () => {
    const { data: { user } } = await client.auth.getUser();
    if (!user) return;
    const { data, error } = await client.from("user_settings").select("preferences").eq("user_id", user.id).maybeSingle();
    if (error) { console.error("Supabase clear:", error); return; }
    const preferences = { ...(data?.preferences || {}), appData: {} };
    const { error: saveError } = await client.from("user_settings").upsert({
      user_id: user.id, preferences, updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
    if (saveError) console.error("Supabase clear:", saveError);
  };
  window.ElevastorDeleteAccount = async (expectedUserId) => {
    const { data: { user }, error: userError } = await client.auth.getUser();
    if (userError || !user || user.id !== expectedUserId) {
      throw new Error("Não foi possível validar a conta conectada. Entre novamente e tente outra vez.");
    }
    const { data, error } = await client.functions.invoke("delete-account", { method: "POST" });
    if (error) {
      let message = error.message || "Falha ao excluir a conta.";
      try {
        const payload = await error.context?.json?.();
        if (payload?.error) message = payload.error;
      } catch {}
      throw new Error(message);
    }
    if (!data?.success) throw new Error(data?.error || "A exclusão da conta não foi confirmada pelo servidor.");
    return true;
  };
  async function syncCloudData() {
    if (syncing) return;
    const { data: { user } } = await client.auth.getUser();
    if (!user) return;
    syncing = true;
    try {
      const { error } = await client.from("user_settings").upsert({
        user_id: user.id, preferences: { appData: snapshot(user.id) }, updated_at: new Date().toISOString()
      }, { onConflict: "user_id" });
      if (error) throw error;
    } catch (error) { console.error("Supabase sync:", error); }
    finally { syncing = false; }
  }
  const scheduleSync = () => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncCloudData, 700);
  };
  const originalSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function(key, value) {
    originalSetItem.call(this, key, value);
    if (this === localStorage && /^elevastor:u:[^:]+:/.test(String(key))) scheduleSync();
    if (this === localStorage && String(key) === "elevastor:users") {
      try {
        const uid = JSON.parse(localStorage.getItem("elevastor:session") || "null");
        const user = JSON.parse(value || "[]").find((item) => item.id === uid);
        if (user?.supabase) client.from("profiles").update({
          full_name: user.nome, username: user.usuario || null,
          company_name: user.empresa || null, phone: user.tel || null, updated_at: new Date().toISOString()
        }).eq("id", uid).then(({ error }) => { if (error) console.error("Profile sync:", error); });
      } catch {}
    }
  };
  window.addEventListener("beforeunload", () => { if (syncTimer) { clearTimeout(syncTimer); syncCloudData(); } });
  const submitLead = async (form) => {
    const name = form.nome.value.trim(), contact = form.email.value.trim();
    if (name.length < 2 || contact.length < 5) return notify("Confira seu nome e contato.", "bad");
    const email = emailPattern.test(contact) ? contact.toLowerCase() : null;
    const { error } = await client.from("leads").insert({ full_name: name, email, contact });
    if (error) { console.error(error); return notify("Não foi possível enviar seus dados. Tente novamente.", "bad"); }
    form.reset();
    const success = form.nextElementSibling;
    if (success?.classList.contains("lead-success")) { form.hidden = true; success.hidden = false; }
    else notify("Recebemos suas informações. Em breve entraremos em contato.", "ok");
  };
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form.matches("[data-lead]")) return;
    event.preventDefault(); event.stopImmediatePropagation();
    submitLead(form);
  }, true);
  document.addEventListener("submit", async (event) => {
    const form = event.target;
    if (!form.matches("#form-suporte")) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const full_name = form.nome.value.trim(), contact = form.contato.value.trim(), message = form.problema.value.trim();
    if (full_name.length < 2 || contact.length < 5 || message.length < 10) return notify("Preencha todos os campos corretamente.", "bad");
    const { error } = await client.from("support_requests").insert({
      full_name, email: emailPattern.test(contact) ? contact.toLowerCase() : null, contact, message
    });
    if (error) { console.error(error); return notify("Não foi possível enviar a solicitação. Tente novamente.", "bad"); }
    form.reset();
    const confirmation = form.querySelector(".support-confirmation");
    if (confirmation) confirmation.hidden = false;
  }, true);
  document.addEventListener("submit", async (event) => {
    const form = event.target;
    if (!form.matches("#form-login, #form-cadastro")) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const isSignup = form.id === "form-cadastro";
    const email = form.email.value.trim().toLowerCase(), password = form.senha.value;
    const button = form.querySelector('[type="submit"]');
    if (isSignup && form.confirmar_senha.value !== password) return notify("As senhas não coincidem.", "bad");
    if (button) button.disabled = true;
    try {
      const result = isSignup
        ? await client.auth.signUp({ email, password, options: { data: {
            full_name: form.nome.value.trim(), username: email.split("@")[0]
          } } })
        : await client.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (isSignup && !result.data.session) {
        notify("Cadastro iniciado! Confirme seu e-mail para ativar a conta.", "ok");
        return;
      }
      if (result.data.user) await activateLocalUser(result.data.user, isSignup || form.lembrar.checked);
    } catch (error) { notify(errorText(error), "bad"); }
    finally { if (button) button.disabled = false; }
  }, true);
  document.addEventListener("click", async (event) => {
    const google = event.target.closest("[data-google]");
    if (google) {
      event.preventDefault(); event.stopImmediatePropagation();
      const { error } = await client.auth.signInWithOAuth({
        provider: "google", options: { redirectTo: location.origin + location.pathname + "#dashboard" }
      });
      if (error) notify(errorText(error), "bad");
      return;
    }
    const forgot = event.target.closest("#forgot");
    if (forgot) {
      event.preventDefault(); event.stopImmediatePropagation();
      const email = $("#form-login")?.email.value.trim();
      if (!email || !emailPattern.test(email)) return notify("Informe seu e-mail no campo de acesso primeiro.", "bad");
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      notify(error ? errorText(error) : "Enviamos um link para redefinir sua senha.", error ? "bad" : "ok");
    }
  }, true);
  client.auth.getSession().then(async ({ data, error }) => {
    if (error) console.error(error);
    const user = data?.session?.user;
    if (user) {
      const current = JSON.parse(localStorage.getItem("elevastor:session") || "null");
      if (current !== user.id) await activateLocalUser(user, localStorage.getItem("elevastor:remember") !== "false");
      else {
        const marker = "elevastor:cloud-restored:" + user.id;
        const cleanupPending = localStorage.getItem("elevastor:u:" + user.id + ":demoCleanupPendingV1") === "true";
        try {
          if (cleanupPending || !sessionStorage.getItem(marker)) {
            await restoreCloudData(user.id);
            sessionStorage.setItem(marker, "1");
            if (!cleanupPending) location.reload();
          }
        } catch { await restoreCloudData(user.id); }
      }
    }
  });
  client.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") {
      localStorage.removeItem("elevastor:session");
      location.replace(location.pathname + location.search + "#inicio");
      location.reload();
    }
  });
  window.addEventListener("hashchange", async () => {
    if (location.hash === "#inicio") {
      const { data: { session } } = await client.auth.getSession();
      if (session) await client.auth.signOut();
    }
  });
})();