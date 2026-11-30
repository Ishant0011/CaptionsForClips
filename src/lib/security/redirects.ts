/**
 * Strict internal redirect allowlist preventing protocol-relative (`//`),
 * backslash (`/\`), control-character, or external-origin open redirects.
 * Edge-runtime safe (no Node.js built-ins).
 */
export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback = "/projects"
): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (trimmed.includes("\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return fallback;
  try {
    const parsed = new URL(trimmed, "http://clipcaptions.local");
    if (parsed.origin !== "http://clipcaptions.local") return fallback;
    const path = parsed.pathname;
    const allowed = path === "/" || path === "/upload" || path === "/studio" ||
      path === "/projects" || path === "/admin" || path === "/reset-password" ||
      /^\/projects\/[0-9a-f-]{36}\/editor$/i.test(path);
    if (!allowed) return fallback;
    return `${path}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
