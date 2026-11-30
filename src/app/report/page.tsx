import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: "Private reporting", robots: { index: false, follow: false } };

function approvedAddress(raw: string | undefined) {
  const value = raw?.trim() ?? "";
  return /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(value) ? value : null;
}

export default function ReportPage() {
  const approved = process.env.CLIPCAPTIONS_REPORTING_APPROVED === "true";
  const contacts = [
    ["Security findings", approved && approvedAddress(process.env.SECURITY_REPORT_EMAIL)],
    ["Abuse reports", approved && approvedAddress(process.env.ABUSE_REPORT_EMAIL)],
  ] as const;
  return <main className="mx-auto max-w-2xl space-y-5 px-4 py-10">
    <h1 className="text-2xl font-semibold">Private reporting</h1>
    <p>Include a short description and a project or report reference when available. Keep credentials, signed links, and private footage out of your report.</p>
    <ul className="space-y-3">
      {contacts.map(([label, address]) => <li key={label}>
        {address ? <a className="underline" href={`mailto:${address}`}>{label}</a> : <span>{label} contact pending approval.</span>}
      </li>)}
      <li><Link className="underline" href="/copyright">Copyright reporting</Link></li>
    </ul>
  </main>;
}
