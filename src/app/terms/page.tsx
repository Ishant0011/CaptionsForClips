import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { launchContacts, publicUploadsEnabled } from "@/lib/launch-config";

export const dynamic = "force-dynamic";
export const metadata = { title: "Terms of Service", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  const { operator } = launchContacts();
  return (
    <LegalPage title="Terms of Service">
      {!publicUploadsEnabled() && <p>Launch preview. These terms are available for review while public uploads are paused.</p>}
      {operator && <p>ClipCaptions is operated by {operator}.</p>}
      <h2 className="text-xl font-semibold text-ink">Using ClipCaptions</h2>
      <p>To upload, you must be at least 18 and have permission to use the footage, audio, and other material in your file. Upload only content you own or are authorized to process. Keep your account and signed media links private.</p>
      <h2 className="text-xl font-semibold text-ink">Your content</h2>
      <p>You keep your rights to uploaded content. You allow us and our service providers to store, process, transcribe, and render it as needed to provide the features you request. The <Link href="/privacy" className="underline">Privacy Policy</Link> describes that processing and how to remove your content.</p>
      <h2 className="text-xl font-semibold text-ink">Acceptable use</h2>
      <p>Do not upload unlawful or infringing content, access anyone else’s projects, or interfere with the service. We may restrict access while reviewing an abuse or copyright report and may terminate access for repeated infringement when appropriate.</p>
      <h2 className="text-xl font-semibold text-ink">Review before publishing</h2>
      <p>Automatic captions can contain errors. Review captions and check the rights to your material before sharing an export. Keep your own copies of material you need to retain.</p>
    </LegalPage>
  );
}
