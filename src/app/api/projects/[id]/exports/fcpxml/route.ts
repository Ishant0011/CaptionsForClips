import { NextResponse, type NextRequest } from "next/server";
import { hydrateEditorCues } from "@/lib/caption-editor";
import { generateFcpxmlFromCues } from "@/lib/fcpxml";
import { isUuid, noStoreJson } from "@/lib/security/http";
import { checkRateLimit, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return noStoreJson(
      { error: "Supabase is not configured on this server." },
      { status: 503 }
    );
  }

  const { id: projectId } = await context.params;
  if (!isUuid(projectId)) {
    return noStoreJson({ error: "Project not found." }, { status: 404 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return noStoreJson({ error: "Authentication required." }, { status: 401 });
  }

  if (process.env.NEXT_PUBLIC_FCPXML_EXPORT_ENABLED !== "true") {
    return noStoreJson(
      {
        error:
          "Final Cut Pro XML (.fcpxml) export is currently gated pending Mac Final Cut Pro import verification. Use MP4 or SRT export in the meantime.",
      },
      { status: 503 }
    );
  }

  const rate = await checkRateLimit({
    policy: RATE_LIMIT_POLICIES.exportCreate,
    subjectKey: user.id,
    request,
    actorUserId: user.id,
  });
  if (!rate.ok) return rate.response;

  const { searchParams } = new URL(request.url);
  const revisionId = (searchParams.get("revisionId") ?? "").trim();
  const fpsParam = (searchParams.get("fps") ?? "").trim() || null;

  if (!isUuid(revisionId)) {
    return noStoreJson(
      { error: "A valid saved revisionId is required to export FCPXML." },
      { status: 400 }
    );
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, user_id, title, status, duration_ms, preview_width, preview_height")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError || !project || project.user_id !== user.id) {
    return noStoreJson({ error: "Project not found." }, { status: 404 });
  }

  if (project.status !== "ready") {
    return noStoreJson(
      { error: "Project must finish processing before exporting." },
      { status: 409 }
    );
  }

  const { data: revision, error: revError } = await supabase
    .from("caption_revisions")
    .select("id, project_id, user_id, revision_number, cues")
    .eq("id", revisionId)
    .eq("project_id", project.id)
    .maybeSingle();

  if (revError || !revision || revision.user_id !== user.id) {
    return noStoreJson(
      { error: "Saved caption revision not found for this project." },
      { status: 404 }
    );
  }

  const cues = hydrateEditorCues(revision.cues);
  const result = generateFcpxmlFromCues({
    projectTitle: project.title,
    revisionNumber: revision.revision_number,
    cues,
    clipDurationMs: project.duration_ms,
    frameRate: fpsParam,
    width: project.preview_width,
    height: project.preview_height,
  });

  if (!result.ok) {
    return noStoreJson({ error: result.error }, { status: 422 });
  }

  return new NextResponse(result.xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="${result.filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
