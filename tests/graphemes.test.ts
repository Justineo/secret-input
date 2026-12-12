import { describe, expect, it } from "vitest";

import { Graphemes, singleLine } from "../src/graphemes.ts";

describe("single-line editing coordinates", () => {
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

  it.each([
    "",
    "A🔐e\u0301",
    "👩‍💻",
    "🇦🇧🇨🇩🇪",
    "x\u0600yक्‍ष👨‍👧‍👧z",
    "x\ud800a\udfff",
    "á\u00ad\u0000xÿ",
    "你好吗",
  ])("matches native segmentation at every UTF-16 offset in %j", (value) => {
    const text = new Graphemes(value);
    const offsets = Array.from(segmenter.segment(value), ({ index }) => index);
    expect(text.length).toBe(offsets.length);
    offsets.push(value.length);
    for (const [index, offset] of offsets.entries()) expect(text.offsetAt(index)).toBe(offset);
    for (let offset = 0; offset <= value.length; offset++) {
      const ceil = offsets.findIndex((boundary) => boundary >= offset);
      const floor = offsets[ceil] === offset ? ceil : ceil - 1;
      expect(text.indexAt(offset)).toBe(floor);
      expect(text.indexAt(offset, true)).toBe(ceil);
      expect(singleLine(value, offset)).toBe(value.slice(0, offsets[floor]));
    }
  });

  it("matches full sanitization and segmentation across wrapped paste boundaries", () => {
    for (const raw of [
      "x\r\ne\r\u0301yz",
      "a\u{1d165}b",
      "a\ud83d\r\n\udd10b",
      "\r\n".repeat(4096) + "🇨\r🇳👩‍\n💻z",
      "ab" + "\n".repeat(2000),
      "\r\n".repeat(50),
      "a\ud800b\udfff",
    ]) {
      const clean = raw.replace(/[\r\n]/g, "");
      const parts = segmenter.segment(clean);
      for (let limit = 0; limit <= clean.length + 1; limit++) {
        const end = parts.containing(limit)?.index ?? clean.length;
        expect(singleLine(raw, limit)).toBe(clean.slice(0, end));
      }
    }
  });

  it("agrees with the segmenter for every sanitized Latin-1 pair", () => {
    const units = Array.from({ length: 256 }, (_, index) => String.fromCharCode(index)).filter(
      (unit) => unit !== "\n" && unit !== "\r",
    );
    const value = units.map((a) => units.map((b) => a + b).join("")).join("");
    const text = new Graphemes(value);
    let count = 0;
    for (const part of segmenter.segment(value)) {
      if (part.index !== text.offsetAt(count++)) throw new Error("Incorrect Latin-1 boundary");
    }
    expect(count).toBe(text.length);
  });

  it("preserves both sides of long simple runs, including contextual joins", () => {
    for (const size of [1, 2, 127, 128, 129, 4096]) {
      const gap = "x".repeat(size);
      // Prepend consumes the first x, Extend consumes the last one. The
      // other runs exercise Hangul, regional indicators and Latin-1 emoji.
      const value = [
        gap,
        "\u0600",
        gap,
        "\u0301",
        gap,
        "你",
        gap,
        "가",
        gap,
        "🇦🇧🇨",
        gap,
        "©‍®",
        gap,
        "👩‍💻",
        gap,
      ].join("");
      const text = new Graphemes(value);
      let index = 0;
      for (const part of segmenter.segment(value)) {
        if (text.offsetAt(index) !== part.index) throw new Error("Incorrect boundary");
        for (let step = 0; step < part.segment.length; step++) {
          const offset = part.index + step;
          if (
            text.indexAt(offset) !== index ||
            text.indexAt(offset, true) !== index + Number(step > 0)
          ) {
            throw new Error("Incorrect coordinate at " + offset);
          }
          if (step > 0) expect(singleLine(value, offset)).toBe(value.slice(0, part.index));
        }
        index++;
      }
      expect(text.length).toBe(index);
      expect(text.offsetAt(index)).toBe(value.length);
      expect(text.indexAt(value.length)).toBe(index);
    }
  });

  it("falls back to code points without splitting surrogate pairs", () => {
    const original = Intl.Segmenter;
    try {
      Object.defineProperty(Intl, "Segmenter", { value: undefined });
      const text = new Graphemes("a🔐e\u0301");
      expect(text.length).toBe(4);
      expect(text.offsetAt(2)).toBe(3);
      expect(singleLine(text.value, 2)).toBe("a");
      expect(singleLine(text.value, 3)).toBe("a🔐");
      expect(singleLine("a\ud83d\r\n\udd10b", 2)).toBe("a");
      const gap = "x".repeat(200);
      const mixed = new Graphemes("🔐" + gap + "🔐");
      expect(mixed.length).toBe(202);
      expect(mixed.offsetAt(201)).toBe(202);
      expect(mixed.indexAt(203, true)).toBe(202);
    } finally {
      Object.defineProperty(Intl, "Segmenter", { value: original });
    }
  });
});

describe("word boundaries", () => {
  const text = new Graphemes("one  two!");

  it("finds the previous editable word", () => {
    expect(text.wordBoundary(8, -1)).toBe(5);
  });

  it("finds the next editable word", () => {
    expect(text.wordBoundary(3, 1)).toBe(8);
  });
});
