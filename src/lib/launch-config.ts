import "server-only";

function contactAddress(value: string | undefined) {
  const address = value?.trim();
  return address && /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(address) ? address : null;
}

export function launchContacts() {
  return {
    operator: process.env.CLIPCAPTIONS_OPERATOR?.trim() || null,
    privacyEmail: contactAddress(process.env.CLIPCAPTIONS_PRIVACY_EMAIL),
    copyrightEmail: contactAddress(process.env.CLIPCAPTIONS_COPYRIGHT_EMAIL),
  };
}

export function publicUploadsEnabled() {
  const { operator, privacyEmail, copyrightEmail } = launchContacts();
  return process.env.CLIPCAPTIONS_PUBLIC_UPLOADS === "enabled"
    && Boolean(operator && privacyEmail && copyrightEmail);
}
