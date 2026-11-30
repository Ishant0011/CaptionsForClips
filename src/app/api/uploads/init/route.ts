import { randomUUID } from "crypto";
import type { NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  isUuid,
  noStoreJson,
  readBoundedJson,
  validateSameOrigin,
} from "@/lib/security/http";
import { checkRateLimit, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";
import {
  MAX_DURATION_MINUTES,
  MAX_UPLOAD_BYTES,
  MEDIA_BUCKET,
  deriveProjectTitle,
  validateUploadFile,
  type UploadInitResponse,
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

  // 1. Server-verified authentication
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return noStoreJson({ error: "Authentication required." }, { status: 401 });
  }



  const account = await supabase.rpc("current_account_active");
  if (account.error) return noStoreJson({ error: "Could not verify account access." }, { status: 503 });
  if (account.data !== true) return noStoreJson({ error: "Account access is blocked." }, { status: 403 });
  const rate = await checkRateLimit({
    policy: RATE_LIMIT_POLICIES.uploadInit,
    subjectKey: user.id,
    request,
    actorUserId: user.id,
  });
  if (!rate.ok) return rate.response;

  const parsed = await readBoundedJson<{
    requestId?: string;
    title?: string;
    filename?: string;
    mimeType?: string;
    sizeBytes?: number;
  }>(request, 16 * 1024);
  if (!parsed.ok) {
    return noStoreJson({ error: parsed.error }, { status: parsed.status });
  }
  const body = parsed.data;

  const validation = validateUploadFile({
    filename: typeof body.filename === "string" ? body.filename : "",
    mimeType: typeof body.mimeType === "string" ? body.mimeType : "",
    sizeBytes: typeof body.sizeBytes === "number" ? body.sizeBytes : -1,
  });

  if (!validation.ok) {
    return noStoreJson({ error: validation.error }, { status: 400 });
  }

  const projectTitle =
    typeof body.title === "string" && body.title.trim().length > 0
      ? body.title.trim().slice(0, 120)
      : deriveProjectTitle(validation.sanitizedFilename);

  let admin;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return noStoreJson(
      { error: "Upload service is temporarily unavailable." },
      { status: 503 }
    );
  }

  if (!isUuid(body?.requestId)) {
    return noStoreJson({ error: "A valid upload request ID is required." }, { status: 400 });
  }

  const { data, error } = await admin.rpc("reserve_upload_allocation", {
    p_user_id: user.id,
    p_request_id: body.requestId,
    p_project_id: randomUUID(),
    p_asset_id: randomUUID(),
    p_title: projectTitle,
    p_extension: validation.extension,
    p_filename: validation.sanitizedFilename,
    p_mime_type: validation.mimeType,
    p_bytes: validation.sizeBytes,
  });
  if (error) {
    return noStoreJson(
      { error: error.code === "22023" ? "Select the file again to start a new allocation." : "Could not reserve upload capacity." },
      { status: error.code === "22023" ? 409 : 503 }
    );
  }
  if (!data) {
    return noStoreJson({ error: "Upload budget reached. Try again later." }, { status: 429 });
  }
  const { projectId, assetId, objectKey } = data as Pick<UploadInitResponse, "projectId" | "assetId" | "objectKey">;


  const response: UploadInitResponse = {
    projectId,
    assetId,
    bucket: MEDIA_BUCKET,
    objectKey,
    mimeType: validation.mimeType,
    expectedSizeBytes: validation.sizeBytes,
    tusEndpoint: `/api/uploads/${assetId}/chunks`,
    maxUploadBytes: MAX_UPLOAD_BYTES,
    maxDurationMinutes: MAX_DURATION_MINUTES,
  };

  return noStoreJson(response, { status: 201 });
}
