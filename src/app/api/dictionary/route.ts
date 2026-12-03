import type { NextRequest } from "next/server";
import {
  noStoreJson,
  readBoundedJson,
  validateSameOrigin,
} from "@/lib/security/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const MAX_TERMS_PER_USER = 100;

export async function GET() {
  if (!isSupabaseConfigured()) {
    return noStoreJson(
      { error: "Supabase is not configured on this server." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return noStoreJson({ error: "Authentication required." }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("brand_dictionary_terms")
    .select("id, spoken_term, preferred_term, created_at, updated_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(MAX_TERMS_PER_USER);

  if (error) {
    if (error.code === "42P01" || error.message?.includes("brand_dictionary_terms")) {
      return noStoreJson(
        {
          error:
            "Brand dictionary table is not migrated yet. Apply migration 20261203000100_phase4_brand_dictionary.sql.",
          code: "dictionary_not_migrated",
        },
        { status: 503 }
      );
    }
    return noStoreJson(
      { error: "Could not load brand dictionary." },
      { status: 500 }
    );
  }

  return noStoreJson({ terms: data ?? [] });
}

export async function POST(request: NextRequest) {
  const originCheck = validateSameOrigin(request);
  if (!originCheck.ok) {
    return noStoreJson(
      { error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  if (!isSupabaseConfigured()) {
    return noStoreJson(
      { error: "Supabase is not configured on this server." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return noStoreJson({ error: "Authentication required." }, { status: 401 });
  }

  const parsed = await readBoundedJson<{
    spokenTerm?: unknown;
    preferredTerm?: unknown;
  }>(request, 4096);
  if (!parsed.ok) {
    return noStoreJson({ error: parsed.error }, { status: parsed.status });
  }

  const spoken =
    typeof parsed.data.spokenTerm === "string"
      ? parsed.data.spokenTerm.trim()
      : "";
  const preferred =
    typeof parsed.data.preferredTerm === "string"
      ? parsed.data.preferredTerm.trim()
      : "";

  if (!spoken || spoken.length > 80 || !preferred || preferred.length > 80) {
    return noStoreJson(
      { error: "Both spoken and preferred terms must be 1 to 80 characters." },
      { status: 400 }
    );
  }

  const { count } = await supabase
    .from("brand_dictionary_terms")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  if (typeof count === "number" && count >= MAX_TERMS_PER_USER) {
    return noStoreJson(
      { error: `Brand dictionary supports up to ${MAX_TERMS_PER_USER} entries.` },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("brand_dictionary_terms")
    .insert({
      user_id: user.id,
      spoken_term: spoken,
      preferred_term: preferred,
    })
    .select("id, spoken_term, preferred_term, created_at, updated_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      return noStoreJson(
        { error: `An entry for "${spoken}" already exists in your dictionary.` },
        { status: 409 }
      );
    }
    if (error.code === "42P01" || error.message?.includes("brand_dictionary_terms")) {
      return noStoreJson(
        {
          error:
            "Brand dictionary table is not migrated yet. Apply migration 20261203000100_phase4_brand_dictionary.sql.",
          code: "dictionary_not_migrated",
        },
        { status: 503 }
      );
    }
    return noStoreJson(
      { error: "Could not save dictionary term." },
      { status: 500 }
    );
  }

  return noStoreJson({ term: data }, { status: 201 });
}
