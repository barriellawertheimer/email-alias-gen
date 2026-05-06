import {
  loadState,
  saveState,
  patchState,
  deleteHistoryEntry,
  updateHistoryNote,
  clearHistory,
  serializeState,
  importStateFromJSON,
} from "./lib/storage.js";
import { normalizeFormat } from "./lib/format.js";
import { buildAlias, buildSuffix, TEMPLATE_TOKENS } from "./lib/generate.js";
import { isValidDomainValue, normalizeDomainValue } from "./lib/site.js";

const els = {
  defaultFormatControls: document.getElementById("default-format-controls"),
  defaultPreview: document.getElementById("default-preview"),
  newDomain: document.getElementById("newdomain"),
  addDomain: document.getElementById("add-domain"),
  domainsList: document.getElementById("domains-list"),
  overrideHost: document.getElementById("override-host"),
  overrideSlug: document.getElementById("override-slug"),
  addOverride: document.getElementById("add-override"),
  overridesList: document.getElementById("overrides-list"),
  historySearch: document.getElementById("history-search"),
  historyExportJson: document.getElementById("history-export-json"),
  historyExportCsv: document.getElementById("history-export-csv"),
  historyClear: document.getElementById("history-clear"),
  historyMax: document.getElementById("history-max"),
  historyList: document.getElementById("history-list"),
  exportAll: document.getElementById("export-all"),
  importAll: document.getElementById("import-all"),
  importFile: document.getElementById("import-file"),
  status: document.getElementById("status"),
};

let state = null;

function flash(msg, isError = false) {
  els.status.textContent = msg;
  els.status.className = isError ? "status error" : "status";
  setTimeout(() => {
    if (els.status.textContent === msg) {
      els.status.textContent = "";
      els.status.className = "status";
    }
  }, 2200);
}

async function refresh() {
  state = await loadState();
  renderDefaultFormat();
  renderDomains();
  renderOverrides();
  renderHistory();
  els.historyMax.value = state.historyMax;
}

// ---------- Format editor ----------

function buildFormatEditor(format, onChange) {
  const root = document.createDocumentFragment();
  const usingTemplate = Boolean(format.template);

  const modeRow = document.createElement("div");
  modeRow.className = "row wrap";
  modeRow.appendChild(
    makeCheckbox("Use template (advanced)", usingTemplate, (on) => {
      // Toggling on installs a sensible default users can edit; toggling
      // off blanks it so the structured fields take over again.
      onChange({ ...format, template: on ? "{site}.{rand:5}" : "" });
    }),
  );
  root.appendChild(modeRow);

  if (usingTemplate) {
    const tplRow = document.createElement("div");
    tplRow.className = "row wrap";
    const f = document.createElement("div");
    f.className = "field";
    f.style.flex = "1";
    const lbl = document.createElement("label");
    lbl.textContent = `Template — tokens: ${TEMPLATE_TOKENS.join(" ")}`;
    const inp = document.createElement("input");
    inp.type = "text";
    inp.value = format.template;
    inp.spellcheck = false;
    inp.autocomplete = "off";
    inp.style.fontFamily = "ui-monospace, Consolas, monospace";
    inp.addEventListener("change", () => onChange({ ...format, template: inp.value }));
    f.append(lbl, inp);
    tplRow.appendChild(f);
    root.appendChild(tplRow);

    const sharedRow = document.createElement("div");
    sharedRow.className = "row wrap";
    sharedRow.append(
      makeCheckbox("Plus-addressing", format.plusAddressing, (v) =>
        onChange({ ...format, plusAddressing: v }),
      ),
      makeCheckbox("Force lowercase", format.lowercase, (v) =>
        onChange({ ...format, lowercase: v }),
      ),
    );
    root.appendChild(sharedRow);
    return root;
  }

  const wrap = document.createElement("div");
  wrap.className = "row wrap";

  const sepField = makeSelect(
    "Separator",
    [
      ["", "(none)"],
      [".", "."],
      ["-", "-"],
      ["_", "_"],
    ],
    format.separator,
    (v) => onChange({ ...format, separator: v }),
  );

  const suffixKindField = makeSelect(
    "Suffix",
    [
      ["digits", "digits"],
      ["hex", "hex"],
      ["words", "word"],
      ["none", "none"],
    ],
    format.suffix.kind,
    (v) => onChange({ ...format, suffix: { ...format.suffix, kind: v } }),
  );

  const lenField = makeNumber("Length", format.suffix.length, 3, 8, (v) =>
    onChange({ ...format, suffix: { ...format.suffix, length: v } }),
  );
  if (format.suffix.kind === "words" || format.suffix.kind === "none") {
    lenField.querySelector("input").disabled = true;
  }

  const orderField = makeSelect(
    "Order",
    [
      ["site-suffix", "site first"],
      ["suffix-site", "suffix first"],
    ],
    format.order,
    (v) => onChange({ ...format, order: v }),
  );

  const plusField = makeCheckbox("Plus-addressing", format.plusAddressing, (v) =>
    onChange({ ...format, plusAddressing: v }),
  );
  const lcField = makeCheckbox("Force lowercase", format.lowercase, (v) =>
    onChange({ ...format, lowercase: v }),
  );

  wrap.append(sepField, suffixKindField, lenField, orderField, plusField, lcField);
  root.appendChild(wrap);
  return root;
}

function makeSelect(label, options, value, onChange) {
  const f = document.createElement("div");
  f.className = "field";
  const lbl = document.createElement("label");
  lbl.textContent = label;
  const sel = document.createElement("select");
  for (const [v, t] of options) {
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = t;
    if (v === value) opt.selected = true;
    sel.appendChild(opt);
  }
  sel.addEventListener("change", () => onChange(sel.value));
  f.append(lbl, sel);
  return f;
}

function makeNumber(label, value, min, max, onChange) {
  const f = document.createElement("div");
  f.className = "field";
  const lbl = document.createElement("label");
  lbl.textContent = label;
  const inp = document.createElement("input");
  inp.type = "number";
  inp.min = String(min);
  inp.max = String(max);
  inp.step = "1";
  inp.value = String(value);
  inp.style.width = "70px";
  inp.addEventListener("change", () => {
    const v = Number(inp.value);
    if (Number.isFinite(v)) onChange(v);
  });
  f.append(lbl, inp);
  return f;
}

function makeCheckbox(label, checked, onChange) {
  const f = document.createElement("div");
  f.className = "field";
  const lbl = document.createElement("label");
  lbl.textContent = label;
  const inp = document.createElement("input");
  inp.type = "checkbox";
  inp.checked = !!checked;
  inp.addEventListener("change", () => onChange(inp.checked));
  f.append(lbl, inp);
  return f;
}

function previewAlias(format, domainValue) {
  const fmt = normalizeFormat(format);
  const suffix = buildSuffix(fmt.suffix);
  const sample = domainValue || (fmt.plusAddressing ? "me@example.com" : "example.com");
  return buildAlias("example", { value: sample }, fmt, suffix, { counter: 1 });
}

function renderDefaultFormat() {
  els.defaultFormatControls.replaceChildren(
    buildFormatEditor(state.defaultFormat, async (next) => {
      state.defaultFormat = normalizeFormat(next);
      await saveState(state);
      renderDefaultFormat();
      renderDomains();
    }),
  );
  els.defaultPreview.textContent = previewAlias(state.defaultFormat, "");
}

// ---------- Domains list ----------

function renderDomains() {
  els.domainsList.replaceChildren();
  if (!state.domains.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No domains yet. Add one above.";
    els.domainsList.appendChild(li);
    return;
  }
  for (const d of state.domains) {
    els.domainsList.appendChild(buildDomainRow(d));
  }
}

function buildDomainRow(domain) {
  const li = document.createElement("li");

  const row = document.createElement("div");
  row.className = "domain-row";

  const span = document.createElement("span");
  span.className = "domain";
  span.textContent = domain.value;
  row.appendChild(span);

  if (domain.value === state.defaultDomain) {
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = "default";
    row.appendChild(badge);
  } else {
    const setBtn = document.createElement("button");
    setBtn.className = "small";
    setBtn.textContent = "Set default";
    setBtn.addEventListener("click", async () => {
      state.defaultDomain = domain.value;
      await saveState(state);
      renderDomains();
    });
    row.appendChild(setBtn);
  }

  const removeBtn = document.createElement("button");
  removeBtn.className = "small";
  removeBtn.textContent = "Remove";
  removeBtn.addEventListener("click", async () => {
    state.domains = state.domains.filter((x) => x.value !== domain.value);
    if (state.defaultDomain === domain.value) {
      state.defaultDomain = state.domains[0]?.value || "";
    }
    await saveState(state);
    renderDomains();
  });
  row.appendChild(removeBtn);

  li.appendChild(row);

  const details = document.createElement("details");
  details.className = "format-edit";
  const summary = document.createElement("summary");
  summary.textContent = domain.formatOverride ? "Custom format ✓" : "Use default format";
  details.appendChild(summary);

  const overrideToggle = makeCheckbox(
    "Override default format for this domain",
    Boolean(domain.formatOverride),
    async (on) => {
      const idx = state.domains.findIndex((x) => x.value === domain.value);
      if (idx < 0) return;
      if (on) {
        state.domains[idx] = {
          ...state.domains[idx],
          formatOverride: { ...state.defaultFormat },
        };
      } else {
        const { formatOverride: _drop, ...rest } = state.domains[idx];
        state.domains[idx] = rest;
      }
      await saveState(state);
      renderDomains();
    },
  );
  details.appendChild(overrideToggle);

  if (domain.formatOverride) {
    details.appendChild(
      buildFormatEditor(domain.formatOverride, async (next) => {
        const idx = state.domains.findIndex((x) => x.value === domain.value);
        if (idx < 0) return;
        state.domains[idx] = { ...state.domains[idx], formatOverride: normalizeFormat(next) };
        await saveState(state);
        renderDomains();
      }),
    );
    const preview = document.createElement("div");
    preview.className = "preview";
    preview.textContent = previewAlias(domain.formatOverride, domain.value);
    details.appendChild(preview);
  }

  li.appendChild(details);
  return li;
}

els.addDomain.addEventListener("click", async () => {
  const raw = normalizeDomainValue(els.newDomain.value);
  if (!isValidDomainValue(raw)) {
    flash("That doesn't look like a valid domain or address.", true);
    return;
  }
  if (state.domains.some((d) => d.value === raw)) {
    flash("Already in the list.", true);
    return;
  }
  state.domains.push({ value: raw });
  if (!state.defaultDomain) state.defaultDomain = raw;
  await saveState(state);
  els.newDomain.value = "";
  flash("Added " + raw);
  renderDomains();
});

els.newDomain.addEventListener("keydown", (e) => {
  if (e.key === "Enter") els.addDomain.click();
});

// ---------- Site overrides ----------

function renderOverrides() {
  els.overridesList.replaceChildren();
  const entries = Object.entries(state.siteOverrides);
  if (!entries.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No overrides. Add one above to shorten long hostnames.";
    els.overridesList.appendChild(li);
    return;
  }
  entries.sort((a, b) => a[0].localeCompare(b[0]));
  for (const [host, slug] of entries) {
    const li = document.createElement("li");
    const row = document.createElement("div");
    row.className = "domain-row";
    const span = document.createElement("span");
    span.className = "domain";
    span.textContent = `${host} → ${slug}`;
    row.appendChild(span);
    const rm = document.createElement("button");
    rm.className = "small";
    rm.textContent = "Remove";
    rm.addEventListener("click", async () => {
      const next = { ...state.siteOverrides };
      delete next[host];
      state.siteOverrides = next;
      await saveState(state);
      renderOverrides();
    });
    row.appendChild(rm);
    li.appendChild(row);
    els.overridesList.appendChild(li);
  }
}

els.addOverride.addEventListener("click", async () => {
  const host = String(els.overrideHost.value || "")
    .trim()
    .toLowerCase()
    .replace(/^www\./, "");
  const slug = String(els.overrideSlug.value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  if (!host || !slug) {
    flash("Both fields are required.", true);
    return;
  }
  state.siteOverrides = { ...state.siteOverrides, [host]: slug };
  await saveState(state);
  els.overrideHost.value = "";
  els.overrideSlug.value = "";
  flash("Override added");
  renderOverrides();
});

// ---------- History ----------

function filteredHistory() {
  const q = els.historySearch.value.trim().toLowerCase();
  if (!q) return state.history;
  return state.history.filter(
    (e) =>
      e.email.toLowerCase().includes(q) ||
      e.site.toLowerCase().includes(q) ||
      (e.note || "").toLowerCase().includes(q),
  );
}

function renderHistory() {
  els.historyList.replaceChildren();
  const items = filteredHistory();
  if (!items.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = state.history.length ? "No matches." : "No aliases generated yet.";
    els.historyList.appendChild(li);
    return;
  }
  for (const item of items) {
    els.historyList.appendChild(buildHistoryRow(item));
  }
}

function buildHistoryRow(item) {
  const li = document.createElement("li");
  const grid = document.createElement("div");
  grid.className = "history-item";

  const left = document.createElement("div");
  const email = document.createElement("div");
  email.className = "history-email";
  email.textContent = item.email;
  const meta = document.createElement("div");
  meta.className = "history-meta";
  meta.textContent = `${item.site || "—"} · ${new Date(item.ts).toLocaleString()}`;
  const note = document.createElement("input");
  note.className = "history-note";
  note.type = "text";
  note.placeholder = "Add a note (e.g. 'newsletter', 'bank')";
  note.value = item.note || "";
  note.addEventListener("change", async () => {
    state = await updateHistoryNote(item.id, note.value);
  });
  left.append(email, meta, note);

  const right = document.createElement("div");
  right.className = "history-actions";
  const copyBtn = document.createElement("button");
  copyBtn.className = "small";
  copyBtn.textContent = "Copy";
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(item.email);
      flash("Copied " + item.email);
    } catch (err) {
      flash("Copy failed: " + err.message, true);
    }
  });
  const delBtn = document.createElement("button");
  delBtn.className = "small danger";
  delBtn.textContent = "Delete";
  delBtn.addEventListener("click", async () => {
    state = await deleteHistoryEntry(item.id);
    renderHistory();
  });
  right.append(copyBtn, delBtn);

  grid.append(left, right);
  li.appendChild(grid);
  return li;
}

els.historySearch.addEventListener("input", renderHistory);

els.historyMax.addEventListener("change", async () => {
  const v = Math.max(0, Math.floor(Number(els.historyMax.value) || 0));
  state = await patchState({ historyMax: v });
  if (state.history.length > v) state.history = state.history.slice(0, v);
  await saveState(state);
  renderHistory();
});

els.historyClear.addEventListener("click", async () => {
  if (!confirm("Delete all history entries? This cannot be undone.")) return;
  state = await clearHistory();
  renderHistory();
  flash("History cleared");
});

function downloadFile(filename, mime, text) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

els.historyExportJson.addEventListener("click", () => {
  downloadFile(
    `alias-history-${new Date().toISOString().slice(0, 10)}.json`,
    "application/json",
    JSON.stringify(state.history, null, 2),
  );
});

els.historyExportCsv.addEventListener("click", () => {
  const esc = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const lines = ["timestamp,site,domain,email,note"];
  for (const e of state.history) {
    lines.push(
      [new Date(e.ts).toISOString(), e.site, e.domain, e.email, e.note].map(esc).join(","),
    );
  }
  downloadFile(
    `alias-history-${new Date().toISOString().slice(0, 10)}.csv`,
    "text/csv",
    lines.join("\n"),
  );
});

// ---------- Backup ----------

els.exportAll.addEventListener("click", () => {
  downloadFile(
    `alias-backup-${new Date().toISOString().slice(0, 10)}.json`,
    "application/json",
    serializeState(state),
  );
});

els.importAll.addEventListener("click", () => els.importFile.click());

els.importFile.addEventListener("change", async () => {
  const file = els.importFile.files?.[0];
  if (!file) return;
  if (!confirm(`Replace current settings and history with the contents of ${file.name}?`)) {
    els.importFile.value = "";
    return;
  }
  try {
    const text = await file.text();
    state = await importStateFromJSON(text);
    flash("Imported");
    await refresh();
  } catch (err) {
    flash("Import failed: " + err.message, true);
  } finally {
    els.importFile.value = "";
  }
});

// Live-update if storage changes (e.g. popup added a history entry while options is open).
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.state) refresh();
});

refresh();
