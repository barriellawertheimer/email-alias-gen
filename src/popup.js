import { buildAlias, buildSuffix } from "./lib/generate.js";
import { siteForHostname } from "./lib/site.js";
import {
  loadState,
  resolveFormat,
  addHistoryEntry,
  findHistoryForSite,
  readCounter,
  bumpCounter,
} from "./lib/storage.js";
import { fillEmailField } from "./lib/autofill.js";

const els = {
  empty: document.getElementById("empty"),
  main: document.getElementById("main"),
  site: document.getElementById("site"),
  domain: document.getElementById("domain"),
  email: document.getElementById("email"),
  copy: document.getElementById("copy"),
  use: document.getElementById("use"),
  regen: document.getElementById("regen"),
  settings: document.getElementById("settings"),
  openSettings: document.getElementById("open-settings"),
  status: document.getElementById("status"),
  reuse: document.getElementById("reuse"),
  reuseHead: document.getElementById("reuse-head"),
  reuseList: document.getElementById("reuse-list"),
};

let state = null;
let suffix = "";
let activeTabId = null;

function flash(msg, isError = false) {
  els.status.textContent = msg;
  els.status.className = isError ? "status error" : "status";
  setTimeout(() => {
    if (els.status.textContent === msg) {
      els.status.textContent = "";
      els.status.className = "status";
    }
  }, 1800);
}

function currentDomainEntry() {
  const value = els.domain.value;
  return state.domains.find((d) => d.value === value) || state.domains[0];
}

function currentFormat() {
  const entry = currentDomainEntry();
  return resolveFormat(state, entry?.value);
}

function regenerateSuffix() {
  suffix = buildSuffix(currentFormat().suffix);
}

function render() {
  const entry = currentDomainEntry();
  if (!entry) {
    els.email.textContent = "—";
    return;
  }
  const fmt = currentFormat();
  const counter = readCounter(state, els.site.value, entry.value);
  els.email.textContent = buildAlias(els.site.value, entry, fmt, suffix, { counter });
  renderReuse();
}

function renderReuse() {
  const matches = findHistoryForSite(state, els.site.value).slice(0, 5);
  if (!matches.length) {
    els.reuse.hidden = true;
    els.reuseList.replaceChildren();
    return;
  }
  els.reuse.hidden = false;
  els.reuseHead.textContent = `You already have ${matches.length} alias${matches.length === 1 ? "" : "es"} for "${els.site.value}"`;
  els.reuseList.replaceChildren();
  for (const item of matches) {
    els.reuseList.appendChild(buildReuseRow(item));
  }
}

function buildReuseRow(item) {
  const row = document.createElement("div");
  row.className = "reuse-item";
  const span = document.createElement("span");
  span.className = "reuse-email";
  span.textContent = item.email;
  const copyBtn = document.createElement("button");
  copyBtn.textContent = "Copy";
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(item.email);
      flash("Copied " + item.email);
    } catch (err) {
      flash("Copy failed: " + err.message, true);
    }
  });
  const useBtn = document.createElement("button");
  useBtn.textContent = "Use";
  useBtn.title = "Fill the email field on the current page";
  useBtn.addEventListener("click", () => fillExisting(item.email));
  row.append(span, copyBtn, useBtn);
  return row;
}

function populateDomainSelect() {
  els.domain.innerHTML = "";
  for (const d of state.domains) {
    const opt = document.createElement("option");
    opt.value = d.value;
    opt.textContent = d.value;
    els.domain.appendChild(opt);
  }
  if (state.defaultDomain && state.domains.some((d) => d.value === state.defaultDomain)) {
    els.domain.value = state.defaultDomain;
  }
}

async function getActiveHostname() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTabId = tab?.id ?? null;
    if (tab?.url && /^https?:/.test(tab.url)) return new URL(tab.url).hostname;
  } catch {
    // ignore
  }
  return "";
}

async function init() {
  state = await loadState();

  if (!state.domains.length) {
    els.empty.hidden = false;
    els.main.hidden = true;
    return;
  }
  els.empty.hidden = true;
  els.main.hidden = false;

  populateDomainSelect();
  const hostname = await getActiveHostname();
  els.site.value = hostname ? siteForHostname(hostname, state.siteOverrides) : "site";
  regenerateSuffix();
  render();
}

els.site.addEventListener("input", render);
els.domain.addEventListener("change", () => {
  // Different domain may have different format → regenerate suffix to match.
  regenerateSuffix();
  render();
});
els.regen.addEventListener("click", () => {
  regenerateSuffix();
  render();
  flash("New suffix");
});

async function recordHistory() {
  const entry = currentDomainEntry();
  await addHistoryEntry({
    email: els.email.textContent,
    site: els.site.value,
    domain: entry?.value || "",
  });
  // Bump the {counter} token after the alias is committed so the next
  // generation on this (site, domain) gets a fresh number.
  if (currentFormat().template?.includes("{counter}")) {
    state = await bumpCounter(els.site.value, entry?.value || "");
  }
}

async function autofillOnPage(email) {
  const granted = await chrome.permissions
    .request({ permissions: ["scripting"] })
    .catch(() => false);
  if (!granted) {
    flash("Permission needed for autofill", true);
    return { ok: false };
  }
  if (activeTabId == null) {
    flash("No active tab", true);
    return { ok: false };
  }
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      func: fillEmailField,
      args: [email],
    });
    return { ok: Boolean(result?.result?.ok) };
  } catch (err) {
    flash("Autofill failed: " + err.message, true);
    return { ok: false };
  }
}

async function fillExisting(email) {
  const { ok } = await autofillOnPage(email);
  if (ok) {
    await navigator.clipboard.writeText(email).catch(() => {});
    flash("Filled");
    setTimeout(() => window.close(), 400);
  } else {
    await navigator.clipboard.writeText(email).catch(() => {});
    flash("No field found — copied instead");
  }
}

els.copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(els.email.textContent);
    await recordHistory();
    flash("Copied!");
  } catch (err) {
    flash("Copy failed: " + err.message, true);
  }
});

els.use.addEventListener("click", async () => {
  const email = els.email.textContent;
  const { ok } = await autofillOnPage(email);
  if (ok) {
    await navigator.clipboard.writeText(email).catch(() => {});
    await recordHistory();
    flash("Filled");
    setTimeout(() => window.close(), 400);
  } else {
    await navigator.clipboard.writeText(email).catch(() => {});
    await recordHistory();
    flash("No field found — copied instead");
  }
});

els.settings.addEventListener("click", () => chrome.runtime.openOptionsPage());
els.openSettings?.addEventListener("click", () => chrome.runtime.openOptionsPage());

init();
