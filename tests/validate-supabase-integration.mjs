import { readFileSync, existsSync } from "node:fs";
import { strict as assert } from "node:assert";

for (const file of [
  "supabase-config.js",
  "supabase-client.js",
  "supabase-state.js",
  "supabase/migrations/20261210125239_create_elevastor_core_schema.sql",
  "supabase/migrations/20261210140000_harden_functions_and_add_fk_indexes.sql",
  "supabase/functions/public-contact/index.ts",
]) assert.ok(existsSync(file), "Missing " + file);

const schema = readFileSync("supabase/migrations/20261210125239_create_elevastor_core_schema.sql", "utf8");
const hardening = readFileSync("supabase/migrations/20261210140000_harden_functions_and_add_fk_indexes.sql", "utf8");
const client = readFileSync("supabase-client.js", "utf8");
assert.match(schema, /alter table public\.profiles enable row level security/i);
assert.match(hardening, /create table public\.account_states/i);
assert.match(hardening, /users manage own account state/i);
assert.match(client, /createClient/);
assert.match(client, /resetPasswordForEmail/);
assert.match(client, /updateUser\(\{ password \}/);
assert.doesNotMatch(client, /service_role/i);
console.log("Supabase integration files are present and contain the expected security boundaries.");
