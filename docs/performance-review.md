# Editing and submission performance

Measured on December 12, 2026 against `aba25f2`. The target workload is an API key or signing token in a settings form. Most edits happen on short strings. A pasted key can be much longer than the field accepts. Controlled parents may synchronize the same value several times per edit.

## Correctness findings

1. **P1. A validity callback could move the next edit.** Start with `abc` and a minimum length of three. Have the short-value formatter call `field.update({ customValidity: "Check with server" })`. Select and delete `b`, then type it again. Chrome produced `acb` because the presentation write moved the caret to the end and the nested render superseded the pending selection. Finishing selection before calling the formatter produced `abc` and kept the application error.
2. **P2. A same-value render changed a revealed range.** In `a👩‍💻b`, a backward selection at UTF-16 offsets 2–4 expanded to 1–6 on a rule update. The controller now leaves an unchanged native presentation alone. It still expands partial ranges to whole graphemes for actual edits and when switching to masks.
3. **P2. One CSS comparison stayed editable without masking support.** Both CSS examples now explain the limitation and keep the affected control read-only when the CSS feature check fails. The package continues to use the native text editor with controller-managed bullets.
4. **P2. Real credential fill caused a keydown exception.** The [saved-login comparison](before-password-gate-results.md#chromium-input-checks) found a trusted plain Event without a key string in Chrome and Edge. A regression reproduces the sequence. The guard fixes the exception. The same-form pairing limitation remains.
5. **P2. Forwarded attributes could request password completion during SSR.** React receiving `autocomplete` and Vue receiving `autoComplete` could each render a duplicate HTML attribute with `current-password` first. Both adapters now filter conflicting spellings before rendering, including the field type and vendor hints. Browser tests inspect the parsed input before and after hydration.

## Browser measurements

Times are microseconds per operation on an Apple M3 Max running macOS 26.6.2. Each group compares `aba25f2`, the first optimization with a whole-string index for mixed text, and the final span index. The intermediate version is a local snapshot. All three used the same Vite settings in fresh documents within each headless session. Each cell is the median of three sessions.

| Operation                                     | Chrome 159 original | Whole | Spans | Firefox 162 original | Whole | Spans |
| --------------------------------------------- | ------------------: | ----: | ----: | -------------------: | ----: | ----: |
| Insert and backspace, 32 ASCII characters     |               17.25 |     6 |     6 |                 22.5 |  17.5 |  17.5 |
| Same edit with a native pattern               |                18.5 |   8.5 |   8.5 |                 27.5 |    20 |    20 |
| Insert and backspace, 4,096 ASCII characters  |               432.5 |  12.5 |  12.5 |                  325 |    25 |    25 |
| Same edit, one combining mark in the middle   |                 430 | 312.5 |    20 |                  325 |   250 |    25 |
| Same edit, one emoji at each end              |                 430 |   305 |  22.5 |                  325 |   250 |    25 |
| Insert and backspace, 256 mixed graphemes     |                  46 |    36 |    37 |                   50 |    40 |    40 |
| Same-value update, 32 ASCII characters        |                0.52 |  0.16 |  0.18 |                  1.6 |   0.6 |   0.6 |
| Same-value update, 4,096 ASCII characters     |               14.88 |  0.48 |   0.5 |                 30.2 |     2 |     2 |
| Same-value update, 256 mixed graphemes        |                2.48 |  0.22 |  0.22 |                  4.4 |   0.6 |   0.8 |
| Replace selection with 64 KiB ASCII, limit 32 |             2829.17 | 20.83 | 16.67 |              1958.33 | 83.33 | 83.33 |
| FormData with 200 other inputs, unique name   |                 147 |    45 |    44 |                  720 |   160 |   160 |
| Same form with a shared name                  |                 150 |   111 |   109 |                  700 |   590 |   520 |

The two sparse tests add U+0301 after the 2,048th ASCII unit or a lock emoji at each end. In Chrome, trimming only the prefix and suffix still took 312.5 µs in the second case. Skipping verified gaps inside the string addressed both cases. Dense mixed text incurs extra scanning and span bookkeeping. It measured 37 µs versus 36 µs for the intermediate implementation in Chrome and 40 µs for both in Firefox. A 32-character token saw no further gain.

Run [the benchmark](../scripts/benchmark.mjs) in the project root. The optional path points to another checkout. Omit it for a single run.

```sh
node scripts/benchmark.mjs /path/to/baseline/src/index.ts
BROWSER=firefox node scripts/benchmark.mjs /path/to/baseline/src/index.ts
```

Each measurement uses two warmup batches and the median of seven timed batches. The script dispatches synthetic cancelable `beforeinput` events on a focused field, including controller work and synchronous DOM updates. Controlled synchronization calls the controller with the current value, default, required flag and reveal state. Framework render time, subsequent tasks, real keyboard dispatch, layout at the next frame and paint are outside the measurements. Timer resolution and garbage collection affect short samples. These are lab observations with no fixed CI timing thresholds.

In Node 26.15.0 with ICU 78.3, all 621 [Unicode 17 grapheme break cases](https://www.unicode.org/Public/17.0.0/ucd/auxiliary/GraphemeBreakTest.txt) without CR or LF matched their expected boundaries. Each case was then padded with long runs and emoji and compared to native segmentation. Another 10,000 generated strings varied contextual joins, surrogate pairs, lone surrogates and runs around the split threshold. Together the checks covered 6,884,544 UTF-16 positions and 271,244 truncations. The initial optimization's happy-dom differential run matched the original controller for 25,000 operations with selections on grapheme boundaries, including reveal, undo, redo, length changes, word deletion, rejected replacements and mixed-script paste. The two intentional caret corrections above have their own browser regressions.

### Follow-up on limited paste and form submission

On December 13, 2026, the [benchmark](../scripts/benchmark.mjs) compared the previous span-index implementation to the updated one on the same Mac. Each column reports the median of three sessions in microseconds per operation. The wrapped fixture uses 62 ASCII characters and a CRLF per line. The Unicode fixture starts with 32 ASCII characters and places a supplementary character at the cut. Both fixtures accept at most 32 UTF-16 units.

| Operation                                         | Chrome 159 before |  After | Firefox 162 before |  After |
| ------------------------------------------------- | ----------------: | -----: | -----------------: | -----: |
| Insert and backspace, 32 ASCII characters         |                 7 |    6.5 |               17.5 |     15 |
| Paste 64 KiB of wrapped text                      |                34 |     17 |                150 |     50 |
| Paste 1 MiB of wrapped text                       |             412.5 | 170.83 |            1708.33 | 208.33 |
| Paste 65,536 UTF-16 units with a Unicode boundary |                59 |     29 |                 80 |     40 |
| FormData with 200 other inputs, unique name       |                48 |     27 |                170 |     80 |
| FormData with 200 other inputs, shared name       |               111 |    104 |                550 |    480 |

Treat small changes in typing times as noise. The 40-operation batch for a 4,096-character ASCII token produced Firefox medians of 25 and 50 µs per edit pair, corresponding to just 1 and 2 ms for the entire batch. With 900 operations and both execution orders, the previous implementation measured 32–36 µs and the updated one measured 33–36 µs.

For a limited paste, the [Unicode grapheme rules](https://www.unicode.org/reports/tr29/#Grapheme_Cluster_Boundary_Rules) need the left context and the complete next code point to determine a break. Start with the available capacity plus two code units. If CR/LF removal consumes the lookahead, extend the window geometrically. A paste consisting almost entirely of line breaks can still require a full scan. The browser also has to deliver the original input event.

The Node 26.15.0 differential check used all 766 strings from the [Unicode 17 break tests](https://www.unicode.org/Public/17.0.0/ucd/auxiliary/GraphemeBreakTest.txt), variants with inserted line breaks and 12,000 generated strings. All 267,119 comparisons matched stripping the entire string and then finding the cut with the native segmenter. This compares the two strategies on that runtime.

Small windows are copied before stripping line breaks because [V8 records the last successful regexp subject](https://github.com/nodejs/node/blob/v26.15.0/deps/v8/src/regexp/regexp.cc#L1120-L1121). In a separate Node test, holding 48 short results from distinct 4 MiB wrapped strings kept about 4 MiB of extra heap after forced collection when only the result was copied. Another successful regexp match released that extra allocation. Copying the short window first brought the measured increase below 0.1 MiB without a subsequent match. The shared package chunk grew from 8,300 to 8,452 gzip bytes.

The form handler now takes the live control collection's length once and visits controls by index. A faster candidate used `elements.namedItem()` to find each group. In Safari 27.0, changing the secret's form owner and serializing the surrounding form first left the secret visible at index zero in the new owner but missing from the named lookup. This candidate submitted masks in 120 of 120 reproductions. The indexed implementation preserved the actual value in the same checks and keeps the entry count and ordering rules.

Fresh saved-login checks in Chrome 159, Edge 159 and Firefox 162 reproduced the native controls' credential menus. The [service fixture](../tests/manual/service-credentials.html) showed no credential writes or menus on Secret Input, alone or with a service username. The form submitted the typed sample in both layouts. Accessibility inspection showed masks after refocus. The first Firefox read in one run was empty before settling on masks. Safari saved-login behavior, actual screen-reader speech, third-party managers and mobile remain unverified for this revision.

## Editing costs

- **Coordinates.** After single-line sanitization, every Latin-1 code unit is an editing unit. The one special Latin-1 pair, CR followed by LF, has already been removed. This follows the [Unicode grapheme boundary rules](https://www.unicode.org/reports/tr29/#Grapheme_Cluster_Boundary_Rules). The tests compare all sanitized Latin-1 pairs against the native segmenter. The fast path uses a range check and retains no per-character array.
- **Mixed text.** The difference between UTF-16 offset and grapheme index is constant between multi-unit clusters. Every cut between two sanitized Latin-1 units is a break. Keep the first and last unit of a long run for contextual joins such as U+0600 followed by a base or a base followed by a combining mark. Segment the remaining spans independently. Store local boundaries only where the two lengths differ. A shorter cutoff means more segmenter setup calls. The 128-unit threshold is a cost heuristic. Matching maximal runs before checking their length avoids repeatedly retrying a nearly long enough run at every position.
- **Lookup.** For `s` retained spans, locate the preceding span by either coordinate in O(log(s + 1)). Forward lookup uses the local table or a constant shift beyond its end. Reverse lookup inside a span needs O(log(g + 1)) more for `g` local graphemes. A single span or no spans needs no span search. Worst-case storage remains linear in the number of graphemes. Recheck each splice because regional indicators can change pairing beyond either side. Scanning and presenting the result can still take linear time.
- **Paste.** Only an overflow needs a truncation boundary. The [ECMA-402 containing operation](https://tc39.es/ecma402/#sec-%intlsegmentsprototype%.containing) returns the cluster that includes the first excluded code unit. Its start is the longest legal prefix boundary. Two Latin-1 units straddling the cut certify it immediately, even with complex text elsewhere. Checking the first excluded unit also catches a combining mark after a Latin base. Native segmentation can still examine the input, but JavaScript no longer enumerates and rejoins every rejected grapheme. The [V8 segment iterator](https://github.com/v8/v8/blob/main/src/objects/js-segment-iterator.cc) illustrates the per-result work avoided.
- **Lifetime.** A [V8 sliced string](https://chromium.googlesource.com/v8/v8/+/30bb8f1f26cb009e53d753b80f6874d7e9add080/docs/objects/strings.md) can keep the whole backing string alive. In an isolated Node 26.15.0 / V8 14.6 experiment, retaining 100 plain 32-unit slices from distinct million-character ASCII strings kept about 100 MB of heap after forced collection. The revised truncation helper used under 0.1 MB in that experiment. This compares two candidate truncation strategies. The original package split the full paste into an array. For a prefix smaller than half the input, joining two nonempty pieces produced a sequential string in that V8 build, including for two-byte text. Engine storage is implementation-specific. The component makes no memory-erasure guarantee.
- **History.** Keep the bounded 200-transaction snapshot policy. It restores exact strings and selections independently of later length limits and segmentation. Worst-case storage still scales with the sum of retained string lengths. A document editor with large, independent edits would need a different history budget.

## Rendering and integration costs

The editor compares against the authoritative presentation on synchronization so it can repair foreign writes. It caches the current bullet run by length. An unchanged presentation needs no selection round trip. A [Blink value assignment](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/html/forms/html_input_element.cc) also involves native view and selection management. In a Chrome probe, 1,000 equal required-value updates went from 1,000 observed attribute mutations to zero. Both versions recorded zero additional style recalculations and layouts in that probe. The evidence supports a reduction in DOM operations only.

Length checks use the current string length directly. Only native validation needs a probe cache. A length-only rule change can reuse the pattern result while passing the new limit to the formatter. The [Vue post-flush watcher](https://vuejs.org/guide/essentials/watchers.html#callback-flush-timing) batches model changes, rule changes and explicit refresh requests. An accepted edit with a simultaneous minimum-length change ran the formatter four times before and twice after, once for the edit and once for the committed parent state. React skips the restoration microtask for uncontrolled inputs.

For submission, identify managed names before examining successful controls. [FormData.set](https://xhr.spec.whatwg.org/#dom-formdata-set) preserves a unique entry's position and removes later occurrences. Use it only after checking counts and uniqueness. Shared names still require an ordered rebuild to preserve interleaved values and files. [Blink's FormData implementation](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/html/forms/form_data.cc) scans the entries for several of these operations. With many managed names or duplicate entries the native work can still be quadratic.

The production demo was exercised at 320, 390, 768 and 1,440 CSS pixels in both color schemes in Chrome. Delegating matrix events reduced registrations from 420 to 3. Moving across 19 cells triggered zero full-document extension checks, down from 19. Fifty edits with previews hidden produced zero preview mutations, down from 50. The sticky column stayed clear of the focused icon, and setup and reset preserved the document. The package's shared JavaScript chunk grew from 7,303 to 7,740 gzip bytes in the first optimization and 8,300 after the span index and framework attribute fixes. No new runtime dependency was added.

## Acceptance scope

The browser suite exercised Chrome 159.0.8154.59, Edge 159.0.4402.55, Firefox 162.0 and Safari 27.0. Chromium accessibility-tree checks verified the accessible name and masked value, the plaintext value during explicit reveal, and masks after hiding, refocusing and selecting all. They also checked restoration after a simulated unwanted write. Two Chromium-only checks use CDP for accessibility and composition.

The [credential checks](before-password-gate-results.md#standalone-and-service-password-inputs) used saved disposable logins in Chrome, Edge and Firefox. Real screen-reader speech, operating-system IMEs, mobile devices, third-party managers and the new saved-login cases in Safari remain unverified for this revision. The existing [following-password limitation](before-password-gate-results.md) still applies. Use the [acceptance procedure](agents/testing.md) before declaring a browser, manager and assistive-technology combination accepted.
