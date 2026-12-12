export interface ValidationMessageContext {
  readonly type: "valueMissing" | "patternMismatch" | "tooShort" | "tooLong";
  readonly defaultMessage: string;
  /** Length of the actual value in UTF-16 code units. */
  readonly valueLength: number;
  readonly minLength: number;
  readonly maxLength: number | undefined;
  readonly pattern: string | undefined;
}

export type ValidationMessages = {
  [Type in ValidationMessageContext["type"]]?:
    | string
    | ((context: ValidationMessageContext) => string | undefined)
    | undefined;
};

export interface ValidationRules {
  pattern?: string | undefined;
  minLength?: number | undefined;
  maxLength?: number | undefined;
  /** Per-rule message overrides. Empty results or formatter exceptions use the default. */
  validationMessages?: ValidationMessages | undefined;
}

type Failure = Pick<ValidationMessageContext, "type" | "defaultMessage">;

export function createValidation(
  input: HTMLInputElement,
): (value: string, rules: ValidationRules) => string {
  let validator: HTMLInputElement | undefined;
  let previous: { value: string; message: string } | undefined;

  function nativeMessage(value: string, pattern?: string): string {
    const { title, lang, ownerDocument } = input;
    if (!validator || validator.ownerDocument !== ownerDocument) {
      validator = ownerDocument.createElement("input");
      validator.type = "password";
      previous = undefined;
    }
    const probe = validator;
    // The probe's configuration is the cache key for native wording. Keep
    // absent and empty patterns distinct, and leave unchanged attributes alone.
    const titleChanged = probe.title !== title;
    const langChanged = probe.lang !== lang;
    const patternChanged = probe.getAttribute("pattern") !== (pattern ?? null);
    if (previous?.value === value && !titleChanged && !langChanged && !patternChanged) {
      return previous.message;
    }
    previous = undefined;
    if (titleChanged) probe.title = title;
    if (langChanged) probe.lang = lang;
    if (patternChanged) {
      if (pattern === undefined) probe.removeAttribute("pattern");
      else probe.pattern = pattern;
    }
    const required = pattern === undefined;
    if (probe.required !== required) probe.required = required;
    try {
      probe.value = value;
      const message = probe.validationMessage;
      previous = { value, message };
      return message;
    } finally {
      probe.value = "";
    }
  }

  function getFailure(
    value: string,
    pattern: string | undefined,
    minLength: number,
    maxLength: number | undefined,
    needsRequiredMessage: boolean,
  ): Failure | undefined {
    if (!value) {
      if (!input.required) return;
      return {
        type: "valueMissing",
        defaultMessage: needsRequiredMessage ? nativeMessage("") : "",
      };
    }
    if (pattern !== undefined) {
      const defaultMessage = nativeMessage(value, pattern);
      if (defaultMessage) return { type: "patternMismatch", defaultMessage };
    }
    // Scripted values cannot trigger native tooShort/tooLong messages.
    if (value.length < minLength) {
      return { type: "tooShort", defaultMessage: "The value is too short." };
    }
    if (maxLength !== undefined && value.length > maxLength) {
      return { type: "tooLong", defaultMessage: "The value is too long." };
    }
  }

  return (value, { pattern, minLength = 0, maxLength, validationMessages }): string => {
    const needsRequiredMessage = typeof validationMessages?.valueMissing === "function";
    if (previous && previous.value !== value) previous = undefined;
    const failure = getFailure(value, pattern, minLength, maxLength, needsRequiredMessage);
    if (!failure) return "";
    const override = validationMessages?.[failure.type];
    // Re-evaluate formatters on synchronization, while caching native checks.
    const fallback = failure.type === "valueMissing" ? "" : failure.defaultMessage;
    try {
      const message =
        typeof override === "function"
          ? override({ ...failure, valueLength: value.length, minLength, maxLength, pattern })
          : override;
      return message || fallback;
    } catch {
      // Optional wording must not interrupt editing or bypass the failing rule.
      return fallback;
    }
  };
}
