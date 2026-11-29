import { CopyrightForm } from "@/components/CopyrightForm";
import { LegalPage } from "@/components/LegalPage";
import { launchContacts } from "@/lib/launch-config";

export const dynamic = "force-dynamic";
export const metadata = { title: "Report copyright infringement", alternates: { canonical: "/copyright" } };

export default function CopyrightPage() {
  const { copyrightEmail } = launchContacts();

  return (
    <LegalPage title="Report copyright infringement">
      <p>Use this form to report material you believe infringes your copyright or to submit a counter-notice. Include the ClipCaptions page or project reference needed to locate the material. Never include passwords or access tokens.</p>
      <h2 className="text-xl font-semibold text-ink">Copyright notices</h2>
      <p>Identify the copyrighted work and the material you want reviewed. Include your mailing address and phone number, your signature, a good-faith statement that the use is unauthorized, and a statement that your report is accurate and that you are authorized to act, under penalty of perjury where applicable.</p>
      <h2 className="text-xl font-semibold text-ink">Counter-notices</h2>
      <p>Identify what was removed and where it appeared. Include your contact details and signature, and explain why you believe the removal was a mistake or misidentification. When submitting a U.S. DMCA counter-notice, include the required statement under penalty of perjury and the applicable federal-court jurisdiction and service-of-process statements.</p>
      {copyrightEmail && <p>You can also email <a href={`mailto:${copyrightEmail}`} className="underline">{copyrightEmail}</a>.</p>}
      <p>We review submissions and may share relevant details with affected parties as needed to resolve the report.</p>
      <CopyrightForm />
    </LegalPage>
  );
}
