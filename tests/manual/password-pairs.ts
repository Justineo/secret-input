import { getController } from "../../src/form.ts";

const helpers = new WeakSet<HTMLInputElement>();
// Password managers can keep treating an input as a password during reveal.
const passwords = new WeakSet<HTMLInputElement>();
const textTypes = new Set(["text", "email", "tel", "url", "search", "number"]);

export function createHelper(document: Document): HTMLInputElement {
  const helper = document.createElement("input");
  helper.type = "text";
  helper.autocomplete = "off";
  helper.readOnly = true;
  helper.tabIndex = -1;
  helper.setAttribute("aria-hidden", "true");
  helper.style.cssText =
    "position:fixed;left:0;top:0;width:1px;height:1px;clip-path:inset(50%);border:0;padding:0;pointer-events:none";
  helpers.add(helper);
  return helper;
}

// Approximate the positional fallback only. A browser can prefer another field
// based on its label, saved logins or predictions unavailable to the page.
function findCandidates(root: Document | ShadowRoot): Set<HTMLInputElement> {
  const candidates = new Set<HTMLInputElement>();
  // A null owner groups unowned controls. A null value closes the group once
  // we see an explicit username or the first password.
  const previous = new Map<HTMLFormElement | null, HTMLInputElement | null>();
  for (const input of root.querySelectorAll("input")) {
    if (helpers.has(input)) continue;
    const { form, type } = input;
    if (type === "password") passwords.add(input);
    else if (!textTypes.has(type)) continue;
    const field = previous.get(form);
    if (field === null) continue;
    if (passwords.has(input)) {
      if (field && getController(field)) candidates.add(field);
      previous.set(form, null);
    } else {
      previous.set(form, input.autocomplete.split(" ").includes("username") ? null : input);
    }
  }
  return candidates;
}

function affectsPairs(record: MutationRecord): boolean {
  if (record.type === "attributes")
    return record.attributeName === "id" || record.target instanceof HTMLInputElement;
  for (const nodes of [record.addedNodes, record.removedNodes]) {
    for (const node of nodes) {
      if (
        node instanceof Element &&
        (node.matches("input,[id]") || node.querySelector("input,[id]"))
      )
        return true;
    }
  }
  return false;
}

// Install once per test page. Keep the same helper when a framework remounts
// the password without changing which secret precedes it.
export function observePasswordPairs(root: Document | ShadowRoot) {
  const active = new Map<HTMLInputElement, HTMLInputElement>();
  function reconcile() {
    const candidates = findCandidates(root);
    for (const [field, helper] of active) {
      if (candidates.has(field)) continue;
      helper.remove();
      active.delete(field);
    }
    for (const field of candidates) {
      const helper = active.get(field) ?? createHelper(field.ownerDocument);
      const owner = field.getAttribute("form");
      if (owner === null) helper.removeAttribute("form");
      else if (helper.getAttribute("form") !== owner) helper.setAttribute("form", owner);
      if (field.nextSibling !== helper) field.after(helper);
      active.set(field, helper);
    }
  }

  const observer = new MutationObserver((records) => {
    if (!records.some(affectsPairs)) return;
    // A password can be inserted and revealed in the same mutation batch.
    for (const { attributeName, oldValue, target } of records) {
      if (
        attributeName === "type" &&
        oldValue?.toLowerCase() === "password" &&
        target instanceof HTMLInputElement
      )
        passwords.add(target);
    }
    reconcile();
    // Only synchronous helper changes were queued during reconciliation.
    observer.takeRecords();
  });
  reconcile();
  observer.observe(root, {
    subtree: true,
    childList: true,
    attributeFilter: ["type", "form", "id", "autocomplete"],
    attributeOldValue: true,
  });
  return {
    helperFor: (field: HTMLInputElement) => active.get(field),
    disconnect() {
      observer.disconnect();
      for (const helper of active.values()) helper.remove();
      active.clear();
    },
  };
}
