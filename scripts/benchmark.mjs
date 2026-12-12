// Run with node scripts/benchmark.mjs [path/to/another/index.mjs ...].
// Each version gets a fresh document so their formdata handlers cannot interact.
import { build } from "vite";
import { remote } from "webdriverio";

async function measure(url) {
  const { createSecretInput } = await import(url);
  const results = {};
  async function sample(name, count, run) {
    const times = [];
    for (let round = 0; round < 9; round++) {
      const start = performance.now();
      for (let i = 0; i < count; i++) run(i);
      if (round >= 2) times.push(((performance.now() - start) * 1000) / count);
      // Expire pending edits outside the timed synchronous work.
      await Promise.resolve();
    }
    results[name] = Number(times.sort((a, b) => a - b)[3].toFixed(2));
  }

  const form = document.createElement("form");
  const input = document.createElement("input");
  input.name = "token";
  form.append(input);
  document.body.append(form);
  const field = createSecretInput(input);
  input.focus();
  function edit(inputType, data = null) {
    input.dispatchEvent(
      new InputEvent("beforeinput", { inputType, data, cancelable: true, bubbles: true }),
    );
  }

  const token = "Abcd0123456789-_".repeat(2);
  const long = token.repeat(128);
  const unicode = "a🔐e\u0301👩‍💻".repeat(64);
  for (const [name, value, count] of [
    ["token", token, 400],
    ["long", long, 40],
    ["single accent", long.slice(0, 2048) + "\u0301" + long.slice(2048), 40],
    ["two ends", "🔐" + long + "🔐", 40],
    ["Unicode", unicode, 100],
  ]) {
    field.update({ value, required: true });
    await sample(name + " insert + backspace", count, () => {
      edit("insertText", "X");
      edit("deleteContentBackward");
    });
    if (field.value !== value) throw new Error("Edit round trip failed");
    field.update({ revealed: true });
    // Use a whole first grapheme even in the fixture that starts with an emoji.
    const start = value.startsWith("🔐") ? 2 : 1;
    input.setSelectionRange(start, value.length, "backward");
    await sample(name + " controlled sync", 5000, () => {
      field.update({ value, defaultValue: value, required: true, revealed: true });
    });
    if (input.selectionStart !== start || input.selectionEnd !== value.length)
      throw new Error("Selection moved");
    field.update({ revealed: false });
  }

  field.update({ value: token, pattern: "[A-Za-z0-9_\\-]+" });
  if (!input.checkValidity()) throw new Error("Pattern setup failed");
  await sample("token pattern edit", 400, () => {
    edit("insertText", "X");
    edit("deleteContentBackward");
  });
  field.update({ pattern: undefined, maxLength: 32 });
  const wrapped = long.slice(0, 62) + "\r\n";
  for (const [name, paste, count] of [
    ["64 KiB paste limited to 32", long.repeat(16), 100],
    ["64 KiB wrapped, limit 32", wrapped.repeat(1024), 100],
    ["1 MiB wrapped, limit 32", wrapped.repeat(16384), 24],
    ["64K UTF-16 units, limit 32", token + "🔐".repeat(32752), 100],
  ]) {
    const alternate = "X" + paste.slice(1);
    await sample(name, count, (i) => {
      input.select();
      edit("insertFromPaste", i % 2 ? paste : alternate);
    });
    if (field.value !== token) throw new Error("Truncated paste failed");
  }

  for (let i = 0; i < 200; i++) {
    const other = document.createElement("input");
    other.name = "other" + i;
    other.value = "ordinary";
    form.append(other);
  }
  await sample("FormData, 200 other names", 100, () => new FormData(form));
  if (new FormData(form).get("token") !== token) throw new Error("Submission failed");
  input.name = "other10";
  await sample("FormData, shared name", 100, () => new FormData(form));
  const shared = new FormData(form).getAll("other10");
  if (shared.length !== 2 || shared[0] !== token || shared[1] !== "ordinary") {
    throw new Error("Shared name projection failed");
  }
  return results;
}

const browserName = process.env.BROWSER ?? "chrome";
const browser = await remote({
  logLevel: "error",
  capabilities: {
    browserName,
    "wdio:enforceWebDriverClassic": true,
    ...(browserName === "chrome" && { "goog:chromeOptions": { args: ["--headless"] } }),
    ...(browserName === "firefox" && { "moz:firefoxOptions": { args: ["-headless"] } }),
  },
});
try {
  console.log(browserName, browser.capabilities.browserVersion, "median µs per operation");
  const results = {};
  for (const entry of [...process.argv.slice(2), "src/index.ts"]) {
    const [bundle] = await build({
      configFile: false,
      logLevel: "error",
      build: { lib: { entry, formats: ["es"] }, write: false },
    });
    const code = Buffer.from(bundle.output[0].code).toString("base64");
    await browser.url("about:blank");
    const times = await browser.execute(measure, "data:text/javascript;base64," + code);
    for (const [name, time] of Object.entries(times)) (results[name] ??= {})[entry] = time;
  }
  console.table(results);
} finally {
  await browser.deleteSession();
}
