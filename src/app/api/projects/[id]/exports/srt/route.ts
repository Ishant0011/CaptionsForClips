import { NextResponse, type NextRequest } from "next/server";
import { hydrateEditorCues } from "@/lib/caption-editor";
import { buildExportFilename, generateSrtFromCues } from "@/lib/exports";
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

  const rate = await checkRateLimit({
    policy: RATE_LIMIT_POLICIES.exportCreate,
    subjectKey: user.id,
    request,
    actorUserId: user.id,
  });
  if (!rate.ok) return rate.response;

  const { searchParams } = new URL(request.url);
  const revisionId = (searchParams.get("revisionId") ?? "").trim();

  if (!isUuid(revisionId)) {
    return noStoreJson(
      { error: "A valid saved revisionId is required to export SRT." },
      { status: 400 }
    );
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, user_id, title, status")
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
  const srtText = generateSrtFromCues(cues);

  if (!srtText) {
    return noStoreJson(
      {
        error:
          "This revision has no captions to export. Add at least one caption before downloading SRT.",
      },
      { status: 422 }
    );
  }

  const filename = buildExportFilename(
    project.title,
    revision.revision_number,
    "srt"
  );

  return new NextResponse(srtText, {
    status: 200,
    headers: {
      "Content-Type": "application/x-subrip; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
