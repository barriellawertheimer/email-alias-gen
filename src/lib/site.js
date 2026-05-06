// Hostname → site-name slug. Pure.

export function siteFromHostname(hostname) {
  const parts = String(hostname || "")
    .toLowerCase()
    .replace(/^www\./, "")
    .split(".");
  if (parts.length > 1) parts.pop();
  return parts.join("").replace(/[^a-z0-9]/g, "");
}

// Look up a user-defined override before falling back to siteFromHostname.
// `overrides` is a flat map: { "amazon.co.uk": "amzn", "news.ycombinator.com": "hn" }.
// Match is exact on the hostname with leading "www." stripped.
export function siteForHostname(hostname, overrides) {
  const host = String(hostname || "")
    .toLowerCase()
    .replace(/^www\./, "");
  if (overrides && Object.prototype.hasOwnProperty.call(overrides, host)) {
    const v = overrides[host];
    if (typeof v === "string" && v.length > 0) return v;
  }
  return siteFromHostname(host);
}

// Used by both the options "add domain" form and import validation.
// Domain value can be either "mydomain.com" or "local@mydomain.com" (plus-addressing).
export const DOMAIN_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;
export const LOCAL_AT_DOMAIN_RE =
  /^[a-z0-9._-]+@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;

export function isValidDomainValue(raw) {
  const v = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^@/, "");
  if (v.includes("@")) return LOCAL_AT_DOMAIN_RE.test(v);
  return DOMAIN_RE.test(v);
}

export function normalizeDomainValue(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^@/, "");
}
