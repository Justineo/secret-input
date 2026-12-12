<script setup lang="ts">
import { shallowRef, triggerRef, useModel, watch } from "vue";
import type { ComponentPublicInstance, InputHTMLAttributes } from "vue";

import { createSecretInput, redact } from "../secret-input.ts";
import type { SecretInputController, SecretInputOptions } from "../secret-input.ts";
import type { ValidationMessages } from "../validation.ts";
import { inputAttributes } from "../password-manager.ts";

defineOptions({
  inheritAttrs: false,
  name: "SecretInput",
});

// Native attributes stay in $attrs so Vue applies them directly to the input.
interface Props
  extends /* @vue-ignore */ Omit<
    InputHTMLAttributes,
    | "value"
    | "type"
    | "onChange"
    | "onInput"
    | "required"
    | "readonly"
    | "minlength"
    | "maxlength"
    | "pattern"
  > {
  revealed?: boolean;
  modelValue?: string | undefined;
  modelModifiers?: Record<string, boolean>;
  pattern?: string;
  minlength?: number | string;
  maxlength?: number | string;
  minLength?: number | string;
  maxLength?: number | string;
  required?: boolean;
  readonly?: boolean;
  readOnly?: boolean;
  customValidity?: string | undefined;
  validationMessages?: ValidationMessages | undefined;
  value?: never;
  defaultValue?: never;
}
const props = defineProps<Props>();

const model = useModel(props, "modelValue");
const emit = defineEmits<{
  "update:modelValue": [value: string];
  change: [event: Event];
  input: [event: InputEvent];
}>();
const initialPresentation = redact(model.value ?? "");
const controller = shallowRef<SecretInputController>();

defineExpose({
  get input() {
    return controller.value?.input;
  },
});

function lengthOption(value: number | string | undefined): number | undefined {
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (!/^\d+$/.test(text)) return undefined;
  const length = Number(text);
  return length <= 2 ** 31 - 1 ? length : undefined;
}

function getOptions(): SecretInputOptions {
  return {
    value: model.value ?? "",
    defaultValue: model.value ?? "",
    revealed: props.revealed,
    pattern: props.pattern,
    minLength: lengthOption(props.minlength ?? props.minLength),
    maxLength: lengthOption(props.maxlength ?? props.maxLength),
    required: props.required,
    customValidity: props.customValidity,
    validationMessages: props.validationMessages && { ...props.validationMessages },
  };
}

// Rejected edits and attribute-only renders may leave every option unchanged.
// Schedule them through the same post-flush watcher as model and rule changes.
const refresh = shallowRef<void>();
watch([getOptions, refresh], ([options]) => controller.value?.update(options), { flush: "post" });

function setInput(node: Element | ComponentPublicInstance | null): void {
  // This ref belongs to the template's native input, including during iframe hydration.
  const element = node as HTMLInputElement | null;
  if (element === controller.value?.input) {
    triggerRef(refresh);
    return;
  }
  controller.value?.input.removeEventListener("change", handleChange);
  controller.value?.input.removeEventListener("input", handleInput);
  if (!element) {
    controller.value = undefined;
    return;
  }

  const options = getOptions();
  controller.value = createSecretInput(element, options);
  element.readOnly = props.readonly || props.readOnly;
  // Hydration can reuse an input with an existing controller, which ignores creation options.
  controller.value.update(options);
  element.addEventListener("change", handleChange);
  element.addEventListener("input", handleInput);
}

function handleChange(event: Event): void {
  emit("change", event);
}

function handleInput(event: InputEvent): void {
  if (!controller.value) {
    return;
  }

  model.value = controller.value.value;
  emit("input", event);
  triggerRef(refresh);
}
</script>

<template>
  <input
    :ref="setInput"
    autocapitalize="off"
    autocorrect="off"
    spellcheck="false"
    v-bind="inputAttributes($attrs)"
    style="ime-mode: disabled"
    :readonly="!controller || props.readonly || props.readOnly"
    :required="props.required"
    :value.attr="initialPresentation"
    type="text"
    autocomplete="off"
  />
</template>
