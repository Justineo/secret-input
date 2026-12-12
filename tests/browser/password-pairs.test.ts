import { afterEach, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import { createSecretInput } from "../../src/index.ts";
import { observePasswordPairs } from "../manual/password-pairs.ts";

let pairs: ReturnType<typeof observePasswordPairs>;

afterEach(() => {
  pairs?.disconnect();
  document.body.replaceChildren();
});

function secret(name: string) {
  const input = document.createElement("input");
  input.name = name;
  createSecretInput(input, { value: "test key" });
  return input;
}

function password() {
  const input = document.createElement("input");
  input.type = "password";
  input.name = "password";
  return input;
}

it("keeps native single-field Enter before a password arrives and after it leaves", async () => {
  const form = document.createElement("form");
  const key = secret("key");
  form.append(key);
  document.body.append(form);
  pairs = observePasswordPairs(document);
  const submitted: FormDataEntryValue[] = [];
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submitted.push(...new FormData(form).getAll("key"));
  });
  key.focus();
  await userEvent.keyboard("{Enter}");
  expect(submitted).toEqual(["test key"]);

  const section = document.createElement("section");
  const original = password();
  section.append(document.createElement("select"), original);
  form.append(section);
  await Promise.resolve();
  const helper = key.nextElementSibling as HTMLInputElement;
  expect(helper.readOnly).toBe(true);
  expect(helper.tabIndex).toBe(-1);
  expect([...new FormData(form)]).toEqual([
    ["key", "test key"],
    ["password", ""],
  ]);
  original.replaceWith(password());
  await Promise.resolve();
  expect(key.nextElementSibling).toBe(helper);
  expect(form.elements).toHaveLength(4);
  expect(document.activeElement).toBe(key);
  await userEvent.keyboard("{Enter}");
  expect(submitted).toHaveLength(1);
  const submit = document.createElement("button");
  submit.type = "submit";
  section.append(submit);
  await userEvent.keyboard("{Enter}");
  expect(submitted).toEqual(["test key", "test key"]);
  section.remove();
  await Promise.resolve();
  expect([...form.elements]).toEqual([key]);
  await userEvent.keyboard("{Enter}");
  expect(submitted).toEqual(["test key", "test key", "test key"]);
});

it("uses form owners including external and unowned inputs, and removes orphan helpers", async () => {
  const form = document.createElement("form");
  form.id = "settings";
  const key = secret("key");
  const login = password();
  key.setAttribute("form", form.id);
  form.append(login);
  document.body.append(key, form);
  pairs = observePasswordPairs(document);
  expect(pairs.helperFor(key)?.form).toBe(form);
  expect([...new FormData(form).keys()]).toEqual(["key", "password"]);

  form.id = "account";
  await Promise.resolve();
  expect(document.querySelector("input[readonly]")).toBeNull();
  document.body.append(login);
  await Promise.resolve();
  expect(pairs.helperFor(key)?.form).toBeNull();
  login.setAttribute("form", form.id);
  await Promise.resolve();
  expect(document.querySelector("input[readonly]")).toBeNull();
  key.setAttribute("form", form.id);
  await Promise.resolve();
  expect(pairs.helperFor(key)?.form).toBe(form);
  key.remove();
  await Promise.resolve();
  expect([...form.elements]).toEqual([login]);
});

it("protects only the closest candidate and leaves explicit usernames alone", async () => {
  const first = secret("first");
  const second = secret("second");
  const login = password();
  const account = document.createElement("input");
  account.autocomplete = "username";
  document.body.append(account, first, second, login);
  pairs = observePasswordPairs(document);
  expect(document.querySelector("input[readonly]")).toBeNull();
  account.autocomplete = "off";
  await Promise.resolve();
  expect(document.querySelectorAll("input[readonly]")).toHaveLength(1);
  expect(second.nextElementSibling).toBe(pairs.helperFor(second));
  login.before(account);
  await Promise.resolve();
  expect(document.querySelector("input[readonly]")).toBeNull();
  account.remove();
  first.after(login);
  await Promise.resolve();
  expect(first.nextElementSibling).toBe(pairs.helperFor(first));
  login.type = "text";
  await Promise.resolve();
  expect(first.nextElementSibling).toBe(pairs.helperFor(first));
  login.type = "hidden";
  await Promise.resolve();
  expect(document.querySelector("input[readonly]")).toBeNull();
  const replacement = password();
  login.replaceWith(replacement);
  replacement.type = "text";
  await Promise.resolve();
  expect(document.querySelectorAll("input[readonly]")).toHaveLength(1);
  pairs.disconnect();
  expect(document.querySelector("input[readonly]")).toBeNull();
});
