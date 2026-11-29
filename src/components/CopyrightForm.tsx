"use client";

import { useState } from "react";

const field = "mt-1 w-full rounded-lg border border-ink/25 bg-inset p-2 text-ink";

export function CopyrightForm() {
  const [pending, setPending] = useState(false);
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");

  if (reference) return <p role="status">Report received. Save this reference for follow-up. <strong className="break-all">{reference}</strong></p>;

  return (
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      if (pending) return;
      const form = Object.fromEntries(new FormData(event.currentTarget));
      setPending(true);
      setError("");
      try {
        const response = await fetch("/api/copyright", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        const payload = await response.json();
        if (response.ok && typeof payload.reference === "string") setReference(payload.reference);
        else setError(payload.error ?? "Could not submit report.");
      } catch {
        setError("Could not submit report. Please retry.");
      } finally {
        setPending(false);
      }
    }}>
      <label className="block">Report type<select className={field} name="kind">
        <option value="notice">Copyright notice</option>
        <option value="counter_notice">Counter-notice</option>
      </select></label>
      <label className="block">Full name<input className={field} name="name" required maxLength={180} autoComplete="name" /></label>
      <label className="block">Contact email<input className={field} name="email" type="email" required maxLength={254} autoComplete="email" /></label>
      <label className="block">Report details<textarea className={field} name="details" rows={7} required minLength={30} maxLength={6000} /></label>
      <button className="min-h-11 rounded-lg bg-accent px-4 py-2 font-semibold text-page disabled:opacity-50" disabled={pending}>
        {pending ? "Submitting…" : "Submit report"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
