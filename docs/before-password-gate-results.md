# Secret Input before a password field

> **Current package host:** Secret Input (core, React, and Vue) uses a native `input[type="text"]`. The historical single-row `textarea` prototype measurements below are preserved for comparison and labeled by host; the package reverted to `input[type="text"]` to avoid emulating native single-line input behavior.

On December 2, 2026, all four tested macOS browsers paired the `input[type="text"]` controls (including Secret Input) as usernames when placed immediately before a native `input[type="password"]`, while leaving the historical JS-masked `textarea` prototype clear. In standalone configuration forms without a following native password field, Secret Input stayed empty and showed no credential suggestions. See [compatibility table and host comparison](#compatibility-table-and-host-comparison) and the [input control measurements](#initial-gates-1-and-2-with-an-ordinary-service-username-input) below. Mobile remains unverified.

## Standalone and service password inputs

On December 12, 2026, Chrome 159.0.8154.59, Edge 159.0.4402.55 and Firefox 162.0 on macOS 26.6.2 each saved a disposable same-origin login in a fresh profile. The [service fixture](../tests/manual/service-credentials.html) compared two layouts with the same labels and names in each pair. The single field used `id="password"`, `name="password"` and the label Password. The two-field form used a service username and service password. The controls used native password inputs with `autocomplete="off"`.

| Field                               | Observed fill on the password field                        | Saved-account menu on the password field |
| ----------------------------------- | ---------------------------------------------------------- | ---------------------------------------- |
| Native, single                      | Firefox on load and reload                                 | All three browsers                       |
| Secret Input, single                | None observed                                              | None observed                            |
| Native, with service username       | Chrome and Edge on interaction, Firefox on load and reload | All three browsers                       |
| Secret Input, with service username | None observed                                              | None observed                            |

Capture listeners compared browser writes against the disposable login before the controller could restore the field. The runs also sampled `:autofill` and inspected the browser's native account menus independently on focus, typing, clearing and refocus. The two-field runs included focusing the username. Both component cases submitted the exact typed test string under the original field name in `FormData`. Neither required a second form or a change to the payload.

After refocus and select-all, Chrome and Edge exposed masks in the accessibility tree. Firefox exposed masks through macOS AX selected text and the settled field value. In the first single-field sample the value was initially empty and the next read returned masks. Explicit reveal showed the test string and hiding restored the masks. Actual screen-reader speech, Safari saved-login behavior for these fixtures, mobile devices and third-party managers remain unverified.

## Chromium input checks

On December 12, 2026, Chrome 159.0.8154.59 and Edge 159.0.4402.55 on macOS 26.6.2 were tested with fresh profiles, built-in password managers and disposable same-origin logins. The ordinary Webhook URL and signing secret layout showed no observed credential writes or account menus on the secret. The [pairing fixture](../tests/manual/pairing.html?kind=secret) showed the following limitation.

With an unpaired native password immediately after the key, both browsers marked the key for autofill on load and reload. A document capture listener saw the saved username on interaction before the controller restored its empty presentation. The saved-account menu appeared on the key. Both outcomes also occurred for an ordinary text control, after removing the key's name (`&unnamed`), and after explicitly setting its existing form owner (`&owner=same`). With a separate owner for either control (`&owner=key` or `&owner=password`), the account menu appeared only on the password and no write to the key was observed. The component preserves its original form owner, validation, reset and submission.

The fill generated trusted plain Event objects for `keydown`, `input`, `change` and `keyup`. The controller now ignores a missing key string, and the fixture counts only keyboard events. Repeating the test removed the exception and the false keystroke count. The unwanted fill and menu still count as failures. Browser UI checks used macOS accessibility inspection of the saved-account rows outside web content. Actual screen-reader speech, mobile devices and third-party managers remain unverified for this run.

## Username pairing and implicit submission

On December 12, 2026, the same desktop versions of Chrome, Edge and Firefox were tested with a Secret Input labeled API key followed by a native account password in one form. Three separate changes left both the saved username write and the account menu on the key in all three browsers. The changes were grouping the controls in separate labeled fieldsets, disabling writing suggestions on the key, and setting `autocomplete="off"` on the form and both inputs.

Inserting a hidden, disabled `input[type="text"]` without an autocomplete hint between the two fields still allowed both outcomes in Chrome and Edge. Firefox showed neither on the key, but also stopped filling the account password automatically. The accessibility values showed masks after editing and refocusing. Actual screen-reader speech and Safari saved-login behavior for these variants remain unverified.

In separate keyboard tests in those browsers and Safari 27.0, a lone Secret Input with no submit button submitted on Enter. Adding the hidden, disabled text input prevented that submission even though it contributed no form data. With a native password already present, Enter submitted only with an enabled submit button, with or without the extra text input. These checks measured Enter delivered to the editor after dismissing any open suggestions. The [HTML implicit submission rules](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#implicit-submission) count both text and password inputs. Keep the native submission path and reserve autocomplete tokens for fields that actually collect the indicated data.

The default-button path and the field count are separate in [Blink](https://github.com/chromium/chromium/blob/159.0.8154.59/third_party/blink/renderer/core/html/forms/html_form_element.cc#L612-L649), [Gecko](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/dom/html/HTMLFormElement.cpp#L1613-L1627) and [WebKit](https://github.com/WebKit/WebKit/blob/WebKit-7625.1.29.18.27/Source/WebCore/html/HTMLFormElement.cpp#L187-L207). A hidden, disabled text input still satisfies the text-field test. WebKit includes a compatibility setting for older iOS web views.

### Readonly helper inputs

The [pairing fixture](../tests/manual/pairing.html?kind=secret) can put an empty, unnamed, readonly text input after the key. It uses `autocomplete="off"`, has no Tab stop, and is clipped visually. Only the helper moves into a closed shadow root in the second variant. The editor stays in the form. These are experiments only.

On December 12, 2026, fresh profiles on macOS 26.6.2 used one disposable login with a nonempty username. The control with `&owner=key` leaves the native password alone in its form. Each result below describes the API key unless stated otherwise.

| Layout                                                               | Chrome 159 and Edge 159         | Firefox 162                     | Effect on the password's form           |
| -------------------------------------------------------------------- | ------------------------------- | ------------------------------- | --------------------------------------- |
| Default pair                                                         | Username write and account menu | Username write and account menu | Baseline                                |
| Separate owners                                                      | Neither observed                | Neither observed                | Key belongs to another form             |
| [Light DOM](../tests/manual/pairing.html?kind=secret&helper=light)   | Neither observed                | Neither observed                | One additional entry in `form.elements` |
| [Shadow DOM](../tests/manual/pairing.html?kind=secret&helper=shadow) | Neither observed                | Username write and account menu | Same controls as the default pair       |

The native password also needs its own check. Firefox automatically filled it in the separate-owner control. With the light DOM helper, Firefox offered the account on the password field but left it empty. Its [login matching code](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L2935-L2955) requires a match for a readonly username, even when empty. Chrome and Edge offered the account without automatically filling the password with either helper or separate owners. With `&account`, all three browsers filled the actual username and password with either helper and left the key alone. No write to a helper was observed.

Chrome, Edge, Firefox and Safari 27.0 preserved the typed key in `FormData` and included no helper entry. With `&alone`, only the light DOM helper blocked Enter. With a following password, Enter submitted once with `&submit` and never without it, with or without either helper. Adding a light DOM helper only for a pair avoids the single-field regression but still changes the control list and Firefox password filling. Tab from the key reached the password in Chrome, Edge and Firefox.

The three saved-login runs exposed masks after refocus in accessibility inspection. Safari credential behavior, Safari Tab order, actual screen-reader speech, mobile and third-party managers remain unverified for these variants.

### Removing the helper

On December 12, 2026, the same three desktop browsers ran the [light DOM fixture](../tests/manual/pairing.html?kind=secret&helper=light) with disposable saved logins. The key stayed mounted throughout. In the table, **both** means a saved username write observed before the controller restored the key and a saved-account menu on the key. **Neither** means neither was observed in that run.

| Removal time and subsequent change                                                                                 | Chrome 159 and Edge 159 | Firefox 162 |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------- | ----------- |
| Same task or microtask (`&drop=sync` or `&drop=micro`)                                                             | Both                    | Both        |
| First animation frame during initial page setup (`&drop=frame`)                                                    | Neither                 | Both        |
| [600 ms, no further changes](../tests/manual/pairing.html?kind=secret&helper=light&drop=after)                     | Neither                 | Neither     |
| [600 ms, then add a select](../tests/manual/pairing.html?kind=secret&helper=light&drop=after&extra)                | Both                    | Neither     |
| [600 ms, then remount the same password](../tests/manual/pairing.html?kind=secret&helper=light&drop=after&replace) | Both                    | Both        |

The last two rows change the form 230 ms after removal. The remount replaces just the password node with a clone, preserving its attributes and position. Chrome and Edge wrote the username on interaction. Firefox wrote it on load and reload. In a separate run, mounting the helper and password 300 ms after page load and removing the helper on the next animation frame produced both failures in all three browsers. Removing it on the key's first focus also depended on timing. Immediate programmatic focus reproduced both failures in all three, while clicking after the page settled showed neither.

Chromium [handles removal separately from addition](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/autofill_agent.cc#L2148-L2188). An addition can [schedule a new scan](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/autofill_agent.cc#L2057-L2078). A change in [field count or node identity](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/password_autofill_agent.cc#L2319-L2350) can lead to [another fill attempt](https://github.com/chromium/chromium/blob/159.0.8154.59/components/password_manager/core/browser/password_manager.cc#L1158-L1178). Firefox can [defer processing until the document is visible](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L1689-L1773). A [new password input](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/dom/html/HTMLInputElement.cpp#L4646-L4671) can cause it to [read the form again](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L1816-L1825). No tested delay guarantees a lasting pairing.

Even in the static 600 ms case, Chrome and Edge no longer showed the saved account on the **password** when clicked first or refocused. Chromium [associates the password with a username node ID](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/password_autofill_agent.cc#L2247-L2269) and [can fail the lookup](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/password_autofill_agent.cc#L1268-L1302) if the node is gone. Firefox still offered the account but left the password empty.

In a [single-field form without a submit button](../tests/manual/pairing.html?kind=secret&alone&helper=light&drop=after), Chrome, Edge, Firefox and Safari 27.0 blocked Enter while the helper was present. A second Enter after removal submitted the exact typed value once. The saved-login checks showed masks in accessibility inspection after refocus. Actual screen-reader speech, Safari saved-login behavior, mobile and third-party managers remain unverified.

### Keeping a helper only while a pair exists

The [automatic helper experiment](../tests/manual/pairing.html?kind=secret&helper=auto) runs only in the manual fixture. The [observer](../tests/manual/password-pairs.ts) scans inputs in tree order once at startup and once per relevant mutation batch. It groups controls by [form owner](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#form-owner), including externally associated inputs and a separate group for unowned inputs. Before each group's first password it tracks the nearest text candidate. An explicit username ends the search for that group.

When the candidate is a managed secret, the experiment inserts one unnamed readonly input immediately after it and mirrors any explicit `form` attribute. Replacing the password in one batch reuses the helper. Removing the password, moving it to another group or inserting a closer username removes the helper. The fixture uses timers to simulate page changes. The observer uses no timer, key handler or value inspection.

One counterexample changed the implementation. Switching the password to text and adding a select brought back both a username write and the account menu in Chrome 159 and Edge 159. The initial experiment removed the helper on reveal. [Blink](https://github.com/chromium/chromium/blob/159.0.8154.59/third_party/blink/renderer/core/html/forms/html_form_control_element.cc#L374-L382) and [Firefox](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L845-L856) can still treat that node as a password. The experiment now remembers password nodes in a weak set and keeps the helper during reveal.

On December 12, 2026, fresh profiles with a disposable same-origin login in Chrome 159, Edge 159 and Firefox 162 on macOS all reproduced the username write and account menu without the observer. With the observer, neither was seen on the key during [late insertion and remount](../tests/manual/pairing.html?kind=secret&helper=auto&late&replace), removal and reinsertion in separate tasks, reassociation with another form, or password reveal followed by adding a select. The key retained the typed value in `FormData` and exposed masks after refocus in accessibility inspection. With [an explicit username](../tests/manual/pairing.html?kind=secret&helper=auto&account), no helper appeared and both login fields filled.

The [keyboard tests](../tests/browser/password-pairs.test.ts) cover single-field Enter before insertion and after removal, and the default submit button while paired. The helper still changes sibling selectors and `form.elements`. Firefox offered the saved account on the native password but skipped automatic filling when the empty readonly helper was present at initial classification. Safari saved-login behavior, actual screen-reader speech, mobile and third-party managers remain unverified.

The page cannot observe the browser's full classification or the previous type of a field revealed before observation began. [Mutation observers run in a microtask](https://dom.spec.whatwg.org/#mutation-observers), so the experiment cannot undo an earlier fill during page load or guarantee that the helper exists during synchronous script execution. The package does not install this observer.

## How browsers choose a username

A text input can be the only username candidate even with several controls between it and the password. The browser can also remember a password type that the page removed before mounting the input. These are independent triggers.

### Chromium 159.0.8154.59

- **Collection.** Chromium collects [controls by form owner or as an unowned group](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/form_autofill_util.cc#L2470-L2495). Blink's [autofill traversal](https://github.com/chromium/chromium/blob/159.0.8154.59/third_party/blink/renderer/core/html/forms/html_form_element.cc#L1384-L1414) can include controls in nested forms and author shadow trees. A wrapper or a closed shadow root inside the form offers no reliable separation.
- **Classification.** The [password parser](https://github.com/chromium/chromium/blob/159.0.8154.59/components/password_manager/core/browser/form_parsing/form_data_parser.cc#L1393-L1502) consults model and server predictions, autocomplete tokens and local heuristics. When a username is still missing it [searches backwards from the first relevant password](https://github.com/chromium/chromium/blob/159.0.8154.59/components/password_manager/core/browser/form_parsing/form_data_parser.cc#L808-L855), preferring an eligible focusable field. A stored username match can take priority. [Autocomplete parsing](https://github.com/chromium/chromium/blob/159.0.8154.59/components/password_manager/core/browser/form_parsing/form_data_parser.cc#L69-L107) gives `off` no exclusion flag. The [NOT_USERNAME prediction](https://github.com/chromium/chromium/blob/159.0.8154.59/components/password_manager/core/browser/form_parsing/password_field_prediction.cc#L67-L93) comes from browser prediction data. The page cannot set it with an HTML attribute.
- **Names.** `token` is in Chromium's [negative vocabulary](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/html_based_username_detector_vocabulary.h#L14-L31). The [HTML classifier](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/html_based_username_detector.cc#L211-L236) drops it from its own predictions. An empty prediction leaves the [earlier position-based choice](https://github.com/chromium/chromium/blob/159.0.8154.59/components/password_manager/core/browser/form_parsing/form_data_parser.cc#L1472-L1502) intact. The repeated-mask check in [ProcessFields](https://github.com/chromium/chromium/blob/159.0.8154.59/components/password_manager/core/browser/form_parsing/form_data_parser.cc#L1132-L1146) applies during saving only.
- **Filling and menus.** Chromium can [set an autofilled state and a suggested value](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/password_autofill_agent.cc#L2374-L2391) before a user gesture [writes to the DOM](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/password_autofill_agent.cc#L748-L783). It also [stores data for account selection](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/password_autofill_agent.cc#L1680-L1693) when it defers automatic filling. [Suggestion requests](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/password_autofill_agent.cc#L1845-L1897) check editability again. The [parser test](https://github.com/chromium/chromium/blob/159.0.8154.59/components/password_manager/core/browser/form_parsing/form_data_parser_unittest.cc#L1184-L1196) explicitly accepts a readonly username. Making the field editable on focus can therefore expose suggestions.

An interaction with the password field can also trigger a [second lookup](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/password_autofill_agent.cc#L1268-L1291) when the renderer has password data without a corresponding username. That lookup [walks backwards to an editable, focusable text field](https://github.com/chromium/chromium/blob/159.0.8154.59/components/autofill/content/renderer/password_autofill_agent.cc#L373-L397). Check the key after interacting with both fields.

### Firefox 162.0

The tagged sources for `LoginManagerChild`, `LoginHelper`, `LoginManager.shared` and `FormLikeFactory` matched the modules in Firefox 162.0's `omni.ja` byte for byte. [FormLikeFactory](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/modules/FormLikeFactory.sys.mjs#L39-L54) normally reads `form.elements` and [groups unowned controls](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/modules/FormLikeFactory.sys.mjs#L106-L118) under the document root. [isUsernameFieldType](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginManager.shared.sys.mjs#L103-L139) explicitly accepts `off`, as does the [upstream test](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/test/unit/test_isUsernameFieldType.js#L7-L19). With a password present, [the backwards scan](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L1081-L1124) keeps the first compatible input as a fallback while looking for a stronger username or email match. The [negative wording check](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L504-L529) belongs to the username-only path. A `notUsernameSelector` can come from a [browser-managed site rule](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginRecipes.sys.mjs#L102-L126).

Firefox [registers the username for suggestions](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L2820-L2834) before checking whether to fill. A disabled or readonly username can [prevent the account password from filling](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L2935-L2956). Firefox can still [open suggestions after a skipped fill](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L3092-L3111).

### WebKit

This review used the nearby public tag WebKit-7625.1.29.18.27. The installed Safari build was 21625.1.29.18.28. The [iOS focus handler](https://github.com/WebKit/WebKit/blob/WebKit-7625.1.29.18.27/Source/WebKit/WebProcess/WebPage/ios/WebPageIOS.mm#L2734-L2743) calls [computeAutofillElements](https://github.com/WebKit/WebKit/blob/WebKit-7625.1.29.18.27/Source/WebCore/editing/cocoa/AutofillElements.cpp#L41-L123). It follows [focus navigation](https://github.com/WebKit/WebKit/blob/WebKit-7625.1.29.18.27/Source/WebCore/page/FocusController.cpp#L1031-L1043) to the next eligible input and can pair the current field with a password before checking explicit username hints. That path has no same-form check. Separate form owners alone therefore need device verification. On macOS, WebKit [forwards focus to a client delegate](https://github.com/WebKit/WebKit/blob/WebKit-7625.1.29.18.27/Source/WebKit/WebProcess/InjectedBundle/API/mac/WKWebProcessPlugInBrowserContextController.mm#L463-L484). These sources do not establish Safari's complete desktop decision.

### Prior password type

Blink [retains password history when switching to text](https://github.com/chromium/chromium/blob/159.0.8154.59/third_party/blink/renderer/core/html/forms/html_input_element.cc#L1154-L1164) and [reports a password control to autofill](https://github.com/chromium/chromium/blob/159.0.8154.59/third_party/blink/renderer/core/html/forms/html_form_control_element.cc#L374-L382). The controller's initial `••` write sets a separate [custom masking flag](https://github.com/chromium/chromium/blob/159.0.8154.59/third_party/blink/renderer/core/html/forms/text_control_element.cc#L1649-L1663) used for [input methods](https://github.com/chromium/chromium/blob/159.0.8154.59/third_party/blink/renderer/core/editing/ime/input_method_controller.cc#L1802-L1814). Firefox [retains the previous password type](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/dom/html/HTMLInputElement.cpp#L4758-L4767) and uses it to [find password fields](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L845-L856), even though [automatic filling stops](https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_RELEASE/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L2904-L2913) when the type is now text. Start with a fresh text input and use the controller's reveal option. Replacing a caller's node would break its identity, listeners and references.

### Checks derived from the source

On December 12, 2026, the [pairing fixture](../tests/manual/pairing.html?kind=secret) ran in fresh profiles with disposable same-origin logins on macOS 26.6.2. Chrome 159.0.8154.59, Edge 159.0.4402.55 and Firefox 162.0 agreed on the following outcomes. Edge results are observations only.

| Options added to `?kind=secret`                          | Login write on the key | Saved-account menu on the key |
| -------------------------------------------------------- | ---------------------- | ----------------------------- |
| `&alone`                                                 | None observed          | None observed                 |
| `&alone&prior-password` (password → text while detached) | None observed          | Shown                         |
| Default, followed by native password                     | Username               | Shown                         |
| `&token` (name changed to token)                         | Username               | Shown                         |
| `&spaced` (intervening select and checkbox)              | Username               | Shown                         |
| `&spaced&account` (real username before the key)         | None observed          | None observed                 |

Capture listeners saw the username on interaction in Chrome and Edge and on load and reload in Firefox. In the account case both login fields filled. The key submitted the typed test value through `FormData` in every case. Accessibility inspection after refocus showed masks. Screen-reader speech, Safari, mobile and third-party managers remain unverified for these specific checks.

## Compatibility table and host comparison

The website’s **Secret Input** column reports observations on the current package controller attached to a native `input[type="text"]` (rendered on client and server by React and Vue). The other columns compare native and CSS-based approaches.

The first two rows of the website matrix use an ordinary Webhook URL followed by a Signing secret (no following native password field). Automatic fill is checked on load and reload; suggestions are checked on interaction. The separate layout experiment below places the secret immediately before an account password inside a form and outside any form. A standalone field of the same kind controls for its own credential behavior. Use [the pairing matrix fixture](../tests/manual/pairing.html?kind=secret) (`kind`, plus `ordinary`, `unowned` or `alone`) or [the manual gate fixture](../tests/manual/before-password.html) to reproduce the current text-input behavior.

| Host before a native password           | Chrome 158.0.8127.88             | Edge 158.0.4370.45               | Firefox 161.0                           | Safari 27.0 (21625.1.29.18.28)                       |
| --------------------------------------- | -------------------------------- | -------------------------------- | --------------------------------------- | ---------------------------------------------------- |
| Ordinary text input                     | Saved username on interaction    | Saved username on interaction    | Saved username on load and reload       | Saved-account menu                                   |
| Secret Input (`input[type="text"]`)     | Saved username on interaction    | Saved username on interaction    | Saved username on load and reload       | Saved-account menu                                   |
| Password input, `off`                   | Same saved-account menu as alone | Same saved-account menu as alone | Same saved-password fill as alone       | Strong-password offer only with a following password |
| Password input, `new-password`          | Same saved-account menu as alone | Same saved-account menu as alone | Same login and generation menu as alone | Strong-password offer only with a following password |
| CSS-masked text input                   | Saved username on interaction    | Saved username on interaction    | Saved username on load and reload       | Strong-password offer                                |
| CSS-masked textarea                     | Clear                            | Clear                            | Clear                                   | Clear                                                |
| JS-masked textarea (archived prototype) | Clear                            | Clear                            | Clear                                   | Clear                                                |

Here **clear** means the secret remained empty on load and reload and offered no credentials on focus, typing, clearing or refocus. Both paired layouts gave the same result. The layout experiment compares the first field with its standalone control. A saved-login menu or automatic fill that also occurred on the standalone field does not count as an effect of the following field. The ordinary-layout rows assess automatic fill and suggestion UI separately.

For the Safari rerun, the regular browser showed the saved disposable account on both text-input controls. A modal authentication sheet can intercept the keyboard while the DOM still reports field focus. The uninterrupted observations used a real keyboard event received by the field, a typed character, and a clear operation. A locked or obstructed focus attempt was excluded. No saved password had to be revealed. The preceding CSS input received a strong-password suggestion in the paired layouts and none in the standalone layout.

The paragraph below and the remaining sections record the historical December 2–3 desktop measurements of the archived single-row `textarea` prototype alongside the `input[type="text"]` controls:

In all four desktop browsers, concealed copy and cut preserved the clipboard sentinel and the selected secret. After Show, copy returned the disposable secret and cut removed the selection. Keyboard undo and redo worked. The native Edit menu did not traverse controller history; Safari disabled both items in the editing probe. macOS VoiceOver read the stored value as bullets on refocus and a current-line request, read the disposable plaintext after Show, then returned to bullets after Hide. The accessibility value was inspected separately. Apple Simplified Pinyin committed one selected character in the textarea prototype in each browser. In Safari, a separate native textarea provided the same positive control; multiline paste and Enter submitted the expected single-line value once.

## Test conditions

Tested the historical textarea manual fixture (`tests/manual/before-password.html`, initial SHA-256 `ae5e1987792eb1a26e59472d42ba5a57e78542cdd7047c2384b25c47fbb3553a`) on macOS 26.6.2 (25G83), served with `vp dev` at `http://127.0.0.1:48317`. To reproduce those archived textarea scenarios after the repository returned to `input[type="text"]`, use the later archived snapshot at [commit `e5db6a3`](https://github.com/Justineo/secret-input/blob/e5db6a39ef65a8b2fac760d6072bcb25433261c3/tests/manual/before-password.html). Each browser saved a disposable login through its own password manager on the same-origin setup page at `/`. Chrome and Edge used fresh profiles with extensions disabled, Firefox used a fresh profile without third-party extensions, and Safari used a regular window with no installed extensions.

For each of the five cases, checks covered initial load, reload, secret focus, typing, clearing, neighbor focus, and secret refocus. The suggestion check used native browser popup accessibility or Firefox's open popup and login rows. The input controls demonstrated that those probes could see the saved account. OS screen capture was unavailable. Headless Firefox and Safari's separate WebDriver credential session were excluded from the autofill conclusions.

## Initial gates 1 and 2 with an ordinary service username input

The two input columns describe the **secret** on the positive controls. In each textarea column, **clear** means the secret stayed empty on load and reload, its unexpected-write count stayed at zero, and no saved-account or password-generation menu was observed on that field across the focus sequence. The configuration column also reports the neighboring configuration username.

| Browser                        | `input-same-form`                                                      | `input-unowned` | `textarea-same-form` | `textarea-unowned` | `textarea-account`                                              |
| ------------------------------ | ---------------------------------------------------------------------- | --------------- | -------------------- | ------------------ | --------------------------------------------------------------- |
| Chrome 158.0.8127.88           | Autofill marked, then write on click; account menu                     | Same            | Clear                | Clear              | Clear, username empty                                           |
| Edge 158.0.4370.45             | Autofill marked, then write on click; account menu                     | Same            | Clear                | Clear              | Clear, username empty                                           |
| Firefox 161.0                  | One write on load and reload; account menu                             | Same            | Clear                | Clear              | Secret clear; **saved site username filled on load and reload** |
| Safari 27.0 (21625.1.29.18.28) | Saved account and AutoFill control; no automatic secret write observed | Same            | Clear                | Clear              | Clear, username empty                                           |

The neighboring `autocomplete="current-password"` field had its own expected credential behavior. Chrome, Edge, and Safari offered the saved account when it received focus. Firefox filled that field on load and reload in both layouts. In the separate configuration fixture there is **no native password input**. Firefox filled the plain username input despite `autocomplete="off"`. The secret stayed empty, so this independent fill did not fail the [component’s autofill criterion](behavior-expectations.md). No tested browser opened a credential menu on the service username during the recorded focus check.

The page counter watches only the secret. On both Chromium input controls it still read zero on load and reload while the secret already matched `:autofill`. The counter increased on interaction. In Firefox's configuration case it stayed zero even as the adjacent username acquired the exact saved account. For reproductions, check each configuration field before interacting, and check native suggestion UI separately.

A second Firefox run started with a new profile, saved the disposable login at `/`, and opened `textarea-account` first. Both before interaction and after refreshing, the ordinary input’s value equaled the saved username and the field matched `:autofill`. The secret was empty and its counter was zero both times.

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

### Firefox username classification

In a fresh headed Firefox 161.0 profile, the browser saved one login on the same-origin setup page. On each subsequent page the test read the field value and `:autofill` before interaction and after a reload. Every positive result matched the exact saved username.

| Form                                                         | Username autocomplete | First load and reload            |
| ------------------------------------------------------------ | --------------------- | -------------------------------- |
| service username and secret textarea                         | `off` or omitted      | Username filled in both variants |
| service username alone                                       | `off` or omitted      | Username filled in both variants |
| service host alone                                           | Omitted               | Host stayed empty                |
| service host and service username, both ordinary text inputs | Omitted               | Both stayed empty                |

Additional controls varied the label and identifiers independently. An ordinary input filled when either the associated label or the field identifiers contained `username`. With a host label and host identifiers, it stayed empty.

Firefox 161 first looks for exactly one eligible input on a form without a password field. It accepts the candidate if the field or form looks login-related and no exclusion matches. It checks `/username/i` against the first associated label, ID, name, class, `aria-label` and placeholder. A form attribute or a single submit button with login wording can also qualify the form. [Candidate selection](https://github.com/mozilla-firefox/firefox/blob/9c70d5d48c866afc2e581d6b7ff6de98a1371d99/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L788-L824) · [Field and form signals](https://github.com/mozilla-firefox/firefox/blob/9c70d5d48c866afc2e581d6b7ff6de98a1371d99/toolkit/components/passwordmgr/LoginHelper.sys.mjs#L1323-L1397) · [Attributes and labels](https://github.com/mozilla-firefox/firefox/blob/9c70d5d48c866afc2e581d6b7ff6de98a1371d99/toolkit/components/passwordmgr/LoginManager.shared.sys.mjs#L25-L45)

The eligibility check explicitly accepts ordinary inputs with `autocomplete="off"` or no autocomplete hint. It requires an `HTMLInputElement`, so a one-row textarea can keep its accurate username label and submitted name. [Firefox 161 eligibility check](https://github.com/mozilla-firefox/firefox/blob/9c70d5d48c866afc2e581d6b7ff6de98a1371d99/toolkit/components/passwordmgr/LoginManager.shared.sys.mjs#L103-L139)

Use the [username-only controls](../tests/manual/username-only.html) to compare the fields without a secret. To reproduce the historical two-field textarea contrast (`?case=textarea-account&username=input` vs `?case=textarea-account`), check out [the archived fixture at commit `e5db6a3`](https://github.com/Justineo/secret-input/blob/e5db6a39ef65a8b2fac760d6072bcb25433261c3/tests/manual/before-password.html). The December 2 measurements used an earlier domain-specific label and field names; the pinned commit uses their generic equivalents.

On December 3, a fresh headed Firefox 161.0 profile saved a disposable same-origin login. The renamed fixtures produced these results before focus, on both initial load and reload. Filled inputs contained the exact saved username and matched `:autofill`. Empty fields had no autofill match.

| Field and form                                                                          | Result                        |
| --------------------------------------------------------------------------------------- | ----------------------------- |
| Service username input, autocomplete omitted or off                                     | Username filled               |
| Same label, ID and name on a plain one-row textarea                                     | Empty                         |
| Account ID input with a “Check locally” submit button                                   | Empty                         |
| Same Account ID input with a “Sign in” submit button                                    | Username filled               |
| Service host alone, or host and username as separate text inputs                        | All empty                     |
| Ordinary username input beside a concealed textarea                                     | Username filled, secret empty |
| Visible username textarea beside a concealed textarea, in the gate and package fixtures | Both empty                    |

### Editing after the repair

The prototype translates revealed UTF-16 offsets to grapheme positions and translates them back when restoring the caret or a selection. The revealed insertion now yields `🔑xA` on all four desktop browsers. The browser regression also checks backward selection, hiding, undo, and the submitted value.

During native composition the browser retains the marked text. The fixture visually masks the active draft when concealed, keeps the previous committed value in `FormData`, and restores the bullet presentation when the IME commits or cancels. In separate runs with **Apple Simplified Pinyin**, a plain textarea and the repaired fixture both committed one `你` in Chrome, Edge, Firefox, and Safari. The next plain Enter submitted the exact one-character value. Attempts that produced only Latin keystrokes on the plain control were excluded from that conclusion.

In regular Safari, macOS VoiceOver and the accessibility value were checked again after editing `🔑xA`. Leaving and refocusing, then asking VoiceOver to read the current line, produced three bullets while hidden, the actual value after Show, and three bullets again after Hide. Spoken feedback for a live, uncommitted IME candidate remains unverified.

The five saved-credential cases were also repeated on the revised fixture in all four browsers. The original input controls showed the saved account, the three textarea secrets stayed clear, and the Firefox username field still filled. A separate active-composition probe appended a draft to a 12-character concealed secret in Chrome and Edge using Chromium's composition API, and in regular Safari using Apple Pinyin. While composing, the accessibility value exposed 12 bullets followed by the new draft `ni`. After commit it exposed 13 bullets. No credential suggestion appeared on the secret in these probes. This distinction matters to anyone who needs newly entered text, as well as the stored secret, concealed from accessibility clients.

The three [archived textarea browser regression cases at commit `e5db6a3`](https://github.com/Justineo/secret-input/blob/e5db6a39ef65a8b2fac760d6072bcb25433261c3/tests/browser/before-password.test.ts) passed under Vitest in Chrome, Edge, and Firefox. Safari WebDriver timed out opening an automation session on two attempts. The same three test bodies passed in a regular Safari window, independently of the native keyboard and VoiceOver checks above.

### Form submission and keyboard follow-up

The expanded fixture suite now passes all ten cases under WebDriver in Chrome, Edge, Firefox, and Safari. Checked outcomes include:

- A successful reset restores the initial secret, mask and history baseline. An immediate `new FormData(form)` sees the reset value. Canceling reset preserves the edit and its history.
- Disabled fieldsets omit the secret. A textarea inside the first legend retains native eligibility. The fixture uses its own `dirname` entry to locate the secret in native serialization, then removes that marker. Same-name siblings, file entries and the submitter retain their values and positions.
- Word deletion in revealed text uses word boundaries. Undo restores the selection before the edit, and redo restores the caret after the edit, even if the user has since moved it.
- Modified Enter leaves the form unsubmitted and inserts no newline. Plain Enter submits the form; a line-break input with no preceding hardware keydown also submits. IME confirmation keeps its own Enter handling.

The original six counterexamples were also replayed in Chrome with WebDriver keyboard actions and native form operations. The full browser suite passed 68 tests each on Chrome and Edge and 67 each on Firefox and Safari. The one Chromium-only IME test is skipped on the latter two browsers.

After the form changes, all four desktop browsers showed the saved account on the input controls. All three textarea cases retained a zero unexpected-write count on the secret, with no saved-account suggestions on secret focus, typing, clearing or refocus. Firefox still filled the adjacent service username. In Chrome, Apple Simplified Pinyin committed one `你` on both the native control and the fixture, and the following plain Enter submitted it.

## Revised two-field account fixture

The account keeps the same username label, ID and submitted name in the input and textarea variants. It uses a visible one-row textarea with single-line textbox semantics. The password has its own controller, reveal button and write counter. Integrators control both fields in this experiment. A secret component used next to an independently supplied text input cannot prevent Firefox from classifying that input as a username.

| Browser                        | Two input-before-password controls            | Same-form and unowned textarea secrets | Revised service username and secret                                                                  |
| ------------------------------ | --------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Chrome 158.0.8127.88           | Autofill marking and saved-account menu       | Clear                                  | Both clear                                                                                           |
| Edge 158.0.4370.45             | Autofill marking and saved-account menu       | Clear                                  | Both clear                                                                                           |
| Firefox 161.0                  | Credential write and saved-account menu       | Clear                                  | Both clear. The ordinary username control still received the exact saved account on load and reload. |
| Safari 27.0 (21625.1.29.18.28) | Saved-account suggestion and AutoFill control | Clear                                  | Both clear                                                                                           |

Each candidate secret stayed empty with zero unexpected writes through load and reload. Focusing, typing, clearing and refocusing produced no saved-account or password-generation menu on the secret. On the revised configuration form the username also stayed empty before interaction and offered no credentials during editing. The ordinary account password on the other two pages retained its own credential behavior.

The revised configuration form was checked with macOS VoiceOver in all four browsers, with and without the explicit single-line role on the secret. After moving focus to the account and back, the accessibility value and VoiceOver's read-current-line output both contained exactly twelve bullets. Show exposed the test string in both probes. Hide and refocus returned twelve bullets again. The refocus announcement followed the same concealment transitions in both role variants.

With Apple Simplified Pinyin active on a prefilled secret, Chrome, Edge and Safari exposed twelve bullets followed by the new draft `ni` in the accessibility value. Firefox exposed bullets for the draft as well. VoiceOver could announce the new Chinese candidate in the candidate window. On Safari its copied current-line phrase contained mask glyph codes while the accessibility value still included `ni`. All four revealed exactly `sk_test_1234你` after commitment and spoke thirteen bullets after Hide. These observations distinguish disclosure of newly entered input from rereading the previously stored secret.

Browser regressions cover independent editing, reset and ordered submission of both configuration values. The prototype restores the original selection before applying a non-cancelable edit, retains the caret after a duplicate input event, and ignores an unrelated replacement write. Pasting only line breaks over a selection preserves the selected secret. Hide restores the mask synchronously. A completed reset invalidates pending composition, and a keyboard-generated line break submits once without adding a newline. The Chrome Apple Pinyin run committed one `你` in both the native control and the fixture. Moving focus during the `ni` draft also committed the same text as the native control in the paired Chrome run.

The fixture used in the December 2 saved-credential and VoiceOver measurements had checksum `1124a8d840da1f375a9641e1884486011f812c41f437eb94057c6994f4529073` (SHA-256). Its 18 browser regressions passed in all four browsers. The complete browser runs passed 76 tests each in Chrome and Edge and 75 each in Firefox and Safari, with one Chromium-only test skipped in each of the latter two. All 262 unit tests and the repository checks passed.

## Coverage limits

In the tested desktop layouts, the secret stayed clear with either type of neighboring account field. During Pinyin input, the keyboard or screen reader can expose the new draft or candidate. The previously committed secret stayed masked on refocus. Preserving composition and documenting that feedback is acceptable for this prototype.

The results apply to the listed desktop builds and their built-in password managers. iOS Safari, Android/Gboard, Windows, third-party password-manager extensions, and screen readers other than macOS VoiceOver remain unverified. The preceding sections preserve the archived textarea prototype measurements alongside the input controls; the current manual fixtures (`pairing.html?kind=secret` and `before-password.html`) attach the package’s `input[type="text"]` controller directly.
