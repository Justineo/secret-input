# Secret Input before a password field

On December 2, 2026, all four tested macOS browsers offered a saved login on the input controls and left the JS-masked textarea secret clear. Firefox also filled an ordinary SMTP username input independently of the secret. The revised two-field SMTP fixture uses an always-visible single-line textarea for that account and a separately masked textarea for the secret. Both stayed empty through reload and neither offered a saved account. The earlier input-based SMTP layout remains available as a control. The [package results](#current-package-and-compatibility-table) cover the desktop integration. The [earlier fixture results](#revised-two-field-smtp-fixture) document the prototype. Mobile remains unverified.

## Current package and compatibility table

The React and Vue components and their server output use a single-row textarea. Vanilla callers choose the host element. The legacy text input remains a useful positive control. The website has one Secret Input column for the textarea.

The first two rows use a Webhook URL followed by a Signing secret. Automatic fill is checked on load and reload; suggestions are checked on interaction. The following-password row instead places the secret immediately before an account password inside a form and outside any form. A standalone field of the same kind controls for its own credential behavior. The [matrix fixture](../tests/manual/pairing.html) accepts `kind` plus `ordinary`, `unowned` or `alone`; the default layout is the shared form.

| Host before a native password  | Chrome 158.0.8127.88             | Edge 158.0.4370.45               | Firefox 161.0                           | Safari 27.0 (21625.1.29.18.28)                       |
| ------------------------------ | -------------------------------- | -------------------------------- | --------------------------------------- | ---------------------------------------------------- |
| Ordinary text input            | Saved username on interaction    | Saved username on interaction    | Saved username on load and reload       | Saved-account menu                                   |
| Password input, `off`          | Same saved-account menu as alone | Same saved-account menu as alone | Same saved-password fill as alone       | Strong-password offer only with a following password |
| Password input, `new-password` | Same saved-account menu as alone | Same saved-account menu as alone | Same login and generation menu as alone | Strong-password offer only with a following password |
| CSS-masked text input          | Saved username on interaction    | Saved username on interaction    | Saved username on load and reload       | Strong-password offer                                |
| CSS-masked textarea            | Clear                            | Clear                            | Clear                                   | Clear                                                |
| Secret Input textarea          | Clear                            | Clear                            | Clear                                   | Clear                                                |

Here **clear** means the secret remained empty on load and reload and offered no credentials on focus, typing, clearing or refocus. Both paired layouts gave the same result. The pairing grade compares the first field with its standalone control. A saved-login menu or automatic fill that also occurred on the standalone field does not count as an effect of the following field. The ordinary-layout rows assess automatic fill and suggestion UI separately.

For the Safari rerun, the regular browser showed the saved disposable account on both text-input controls. A modal authentication sheet can intercept the keyboard while the DOM still reports field focus. The uninterrupted observations used a real keyboard event received by the field, a typed character, and a clear operation. A locked or obstructed focus attempt was excluded. No saved password had to be revealed. The preceding CSS input received a strong-password suggestion in the paired layouts and none in the standalone layout.

In all four desktop browsers, concealed copy and cut preserved the clipboard sentinel and the selected secret. After Show, copy returned the disposable secret and cut removed the selection. Keyboard undo and redo worked. The native Edit menu did not traverse controller history; Safari disabled both items in the editing probe. macOS VoiceOver read the stored value as bullets on refocus and a current-line request, read the disposable plaintext after Show, then returned to bullets after Hide. The accessibility value was inspected separately. Apple Simplified Pinyin committed one selected character in the textarea in each browser. In Safari, a separate native textarea provided the same positive control; multiline paste and Enter submitted the expected single-line value once.

## Test conditions

Tested [the manual fixture](../tests/manual/before-password.html) on macOS 26.6.2 (25G83), served with `vp dev` at `http://127.0.0.1:48317`. The initial fixture's SHA-256 was `ae5e1987792eb1a26e59472d42ba5a57e78542cdd7047c2384b25c47fbb3553a`. Each browser saved a disposable login through its own password manager on the same-origin setup page at `/`. Chrome and Edge used fresh profiles with extensions disabled, Firefox used a fresh profile without third-party extensions, and Safari used a regular window with no installed extensions.

For each of the five cases, checks covered initial load, reload, secret focus, typing, clearing, neighbor focus, and secret refocus. The suggestion check used native browser popup accessibility or Firefox's open popup and login rows. The input controls demonstrated that those probes could see the saved account. OS screen capture was unavailable. Headless Firefox and Safari's separate WebDriver credential session were excluded from the autofill conclusions.

## Initial gates 1 and 2 with an ordinary SMTP username input

The two input columns describe the **secret** on the positive controls. In each textarea column, **clear** means the secret stayed empty on load and reload, its unexpected-write count stayed at zero, and no saved-account or password-generation menu was observed on that field across the focus sequence. The SMTP column also reports the neighboring configuration username.

| Browser                        | `input-same-form`                                                      | `input-unowned` | `textarea-same-form` | `textarea-unowned` | `textarea-smtp`                                                 |
| ------------------------------ | ---------------------------------------------------------------------- | --------------- | -------------------- | ------------------ | --------------------------------------------------------------- |
| Chrome 158.0.8127.88           | Autofill marked, then write on click; account menu                     | Same            | Clear                | Clear              | Clear, username empty                                           |
| Edge 158.0.4370.45             | Autofill marked, then write on click; account menu                     | Same            | Clear                | Clear              | Clear, username empty                                           |
| Firefox 161.0                  | One write on load and reload; account menu                             | Same            | Clear                | Clear              | Secret clear; **saved site username filled on load and reload** |
| Safari 27.0 (21625.1.29.18.28) | Saved account and AutoFill control; no automatic secret write observed | Same            | Clear                | Clear              | Clear, username empty                                           |

The neighboring `autocomplete="current-password"` field had its own expected credential behavior. Chrome, Edge, and Safari offered the saved account when it received focus. Firefox filled that field on load and reload in both layouts. In the separate SMTP fixture there is **no native password input**. Firefox filled the plain `smtp_username` input despite `autocomplete="off"`. That field is unrelated to the saved website login and falls within [Gate 1](behavior-expectations.md). No tested browser opened a credential menu on the SMTP username during the recorded focus check.

The page counter watches only the secret. On both Chromium input controls it still read zero on load and reload while the secret already matched `:autofill`. The counter increased on interaction. In Firefox's SMTP case it stayed zero even as the adjacent username acquired the exact saved account. For reproductions, check each configuration field before interacting, and check native suggestion UI separately.

A second Firefox run started with a new profile, saved the disposable login at `/`, and opened `textarea-smtp` first. Both before interaction and after refreshing, `smtp_username.value` equaled the saved username and the field matched `:autofill`. The secret was empty and its counter was zero both times.

## Gate 3

All three textarea layouts were tested with `&prefill=1`, both with default semantics and with `&role=textbox` (which adds `aria-multiline="false"`). At each stage focus moved away to the neighbor and returned to the secret. The test read the accessibility value, recorded VoiceOver's refocus announcement, and issued VoiceOver's read-current-line command. VoiceOver's own copy-last-spoken-phrase command captured its output.

| Measurement                                          | Concealed                                                           | Show                                                       | Hide again                                                          |
| ---------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------- |
| Accessibility value in Chrome, Edge, Firefox, Safari | Twelve bullets                                                      | Exact test plaintext                                       | Twelve bullets                                                      |
| Actual macOS VoiceOver in all four browsers          | Refocus announced bullets; reading the line returned twelve bullets | Refocus and line reading included the exact test plaintext | Refocus announced bullets; reading the line returned twelve bullets |

Default semantics exposed a multiline textbox or `AXTextArea`. The explicit role exposed a single-line textbox or `AXTextField`. The announcement changed from “text entry area” to “edit text” while the values and spoken concealment results stayed the same. The revealed stage was a positive control for detecting plaintext in both probes. This covers the requested stored-value reading path for this VoiceOver configuration. Immediate character echo, composition speech, every VoiceOver navigation command, and other assistive technologies remain unverified.

## Editing and submission before the repair

In the owned form on all four browsers, typing produced `ab`, undo removed the last edit, and redo restored it. Pasting `M\nN` appended `MN`. Plain Enter submitted locally with `FormData("api_key")` equal to the four-character controller value `abMN`. The unowned case has no form to submit.

**Revealed Unicode editing failed on all four browsers.** Enter `🔑A`, choose Show, put the caret between the key emoji and `A`, and type `x`. The expected value is `🔑xA`; the fixture produces `🔑Ax`. The first three browsers returned the misplaced character in `FormData`; regular Safari showed the misplaced character and its submit check confirmed equality with the controller. The fixture treats the native UTF-16 selection offset as a grapheme-array index in both presentation modes. This is a defect in the prototype editing code.

### Real macOS Pinyin input

The native IME probe sent the macOS key sequence N, I, Space and checked the result against an ordinary textarea. Runs where the ordinary textarea received only Latin keystrokes could not establish a successful composition control.

| Browser | Observed result                                                                                                                                                                                                                                                                                                                                                                          |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chrome  | With Apple Simplified Pinyin, the ordinary textarea committed `你` while the fixture committed only a space. Reproduced in the iframe probe and on the top-level fixture. With Baidu Pinyin, both fields produced one `你`. The simulated Chromium composition also passed.                                                                                                              |
| Edge    | Baidu Pinyin committed one `你` in both fields. The simulated composition passed. An Apple Pinyin run produced only a space in the fixture, but the ordinary textarea did not provide a positive composition control in that run. Apple Pinyin remains unverified here.                                                                                                                  |
| Firefox | The ordinary textarea and the fixture received Latin keystrokes without a successful native composition control. Actual Chinese composition remains unverified. The fixture also explicitly sets `ime-mode: disabled`.                                                                                                                                                                   |
| Safari  | Apple Simplified Pinyin committed one `你` in both fields, including the fixture's `FormData`. In a separate top-level run, the field contained one bullet after committing, and Show confirmed `你`, but pressing plain Enter immediately after committing did **not** trigger the local submit. Plain Enter after the ordinary paste test did submit. Baidu Pinyin remains unverified. |

On the failing Chrome path, two trusted composition starts were observed. The fixture received drafts `n` and `i` separately, followed by an `insertText` containing a space. A successful engine-injected commitment alone would have missed the data loss.

## Repair and control results

### Firefox SMTP classification

In a fresh headed Firefox 161.0 profile, the browser saved one login on the same-origin setup page. On each subsequent page the test read the field value and `:autofill` before interaction and after a reload. Every positive result matched the exact saved username.

| Form                                                   | Username autocomplete | First load and reload            |
| ------------------------------------------------------ | --------------------- | -------------------------------- |
| SMTP username and secret textarea                      | `off` or omitted      | Username filled in both variants |
| SMTP username alone                                    | `off` or omitted      | Username filled in both variants |
| SMTP host alone                                        | Omitted               | Host stayed empty                |
| SMTP host and SMTP username, both ordinary text inputs | Omitted               | Both stayed empty                |

Additional single-field controls changed the associated label and the input identifiers independently. The browser still filled the field with either the label “SMTP username” and neutral identifiers, or the label “SMTP host” and the original `smtp_username` identifiers. With the host label and host identifiers together, it stayed empty. Firefox's installed `LoginManagerChild.sys.mjs` checks for a username-only login form when exactly one eligible text input is present and the field or form looks login-related. This explains why omitting `autocomplete` and removing the textarea each left the result unchanged. A form which really asks for a server host can reproduce the two-input result above.

Use [the plain-input controls](../tests/manual/smtp-username.html) to repeat the tests without a secret. To reproduce the paired failure, open `?case=textarea-smtp&username=input` and repeat with `&omit-username-autocomplete`.

### Editing after the repair

The prototype translates revealed UTF-16 offsets to grapheme positions and translates them back when restoring the caret or a selection. The revealed insertion now yields `🔑xA` on all four desktop browsers. The browser regression also checks backward selection, hiding, undo, and the submitted value.

During native composition the browser retains the marked text. The fixture visually masks the active draft when concealed, keeps the previous committed value in `FormData`, and restores the bullet presentation when the IME commits or cancels. In separate runs with **Apple Simplified Pinyin**, a plain textarea and the repaired fixture both committed one `你` in Chrome, Edge, Firefox, and Safari. The next plain Enter submitted the exact one-character value. Attempts that produced only Latin keystrokes on the plain control were excluded from that conclusion.

In regular Safari, macOS VoiceOver and the accessibility value were checked again after editing `🔑xA`. Leaving and refocusing, then asking VoiceOver to read the current line, produced three bullets while hidden, the actual value after Show, and three bullets again after Hide. Spoken feedback for a live, uncommitted IME candidate remains unverified.

The five saved-credential cases were also repeated on the revised fixture in all four browsers. The original input controls showed the saved account, the three textarea secrets stayed clear, and the Firefox SMTP neighbor still filled. A separate active-composition probe appended a draft to a 12-character concealed secret in Chrome and Edge using Chromium's composition API, and in regular Safari using Apple Pinyin. While composing, the accessibility value exposed 12 bullets followed by the new draft `ni`. After commit it exposed 13 bullets. No credential suggestion appeared on the secret in these probes. This distinction matters to anyone who needs newly entered text, as well as the stored secret, concealed from accessibility clients.

The three [browser regression cases](../tests/browser/before-password.test.ts) passed under Vitest in Chrome, Edge, and Firefox. Safari WebDriver timed out opening an automation session on two attempts. The same three test bodies passed in a regular Safari window, independently of the native keyboard and VoiceOver checks above.

### Form submission and keyboard follow-up

The expanded fixture suite now passes all ten cases under WebDriver in Chrome, Edge, Firefox, and Safari. Checked outcomes include:

- A successful reset restores the initial secret, mask and history baseline. An immediate `new FormData(form)` sees the reset value. Canceling reset preserves the edit and its history.
- Disabled fieldsets omit the secret. A textarea inside the first legend retains native eligibility. The fixture uses its own `dirname` entry to locate the secret in native serialization, then removes that marker. Same-name siblings, file entries and the submitter retain their values and positions.
- Word deletion in revealed text uses word boundaries. Undo restores the selection before the edit, and redo restores the caret after the edit, even if the user has since moved it.
- Modified Enter leaves the form unsubmitted and inserts no newline. Plain Enter submits the form; a line-break input with no preceding hardware keydown also submits. IME confirmation keeps its own Enter handling.

The original six counterexamples were also replayed in Chrome with WebDriver keyboard actions and native form operations. The full browser suite passed 68 tests each on Chrome and Edge and 67 each on Firefox and Safari. The one Chromium-only IME test is skipped on the latter two browsers.

After the form changes, all four desktop browsers showed the saved account on the input controls. All three textarea cases retained a zero unexpected-write count on the secret, with no saved-account suggestions on secret focus, typing, clearing or refocus. Firefox still filled the adjacent SMTP username. In Chrome, Apple Simplified Pinyin committed one `你` on both the native control and the fixture, and the following plain Enter submitted it.

## Revised two-field SMTP fixture

The account retains its label, ID and submitted name, `smtp_username`. It uses a visible one-row textarea with single-line textbox semantics. The password has its own controller, reveal button and write counter. Integrators control both fields in this experiment. A secret component used next to an independently supplied text input cannot prevent Firefox from classifying that input as a username.

| Browser                        | Two input-before-password controls            | Same-form and unowned textarea secrets | Revised SMTP username and secret                                                                     |
| ------------------------------ | --------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Chrome 158.0.8127.88           | Autofill marking and saved-account menu       | Clear                                  | Both clear                                                                                           |
| Edge 158.0.4370.45             | Autofill marking and saved-account menu       | Clear                                  | Both clear                                                                                           |
| Firefox 161.0                  | Credential write and saved-account menu       | Clear                                  | Both clear. The ordinary username control still received the exact saved account on load and reload. |
| Safari 27.0 (21625.1.29.18.28) | Saved-account suggestion and AutoFill control | Clear                                  | Both clear                                                                                           |

Each candidate secret stayed empty with zero unexpected writes through load and reload. Focusing, typing, clearing and refocusing produced no saved-account or password-generation menu on the secret. On the revised SMTP form the username also stayed empty before interaction and offered no credentials during editing. The ordinary account password on the other two pages retained its own credential behavior.

The revised SMTP form was checked with macOS VoiceOver in all four browsers, with and without the explicit single-line role on the secret. After moving focus to the account and back, the accessibility value and VoiceOver's read-current-line output both contained exactly twelve bullets. Show exposed the test string in both probes. Hide and refocus returned twelve bullets again. The refocus announcement followed the same concealment transitions in both role variants.

With Apple Simplified Pinyin active on a prefilled secret, Chrome, Edge and Safari exposed twelve bullets followed by the new draft `ni` in the accessibility value. Firefox exposed bullets for the draft as well. VoiceOver could announce the new Chinese candidate in the candidate window. On Safari its copied current-line phrase contained mask glyph codes while the accessibility value still included `ni`. All four revealed exactly `sk_test_1234你` after commitment and spoke thirteen bullets after Hide. These observations distinguish disclosure of newly entered input from rereading the previously stored secret.

Browser regressions cover independent editing, reset and ordered submission of both SMTP values. The prototype restores the original selection before applying a non-cancelable edit, retains the caret after a duplicate input event, and ignores an unrelated replacement write. Pasting only line breaks over a selection preserves the selected secret. Hide restores the mask synchronously. A completed reset invalidates pending composition, and a keyboard-generated line break submits once without adding a newline. The Chrome Apple Pinyin run committed one `你` in both the native control and the fixture. Moving focus during the `ni` draft also committed the same text as the native control in the paired Chrome run.

The fixture used in the December 2 saved-credential and VoiceOver measurements had checksum `1124a8d840da1f375a9641e1884486011f812c41f437eb94057c6994f4529073` (SHA-256). Its 18 browser regressions passed in all four browsers. The complete browser runs passed 76 tests each in Chrome and Edge and 75 each in Firefox and Safari, with one Chromium-only test skipped in each of the latter two. All 262 unit tests and the repository checks passed.

## Coverage limits

The desktop investigation is complete for the tested layouts. Two limits matter to integrators. An application that keeps an ordinary SMTP username input can still see Firefox fill that neighboring field. Where the application owns the markup, the tested two-textarea layout avoids that fill. During Pinyin input, the keyboard or screen reader can expose the new draft or candidate. The previously committed secret stayed masked on refocus. Preserving composition and documenting that feedback is acceptable for this prototype.

The results apply to the listed desktop builds and their built-in password managers. iOS Safari, Android/Gboard, Windows, third-party password-manager extensions, and screen readers other than macOS VoiceOver remain unverified. The preceding sections document the prototype. The current fixture attaches the package controller directly.
