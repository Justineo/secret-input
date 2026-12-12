const signatures = [
  ["1Password", "com-1password-button, com-1password-menu, [data-com-onepassword-filled]"],
  ["Bitwarden", "[data-bitwarden-watching], bw-inline-menu"],
  ["LastPass", "[data-lastpass-icon-root], [data-lastpass-root], [data-lastpass-infield]"],
  ["Dashlane", "[data-dashlane-rid], [data-dashlane-classification]"],
  ["Keeper", "[data-keeper-lock-id], [data-keeper-edited]"],
  ["Proton Pass", "[data-protonpass-form], [data-protonpass-role]"],
] as const;

export const passwordManagerAttributes = {
  "data-1p-ignore": "",
  "data-bwignore": "true",
  "data-form-type": "other",
  "data-lpignore": "true",
  "data-protonpass-ignore": "true",
} as const;

// Prop keys are case-sensitive, but HTML keeps the first spelling of a
// duplicate attribute. Drop collisions before rendering, including on the server.
export function inputAttributes(props: Record<string, unknown>): Record<string, unknown> {
  const attrs: Record<string, unknown> = { ...passwordManagerAttributes };
  for (const key of Object.keys(props)) {
    const name = key.toLowerCase();
    if (
      name === "type" ||
      name === "autocomplete" ||
      name === "value" ||
      Object.hasOwn(passwordManagerAttributes, name)
    ) {
      continue;
    }
    attrs[key] = props[key];
  }
  return attrs;
}

export function findPasswordManager(root: ParentNode): string | undefined {
  return signatures.find(([, selector]) => root.querySelector(selector))?.[0];
}

// Only the demo watches for extensions. Recheck the document only when
// a known attribute changes or an added subtree contains a marker.
export function observePasswordManagers(root: Element, check: () => void): MutationObserver {
  const selector = signatures.map(([, signature]) => signature).join(",");
  const observer = new MutationObserver((records) => {
    for (const { attributeName, addedNodes } of records) {
      if (attributeName && selector.includes(`[${attributeName}]`)) return check();
      for (const node of addedNodes) {
        if (node instanceof Element && (node.matches(selector) || node.querySelector(selector))) {
          return check();
        }
      }
    }
  });
  observer.observe(root, { attributes: true, childList: true, subtree: true });
  return observer;
}
