import Link from "next/link";
import { DeletionControl } from "@/components/DeletionControl";
import { getVerifiedUser } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AccountPrivacy({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  if (!(await getVerifiedUser())) redirect("/login");
  const project = (await searchParams).project ?? null;
  return <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">
    <Link href="/projects" className="underline">Back to Projects</Link>
    <h1 className="text-2xl font-semibold">{project ? "Delete project" : "Account privacy"}</h1>
    <DeletionControl project={project} />
    <Link href="/report" className="underline">Report a security or abuse issue</Link>
  </main>;
}
