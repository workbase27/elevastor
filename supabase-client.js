// Elevastor Supabase client: browser-safe configuration only.
(() => {
  const config = window.ELEVASTOR_SUPABASE_CONFIG;
  if (!config?.url || !config?.publishableKey || !window.supabase?.createClient) {
    console.error("Supabase client configuration is unavailable.");
    return;
  }

  const client = window.supabase.createClient(config.url, config.publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "elevastor-auth",
    },
  });

  const ready = client.auth.getSession().then(({ data, error }) => {
    if (error) throw error;
    return data.session?.user ?? null;
  });

  async function signIn(email, password) {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data.user;
  }

  async function signUp({ fullName, email, password }) {
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, username: email.split("@")[0] } },
    });
    if (error) throw error;
    return { user: data.user, hasSession: Boolean(data.session) };
  }

  async function signOut() {
    const { error } = await client.auth.signOut();
    if (error) throw error;
  }

  async function updateProfile(userId, patch) {
    const { error } = await client.from("profiles").update(patch).eq("id", userId);
    if (error) throw error;
  }

  async function updatePassword(password) {
    const { error } = await client.auth.updateUser({ password });
    if (error) throw error;
  }

  async function updateEmail(email) {
    const { error } = await client.auth.updateUser({ email });
    if (error) throw error;
  }

  async function requestPasswordReset(email) {
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: location.origin + location.pathname + "#password-recovery",
    });
    if (error) throw error;
  }

  async function submitPublicForm(payload) {
    const response = await fetch(config.url + "/functions/v1/public-contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: config.publishableKey,
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error("Não foi possível enviar sua solicitação.");
  }

  client.auth.onAuthStateChange((event, session) => {
    window.dispatchEvent(new CustomEvent("elevastor:auth-state", {
      detail: { event, user: session?.user ?? null },
    }));
  });

  window.ElevastorSupabase = { client, ready };
  window.ElevastorAuth = { signIn, signUp, signOut, updateProfile, updatePassword, updateEmail, requestPasswordReset };
  window.ElevastorPublicForms = { submit: submitPublicForm };
})();
