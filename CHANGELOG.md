# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and releases follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 0.2.2 - 2026-12-13

### Fixed

- React and Vue SSR preserve masking and autofill hints despite conflicting attributes.
- Fixed a `TypeError` during autofill in Chrome and Edge.
- Same-value updates preserve selections in revealed text.
- Setting `customValidity` in a validation formatter preserves the caret.

### Changed

- Faster editing, large pastes with `maxLength`, and `FormData` creation.
- Vue skips duplicate formatter calls when the model and validation rules change together.

## 0.2.1 - 2026-12-04

### Fixed

- Form submission and reset use the actual secret even when a field name shadows a form property such as `localName`, `namespaceURI`, or `elements`.
- Pasting immediately after a form reset uses the reset value and selection.

### Changed

- Undo history retains the most recent 200 edit transactions.
- The compatibility table distinguishes autofill in ordinary configuration forms from credential pairing when a native password field follows the secret. The integration guide documents layout workarounds.

## 0.2.0 - 2026-12-01

### Added

- The Vue entry exports `SecretInputProps` for typed wrappers and render functions. The component types include native input attributes and accept `minLength`, `maxLength`, and `readOnly` alongside their lowercase forms.

### Fixed

- Canceling IME composition restores the selected text and selection direction, even if the length limit changed during composition. If an IME continues after a canceled start, its commit uses the original replacement range.
- Rejected edits preserve backward selections. Undo and redo respect the platform modifier and work on non-Latin keyboard layouts.
- Replacing the value through the controller resets the baseline for the next native `change` event. Blurring after a programmatic replacement no longer reports it as a user edit.
- Vue hydration in same-origin iframes attaches the controller and applies the parent's value and reveal state before mount hooks run.
- Vue keeps its IME style when the parent updates inline styles. Empty or invalid string length attributes leave the corresponding limit unset, and `update:modelValue` listeners receive a string for each accepted edit.
- The React entry declares `"use client"` so React Server Components can import the input as a client component.

## 0.1.0 - 2026-09-07

### Added

- Framework-independent `createSecretInput(input, options)` for non-login secrets, returning an explicit controller with read-only state and synchronous `update()` patches.
- Bullet presentation by default, explicit `revealed` state, and browser and password-manager opt-out hints. Unexpected DOM writes do not become secret state.
- Unicode-aware editing and selection, buffered IME composition, and secret-state undo/redo with preserved selections.
- Native form participation with actual-value `FormData` submission, reset defaults, Enter confirmation, and implicit submission.
- Validation against the actual value using `required`, `pattern`, and UTF-16 length rules. `customValidity` preserves application errors until cleared; `validationMessages` supports strings and synchronous formatters with defaults when formatting fails.
- React 19 support with controlled `value` / `onChange(value)` and uncontrolled `defaultValue` modes, plus a native input ref.
- Vue 3.5.13+ support with `v-model` and an exposed native input ref. Controlled React values and Vue models remain owned by the parent across native form reset.
- SSR-safe React and Vue output with initial bullets and a readonly guard until the controller attaches.
- An interactive comparison page for browser autofill, password suggestions, masking, and editing behavior.
- Unit tests, strict package-consumer type checks including the minimum supported Vue version, and browser coverage for Chrome, Edge, Firefox, and Safari.
