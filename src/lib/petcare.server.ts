import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

type Db = SupabaseClient<Database>;

/** Publishable-key client for public reads; RLS limits it to what signed-out visitors may see. */
export function createPublicClient(): Db {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Layanan data belum tersedia");
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export async function isAdmin(supabase: Db, userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) {
    console.error("has_role failed", error);
    throw new Error("Tidak bisa memeriksa hak akses");
  }
  return data === true;
}

export async function assertAdmin(supabase: Db, userId: string): Promise<void> {
  if (!(await isAdmin(supabase, userId))) throw new Error("Halaman ini hanya untuk admin");
}

/** Logs the provider error and throws a message that is safe to show. */
export function fail(context: string, error: unknown, message: string): never {
  console.error(context, error);
  throw new Error(message);
}
