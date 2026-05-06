// Wrapper over chrome.storage.local. Owns the schema + migration.

import { DEFAULT_FORMAT, normalizeFormat } from "./format.js";
import { normalizeDomainValue } from "./site.js";

const SCHEMA_VERSION = 3;
const STATE_KEY = "state";
const DEFAULT_HISTORY_MAX = 1000;

function emptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    defaultFormat: { ...DEFAULT_FORMAT },
    domains: [], // [{ value, formatOverride? }]
    defaultDomain: "",
    siteOverrides: {}, // { "amazon.co.uk": "amzn" }
    history: [], // [{ id, email, site, domain, ts, note }]
    historyMax: DEFAULT_HISTORY_MAX,
    counters: {}, // { "site|domain": n } — used by {counter} template token
  };
}

// Migrate v1 → v2 silently. v1 stored top-level `domains: [strings]` and `defaultDomain`.
function migrateFromV1(v1) {
  const state = emptyState();
  if (Array.isArray(v1.domains)) {
    state.domains = v1.domains
      .map(normalizeDomainValue)
      .filter(Boolean)
      .map((value) => ({ value }));
  }
  if (typeof v1.defaultDomain === "string") {
    const d = normalizeDomainValue(v1.defaultDomain);
    if (state.domains.some((x) => x.value === d)) state.defaultDomain = d;
  }
  if (!state.defaultDomain && state.domains.length) {
    state.defaultDomain = state.domains[0].value;
  }
  return state;
}

function normalizeState(raw) {
  const s = { ...emptyState(), ...(raw || {}) };
  s.defaultFormat = normalizeFormat(s.defaultFormat);
  s.domains = (Array.isArray(s.domains) ? s.domains : [])
    .map((d) => {
      if (typeof d === "string") return { value: normalizeDomainValue(d) };
      const value = normalizeDomainValue(d?.value);
      const out = { value };
      if (d?.formatOverride) out.formatOverride = normalizeFormat(d.formatOverride);
      return out;
    })
    .filter((d) => d.value);
  if (!s.domains.some((d) => d.value === s.defaultDomain)) {
    s.defaultDomain = s.domains[0]?.value || "";
  }
  s.siteOverrides = s.siteOverrides && typeof s.siteOverrides === "object" ? s.siteOverrides : {};
  s.history = Array.isArray(s.history) ? s.history : [];
  s.historyMax = Number.isFinite(s.historyMax)
    ? Math.max(0, Math.floor(s.historyMax))
    : DEFAULT_HISTORY_MAX;
  s.counters = s.counters && typeof s.counters === "object" ? s.counters : {};
  s.schemaVersion = SCHEMA_VERSION;
  return s;
}

export async function loadState() {
  const all = await chrome.storage.local.get(null);
  if (all && all[STATE_KEY]) {
    return normalizeState(all[STATE_KEY]);
  }
  // v1 fallback: keys lived at the top level.
  if (all && (Array.isArray(all.domains) || typeof all.defaultDomain === "string")) {
    const migrated = migrateFromV1(all);
    await saveState(migrated);
    // Clean up v1 keys so we don't migrate again on every load.
    await chrome.storage.local.remove(["domains", "defaultDomain"]);
    return migrated;
  }
  return emptyState();
}

export async function saveState(state) {
  const normalized = normalizeState(state);
  await chrome.storage.local.set({ [STATE_KEY]: normalized });
  return normalized;
}

export async function patchState(patch) {
  const current = await loadState();
  return saveState({ ...current, ...patch });
}

// Resolve the format that applies to a given domain value.
export function resolveFormat(state, domainValue) {
  const entry = state.domains.find((d) => d.value === domainValue);
  return normalizeFormat(entry?.formatOverride || state.defaultFormat);
}

// Find prior history entries that match a site slug, newest first.
export function findHistoryForSite(state, site) {
  if (!site || !state?.history?.length) return [];
  const target = String(site).toLowerCase();
  return state.history.filter((e) => String(e.site || "").toLowerCase() === target);
}

// Read-and-increment a per-(site,domain) counter for the {counter} token.
// The token rendering reads the current value; this helper bumps it after
// the alias is committed (i.e. copied or filled).
export function counterKey(site, domain) {
  return `${site || ""}|${domain || ""}`;
}

export function readCounter(state, site, domain) {
  const k = counterKey(site, domain);
  const v = state?.counters?.[k];
  return Number.isFinite(v) ? v : 1;
}

export async function bumpCounter(site, domain) {
  const state = await loadState();
  const k = counterKey(site, domain);
  const current = Number.isFinite(state.counters[k]) ? state.counters[k] : 1;
  return saveState({ ...state, counters: { ...state.counters, [k]: current + 1 } });
}

// History operations — all return the new state so callers can re-render.
export async function addHistoryEntry({ email, site, domain, note }) {
  const state = await loadState();
  if (state.historyMax === 0) return state; // history disabled
  const entry = {
    id: crypto.randomUUID(),
    email,
    site,
    domain,
    note: note || "",
    ts: Date.now(),
  };
  // FIFO eviction.
  const next = [entry, ...state.history].slice(0, state.historyMax);
  return saveState({ ...state, history: next });
}

export async function deleteHistoryEntry(id) {
  const state = await loadState();
  return saveState({ ...state, history: state.history.filter((e) => e.id !== id) });
}

export async function updateHistoryNote(id, note) {
  const state = await loadState();
  return saveState({
    ...state,
    history: state.history.map((e) => (e.id === id ? { ...e, note } : e)),
  });
}

export async function clearHistory() {
  const state = await loadState();
  return saveState({ ...state, history: [] });
}

// Export / import. We export the full state but strip nothing — let the user
// see what they're moving between machines.
export function serializeState(state) {
  return JSON.stringify(
    { ...normalizeState(state), exportedAt: new Date().toISOString() },
    null,
    2,
  );
}

export async function importStateFromJSON(jsonText) {
  const parsed = JSON.parse(jsonText);
  // Accept either a raw state object or a wrapped { state: ... } shape.
  const candidate = parsed?.state ? parsed.state : parsed;
  return saveState(candidate);
}
