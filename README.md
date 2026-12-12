# Secret Input

[![CI](https://github.com/Justineo/secret-input/actions/workflows/ci.yml/badge.svg)](https://github.com/Justineo/secret-input/actions/workflows/ci.yml)

Keep autofill out of API keys, tokens, and other non-login secrets.

- **Wrong values.** Browser heuristics can pair unrelated fields as a login, even when they are far apart. Autofill can then replace configuration values with a saved username and password. Changes to fields outside the viewport, or to masked secrets, are easy to miss. Submitting the form can send a login password where an API key was expected and break a production integration.
- **Repeated interruptions.** Saved-password and password-generation menus can cover controls and reappear on focus. Users have to dismiss irrelevant suggestions while entering or reviewing configuration.

`createSecretInput()` keeps the actual value in a controller and renders bullets in a native text input. Browser and extension writes cannot silently replace that state. No wrapper or Shadow DOM. The goal is avoiding unwanted autofill and password suggestions, not keeping plaintext out of DOM APIs. Bullet presentation is the current implementation choice.

[Live demo and browser comparison](https://secret-input.void.app/) · [Limitations](#boundaries)

## Install

```sh
pnpm add secret-input
```

## Use

Start with a text input that has never been `type="password"`. Browsers can remember that earlier type even if it changed before insertion into the page. Use `field.update({ revealed: true })` to show the secret and keep the input type unchanged.

Initialize the application value through `createSecretInput()` options. This API does not adopt an existing DOM `value` or `defaultValue`.

```html
<form>
  <label for="api-key">API key</label>
  <input id="api-key" name="apiKey" type="text" />
</form>
```

```ts
import { createSecretInput } from "secret-input";

const input = document.querySelector<HTMLInputElement>("#api-key")!;
const field = createSecretInput(input, { value: "sk_test_123", required: true });

input.value; // "•••••••••••"
field.value; // "sk_test_123"
field.update({ value: "new secret", revealed: true });
```

The same native input retains its labels, styles, focus, selection, and form participation.

[Add an accessible reveal button and validate the actual value](docs/field-integration.md).

## API

```ts
import type { ValidationMessages } from "secret-input";

interface SecretInputOptions {
  value?: string | undefined;
  defaultValue?: string | undefined;
  revealed?: boolean | undefined;
  required?: boolean | undefined;
  pattern?: string | undefined;
  minLength?: number | undefined;
  maxLength?: number | undefined;
  validationMessages?: ValidationMessages | undefined;
  customValidity?: string | undefined;
}

interface SecretInputController {
  readonly input: HTMLInputElement;
  readonly value: string;
  readonly defaultValue: string;
  readonly revealed: boolean;
  update(options: SecretInputOptions): void;
}

declare function createSecretInput(
  input: HTMLInputElement,
  options?: SecretInputOptions,
): SecretInputController;
```

Use `field.update()` for synchronous patches. Omitted keys retain their settings; explicit `undefined` clears a rule or application error, resets value/defaultValue to an empty string, or resets a boolean to false. A patch updates the value, presentation, and rules together before returning, without emitting input/change events.

| Setting                                         | Update behavior                                                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `value`                                         | A different value clears history and composition; the same value preserves them.                        |
| `customValidity`                                | Sets an application error; empty string or undefined clears it and exposes any remaining rule error.    |
| `validationMessages`                            | Replaces the rule-message map; undefined restores all defaults. Does not change rules or editing state. |
| `defaultValue`                                  | Changes the form-reset baseline without overwriting the current edit.                                   |
| `revealed`                                      | True reveals plaintext; false restores bullets. Preserves the value, history, and logical selection.    |
| `required`, `pattern`, `minLength`, `maxLength` | Revalidates immediately without replacing the node, changing the value, or clearing history.            |

Initially, the secret is `value ?? defaultValue ?? ""` and the reset baseline is `defaultValue ?? initialSecret`. Length limits must be integers from 0 through 2147483647; use undefined to remove a bound. Invalid length configuration throws before changing the field.

There is one controller per input. Repeated creation returns that controller and ignores new options; use update for changes. The element has no added secret properties or overridden native methods. Use ordinary DOM properties for disabled, readOnly, name, styling, and ARIA, and native methods for focus, selection, and validation. The controller owns type, validation-rule attributes, autocomplete, and password-manager ignore hints.

| Native event | When it fires                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `input`      | Each accepted user edit, including undo/redo.                                                                            |
| `change`     | Enter or blur confirms a net user edit since the last confirmation, focus, or reset. An unchanged value emits no change. |

Read `field.value` in handlers. The event target's native value remains presentation only.

## Frameworks

### React

```tsx
import { useState } from "react";
import { SecretInput } from "secret-input/react";

export function ApiKeyField() {
  const [apiKey, setApiKey] = useState("");
  return <SecretInput aria-label="API key" name="apiKey" value={apiKey} onChange={setApiKey} />;
}
```

Use `value` with an immediate `onChange(value: string)` for controlled state, or `defaultValue` for uncontrolled state. The callback receives the actual secret directly, so a state setter can be passed as-is. Do not combine controlled and uncontrolled props or switch modes after mounting. A `ref` exposes the native input for focus, selection, and validation; its DOM `value` remains presentation.

Native form reset restores an uncontrolled field's `defaultValue`. A controlled field retains its parent-owned value; reset the parent state to reset the field. Neither reset nor prop updates call `onChange`. There is no `onCommit` callback.

### Vue

```vue
<script setup lang="ts">
import { ref } from "vue";
import { SecretInput } from "secret-input/vue";

const apiKey = ref("");
</script>

<template>
  <SecretInput v-model="apiKey" aria-label="API key" name="apiKey" />
</template>
```

Vue accepts an optional string through `v-model` and emits a string for each accepted edit. There is no Vue `value` or `defaultValue` prop. Initialize and reset the field through the model; native form reset keeps its current value. Without a model binding, Vue keeps local editing state. Plain `v-model` preserves spaces. With `v-model.trim`, Vue trims each value sent to the parent, and the field reflects the parent’s value after the update. Pasting `" ab cd "` produces `"ab cd"`. A trailing space typed on its own is also trimmed. The component updates the model immediately, including with `.lazy`. A component ref exposes the native element as `field.input`.

Neither component exposes a `type` prop; both use a native text input. Both adapters support `revealed` (default `false`), forward native attributes, and reuse the core controller. React's standard `onInput(event)` remains an observer; Vue's `@input` and `@change` receive native events, not a separate value-first callback. Vue model updates happen on each accepted edit.

SSR fields are readonly until the controller attaches, then the author's readonly setting takes effect. They remain readonly if JavaScript never loads. The server renders only the initial bullets, including when reveal is requested.

For form libraries, connect the component value and callback/model, and pass application errors through `customValidity`. Secret Input does not promise compatibility with integrations that assume a raw native input value or own its custom-validity slot.

React and Vue are optional peers. SSR always renders bullets, even when `revealed` is `true`. Reveal happens after attachment. [Integration details](docs/agents/framework-integrations.md).

## Validation

Rules belong to controller options. Update or remove them in the same patch API as the value:

```ts
field.update({ required: true, minLength: 8, maxLength: 64, pattern: "[A-Za-z0-9]+" });
input.reportValidity(); // The new rules are already active.

field.update({ pattern: undefined, minLength: undefined });
```

Core validates the actual UTF-16 length and pattern. It mirrors requiredness onto the visible input and calls native `setCustomValidity()` for derived failures, preserving `:invalid`, native error presentation, and submission blocking. There are no rule data attributes, attribute observers, or custom-validity method overrides. Existing native pattern/minlength/maxlength attributes are removed at creation rather than adopted; supply rules explicitly through options.

Required and pattern messages default to browser wording. Length failures default to `The value is too short.` or `The value is too long.`. Override any supported rule through `validationMessages`, using validity-style keys and strings or synchronous formatters:

```ts
field.update({
  validationMessages: {
    valueMissing: "Please enter a secret.",
    patternMismatch: "Use the required secret format.",
    tooShort: ({ valueLength, minLength }) =>
      `Length ${valueLength} is below the required ${minLength}.`,
    tooLong: ({ maxLength }) => `The secret exceeds the length limit of ${maxLength}.`,
  },
});
```

`ValidationMessages` and `ValidationMessageContext` are exported from `secret-input`. Formatters receive `type`, `defaultMessage`, `valueLength` (UTF-16), `minLength` (0 when unset), `maxLength`, and `pattern`; no plaintext value is passed. Missing entries, empty strings, undefined results, and formatter exceptions preserve default errors. A formatter exception is treated as unavailable wording; it does not propagate or interrupt editing. The map replaces the previous map on update; undefined removes all overrides. Only the active rule's formatter runs, and messages disappear when that rule passes. See [message behavior and localization](docs/validation.md#customizing-validation-messages).

React controlled owners should update the backing value synchronously in `onChange`. Use a transition for dependent work. The React package entry declares a client boundary for React Server Components.

React uses ordinary `pattern`, `minLength`, `maxLength`, and `required` props; Vue uses `pattern`, `minlength`, `maxlength`, and `required`. Both also accept `validationMessages` (Vue templates: `:validation-messages="messages"`). Both accept `customValidity` for application errors (Vue templates can use `:custom-validity="error"`). Vue also accepts `minLength`, `maxLength`, and `readOnly` in render functions. Empty or invalid string length attributes leave that limit unset. Adapters pass committed prop updates to the controller, including undefined to remove rules. Applications need no manual refresh after framework updates.

Set application errors through the controller or framework props:

```ts
field.update({ customValidity: "This credential has been revoked." });
field.update({ revealed: true }); // Keeps the application error.
field.update({ value: nextValue, customValidity: "" });
```

The application message takes precedence over derived rule messages and persists through edits, reset, and unrelated renders until explicitly cleared. Clearing it does not suppress remaining rule failures. Applications own when a server error expires and which asynchronous responses are still relevant. Core is the sole native custom-validity writer; direct `input.setCustomValidity()` calls are not a second error-state channel. Native `checkValidity()` and `reportValidity()` remain available. [Rules, native messages, and limitations](docs/validation.md).

## Behavior

| Area      | Contract                                                                                                                                                                            |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Forms     | Submission and `new FormData(form)` receive actual secrets, preserving ordinary field values, files, and entry order.                                                               |
| Reset     | Restores the controller's `defaultValue` after reset dispatch, unless canceled. Scripted `form.reset()` settles in a microtask; native reset buttons may need the next task.        |
| Editing   | Typing, deletion, paste, drop, selection replacement, and committed IME input update secret state.                                                                                  |
| History   | Contiguous typing/deletion are grouped. Selection edits start a group, paste/drop and IME commits stand alone. Undo restores the original selection. Redo restores the final caret. |
| Clipboard | Copy, cut, and selection dragging are blocked while redacted. Paste remains available.                                                                                              |
| Unicode   | One bullet per grapheme. No normalization. Native single-line CR/LF removal and UTF-16 `maxlength` semantics apply.                                                                 |
| Autofill  | Unexpected DOM writes are rejected. Browser and known password-manager opt-out hints are applied automatically.                                                                     |

Attach the input to its form/root before calling `createSecretInput()`. After moving it to another document or shadow root, call `field.update({})` before programmatic submission. Focus also refreshes bindings. Detached forms, shadow roots, and same-origin iframe inputs are supported.

[Value and form model](docs/agents/architecture.md) · [Editing and browser details](docs/agents/platform-and-input.md)

## Boundaries

Use native password inputs for login passwords. This library is **not a security boundary against same-origin JavaScript**.

In the tested desktop browsers, Secret Input stayed empty and showed no credential suggestions in standalone configuration forms such as Webhook URL + Signing secret. See the [live compatibility matrix](https://secret-input.void.app/#compatibility).

A later native password input can cause the browser to treat Secret Input as a username when both inputs belong to the same form or neither has a form owner. Intervening checkboxes and selects still allow this pairing. For password confirmation, prefer a separate step. If the form collects an account username, place it directly before the native password and mark that username with `autocomplete="username"`. Check the layout in your target browsers. See [how browsers choose a username](docs/before-password-gate-results.md#how-browsers-choose-a-username).

Secret Input aims to prevent unwanted autofill and credential suggestions and to keep assistive technology from reading the complete concealed secret. Behavior depends on the browser, password manager, screen reader and surrounding form. We document remaining limitations and available workarounds after testing practical mitigations. A verified result applies to the tested combination. See the [acceptance policy](docs/behavior-expectations.md#acceptance-criteria-and-documented-limitations).

| Area              | Limitation                                                                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Password managers | May ignore opt-out hints, and a following native password field can pair a preceding text input as a username. Separate secret state still protects the application value. |
| Accessibility     | Redacted values expose bullets, but text inputs lack native secure-field semantics. Typing echo may announce input.                                                        |
| Undo/redo         | Uses controller history (up to 200 transactions). Native menu items may be disabled. Grouping and selection can differ by platform.                                        |
| IME               | Cancels composition where supported; otherwise keeps drafts outside the secret and commits confirmed text once.                                                            |
| Reveal            | Plaintext becomes available through the DOM, accessibility APIs, selection, and clipboard.                                                                                 |
| Validation        | Derived failures use `customError`. Length errors use customizable English defaults; native `tooShort` / `tooLong` flags are not emulated.                                 |
| Form names        | Ordinary inputs, textareas, and selects may share secret names. Use distinct names for submitters, `dirname` entries, and form-associated custom elements.                 |

Chrome, Edge, Firefox, and Safari have automated browser tests. Saved-credential autofill, real IMEs, iOS interaction, and assistive technology require manual checks. See the [live comparison](https://secret-input.void.app/) for observed behavior.

## Develop

```sh
pnpm install
vp dev                 # Demo
vpr check              # Formatting, lint, and types
vp run test            # Unit tests
vp run test:browser    # Browser tests
vp build               # Website
vp pack                # Library
```

Set `BROWSER=chrome`, `edge`, `firefox`, or `safari` to select a browser. Safari requires **Develop → Allow Remote Automation**.

For releases, update the package version and [changelog](CHANGELOG.md) together. Tag the release commit after it lands on `main` and CI passes. See the [release instructions](docs/agents/releasing.md) for package verification and publishing.

[Testing](docs/agents/testing.md) · [Releasing](docs/agents/releasing.md) · [Maintenance notes](docs/agents/)

## License

[MIT](LICENSE)
