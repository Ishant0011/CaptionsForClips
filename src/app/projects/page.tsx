import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ProjectsList } from "@/components/ProjectsList";
import { PRIVATE_PAGE_ROBOTS } from "@/lib/site";
import {
  createSupabaseServerClient,
  getVerifiedUser,
} from "@/lib/supabase/server";
import { MEDIA_BUCKET, type ProjectWithMedia } from "@/lib/uploads";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Projects",
  description: "Your private ClipCaptions projects, processing stages, and caption editors.",
  robots: PRIVATE_PAGE_ROBOTS,
};

export default async function ProjectsPage() {
  const user = await getVerifiedUser();
  if (!user) {
    redirect("/login?next=/projects");
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("projects")
    .select(
      "id, user_id, title, status, media_kind, duration_ms, preview_object_key, preview_mime_type, preview_width, preview_height, active_revision_id, last_error_code, last_error_message, created_at, updated_at, media_assets(id, project_id, user_id, bucket_id, object_key, original_filename, mime_type, expected_size_bytes, verified_size_bytes, status, media_kind, duration_ms, width, height, rotation_deg, has_audio, completed_at, created_at, updated_at), ingest_jobs(id, project_id, media_asset_id, user_id, status, stage_message, attempt_count, max_attempts, error_code, error_message, started_at, completed_at, created_at, updated_at), caption_revisions!caption_revisions_project_id_fkey(id, project_id, user_id, revision_number, source, speech_status, language, style, words, cues, created_at), export_jobs(id, project_id, revision_id, revision_number, format, resolution_tier, status, output_filename, output_size_bytes, output_width, output_height, created_at, completed_at)"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const rawProjects = (data ?? []) as ProjectWithMedia[];
  const projects = await Promise.all(
    rawProjects.map(async (project) => {
      const primaryAsset = project.media_assets?.[0] ?? null;
      const isAudio =
        project.media_kind === "audio" ||
        primaryAsset?.mime_type?.startsWith("audio/");
      if (isAudio) {
        return { ...project, thumbnail_url: null };
      }

      const key =
        project.preview_object_key ||
        (primaryAsset?.status === "uploaded" ? primaryAsset.object_key : null);
      if (!key) {
        return { ...project, thumbnail_url: null };
      }

      const { data: signed } = await supabase.storage
        .from(MEDIA_BUCKET)
        .createSignedUrl(key, 300);

      return { ...project, thumbnail_url: signed?.signedUrl ?? null };
    })
  );

  return (
    <div className="min-h-screen overflow-x-clip bg-[#101116] text-[#F3F1F7]">
      <AppHeader userEmail={user.email ?? "Signed in"} activeNav="projects" />

      <main className="mx-auto max-w-[1280px] px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
        <ProjectsList initialProjects={projects} userId={user.id} />
      </main>
    </div>
  );
}
