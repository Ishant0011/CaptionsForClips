import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ClipCaptionsMark } from "@/components/ClipCaptionsLogo";
import { SITE_NAME } from "@/lib/site";
import styles from "./PolicyReview.module.css";
import { getVerifiedUser } from "@/lib/supabase/server";
import { getConfiguredOwnerAdminUserId, requireOwnerAdmin } from "@/lib/security/admin-guard";

const drafts = {
  privacy: { title: "Privacy", text: "Uploads, caption text, revisions and exports are used to run your private editing workspace. The configured transcription service may receive extracted audio. Confirm the operator, processor settings, retention and deletion process before publishing." },
  terms: { title: "Terms", text: "Confirm the operator, permitted use, eligibility, launch markets and acceptance flow before publishing an approved version." },
  copyright: { title: "Copyright", text: "The review workflow must cover identification of the disputed material, authority to act, notice review, authorized takedown, counter-notice and repeat infringement. Confirm the contact and internal reviewer before opening intake." },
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
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.wordmark}><ClipCaptionsMark size={28} />{SITE_NAME}</div>
      </header>
      <main className={styles.main}>
        <h1>{page.title}</h1>
        <div className={styles.status}>
          {auth?.ok ? (
            <>
              <p className={styles.ownerLabel}>Owner draft</p>
              <p>{page.text}</p>
            </>
          ) : kind === "copyright" ? (
            <p>{reportingEnabled ? "Reports are reviewed by the service operator." : "The copyright reporting contact is pending publication."}</p>
          ) : (
            <p>{kind === "privacy" ? "The Privacy policy is pending publication." : "The Terms of service are pending publication."}</p>
          )}
          {reportingEnabled && (
            <p><a href={`mailto:${inbox}`}>Email a copyright report</a>. Include the location of the material, identification of the work, and a way to contact you.</p>
          )}
        </div>
        <Link className={styles.back} href="/" prefetch={false}>
          <ArrowLeft aria-hidden="true" />
          Back to {SITE_NAME}
        </Link>
      </main>
    </div>
  );
}
