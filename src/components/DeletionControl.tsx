"use client";

import { useEffect, useState } from "react";

type Job = { id: string; state: "pending" | "failed" | "auth_pending" | "completed" };

export function DeletionControl({ project }: { project: string | null }) {
  const [job, setJob] = useState<Job | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const endpoint = "/api/privacy/deletion" + (project ? "?project=" + encodeURIComponent(project) : "");
  const phrase = project ? "DELETE PROJECT" : "DELETE ACCOUNT";

  useEffect(() => {
    let current = true;
    const poll = async () => {
      try {
        const response = await fetch(endpoint, { cache: "no-store" });
        if (response.ok && current) {
          const result = await response.json();
          if (current) setJob(result.job);
        }
      } catch { /* An interrupted status poll leaves the last known state visible. */ }
    };
    void poll();
    const timer = setInterval(poll, 10000);
    return () => { current = false; clearInterval(timer); };
  }, [endpoint]);

  return <section className="max-w-md space-y-4">
    {job ? <div role="status">
      <p>{job.state === "completed" ? "Deletion completed." :
        job.state === "failed" ? "Cleanup needs a retry. Access remains blocked." :
          "Deletion pending. Access is blocked while cleanup runs."}</p>
      <p className="break-all text-xs">Reference {job.id}</p>
    </div> : <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      setBusy(true);
      setError("");
      try {
        const response = await fetch(endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmation }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        setJob(result.job);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Deletion could not be requested.");
      } finally {
        setBusy(false);
      }
    }}>
      <p>This permanently removes {project ? "the project and its media" : "your account and private projects"} after cleanup. Access is blocked when you submit.</p>
      {!project && <p>Account deletion requires a sign-in within the last five minutes.</p>}
      <label className="block">Type {phrase} to confirm
        <input className="mt-1 block w-full rounded border px-3 py-2" value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" />
      </label>
      <button className="rounded border border-rose-400 px-4 py-2 text-rose-200 disabled:opacity-40"
        disabled={busy || confirmation !== phrase} type="submit">{project ? "Delete project" : "Delete account"}</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
