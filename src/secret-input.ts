import {
  getController,
  installFormHandlers,
  isDisabled,
  registerController,
  settleReset,
} from "./form.ts";
import type { ManagedField } from "./form.ts";
import {
  graphemeIndexAtOffset,
  nextWordBoundary,
  offsetAtGraphemeIndex,
  previousWordBoundary,
  splitGraphemes,
} from "./graphemes.ts";
import { createHistory, historyInputType } from "./history.ts";
import type { Selection } from "./history.ts";
import { passwordManagerAttributes } from "./password-manager.ts";
import { createValidation } from "./validation.ts";
import type { ValidationRules } from "./validation.ts";

const MASK = "•";

function sanitize(value: string): string {
  return value.replace(/[\r\n]/gu, "");
}

function normalizeValue(value: string | undefined): string {
  return sanitize(String(value ?? ""));
}

export function redact(value: string): string {
  return MASK.repeat(splitGraphemes(sanitize(value)).length);
}

export interface SecretInputOptions extends ValidationRules {
  /** Actual value. At creation, defaults to defaultValue, then the empty string. */
  value?: string | undefined;
  /** Form-reset value. At creation, defaults to the initial actual value. */
  defaultValue?: string | undefined;
  /** Reveal plaintext explicitly. Defaults to false. */
  revealed?: boolean | undefined;
  /** Mirrors native requiredness on the input. Defaults to false. */
  required?: boolean | undefined;
  /** Application error, retained until explicitly cleared with an empty string or undefined. */
  customValidity?: string | undefined;
}

export interface SecretInputController {
  readonly input: HTMLInputElement;
  /** Authoritative secret; input.value is presentation only. */
  readonly value: string;
  readonly defaultValue: string;
  readonly revealed: boolean;
  /** Apply a synchronous patch. Omitted keys are unchanged; undefined clears a setting. */
  update(options: SecretInputOptions): void;
}

interface Edit extends Selection {
  isComposing?: boolean;
  data: string | null;
  inputType: string;
}

interface AppliedOperation {
  readonly kind: "applied";
  readonly inputType: string;
  selection: Selection;
}

type PendingOperation =
  | { kind: "transfer"; edit: Edit; source: Event }
  | { kind: "deferred"; edit: Edit }
  | AppliedOperation;

interface Controller extends SecretInputController, ManagedField {}

function validateLengths({ minLength, maxLength }: ValidationRules): void {
  for (const length of [minLength, maxLength]) {
    if (length !== undefined && (!Number.isInteger(length) || length < 0 || length > 2 ** 31 - 1)) {
      throw new RangeError("Length limits must be integers between 0 and 2147483647.");
    }
  }
}

function setDefaultAttribute(input: HTMLInputElement, name: string, value: string): void {
  if (!input.hasAttribute(name)) {
    input.setAttribute(name, value);
  }
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

function collapsed(position: number): Selection {
  return { start: position, end: position };
}

function getPlatform(view: Window | null): string {
  const nav = view?.navigator as
    | (Navigator & { readonly userAgentData?: { readonly platform?: string } })
    | undefined;
  return nav?.userAgentData?.platform || nav?.platform || "";
}

function createController(input: HTMLInputElement, options: SecretInputOptions): Controller {
  const history = createHistory();
  const validate = createValidation(input);

  let composition: Selection | undefined;
  let canceledCompositionRange: Selection | undefined;
  let customValidity = String(options.customValidity ?? "");
  let defaultValue = normalizeValue(options.defaultValue ?? options.value);
  let dirtySinceCommit = false;
  let dispatchingChange: Event | undefined;
  let dispatchingInput: InputEvent | undefined;
  let pendingOperation: PendingOperation | undefined;
  let revealed = options.revealed ?? false;
  let renderRevision = 0;
  let skipCompositionCommit = false;
  let value = normalizeValue(options.value ?? options.defaultValue);
  let valueAtCommit = value;
  let segmentedValue = value;
  let valueParts = splitGraphemes(value);

  const rules: ValidationRules = {
    pattern: options.pattern,
    minLength: options.minLength,
    maxLength: options.maxLength,
    validationMessages: options.validationMessages,
  };
  input.required = options.required ?? false;

  function getParts(): readonly string[] {
    if (segmentedValue !== value) {
      segmentedValue = value;
      valueParts = splitGraphemes(value);
    }
    return valueParts;
  }

  function presentation(): string {
    return revealed ? value : MASK.repeat(getParts().length);
  }

  function clearPendingInput(): void {
    composition = undefined;
    canceledCompositionRange = undefined;
    pendingOperation = undefined;
    skipCompositionCommit = false;
  }

  function reset(): void {
    clearPendingInput();
    value = defaultValue;
    render(collapsed(getParts().length));
    valueAtCommit = value;
    history.clear();
    dirtySinceCommit = false;
  }

  function update(patch: SecretInputOptions): void {
    validateLengths(patch);
    settleReset(input.form);
    const currentSelection = selection();
    const nextValue = "value" in patch ? normalizeValue(patch.value) : value;
    const nextRevealed = "revealed" in patch ? Boolean(patch.revealed) : revealed;
    const valueChanged = nextValue !== value;
    if (valueChanged) {
      clearPendingInput();
      history.clear();
      value = nextValue;
      valueAtCommit = value;
      dirtySinceCommit = false;
    } else if (nextRevealed !== revealed) {
      clearPendingInput();
      history.breakGroup();
    }
    revealed = nextRevealed;
    if ("defaultValue" in patch) defaultValue = normalizeValue(patch.defaultValue);
    if ("required" in patch) input.required = patch.required ?? false;
    if ("customValidity" in patch) customValidity = String(patch.customValidity ?? "");
    if ("pattern" in patch) rules.pattern = patch.pattern;
    if ("minLength" in patch) rules.minLength = patch.minLength;
    if ("maxLength" in patch) rules.maxLength = patch.maxLength;
    if ("validationMessages" in patch) rules.validationMessages = patch.validationMessages;
    installFormHandlers(input);
    render(valueChanged ? collapsed(getParts().length) : currentSelection);
  }

  function selection(): Selection {
    const parts = getParts();
    const length = parts.length;
    const startOffset = input.selectionStart ?? length;
    const endOffset = input.selectionEnd ?? startOffset;
    const start = revealed ? graphemeIndexAtOffset(parts, startOffset) : startOffset;
    const end = revealed
      ? graphemeIndexAtOffset(parts, endOffset, endOffset > startOffset)
      : endOffset;
    const safeStart = clamp(start, 0, length);

    return {
      direction: input.selectionDirection ?? "none",
      start: safeStart,
      end: clamp(end, safeStart, length),
    };
  }

  function render(targetSelection?: Selection): void {
    const revision = ++renderRevision;
    const nextPresentation = presentation();
    if (input.value !== nextPresentation) input.value = nextPresentation;
    const message = customValidity || validate(value, rules);
    // A formatter can trigger an update; keep the newer validity and selection.
    if (revision !== renderRevision) return;
    // The native slot can be changed outside the controller. Barred controls
    // hide their validationMessage until they become editable again.
    if (
      !input.willValidate ||
      input.validity.customError !== Boolean(message) ||
      (message && input.validationMessage !== message)
    ) {
      input.setCustomValidity(message);
    }

    if (targetSelection) {
      if (pendingOperation?.kind === "applied") {
        // Keep applied selection in sync before renderSelection triggers
        // synchronous selectionchange listeners in some environments.
        pendingOperation.selection = {
          start: targetSelection.start,
          end: targetSelection.end,
          direction: targetSelection.direction ?? "none",
        };
      }
      renderSelection(targetSelection);
    }
  }

  function renderSelection(targetSelection: Selection): void {
    const parts = getParts();
    const start = revealed
      ? offsetAtGraphemeIndex(parts, targetSelection.start)
      : targetSelection.start;
    const end = revealed ? offsetAtGraphemeIndex(parts, targetSelection.end) : targetSelection.end;
    if (
      input.selectionStart !== start ||
      input.selectionEnd !== end ||
      input.selectionDirection !== (targetSelection.direction ?? "none")
    ) {
      input.setSelectionRange(start, end, targetSelection.direction);
    }
  }

  function replace(edit: Edit, insertedText: string, start = edit.start, end = edit.end): void {
    const { inputType } = edit;
    const parts = getParts();
    const safeStart = clamp(start, 0, parts.length);
    const safeEnd = clamp(end, safeStart, parts.length);
    const prefix = parts.slice(0, safeStart).join("");
    const suffix = parts.slice(safeEnd).join("");
    let insertedParts = splitGraphemes(sanitize(insertedText));
    const maxLength = rules.maxLength ?? -1;

    if (maxLength >= 0) {
      const available = Math.max(maxLength - prefix.length - suffix.length, 0);
      let insertedLength = 0;
      const firstOverflow = insertedParts.findIndex((part) => {
        insertedLength += part.length;
        return insertedLength > available;
      });
      if (firstOverflow >= 0) {
        insertedParts = insertedParts.slice(0, firstOverflow);
      }
    }

    const inserted = insertedParts.join("");
    // Reject an insertion that cannot contribute any text. It must not turn
    // into a deletion of the selection or move the next edit to another range.
    if (insertedText && !inserted) {
      history.breakGroup();
      render(edit);
      return;
    }
    const nextValue = prefix + inserted + suffix;
    // Segmentation can change across either splice boundary (combining marks,
    // regional indicators, ZWJ sequences). Map the resulting UTF-16 offset.
    const nextOffset = prefix.length + inserted.length;
    const nextParts = splitGraphemes(nextValue);
    const nextCaret = graphemeIndexAtOffset(nextParts, nextOffset, true);

    if (nextValue === value) {
      history.breakGroup();
      render(collapsed(nextCaret));
      return;
    }

    history.record(
      inputType,
      {
        value,
        start: edit.start,
        end: edit.end,
        direction: edit.direction ?? "none",
      },
      { value: nextValue, ...collapsed(nextCaret) },
    );

    value = nextValue;
    segmentedValue = value;
    valueParts = nextParts;
    dirtySinceCommit = true;
    render(collapsed(nextCaret));
    dispatchInput(inputType, inserted || null);
  }

  function dispatchInput(inputType: string, data: string | null): void {
    const event = new InputEvent("input", {
      bubbles: true,
      composed: true,
      data,
      inputType,
      isComposing: composition !== undefined,
    });
    const previous = dispatchingInput;
    dispatchingInput = event;
    try {
      input.dispatchEvent(event);
    } finally {
      dispatchingInput = previous;
    }
  }

  function traverseHistory(inputType: "historyUndo" | "historyRedo", edit: Edit): void {
    history.breakGroup();
    pendingOperation = undefined;
    if (composition || edit.isComposing || isDisabled(input) || input.readOnly) {
      render();
      return;
    }

    const snapshot = history.traverse(inputType);
    if (!snapshot) {
      render(edit);
      return;
    }

    value = snapshot.value;
    dirtySinceCommit = true;
    render(snapshot);
    dispatchInput(inputType, null);
  }

  function finishComposition(range: Selection, text: string): void {
    clearPendingInput();
    if (!text || isDisabled(input) || input.readOnly) {
      render(range);
      return;
    }
    replace({ ...range, data: text, inputType: "insertFromComposition" }, text);
  }

  function executeEdit(edit: Edit): void {
    const { data, inputType } = edit;
    let { end, start } = edit;

    // Some IMEs continue after a canceled start. Promote its original range
    // only when the engine actually sends a composition edit.
    if (canceledCompositionRange) {
      if (
        inputType === "insertCompositionText" ||
        inputType === "insertFromComposition" ||
        (inputType === "insertText" && edit.isComposing)
      ) {
        composition = canceledCompositionRange;
      }
      canceledCompositionRange = undefined;
    }

    if (inputType === "historyUndo" || inputType === "historyRedo") {
      traverseHistory(inputType, edit);
      return;
    }

    history.breakGroupIfDifferentType(inputType);

    if (isDisabled(input) || input.readOnly) {
      render(edit);
      return;
    }

    const parts = getParts();
    let insertedText = "";
    switch (inputType) {
      case "insertCompositionText": {
        composition ??= { start, end, direction: edit.direction ?? "none" };
        // Replacing browser-written drafts can end the engine's composition.
        // Keep the original replacement range for either compositionend or the
        // ordinary insertText that some engines deliver after that interruption.
        render(composition);
        return;
      }
      case "insertFromComposition": {
        if (skipCompositionCommit) {
          skipCompositionCommit = false;
          render();
          return;
        }
        finishComposition(composition ?? edit, data ?? "");
        return;
      }
      case "insertFromDrop":
      case "insertFromPaste":
      case "insertFromPasteAsQuotation":
      case "insertFromYank":
      case "insertText":
        if (!data) {
          render(edit);
          return;
        }
        if (composition && inputType === "insertText") {
          if (edit.isComposing) {
            render(composition);
          } else {
            finishComposition(composition, data);
          }
          return;
        }
        insertedText = data;
        break;
      case "deleteContentBackward":
        start = start === end ? Math.max(start - 1, 0) : start;
        break;
      case "deleteContentForward":
        end = start === end ? Math.min(end + 1, parts.length) : end;
        break;
      case "deleteWordBackward":
        if (start === end) start = revealed ? previousWordBoundary(parts, start) : 0;
        break;
      case "deleteWordForward":
        if (start === end) end = revealed ? nextWordBoundary(parts, end) : parts.length;
        break;
      case "deleteContent":
        break;
      case "deleteByDrag":
      case "deleteByCut":
        if (!revealed) {
          render(edit);
          return;
        }
        break;
      case "deleteHardLineBackward":
      case "deleteSoftLineBackward":
        if (start === end) start = 0;
        break;
      case "deleteHardLineForward":
      case "deleteSoftLineForward":
        if (start === end) end = parts.length;
        break;
      case "deleteEntireSoftLine":
        start = 0;
        end = parts.length;
        break;
      default:
        // Autocorrection, autofill-like replacement, and unknown mutations do
        // not become secret state.
        render(edit);
        return;
    }

    replace(edit, insertedText, start, end);
  }

  function isPendingOperation(operation: PendingOperation): boolean {
    return pendingOperation === operation;
  }

  function setPendingOperation(operation: PendingOperation, source: Event): void {
    pendingOperation = operation;
    const expire = (): void => {
      if (pendingOperation !== operation) {
        return;
      }
      // Native dispatch can run microtasks before its input/default action.
      // Synthetic dispatch still expires at the ordinary microtask boundary.
      if (source.eventPhase !== Event.NONE) {
        setTimeout(expire, 0);
        return;
      }
      pendingOperation = undefined;
    };
    queueMicrotask(expire);
  }

  function captureTransfer(
    data: string,
    inputType: "insertFromDrop" | "insertFromPaste",
    source: Event,
  ): void {
    settleReset(input.form);
    setPendingOperation(
      { kind: "transfer", edit: { ...selection(), data, inputType }, source },
      source,
    );
  }

  function handleBeforeInput(event: InputEvent): void {
    settleReset(input.form);
    const pending = pendingOperation;
    pendingOperation = undefined;
    if (event.defaultPrevented) {
      history.breakGroup();
      render();
      return;
    }
    // Let text inputs perform native implicit submission on Enter.
    if (event.inputType === "insertLineBreak" || event.inputType === "insertParagraph") {
      if (!event.isComposing && !composition) {
        commitChange();
      }
      render();
      return;
    }
    const transfer =
      pending?.kind === "transfer" &&
      pending.edit.inputType === event.inputType &&
      !pending.source.defaultPrevented
        ? pending.edit.data
        : null;
    const range = selection();
    const edit: Edit = {
      ...range,
      data: event.dataTransfer?.getData("text/plain") ?? transfer ?? event.data,
      inputType: event.inputType,
      isComposing: event.isComposing,
    };

    if (!event.cancelable) {
      setPendingOperation({ kind: "deferred", edit }, event);
      return;
    }

    event.preventDefault();
    // Some keyboards still mutate the DOM after a canceled beforeinput.
    // Retain the rendered selection for that input opportunity, without
    // applying the same edit again or adopting the browser-written value.
    const applied: AppliedOperation = {
      kind: "applied",
      inputType: edit.inputType,
      selection: range,
    };
    setPendingOperation(applied, event);
    executeEdit(edit);
    if (isPendingOperation(applied)) {
      // Capture any selection adjustments made synchronously inside input listeners.
      applied.selection = selection();
    }
  }

  function handleKeyPress(event: KeyboardEvent): void {
    // Safari can submit a single-line input without a line-break beforeinput event.
    // keypress follows an uncanceled keydown and precedes native form validation.
    if (event.key === "Enter" && !event.defaultPrevented && !event.isComposing && !composition) {
      commitChange();
    }
  }

  function handleKeyDown(event: KeyboardEvent): void {
    settleReset(input.form);
    pendingOperation = undefined;
    const key = event.key.toLowerCase();
    if (
      key.startsWith("arrow") ||
      key === "home" ||
      key === "end" ||
      key === "pageup" ||
      key === "pagedown" ||
      ((event.ctrlKey || event.metaKey) && key === "a")
    ) {
      if (!event.isComposing) canceledCompositionRange = undefined;
      history.breakGroup();
    }

    if (
      event.ctrlKey === event.metaKey ||
      event.altKey ||
      event.defaultPrevented ||
      event.isComposing ||
      event.keyCode === 229 ||
      composition
    ) {
      return;
    }

    const inputType = historyInputType(event, key, getPlatform(input.ownerDocument.defaultView));
    if (!inputType) return;

    event.preventDefault();
    executeEdit({ ...selection(), data: null, inputType });
  }

  function handleNativeInput(event: InputEvent): void {
    if (event === dispatchingInput) {
      return;
    }

    event.stopImmediatePropagation();
    const pending = pendingOperation;
    pendingOperation = undefined;

    if (pending?.kind === "applied" && pending.inputType === event.inputType) {
      render(pending.selection);
      return;
    }
    if (pending?.kind === "deferred" && pending.edit.inputType === event.inputType) {
      executeEdit(pending.edit);
      return;
    }
    if (
      pending?.kind === "transfer" &&
      pending.edit.inputType === event.inputType &&
      !pending.source.defaultPrevented
    ) {
      executeEdit(pending.edit);
      return;
    }

    history.breakGroup();
    render(selection());
  }

  function handleNativeChange(event: Event): void {
    if (event === dispatchingChange) {
      return;
    }

    event.stopImmediatePropagation();
    pendingOperation = undefined;
    history.breakGroup();
    render(selection());
  }

  function preventExport(event: Event): void {
    if (!revealed) {
      event.preventDefault();
    }
  }

  function handleSelectionChange(): void {
    const applied = pendingOperation?.kind === "applied" ? pendingOperation : undefined;
    if (!history.hasOpenGroup() && !applied) {
      return;
    }
    const current = selection();
    // A browser-written value can also move the caret before input fires.
    // That movement is part of the mutation we will restore, not navigation.
    if (applied && input.value !== presentation()) {
      return;
    }
    if (
      applied &&
      (current.start !== applied.selection.start ||
        current.end !== applied.selection.end ||
        current.direction !== (applied.selection.direction ?? "none"))
    ) {
      pendingOperation = undefined;
    }
    history.breakGroupIfSelectionMoved(current);
  }

  function handlePointerDown(): void {
    pendingOperation = undefined;
    canceledCompositionRange = undefined;
    history.breakGroup();
  }

  function handlePaste(event: ClipboardEvent): void {
    if (event.clipboardData) {
      captureTransfer(event.clipboardData.getData("text/plain"), "insertFromPaste", event);
    }
  }

  function handleDrop(event: DragEvent): void {
    if (event.dataTransfer) {
      captureTransfer(event.dataTransfer.getData("text/plain"), "insertFromDrop", event);
    }
  }

  function handleCompositionStart(event: CompositionEvent): void {
    settleReset(input.form);
    history.breakGroup();
    clearPendingInput();
    if (event.defaultPrevented || isDisabled(input) || input.readOnly) return;
    event.preventDefault();
    if (event.defaultPrevented) canceledCompositionRange = selection();
    else composition = selection();
  }

  function handleCompositionEnd(event: CompositionEvent): void {
    settleReset(input.form);
    const range = composition ?? canceledCompositionRange;
    if (!range) return;
    finishComposition(range, event.data);
    if (!event.data) return;
    skipCompositionCommit = true;
    queueMicrotask(() => {
      skipCompositionCommit = false;
    });
  }

  function handleFocus(): void {
    pendingOperation = undefined;
    installFormHandlers(input);
    history.breakGroup();
    valueAtCommit = value;
    dirtySinceCommit = false;
    render();
  }

  function handleBlur(): void {
    clearPendingInput();
    history.breakGroup();
    render();
    commitChange();
  }

  function commitChange(): void {
    history.breakGroup();
    const changed = dirtySinceCommit && value !== valueAtCommit;
    dirtySinceCommit = false;
    valueAtCommit = value;
    if (!changed) {
      return;
    }
    const event = new Event("change", { bubbles: true });
    const previous = dispatchingChange;
    dispatchingChange = event;
    try {
      input.dispatchEvent(event);
    } finally {
      dispatchingChange = previous;
    }
  }

  input.addEventListener("beforeinput", handleBeforeInput);
  input.addEventListener("keydown", handleKeyDown);
  input.addEventListener("keypress", handleKeyPress);
  input.addEventListener("input", handleNativeInput, true);
  input.addEventListener("change", handleNativeChange, true);
  input.addEventListener("copy", preventExport);
  input.addEventListener("cut", preventExport);
  input.addEventListener("paste", handlePaste);
  input.addEventListener("pointerdown", handlePointerDown);
  input.addEventListener("select", handleSelectionChange);
  input.addEventListener("selectionchange", handleSelectionChange);
  input.addEventListener("dragstart", preventExport);
  input.addEventListener("drop", handleDrop);
  input.addEventListener("compositionstart", handleCompositionStart);
  input.addEventListener("compositionend", handleCompositionEnd);
  input.addEventListener("focus", handleFocus);
  input.addEventListener("blur", handleBlur);

  render();

  return {
    input,
    get value() {
      settleReset(input.form);
      return value;
    },
    get defaultValue() {
      return defaultValue;
    },
    get revealed() {
      return revealed;
    },
    update,
    reset,
  };
}

/** Create one controller per input. Repeated creation returns it without reinitializing. */
export function createSecretInput(
  input: HTMLInputElement,
  options: SecretInputOptions = {},
): SecretInputController {
  const existing = getController<Controller>(input);
  if (existing) return existing;
  validateLengths(options);

  input.type = "text";
  // These rules belong to the controller and must never validate presentation.
  // Existing native attributes are removed, not adopted as configuration.
  for (const name of ["pattern", "minlength", "maxlength"]) input.removeAttribute(name);
  input.autocomplete = "off";
  for (const [name, attributeValue] of Object.entries(passwordManagerAttributes)) {
    input.setAttribute(name, attributeValue);
  }
  setDefaultAttribute(input, "autocapitalize", "off");
  setDefaultAttribute(input, "autocorrect", "off");
  setDefaultAttribute(input, "spellcheck", "false");
  input.style.setProperty("ime-mode", "disabled");
  input.value = MASK.repeat(2);
  const controller = createController(input, options);
  registerController(input, controller);
  installFormHandlers(input);
  return controller;
}
