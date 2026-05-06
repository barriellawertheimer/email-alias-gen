// Self-contained function injected into the active tab via
// chrome.scripting.executeScript({ func: showAliasOverlay, args: [...] }).
//
// Like autofill.js, it MUST be self-contained because executeScript
// serializes the function source and re-runs it in the target page.
//
// It mounts a small overlay near the focused email field showing the
// generated alias plus any reuse suggestions; the user clicks one to
// fill the field. Result returns through chrome.runtime messaging so
// the background can record history and bump counters.

export function showAliasOverlay({ generated, reuse }) {
  const HOST_ID = "__alias_email_gen_overlay__";

  // Pick the same field autofill.js would target.
  function pickField() {
    const candidates = [
      document.activeElement,
      document.querySelector("input:focus"),
      document.querySelector('input[type="email"]'),
      document.querySelector('input[autocomplete*="email" i]'),
      document.querySelector('input[name*="email" i]'),
      document.querySelector('input[id*="email" i]'),
    ];
    for (const el of candidates) {
      if (
        el &&
        el.tagName === "INPUT" &&
        !el.disabled &&
        !el.readOnly &&
        (el.type === "email" || el.type === "text" || el.type === "")
      ) {
        return el;
      }
    }
    return null;
  }

  const target = pickField();
  if (!target) return { ok: false, reason: "no-field" };

  // Tear down any prior overlay (e.g. shortcut pressed twice).
  document.getElementById(HOST_ID)?.remove();

  const host = document.createElement("div");
  host.id = HOST_ID;
  // Position near the bottom-left of the field. Use viewport coords +
  // window.scrollX/Y so the overlay sticks during scroll-resistant cases.
  const rect = target.getBoundingClientRect();
  Object.assign(host.style, {
    position: "absolute",
    top: `${rect.bottom + window.scrollY + 4}px`,
    left: `${rect.left + window.scrollX}px`,
    zIndex: "2147483647",
    all: "initial",
  });

  // Shadow DOM so the host page's CSS can't reach in.
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
    .box {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 13px; color: #222; background: #fff;
      border: 1px solid #ccc; border-radius: 6px; padding: 8px;
      min-width: 280px; max-width: 360px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.12);
    }
    @media (prefers-color-scheme: dark) {
      .box { background: #1f1f1f; color: #e8eaed; border-color: #444; box-shadow: 0 4px 12px rgba(0,0,0,0.5); }
      button { background: #1f1f1f; color: #e8eaed; border-color: #444; }
      .reuse-head { color: #9aa0a6; }
      .row.gen { background: #2a2a2a; }
    }
    .head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
    .title { font-size: 11px; color: #666; font-weight: 600; text-transform: uppercase; letter-spacing: .5px; }
    .close { background: none; border: none; cursor: pointer; font-size: 16px; color: #666; padding: 0 4px; }
    .row {
      display: flex; align-items: center; gap: 6px; padding: 4px 6px; border-radius: 4px;
    }
    .row.gen { background: #f5f5f7; margin-bottom: 6px; }
    .row + .row { margin-top: 2px; }
    .email {
      flex: 1; font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
      font-size: 12px; word-break: break-all;
    }
    button {
      padding: 2px 8px; font-size: 12px; border: 1px solid #ccc; background: #fff;
      border-radius: 4px; cursor: pointer; font-family: inherit;
    }
    button.primary { background: #1a73e8; color: #fff; border-color: #1a73e8; }
    .reuse-head { font-size: 11px; color: #666; margin: 8px 0 4px; }
  `;
  shadow.appendChild(style);

  const box = document.createElement("div");
  box.className = "box";

  const head = document.createElement("div");
  head.className = "head";
  const title = document.createElement("span");
  title.className = "title";
  title.textContent = "Email Alias Generator";
  const close = document.createElement("button");
  close.className = "close";
  close.textContent = "✕";
  close.setAttribute("aria-label", "Close");
  head.append(title, close);
  box.appendChild(head);

  // Generated row.
  const genRow = document.createElement("div");
  genRow.className = "row gen";
  const genEmail = document.createElement("span");
  genEmail.className = "email";
  genEmail.textContent = generated;
  const genBtn = document.createElement("button");
  genBtn.className = "primary";
  genBtn.textContent = "Use";
  genRow.append(genEmail, genBtn);
  box.appendChild(genRow);

  // Reuse rows.
  if (Array.isArray(reuse) && reuse.length) {
    const head2 = document.createElement("div");
    head2.className = "reuse-head";
    head2.textContent = `Reuse a previous alias for this site (${reuse.length})`;
    box.appendChild(head2);
    for (const r of reuse) {
      const row = document.createElement("div");
      row.className = "row";
      const span = document.createElement("span");
      span.className = "email";
      span.textContent = r.email;
      const btn = document.createElement("button");
      btn.textContent = "Use";
      btn.addEventListener("click", () => commit(r.email, "reuse"));
      row.append(span, btn);
      box.appendChild(row);
    }
  }

  shadow.appendChild(box);
  document.documentElement.appendChild(host);

  function teardown() {
    host.remove();
    document.removeEventListener("keydown", onKey, true);
  }
  function onKey(e) {
    if (e.key === "Escape") teardown();
  }
  document.addEventListener("keydown", onKey, true);

  function fillField(email) {
    const proto = Object.getPrototypeOf(target);
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(target, email);
    else target.value = email;
    target.dispatchEvent(new Event("input", { bubbles: true }));
    target.dispatchEvent(new Event("change", { bubbles: true }));
    target.focus();
  }

  function commit(email, kind) {
    fillField(email);
    navigator.clipboard.writeText(email).catch(() => {});
    try {
      chrome.runtime?.sendMessage?.({ type: "alias-committed", kind, email });
    } catch {
      // Page may not have access to chrome.runtime in all contexts; the
      // background's executeScript callback also gets the result below.
    }
    teardown();
  }

  genBtn.addEventListener("click", () => commit(generated, "generated"));
  close.addEventListener("click", teardown);

  return { ok: true };
}
