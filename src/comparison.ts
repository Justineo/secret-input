import "./comparison.css";
import { createSecretInput } from "./index.ts";

import { initializeTextareaExperiment } from "./textarea-experiment.ts";

import comparisonHTML from "./comparison.html?raw";

function requiredElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new TypeError(`Missing demo element: ${selector}`);
  }
  return element;
}

export function initializeComparison(root: HTMLElement, onReset: () => void): void {
  const template = document.createElement("template");
  template.innerHTML = comparisonHTML;
  root.replaceChildren(template.content);

  const masked = requiredElement<HTMLInputElement>("#masked-signing-secret");
  const controller = createSecretInput(masked);
  const textarea = requiredElement<HTMLTextAreaElement>("#textarea-signing-secret");
  const textareaStatus = requiredElement<HTMLElement>("#textarea-status");
  initializeTextareaExperiment(textarea, textareaStatus);
  const cssMasked = requiredElement<HTMLInputElement>("#css-signing-secret");

  cssMasked.style.setProperty("ime-mode", "disabled");
  cssMasked.addEventListener("compositionstart", (event) => {
    event.preventDefault();
  });

  if (CSS.supports("-webkit-text-security", "disc")) {
    cssMasked.style.setProperty("-webkit-text-security", "disc");
  } else {
    cssMasked.readOnly = true;
    const status = requiredElement<HTMLElement>("#css-status");
    status.hidden = false;
    cssMasked.setAttribute("aria-describedby", status.id);
  }

  const showValues = requiredElement<HTMLInputElement>("#show-actual-values");
  const previews = [
    ...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[id$="-signing-secret"]'),
  ].map((field) => {
    const preview = document.createElement("p");
    preview.className = "actual-value";
    preview.hidden = true;
    const label = document.createElement("span");
    label.textContent = "Actual value";
    const value = document.createElement("code");
    preview.append(label, value);
    field.after(preview);

    const synchronize = () => {
      if (!showValues.checked) {
        if (!preview.hidden) {
          preview.hidden = true;
          value.textContent = "";
        }
        return;
      }
      const next = JSON.stringify(field === masked ? controller.value : field.value);
      if (value.textContent !== next) value.textContent = next;
      if (preview.hidden) preview.hidden = false;
    };
    field.addEventListener("input", synchronize);
    field.addEventListener("change", synchronize);
    field.addEventListener("focus", synchronize);
    return synchronize;
  });
  showValues.addEventListener("change", () => {
    for (const synchronize of previews) synchronize();
  });

  requiredElement<HTMLElement>(".comparison-page").addEventListener("submit", (event) => {
    event.preventDefault();
    if (event.target === textarea.form) {
      textareaStatus.textContent = "Test form submitted. Nothing was sent.";
    }
  });

  requiredElement<HTMLButtonElement>("#reset-demo").addEventListener("click", onReset);
}
