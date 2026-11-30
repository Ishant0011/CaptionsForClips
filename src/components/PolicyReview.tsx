import Link from "next/link";
import { getVerifiedUser } from "@/lib/supabase/server";
import { getConfiguredOwnerAdminUserId, requireOwnerAdmin } from "@/lib/security/admin-guard";

const drafts = {
  privacy: { title: "Privacy", text: "Uploads, caption text, revisions and exports are used to run your private editing workspace. The configured transcription service may receive extracted audio. Confirm the operator, processor settings, retention and deletion process before publishing." },
  terms: { title: "Terms", text: "Confirm the operator, permitted use, eligibility, launch markets and acceptance flow before publishing an approved version." },
  copyright: { title: "Report copyright infringement", text: "The review workflow must cover identification of the disputed material, authority to act, notice review, authorized takedown, counter-notice and repeat infringement. Confirm the contact and internal reviewer before opening intake." },
} as const;

export async function PolicyReview({ kind }: { kind: keyof typeof drafts }) {
  const page = drafts[kind];
  const inbox = process.env.COPYRIGHT_REPORT_EMAIL?.trim() ?? "";
  const reportingEnabled = kind === "copyright" &&
    process.env.COPYRIGHT_INTAKE_APPROVED === "true" &&
    /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(inbox);
  const owner = getConfiguredOwnerAdminUserId();
  const viewer = owner ? await getVerifiedUser() : null;
  const auth = owner && viewer?.id === owner
    ? await requireOwnerAdmin({ resource: `PAGE /${kind} policy review` }) : null;
  return <main className="mx-auto max-w-2xl px-4 py-12">
    <h1 className="mb-4 text-3xl font-bold">{page.title}</h1>
    {auth?.ok ? <><p className="mb-3 font-semibold">Internal draft for owner review</p><p>{page.text}</p></> :
      <p>{kind === "copyright" ? (reportingEnabled ? "Reports are reviewed by the service operator." : "The copyright reporting contact is pending publication.") : "The policy is pending publication."}</p>}
    {reportingEnabled && <p className="mt-4"><a className="underline" href={`mailto:${inbox}`}>Email a copyright report</a>. Include the location of the material, identification of the work, and a way to contact you.</p>}
    <Link className="mt-5 inline-block underline" href="/">ClipCaptions home</Link>
  </main>;
}
