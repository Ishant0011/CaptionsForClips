import type { NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  isUuid,
  noStoreJson,
  readBoundedJson,
  validateSameOrigin,
} from "@/lib/security/http";
import { checkRateLimit, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";
import {
  MAX_UPLOAD_BYTES,
  MEDIA_BUCKET,
  type UploadCompleteResponse,
} from "@/lib/uploads";

export async function POST(request: NextRequest) {
  if (process.env.CLIPCAPTIONS_UPLOADS_ENABLED !== "true") {
    return noStoreJson({ error: "Uploads are temporarily paused." }, { status: 503 });
  }
  if (!isSupabaseConfigured()) {
    return noStoreJson(
      { error: "Supabase is not configured on this server." },
      { status: 503 }
    );
  }

  const originCheck = validateSameOrigin(request);
  if (!originCheck.ok) {
    return noStoreJson({ error: "Cross-origin request rejected." }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return noStoreJson({ error: "Authentication required." }, { status: 401 });
  }



  const rate = await checkRateLimit({
    policy: RATE_LIMIT_POLICIES.uploadComplete,
    subjectKey: user.id,
    request,
    actorUserId: user.id,
  });
  if (!rate.ok) return rate.response;

  const parsed = await readBoundedJson<{
    projectId?: string;
    assetId?: string;
    objectKey?: string;
  }>(request, 16 * 1024);
  if (!parsed.ok) {
    return noStoreJson({ error: parsed.error }, { status: parsed.status });
  }
  const body = parsed.data;

  const projectId = typeof body.projectId === "string" ? body.projectId.trim() : "";
  const assetId = typeof body.assetId === "string" ? body.assetId.trim() : "";
  const objectKey = typeof body.objectKey === "string" ? body.objectKey.trim() : "";

  if (!isUuid(projectId) || !isUuid(assetId) || !objectKey || objectKey.length > 512) {
    return noStoreJson(
      { error: "Valid projectId, assetId, and objectKey are required." },
      { status: 400 }
    );
  }

  // 1. Server-verified ownership via RLS-scoped read + explicit user_id check
  const { data: asset, error: assetError } = await supabase
    .from("media_assets")
    .select(
      "id, project_id, user_id, bucket_id, object_key, expected_size_bytes, verified_size_bytes, mime_type, status, completed_at"
    )
    .eq("id", assetId)
    .maybeSingle();

  if (assetError || !asset || asset.user_id !== user.id) {
    return noStoreJson({ error: "Media asset not found." }, { status: 404 });
  }

  // 2. Verify expected project & server-assigned object key
  if (asset.project_id !== projectId || asset.object_key !== objectKey) {
    return noStoreJson(
      { error: "Upload key or project mismatch." },
      { status: 400 }
    );
  }

  const { data: project, error: projectFetchError } = await supabase
    .from("projects")
    .select("id, title, status, user_id")
    .eq("id", projectId)
    .maybeSingle();

  if (projectFetchError || !project || project.user_id !== user.id) {
    return noStoreJson({ error: "Project not found." }, { status: 404 });
  }

  let admin;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return noStoreJson(
      { error: "Storage verification service is temporarily unavailable." },
      { status: 503 }
    );
  }

  let verifiedSize = asset.verified_size_bytes ?? asset.expected_size_bytes;
  let token: string | null = null;
  if (asset.status !== "uploaded") {
    const args = { p_user: user.id, p_asset: asset.id };
    const claim = await admin.rpc("upload_publication_claim", args);
    if (claim.error) return noStoreJson({ error: "Could not claim upload publication." }, { status: 503 });
    if (!claim.data) return noStoreJson({ error: "Upload is unfinished, paused, or already being finalized." }, { status: 409 });
    token = claim.data.token;
    const publicationId: string = claim.data.publicationId;
    const bucket = admin.storage.from(MEDIA_BUCKET);

    if (claim.data.mayWrite) {
      const start = await admin.rpc("upload_publication_start", { ...args, p_token: token });
      if (start.error || start.data !== true) return noStoreJson({ error: "Upload publication paused or changed." }, { status: 409 });

      let offset = 0;
      const stream = new ReadableStream<Uint8Array>({
        async pull(controller) {
          if (offset === asset.expected_size_bytes) {
            controller.close();
            return;
          }
          const { data, error } = await admin.rpc("upload_publication_read", {
            ...args, p_token: token, p_offset: offset,
          });
          if (error || !data?.chunk) throw new Error("Upload chunk unavailable.");
          const bytes = Buffer.from(data.chunk, "base64");
          if (!bytes.length || bytes.length > asset.expected_size_bytes - offset) {
            throw new Error("Invalid stored chunk.");
          }
          offset += bytes.length;
          controller.enqueue(bytes);
        },
      });
      await bucket.upload(asset.object_key, stream, {
        contentType: asset.mime_type, upsert: false, cacheControl: "0",
        metadata: { publicationId },
      }).catch(() => undefined);
    }

    const { data: stored } = await bucket.info(asset.object_key);
    if (!stored) return noStoreJson({ error: "Storage outcome is unconfirmed. Retry verification later." }, { status: 503 });
    const metadata = stored.metadata as Record<string, unknown> | undefined;
    if (!stored.id || metadata?.publicationId !== publicationId ||
        typeof stored.size !== "number" || stored.size !== asset.expected_size_bytes || stored.size > MAX_UPLOAD_BYTES) {
      return noStoreJson({ error: "Stored upload does not match its publication record." }, { status: 409 });
    }
    verifiedSize = stored.size;
  }

  const { data: rpcData, error: rpcError } = await admin.rpc("upload_publication_finish", {
    p_user: user.id, p_project: project.id, p_asset: asset.id, p_token: token, p_bytes: verifiedSize,
  });

  if (rpcError?.code === "22023") {
    return noStoreJson({ error: "Upload cannot be finalized. Its reservation may have expired." }, { status: 409 });
  }
  if (!rpcData && !rpcError) return noStoreJson({ error: "Upload changed before completion." }, { status: 409 });
  if (rpcError) {
    return noStoreJson(
      { error: "Failed to finalize upload and enqueue processing job." },
      { status: 500 }
    );
  }

  const result = rpcData as {
    idempotent: boolean;
    project: UploadCompleteResponse["project"];
    asset: UploadCompleteResponse["asset"];
    job: NonNullable<UploadCompleteResponse["job"]>;
  };

  const payload: UploadCompleteResponse = {
    status: "uploaded",
    idempotent: Boolean(result.idempotent),
    project: result.project,
    asset: result.asset,
    job: result.job,
  };

  return noStoreJson(payload, { status: 200 });
}
