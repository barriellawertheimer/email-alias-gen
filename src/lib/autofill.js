// Self-contained function injected into the active tab via
// chrome.scripting.executeScript({ func: fillEmailField, args: [email] }).
//
// It MUST be self-contained (no closure references) because executeScript
// serializes the function source and re-evaluates it in the target page.

export function fillEmailField(email) {
  const candidates = [
    document.activeElement,
    document.querySelector("input:focus"),
    document.querySelector('input[type="email"]'),
    document.querySelector('input[autocomplete*="email" i]'),
    document.querySelector('input[name*="email" i]'),
    document.querySelector('input[id*="email" i]'),
  ];
  let target = null;
  for (const el of candidates) {
    if (
      el &&
      el.tagName === "INPUT" &&
      !el.disabled &&
      !el.readOnly &&
      (el.type === "email" || el.type === "text" || el.type === "")
    ) {
      target = el;
      break;
    }
  }
  if (!target) return { ok: false, reason: "no-field" };

  const proto = Object.getPrototypeOf(target);
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (setter) setter.call(target, email);
  else target.value = email;

  target.dispatchEvent(new Event("input", { bubbles: true }));
  target.dispatchEvent(new Event("change", { bubbles: true }));
  target.focus();
  return { ok: true };
}
