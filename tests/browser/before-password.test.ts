import { afterEach, beforeEach, expect, it } from "vitest";

let frame: HTMLIFrameElement;
let field: HTMLTextAreaElement;
let form: HTMLFormElement;

async function openCase(query: string) {
  const loaded = new Promise<void>((resolve) =>
    frame.addEventListener("load", () => resolve(), { once: true }),
  );
  frame.src = "/tests/manual/before-password.html?case=" + query;
  if (!frame.isConnected) document.body.append(frame);
  await loaded;
  field = frame.contentDocument!.querySelector<HTMLTextAreaElement>("#api_key,#service_password")!;
  form = field.form!;
  field.focus();
}

beforeEach(async () => {
  frame = document.createElement("iframe");
  await openCase("textarea-same-form");
});

afterEach(() => frame.remove());

function history(redo = false) {
  const mac = /Mac/.test(navigator.platform);
  field.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "z",
      metaKey: mac,
      ctrlKey: !mac,
      shiftKey: redo,
      cancelable: true,
    }),
  );
}

function deleteText(inputType: string) {
  field.dispatchEvent(new InputEvent("beforeinput", { inputType, cancelable: true }));
}

function insert(data: string) {
  field.dispatchEvent(
    new InputEvent("beforeinput", { inputType: "insertText", data, cancelable: true }),
  );
}

function toggleReveal() {
  form.querySelector<HTMLButtonElement>('button[type="button"]')!.click();
}

it("preserves grapheme selections through reveal, edit, hide and undo", () => {
  insert("🔑A");
  field.setSelectionRange(0, 1, "backward");
  toggleReveal();
  expect([field.selectionStart, field.selectionEnd, field.selectionDirection]).toEqual([
    0,
    2,
    "backward",
  ]);
  field.setSelectionRange(2, 2);
  insert("x");
  expect(field.value).toBe("🔑xA");
  expect(field.selectionStart).toBe(3);
  toggleReveal();
  expect(field.value).toBe("•••");
  expect(field.selectionStart).toBe(2);
  expect(new FormData(form).get("api_key")).toBe("🔑xA");
  history();
  expect(new FormData(form).get("api_key")).toBe("🔑A");
  expect(field.selectionStart).toBe(1);
});

it("keeps a native draft out of submitted state and submits only after candidate confirmation", () => {
  let submissions = 0;
  form.addEventListener("submit", () => submissions++);
  insert("a🔑b");
  field.setSelectionRange(1, 2);
  const start = new CompositionEvent("compositionstart", { cancelable: true });
  expect(field.dispatchEvent(start)).toBe(true);
  field.setRangeText("ni", 1, 2, "end");
  field.dispatchEvent(new CompositionEvent("compositionupdate", { data: "ni" }));
  field.dispatchEvent(
    new InputEvent("input", { inputType: "insertCompositionText", data: "ni", isComposing: true }),
  );
  expect(field.value).toBe("•ni•");
  expect(new FormData(form).get("api_key")).toBe("a🔑b");
  const enter = () =>
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", cancelable: true }));
  expect(enter()).toBe(true);
  expect(submissions).toBe(0);
  field.dispatchEvent(new CompositionEvent("compositionend", { data: "你" }));
  expect(field.value).toBe("•••");
  expect(new FormData(form).get("api_key")).toBe("a你b");
  expect(enter()).toBe(false);
  expect(submissions).toBe(1);
});

it("restores the original value and backward selection when composition is canceled", () => {
  insert("a🔑b");
  field.setSelectionRange(1, 2, "backward");
  field.dispatchEvent(new CompositionEvent("compositionstart"));
  field.setRangeText("ni", 1, 2, "end");
  field.dispatchEvent(new CompositionEvent("compositionend", { data: "" }));
  expect(field.value).toBe("•••");
  expect([field.selectionStart, field.selectionEnd, field.selectionDirection]).toEqual([
    1,
    2,
    "backward",
  ]);
  expect(new FormData(form).get("api_key")).toBe("a🔑b");
});

it("projects only the secret in native order with same-name fields, files and submitter", () => {
  insert("abc");
  field.insertAdjacentHTML(
    "beforebegin",
    '<input name="api_key" value="•••"><input name="other" value="middle">',
  );
  field.insertAdjacentHTML(
    "afterend",
    '<input name="api_key" type="file"><input name="api_key" value="last">',
  );
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  button.name = "api_key";
  button.value = "submitter";
  const entries = Array.from(new FormData(form, button), ([key, data]) => [
    key,
    typeof data === "string" ? data : "file",
  ]);
  expect(entries).toEqual([
    ["api_key", "•••"],
    ["other", "middle"],
    ["api_key", "abc"],
    ["api_key", "file"],
    ["api_key", "last"],
    ["current_password", ""],
    ["api_key", "submitter"],
  ]);
});

it("omits a secret in a disabled fieldset and respects the first legend exception", () => {
  insert("secret");
  const group = field.ownerDocument.createElement("fieldset");
  group.disabled = true;
  field.before(group);
  group.append(field);
  expect(Array.from(new FormData(form))).toEqual([["current_password", ""]]);
  const legend = field.ownerDocument.createElement("legend");
  group.prepend(legend);
  legend.append(field);
  expect(new FormData(form).getAll("api_key")).toEqual(["secret"]);
});

it("resets the submitted value immediately, clears history, and honors a canceled reset", async () => {
  insert("old");
  form.addEventListener("reset", (e) => e.preventDefault(), { once: true });
  form.reset();
  expect(new FormData(form).get("api_key")).toBe("old");
  history();
  expect(field.value).toBe("");
  history(true);
  expect(field.value).toBe("•••");
  form.reset();
  expect(new FormData(form).get("api_key")).toBe("");
  history();
  history(true);
  expect(field.value).toBe("");
  insert("new");
  await Promise.resolve();
  expect(new FormData(form).get("api_key")).toBe("new");
});

it("restores a prefilled baseline after native reset button activation", async () => {
  await openCase("textarea-same-form&prefill=1");
  field.select();
  insert("changed");
  const button = field.ownerDocument.createElement("button");
  button.type = "reset";
  form.append(button);
  button.click();
  await Promise.resolve();
  expect(field.value).toBe("•".repeat(12));
  expect(new FormData(form).get("api_key")).toBe("sk_test_1234");
});

it("keeps the two configuration fields independently editable, visible or masked, resettable and submittable", async () => {
  await openCase("textarea-account&prefill=1");
  const username = form.querySelector<HTMLTextAreaElement>("textarea#service_username")!;
  expect(username.labels![0]!.textContent).toBe("Service username");
  username.dispatchEvent(
    new InputEvent("beforeinput", {
      inputType: "insertFromPaste",
      data: "dev-\r\naccount",
      cancelable: true,
    }),
  );
  expect(username.value).toBe("dev-account");
  field.select();
  insert("key");
  expect(field.value).toBe("•••");
  expect(Array.from(new FormData(form))).toEqual([
    ["service_username", "dev-account"],
    ["service_password", "key"],
  ]);
  toggleReveal();
  expect(field.value).toBe("key");
  expect(username.value).toBe("dev-account");
  form.reset();
  expect(Array.from(new FormData(form))).toEqual([
    ["service_username", ""],
    ["service_password", "sk_test_1234"],
  ]);
});

it("reconciles a noncancelable edit using its saved selection and never adopts a replacement write", () => {
  insert("a🔑b");
  field.setSelectionRange(1, 2, "backward");
  field.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertText", data: "你" }));
  field.value = "unrelated DOM value";
  field.dispatchEvent(new InputEvent("input", { inputType: "insertText" }));
  expect([field.value, new FormData(form).get("api_key"), field.selectionStart]).toEqual([
    "•••",
    "a你b",
    2,
  ]);
  history();
  expect([field.selectionStart, field.selectionEnd, field.selectionDirection]).toEqual([
    1,
    2,
    "backward",
  ]);
  field.dispatchEvent(
    new InputEvent("beforeinput", { inputType: "insertReplacementText", data: "foreign" }),
  );
  field.value = "foreign";
  field.dispatchEvent(new InputEvent("input", { inputType: "insertReplacementText" }));
  expect(new FormData(form).get("api_key")).toBe("a🔑b");
  expect(field.ownerDocument.querySelector("#dom-writes")!.textContent).toContain("field: 1");
});

it("protects the caret after a browser repeats a canceled edit and supports history input events", () => {
  insert("abcd");
  field.setSelectionRange(1, 1);
  insert("X");
  field.value = "unexpected";
  field.dispatchEvent(new InputEvent("input", { inputType: "insertText" }));
  insert("Y");
  expect(new FormData(form).get("api_key")).toBe("aXYbcd");
  deleteText("historyUndo");
  // X and Y were contiguous typing, even though the browser repeated X.
  expect(new FormData(form).get("api_key")).toBe("abcd");
  deleteText("historyRedo");
  expect(new FormData(form).get("api_key")).toBe("aXYbcd");
});

it("does not commit a pending composition or consume undo after the field becomes readonly", () => {
  insert("seed");
  field.dispatchEvent(new CompositionEvent("compositionstart"));
  field.readOnly = true;
  field.dispatchEvent(new CompositionEvent("compositionend", { data: "draft" }));
  history();
  insert("ignored");
  expect(new FormData(form).get("api_key")).toBe("seed");
  field.readOnly = false;
  history();
  expect(new FormData(form).get("api_key")).toBe("");
});

it("only resets from the current form owner after reassociation", () => {
  insert("test");
  const other = field.ownerDocument.createElement("form");
  other.id = "other-owner";
  form.after(other);
  field.setAttribute("form", other.id);
  form.reset();
  expect(new FormData(other).get("api_key")).toBe("test");
  other.reset();
  expect(new FormData(other).get("api_key")).toBe("");
});

it("ignores compositionend after a completed reset even within the same task", () => {
  insert("before");
  field.dispatchEvent(new CompositionEvent("compositionstart"));
  form.reset();
  let changes = 0;
  field.addEventListener("input", () => changes++);
  field.dispatchEvent(new CompositionEvent("compositionend", { data: "late" }));
  expect([changes, field.value, new FormData(form).get("api_key")]).toEqual([0, "", ""]);
});

it("collapses a same-value replacement without adding an undo step", () => {
  insert("abcd");
  field.setSelectionRange(1, 3, "backward");
  insert("bc");
  expect([field.selectionStart, field.selectionEnd]).toEqual([3, 3]);
  history();
  expect(new FormData(form).get("api_key")).toBe("");
});

it("keeps a backward selection when a paste contains only line breaks", () => {
  insert("a🔑b");
  field.setSelectionRange(1, 2, "backward");
  field.dispatchEvent(
    new InputEvent("beforeinput", { inputType: "insertFromPaste", data: "\r\n", cancelable: true }),
  );
  expect(new FormData(form).get("api_key")).toBe("a🔑b");
  expect([field.selectionStart, field.selectionEnd, field.selectionDirection]).toEqual([
    1,
    2,
    "backward",
  ]);
  history();
  expect(new FormData(form).get("api_key")).toBe("");
});

it("deletes one revealed word in either direction and restores the original caret on undo", () => {
  insert("alpha beta gamma");
  toggleReveal();
  deleteText("deleteWordBackward");
  expect(field.value).toBe("alpha beta ");
  history();
  expect([field.selectionStart, field.selectionEnd]).toEqual([16, 16]);
  field.setSelectionRange(6, 6);
  deleteText("deleteWordForward");
  expect(field.value).toBe("alpha  gamma");
});

it("undoes a backspace to a caret, and redoes to the post-deletion caret", () => {
  insert("abc");
  deleteText("deleteContentBackward");
  field.setSelectionRange(0, 0);
  history();
  expect([field.selectionStart, field.selectionEnd]).toEqual([3, 3]);
  history(true);
  expect([field.selectionStart, field.selectionEnd]).toEqual([2, 2]);
  history();
  insert("X");
  expect(new FormData(form).get("api_key")).toBe("abcX");
});

it("consumes modified Enter without submitting and permits keyboard-only line-break submission", () => {
  let submissions = 0;
  form.addEventListener("submit", () => submissions++);
  for (const modifier of ["shiftKey", "altKey", "metaKey", "ctrlKey"]) {
    expect(
      field.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", [modifier]: true, cancelable: true }),
      ),
    ).toBe(false);
  }
  expect(submissions).toBe(0);
  field.dispatchEvent(
    new InputEvent("beforeinput", { inputType: "insertLineBreak", cancelable: true }),
  );
  expect(submissions).toBe(1);
  field.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertParagraph" }));
  field.value = "\n";
  field.dispatchEvent(new InputEvent("input", { inputType: "insertParagraph" }));
  expect(submissions).toBe(2);
  expect(new FormData(form).get("api_key")).toBe("");
  expect(field.value).toBe("");
});
