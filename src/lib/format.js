// Format model + validation. Pure.

export const DEFAULT_FORMAT = {
  separator: ".",
  suffix: { kind: "digits", length: 5 },
  order: "site-suffix",
  plusAddressing: false,
  lowercase: true,
  template: "", // when non-empty, overrides the structured format above
};

const SEPARATORS = new Set([".", "-", "_", ""]);
const SUFFIX_KINDS = new Set(["digits", "hex", "words", "none"]);
const ORDERS = new Set(["site-suffix", "suffix-site"]);

export function normalizeFormat(input) {
  const f = { ...DEFAULT_FORMAT, ...(input || {}) };
  if (!SEPARATORS.has(f.separator)) f.separator = DEFAULT_FORMAT.separator;
  if (!ORDERS.has(f.order)) f.order = DEFAULT_FORMAT.order;
  f.plusAddressing = Boolean(f.plusAddressing);
  f.lowercase = f.lowercase !== false;
  f.template = typeof f.template === "string" ? f.template : "";

  const s = { ...DEFAULT_FORMAT.suffix, ...(f.suffix || {}) };
  if (!SUFFIX_KINDS.has(s.kind)) s.kind = "digits";
  s.length = clampLength(s.length, s.kind);
  f.suffix = s;
  return f;
}

function clampLength(n, kind) {
  const fallback = kind === "hex" ? 6 : 5;
  const v = Number.isFinite(n) ? Math.floor(n) : fallback;
  if (kind === "words" || kind === "none") return v; // unused but preserved
  return Math.max(3, Math.min(8, v));
}

// One-line human description for the options UI.
export function describeFormat(f) {
  const fmt = normalizeFormat(f);
  if (fmt.template) {
    const plus = fmt.plusAddressing ? ", plus-addressed" : "";
    return `template "${fmt.template}"${plus}`;
  }
  const sep = fmt.separator || "(none)";
  let suffix;
  switch (fmt.suffix.kind) {
    case "digits":
      suffix = `${fmt.suffix.length} digits`;
      break;
    case "hex":
      suffix = `${fmt.suffix.length} hex`;
      break;
    case "words":
      suffix = "random word";
      break;
    case "none":
      suffix = "no suffix";
      break;
    default:
      suffix = fmt.suffix.kind;
  }
  const order = fmt.order === "suffix-site" ? "suffix first" : "site first";
  const plus = fmt.plusAddressing ? ", plus-addressed" : "";
  return `sep "${sep}", ${suffix}, ${order}${plus}`;
}
