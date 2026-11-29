import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { launchContacts, publicUploadsEnabled } from "@/lib/launch-config";

export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  const { operator, privacyEmail } = launchContacts();

  return (
    <LegalPage title="Privacy Policy">
      {!publicUploadsEnabled() && <p>Launch preview. New public uploads are paused pending operator and data-retention review.</p>}
      {operator && <p>ClipCaptions is operated by {operator}.</p>}
      <h2 className="text-xl font-semibold text-ink">What we process</h2>
      <p>We use your account email and sign-in information to manage access. If you upload a file, we store the original and generate previews, transcripts, caption edits, and any exports you request. We keep limited activity and security records to protect the service and diagnose failures.</p>
      <h2 className="text-xl font-semibold text-ink">Where media goes</h2>
      <p>ClipCaptions uses Supabase for accounts, project records, and private media storage. Time-limited links let you preview or download your files. Anyone you share a valid link with may be able to use it until expiry. Audio extracted from your clip is sent to Deepgram when that transcription provider is enabled. When you use Gemini AI Assist, the selected caption text is sent to Google for that request.</p>
      <h2 className="text-xl font-semibold text-ink">Deletion and retention</h2>
      <p>Originals, previews, transcripts, and exports are kept with the project until deletion. This includes records of incomplete or failed uploads. Delete an individual project from Projects, or request account deletion under <Link href="/account" className="underline">Account settings</Link>. Project access is removed when a request is accepted. File cleanup and account removal run in the background. Backups, provider copies, and records required for safety or legal reasons may follow separate retention schedules.</p>
      <h2 className="text-xl font-semibold text-ink">Age and contact</h2>
      <p>Public uploads are for people aged 18 or over. We ask for an eligibility attestation and do not ask for your date of birth.</p>
      {privacyEmail && <p>For privacy questions or requests, email <a href={`mailto:${privacyEmail}`} className="underline">{privacyEmail}</a>.</p>}
    </LegalPage>
  );
}
