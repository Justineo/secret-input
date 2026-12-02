export function historyShortcut(redo = false): string {
  const modifier = /Mac|iPhone|iPad|iPod/.test(navigator.platform) ? "Command" : "Control";
  const key = redo ? "{Shift>}z{/Shift}" : "z";
  return `{${modifier}>}${key}{/${modifier}}`;
}

export function beforeInput(
  input: HTMLInputElement | HTMLTextAreaElement,
  inputType: string,
  data: string | null = null,
  cancelable = true,
): InputEvent {
  const event = new InputEvent("beforeinput", {
    bubbles: true,
    cancelable,
    composed: true,
    data,
    inputType,
  });
  input.dispatchEvent(event);
  return event;
}

export function insertText(input: HTMLInputElement | HTMLTextAreaElement, text: string): void {
  input.setSelectionRange(input.value.length, input.value.length);
  beforeInput(input, "insertText", text);
}

export function formDataFor(form: HTMLFormElement): FormData {
  const formData = new FormData(form);
  const event = new Event("formdata");
  Object.defineProperty(event, "formData", { value: formData });
  form.dispatchEvent(event);
  return formData;
}

export function composition(
  input: HTMLInputElement | HTMLTextAreaElement,
  type: "compositionend" | "compositionstart",
  data = "",
): void {
  const event = new CompositionEvent(type, { bubbles: true });
  Object.defineProperty(event, "data", { value: data });
  input.dispatchEvent(event);
}
