import Link from "next/link";
import { redirect } from "next/navigation";
import { DeleteAccountForm } from "@/components/DeleteAccountForm";
import { getVerifiedUser } from "@/lib/supabase/server";

export const metadata = { title: "Account settings", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  if (!await getVerifiedUser()) redirect("/login?next=%2Faccount");
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-5 py-12">
      <Link href="/projects" className="underline">Projects</Link>
      <h1 className="text-3xl font-bold">Account settings</h1>
      <h2 className="text-xl font-semibold">Delete account</h2>
      <p>This permanently removes your projects and saved presets. Stored files and your sign-in account are removed by the deletion worker. Download anything you want to keep before continuing.</p>
      <DeleteAccountForm />
    </main>
  );
}
