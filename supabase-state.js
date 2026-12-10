// Persists the existing dashboard state in a RLS-protected row per authenticated account.
(() => {
  let writeTimer = 0;
  let hydrating = false;

  function keyPrefix(userId) {
    return "elevastor:u:" + userId + ":";
  }

  function snapshot(userId) {
    const prefix = keyPrefix(userId);
    const state = {};
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith(prefix)) state[key.slice(prefix.length)] = localStorage.getItem(key);
    }
    return state;
  }

  async function hydrate(userId) {
    const client = window.ElevastorSupabase?.client;
    if (!client) throw new Error("Cliente Supabase indisponível.");
    hydrating = true;
    try {
      const { data, error } = await client
        .from("account_states")
        .select("state")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      const prefix = keyPrefix(userId);
      for (let i = localStorage.length - 1; i >= 0; i -= 1) {
        const key = localStorage.key(i);
        if (key?.startsWith(prefix)) localStorage.removeItem(key);
      }
      const state = data?.state || {};
      for (const [key, value] of Object.entries(state)) {
        if (typeof value === "string") localStorage.setItem(prefix + key, value);
      }
      return state;
    } finally {
      hydrating = false;
    }
  }

  function schedule(userId) {
    if (!userId || hydrating || !window.ElevastorSupabase?.client) return;
    clearTimeout(writeTimer);
    writeTimer = setTimeout(() => flush(userId).catch((error) => {
      console.error("Unable to persist Elevastor state", error);
    }), 350);
  }

  async function flush(userId) {
    const client = window.ElevastorSupabase?.client;
    if (!client || hydrating) return;
    const { error } = await client.from("account_states").upsert(
      { user_id: userId, state: snapshot(userId), updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
    if (error) throw error;
  }

  window.ElevastorState = { hydrate, schedule, flush };
})();
