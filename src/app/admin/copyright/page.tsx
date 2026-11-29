import Link from "next/link";
import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireOwnerAdmin } from "@/lib/security/admin-guard";
import { recordAuditEvent } from "@/lib/security/audit";
import { isUuid } from "@/lib/security/http";

export const dynamic = "force-dynamic";
export const metadata = { title: "Copyright inbox", robots: { index: false, follow: false } };

async function updateStatus(form: FormData) {
  "use server";
  const owner = await requireOwnerAdmin({ resource: "copyright.status", requireFreshMfaSeconds: 900 });
  if (!owner.ok) throw new Error("Fresh owner MFA is required.");
  const id = form.get("id");
  const status = form.get("status");
  if (typeof id !== "string" || !isUuid(id) || (status !== "reviewing" && status !== "resolved")) {
    throw new Error("Invalid case update.");
  }
  const { data, error } = await createSupabaseAdminClient().from("copyright_reports")
    .update({ status }).eq("id", id).select("id").maybeSingle();
  if (error || !data) throw new Error("Unable to update the case.");
  await recordAuditEvent({
    eventType: "copyright.status", outcome: "allowed", actorUserId: owner.user.id,
    targetResource: "copyright_report", metadata: { status },
  });
  revalidatePath("/admin/copyright");
}

export default async function CopyrightInboxPage() {
  const owner = await requireOwnerAdmin({ resource: "PAGE /admin/copyright" });
  if (!owner.ok) return <main className="p-8">{owner.error}</main>;

  const { data, error } = await createSupabaseAdminClient().from("copyright_reports")
    .select("id, reporter_email, reporter_name, kind, details, received_at, status")
    .neq("status", "resolved").order("received_at", { ascending: true }).limit(50);

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-5 py-10">
      <Link href="/admin" className="underline">Security console</Link>
      <h1 className="text-3xl font-bold">Copyright inbox</h1>
      <p className="text-ink-secondary">Showing up to 50 unresolved reports, oldest first. Verify the report and record the case outcome before resolving it.</p>
      {error && <p role="alert">Reports could not be loaded.</p>}
      {!error && !data?.length && <p>No unresolved reports.</p>}
      {data?.map((report) => (
        <article key={report.id} className="space-y-2 rounded-xl border border-ink/15 bg-panel p-5">
          <h2 className="text-lg font-bold">{report.kind === "counter_notice" ? "Counter-notice" : "Copyright notice"}</h2>
          <p className="break-all text-sm text-ink-secondary">{report.id} · {report.status} · {new Date(report.received_at).toISOString()}</p>
          <p className="break-all">{report.reporter_name} · {report.reporter_email}</p>
          <p className="whitespace-pre-wrap break-words rounded-lg bg-inset p-3">{report.details}</p>
          <form action={updateStatus} className="flex gap-2">
            <input type="hidden" name="id" value={report.id} />
            {report.status === "received" && <button name="status" value="reviewing" className="rounded-lg border border-ink/20 p-2">Mark reviewing</button>}
            <button name="status" value="resolved" className="rounded-lg border border-ink/20 p-2">Resolve report</button>
          </form>
        </article>
      ))}
    </main>
  );
}
