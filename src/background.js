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
import { showAliasOverlay } from "./lib/overlay.js";

const CONTEXT_MENU_ID = "alias-email-gen-create";

// Tracks pending alias contexts keyed by tabId so the onMessage handler can
// finalize history + counter bumps when the user clicks "Use" in the overlay.
// Lives only in the SW's lifetime — fine because the overlay's "Use" click
// happens within the same activation as the keyboard shortcut.
const pendingByTab = new Map();

// Set up the context menu when the extension is installed/updated, and
// also when the optional contextMenus permission is granted later.
async function ensureContextMenu() {
  const granted = await chrome.permissions.contains({ permissions: ["contextMenus"] });
  if (!granted) return;
  try {
    await chrome.contextMenus.removeAll();
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: "Generate alias email for this site",
      contexts: ["editable"],
    });
  } catch {
    // contextMenus API may be missing if permission revoked between checks.
  }
}

chrome.runtime.onInstalled.addListener(ensureContextMenu);
chrome.runtime.onStartup.addListener(ensureContextMenu);
chrome.permissions.onAdded?.addListener(ensureContextMenu);

chrome.contextMenus?.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== CONTEXT_MENU_ID || !tab?.id) return;
  await generateAndOverlay(tab);
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "generate-alias") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  await generateAndOverlay(tab);
});

// Overlay → background: user picked an alias. Record history + bump counter.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type !== "alias-committed" || !sender.tab?.id) return;
  const pending = pendingByTab.get(sender.tab.id);
  if (!pending) return;
  pendingByTab.delete(sender.tab.id);
  const site = pending.site;
  const domain = pending.domain;
  addHistoryEntry({ email: msg.email, site, domain });
  // Only bump when the {counter} token is in play AND the user took the
  // freshly-generated alias (not a reuse pick).
  if (msg.kind === "generated" && pending.usesCounter) {
    bumpCounter(site, domain);
  }
});

async function generateAndOverlay(tab) {
  const state = await loadState();
  if (!state.domains.length) {
    await notify("No alias domains configured — open the extension settings to add one.");
    return;
  }

  const hostname = tab.url ? new URL(tab.url).hostname : "";
  const site = hostname ? siteForHostname(hostname, state.siteOverrides) : "site";

  const domainEntry =
    state.domains.find((d) => d.value === state.defaultDomain) || state.domains[0];
  const fmt = resolveFormat(state, domainEntry.value);
  const suffix = buildSuffix(fmt.suffix);
  const counter = readCounter(state, site, domainEntry.value);
  const generated = buildAlias(site, domainEntry, fmt, suffix, { counter });
  const reuse = findHistoryForSite(state, site)
    .slice(0, 5)
    .map((e) => ({ email: e.email }));

  const hasScripting = await chrome.permissions.contains({ permissions: ["scripting"] });
  if (!hasScripting) {
    await notify("Autofill needs the scripting permission — open the popup once to grant it.");
    return;
  }

  // Stash the context so the message-back handler can finalize whatever
  // the user picks in the overlay.
  pendingByTab.set(tab.id, {
    site,
    domain: domainEntry.value,
    usesCounter: Boolean(fmt.template?.includes("{counter}")),
  });

  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: showAliasOverlay,
      args: [{ generated, reuse }],
    });
    if (!result?.result?.ok) {
      // No focused field — fall back to silent autofill behaviour from v1.1.
      pendingByTab.delete(tab.id);
      const [filled] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: fillEmailField,
        args: [generated],
      });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (text) => navigator.clipboard.writeText(text).catch(() => {}),
        args: [generated],
      });
      await addHistoryEntry({ email: generated, site, domain: domainEntry.value });
      if (fmt.template?.includes("{counter}")) {
        await bumpCounter(site, domainEntry.value);
      }
      if (!filled?.result?.ok) await notify(`Alias copied: ${generated}`);
    }
  } catch {
    pendingByTab.delete(tab.id);
  }
}

async function notify(message) {
  // Chrome service workers can't show toasts directly without the notifications
  // permission (which we don't request). Log to console for debugging — the
  // user-visible feedback is the autofill itself plus the history entry.
  console.info("[alias-email-gen]", message);
}
