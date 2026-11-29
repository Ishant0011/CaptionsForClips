"use client";

import Link from "next/link";
import { useState } from "react";

export function DeleteAccountForm() {
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [queued, setQueued] = useState(false);
  const [reauthenticate, setReauthenticate] = useState(false);

  if (queued) {
    return <p role="status">Deletion is queued. Your projects have been removed from your account. <Link href="/" className="underline">Return home</Link>.</p>;
  }

  return (
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      if (pending || confirmation !== "DELETE MY ACCOUNT") return;
      setPending(true);
      setNotice("");
      setReauthenticate(false);
      try {
        const response = await fetch("/api/account/deletion", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirmation }),
        });
        const data = await response.json();
        if (!response.ok) {
          setNotice(data.error ?? "Deletion could not be requested.");
          setReauthenticate(data.reauthenticate === true);
          return;
        }
        setQueued(true);
      } catch {
        setNotice("Deletion could not be requested. Please retry.");
      } finally {
        setPending(false);
      }
    }}>
      <label htmlFor="confirm-deletion" className="block">Type <strong>DELETE MY ACCOUNT</strong></label>
      <input id="confirm-deletion" autoComplete="off" value={confirmation}
        onChange={(event) => setConfirmation(event.target.value)}
        className="block w-full rounded-lg border border-ink/25 bg-inset p-3" />
      <button disabled={pending || confirmation !== "DELETE MY ACCOUNT"}
        className="min-h-11 rounded-lg border border-rose-300 px-4 py-2 text-rose-200 disabled:opacity-50">
        {pending ? "Requesting deletion…" : "Delete account"}
      </button>
      {notice && <p role="alert">{notice}</p>}
      {reauthenticate && <Link href="/login?reauth=1&next=%2Faccount" className="underline">Sign in again</Link>}
    </form>
  );
}
