import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { noStoreJson, readBoundedJson, validateSameOrigin } from "@/lib/security/http";
import { buildIpSubject, checkRateLimit, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  if (!validateSameOrigin(request).ok) {
    return noStoreJson({ error: "Cross-origin request rejected." }, { status: 403 });
  }
  const parsed = await readBoundedJson<{
    name?: string; email?: string; kind?: string; details?: string;
  }>(request, 24_000);
  if (!parsed.ok) return noStoreJson({ error: parsed.error }, { status: parsed.status });
  const data = parsed.data;
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const email = typeof data.email === "string" ? data.email.trim() : "";
  const details = typeof data.details === "string" ? data.details.trim() : "";
  if (!name || name.length > 180 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    details.length < 30 || details.length > 6000 || !["notice", "counter_notice"].includes(data.kind ?? "")) {
    return noStoreJson({ error: "Check your name, email, report type, and details." }, { status: 400 });
  }
  try {
    const rate = await checkRateLimit({ policy: RATE_LIMIT_POLICIES.copyrightReport, subjectKey: buildIpSubject(request), request });
    if (!rate.ok) return rate.response;
    const { data: report, error } = await createSupabaseAdminClient()
      .from("copyright_reports")
      .insert({ reporter_name: name, reporter_email: email, kind: data.kind, details })
      .select("id")
      .single();
    if (error || !report) throw new Error();
    return noStoreJson({ reference: report.id }, { status: 201 });
  } catch {
    return noStoreJson({ error: "Unable to receive the report. Please try again or use the listed contact." }, { status: 503 });
  }
}
