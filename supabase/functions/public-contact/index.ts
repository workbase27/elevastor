import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN") || "";
const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

function cors(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin && origin === allowedOrigin ? origin : "null",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Vary": "Origin",
  };
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  const headers = cors(origin);
  if (!allowedOrigin || origin !== allowedOrigin) {
    return new Response("Forbidden", { status: 403, headers });
  }
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers });
  if (!supabaseUrl || !serviceRoleKey) return new Response("Server configuration error", { status: 500, headers });

  try {
    const body = await request.json();
    const kind = body?.kind;
    const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response("Invalid request", { status: 400, headers });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const values = kind === "support"
      ? { full_name: fullName, email, message }
      : { full_name: fullName, email };
    if (kind === "support" && (message.length < 10 || message.length > 4000)) {
      return new Response("Invalid request", { status: 400, headers });
    }
    if (kind !== "lead" && kind !== "support") return new Response("Invalid request", { status: 400, headers });

    const { error } = await admin.from(kind === "lead" ? "leads" : "support_requests").insert(values);
    if (error) throw error;
    return new Response(JSON.stringify({ ok: true }), {
      status: 201,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch {
    return new Response("Invalid request", { status: 400, headers });
  }
});
