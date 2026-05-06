// Pure alias generation. No DOM, no chrome.*, no network.
// Safe to import from popup, background, and content contexts.

const WORDS = [
  "amber",
  "azure",
  "basil",
  "blaze",
  "brisk",
  "cedar",
  "clay",
  "cliff",
  "coral",
  "cove",
  "crisp",
  "dawn",
  "delta",
  "drift",
  "ember",
  "fable",
  "fern",
  "flint",
  "frost",
  "glade",
  "glow",
  "grove",
  "harbor",
  "haven",
  "hazel",
  "ivory",
  "juno",
  "koda",
  "lake",
  "lark",
  "linen",
  "lumen",
  "lupin",
  "lyric",
  "marsh",
  "mesa",
  "mint",
  "mist",
  "moss",
  "nimbus",
  "north",
  "oak",
  "ocean",
  "onyx",
  "opal",
  "orbit",
  "otter",
  "pebble",
  "pine",
  "plume",
  "polar",
  "quartz",
  "quill",
  "raven",
  "reef",
  "river",
  "rune",
  "sable",
  "salt",
  "sand",
  "sage",
  "shore",
  "silk",
  "sky",
  "slate",
  "snow",
  "solar",
  "spark",
  "spire",
  "spruce",
  "stone",
  "storm",
  "stream",
  "sun",
  "swift",
  "tarn",
  "teal",
  "thistle",
  "thorn",
  "tide",
  "tiger",
  "topaz",
  "trail",
  "vale",
  "verge",
  "vine",
  "violet",
  "vortex",
  "willow",
  "wind",
  "wing",
  "winter",
  "wisp",
  "wolf",
  "wren",
  "yarrow",
  "zenith",
  "zephyr",
];

// Rejection sampling — uniformly distributed digit 0..9.
function randomDigit() {
  const buf = new Uint8Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= 250); // floor(256 / 10) * 10
  return buf[0] % 10;
}

function randomHexNibble() {
  const buf = new Uint8Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= 240); // floor(256 / 16) * 16
  return (buf[0] % 16).toString(16);
}

function randomIndex(max) {
  if (max <= 0) throw new Error("randomIndex requires max > 0");
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return buf[0] % max;
}

export function randomDigits(length) {
  let out = "";
  for (let i = 0; i < length; i++) out += String(randomDigit());
  return out;
}

export function randomHex(length) {
  let out = "";
  for (let i = 0; i < length; i++) out += randomHexNibble();
  return out;
}

export function randomWord() {
  return WORDS[randomIndex(WORDS.length)];
}

// Build the suffix string for a given suffix config.
export function buildSuffix(suffixCfg) {
  if (!suffixCfg || suffixCfg.kind === "none") return "";
  switch (suffixCfg.kind) {
    case "digits":
      return randomDigits(suffixCfg.length || 5);
    case "hex":
      return randomHex(suffixCfg.length || 6);
    case "words":
      return randomWord();
    default:
      throw new Error(`Unknown suffix kind: ${suffixCfg.kind}`);
  }
}

// Slugify a site name candidate down to safe local-part characters.
export function sanitizeSite(raw) {
  const cleaned = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return cleaned || "site";
}

// Strip characters disallowed in the local part. Keeps RFC-safe punctuation
// the rest of the codebase already produces (".", "-", "_", "+").
function sanitizeLocalPart(s) {
  return String(s || "").replace(/[^a-zA-Z0-9._+-]/g, "");
}

// Token list for the options UI / docs.
export const TEMPLATE_TOKENS = [
  "{site}",
  "{yyyy}",
  "{yy}",
  "{mm}",
  "{dd}",
  "{rand:N}",
  "{hex:N}",
  "{word}",
  "{counter}",
];

// Render a template string into a local-part. Pure aside from crypto random.
//   ctx: { site, counter?, now? }
//   - {site}      → sanitized site slug
//   - {yyyy}/{yy} → 4- or 2-digit year (UTC)
//   - {mm}/{dd}   → zero-padded month/day (UTC)
//   - {rand:N}    → N random digits (default 4)
//   - {hex:N}     → N random hex chars (default 4)
//   - {word}      → random word from WORDS
//   - {counter}   → integer from ctx.counter (caller supplies)
// Unknown tokens are left literal so users see what they typed instead of
// silently losing characters.
export function renderTemplate(template, ctx) {
  const site = sanitizeSite(ctx?.site);
  const now = ctx?.now instanceof Date ? ctx.now : new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const counter = Number.isFinite(ctx?.counter) ? String(ctx.counter) : "1";

  return String(template).replace(/\{([a-z]+)(?::(\d+))?\}/gi, (match, name, n) => {
    const len = Math.max(1, Math.min(32, Number(n) || 4));
    switch (name.toLowerCase()) {
      case "site":
        return site;
      case "yyyy":
        return yyyy;
      case "yy":
        return yyyy.slice(-2);
      case "mm":
        return mm;
      case "dd":
        return dd;
      case "rand":
        return randomDigits(len);
      case "hex":
        return randomHex(len);
      case "word":
        return randomWord();
      case "counter":
        return counter;
      default:
        return match;
    }
  });
}

// Assemble an alias from a site name, a domain entry, a format, and a suffix.
//   domainEntry: { value: "mydomain.com" } or { value: "local@gmail.com" }
//   format: see DEFAULT_FORMAT in format.js
//   suffix: pre-generated string. Ignored when format.template is set — the
//           template owns the local part. Otherwise the caller passes a
//           pre-rolled suffix so the popup preview matches what gets copied.
//   ctx:    optional { counter } passed to the template engine. Ignored when
//           the format isn't using a template.
export function buildAlias(siteRaw, domainEntry, format, suffix, ctx) {
  let local;
  if (format?.template) {
    local = sanitizeLocalPart(
      renderTemplate(format.template, { site: siteRaw, counter: ctx?.counter }),
    );
    if (!local) local = sanitizeSite(siteRaw);
  } else {
    const site = sanitizeSite(siteRaw);
    const sep = format.separator || "";
    const order = format.order === "suffix-site" ? "suffix-site" : "site-suffix";
    if (!suffix) {
      local = site;
    } else if (order === "suffix-site") {
      local = `${suffix}${sep}${site}`;
    } else {
      local = `${site}${sep}${suffix}`;
    }
  }
  if (format.lowercase !== false) local = local.toLowerCase();

  const domain = domainEntry?.value || "";
  if (format.plusAddressing && domain.includes("@")) {
    const [base, host] = domain.split("@");
    return `${base}+${local}@${host}`;
  }
  return `${local}@${domain}`;
}
