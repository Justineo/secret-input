import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const manifest = require("secret-input/package.json");
assert.equal(
  manifest.peerDependencies.vue,
  `^${require("vue-minimum/package.json").version}`,
  "The minimum Vue fixture must exercise the declared peer floor.",
);
const reactEntry = readFileSync(require.resolve("secret-input/react"), "utf8");
assert.match(
  reactEntry,
  /^["']use client["'];/,
  "The published React entry must declare its RSC boundary.",
);
