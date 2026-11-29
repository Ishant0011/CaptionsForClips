import type { SupabaseClient } from "@supabase/supabase-js";

interface ErasureRequest {
  id: string;
  user_id: string;
  project_id: string | null;
  created_at: string;
  lease_token: string;
  first_sweep_done: boolean;
}

const FINAL_SWEEP_DELAY_MS = 25 * 60 * 60 * 1000;
const BATCH_RETRY_MS = 15_000;

export async function processErasure(supabase: SupabaseClient): Promise<boolean> {
  const { data, error } = await supabase.rpc("claim_erasure");
  if (error) throw new Error("Could not claim a deletion request.");
  const request = (data as ErasureRequest[] | null)?.[0];
  if (!request) return false;

  const { data: objects, error: listError } = await supabase.rpc("erasure_object_names", {
    p_id: request.id,
    p_token: request.lease_token,
  });
  if (listError) throw new Error("Could not list objects for deletion.");

  const keys = (objects as { name: string }[] | null)?.map(({ name }) => name) ?? [];
  if (keys.length) {
    const { error: removeError } = await supabase.storage.from("media").remove(keys);
    if (removeError) throw new Error("Storage deletion will be retried.");
  }

  const queue = supabase.from("erasure_requests");
  if (keys.length || !request.first_sweep_done) {
    const runAfter = keys.length
      ? Date.now() + BATCH_RETRY_MS
      : Math.max(Date.now(), Date.parse(request.created_at) + FINAL_SWEEP_DELAY_MS);
    const { error: scheduleError } = await queue.update({
      run_after: new Date(runAfter).toISOString(),
      lease_token: null,
      lease_until: null,
      first_sweep_done: request.first_sweep_done || keys.length === 0,
    }).eq("id", request.id).eq("lease_token", request.lease_token);
    if (scheduleError) throw new Error("Could not reschedule deletion.");
    return true;
  }

  if (request.project_id === null) {
    const { error: authError } = await supabase.auth.admin.deleteUser(request.user_id);
    if (authError && authError.code !== "user_not_found") {
      throw new Error("Account deletion will be retried.");
    }
  }

  const { error: finishError } = await queue.delete().eq("id", request.id).eq("lease_token", request.lease_token);
  if (finishError) throw new Error("Could not finish the deletion request.");
  return true;
}
