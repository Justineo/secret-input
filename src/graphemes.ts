let segmenter: Intl.Segmenter | undefined;

function segments(value: string): Intl.Segments | undefined {
  if (typeof Intl.Segmenter !== "function") return;
  segmenter ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return segmenter.segment(value);
}

// After removing CR/LF every boundary between two Latin-1 units is a
// grapheme boundary, regardless of the surrounding text.
const nonLatin1 = /[\u0100-\uffff]/;

// V8 can keep a whole paste alive via a slice in undo history or the last
// regexp match. Joining two nonempty parts copies a small slice there while
// preserving lone surrogates. Do this before matching as well as at the cut.
function compactSlice(value: string, start: number, end: number): string {
  const length = Math.min(end, value.length) - start;
  if (length > 1 && length * 2 < value.length) {
    return [value[start], value.slice(start + 1, end)].join("");
  }
  return value.slice(start, end);
}

function stripNewlines(value: string): string {
  return value.replace(/[\r\n]+/g, "");
}

export function singleLine(value: string, limit = Infinity): string {
  if (limit <= 0) return "";
  if (value.length <= limit) return stripNewlines(value);

  // A grapheme break needs the left context and one complete code point
  // beyond the cut. Read more only if removing CR/LF consumed that lookahead.
  const needed = limit + 2;
  let prefix = stripNewlines(compactSlice(value, 0, needed));
  for (let start = needed; prefix.length < needed && start < value.length; start *= 2) {
    prefix += stripNewlines(compactSlice(value, start, start * 2));
  }

  let end = Math.min(limit, prefix.length);
  if (
    prefix.length > limit &&
    (prefix.charCodeAt(limit - 1) > 0xff || prefix.charCodeAt(limit) > 0xff)
  ) {
    const parts = segments(prefix.slice(0, needed));
    if (parts) end = parts.containing(limit)!.index;
    else if (prefix.codePointAt(limit - 1)! > 0xffff) end--;
  }
  return compactSlice(prefix, 0, end);
}

function characterKind(value: string): "space" | "word" | "other" {
  if (/^\s+$/u.test(value)) return "space";
  return /^[\p{Letter}\p{Mark}\p{Number}_]+$/u.test(value) ? "word" : "other";
}

// Outside these spans the two coordinates differ by a constant. Each
// span starts on a grapheme boundary and includes its final boundary.
interface Span {
  index: number;
  offset: number;
  boundaries: number[];
}

function preceding(spans: readonly Span[], coordinate: "index" | "offset", at: number) {
  if (at < spans[0]![coordinate]) return;
  if (spans.length === 1) return spans[0];
  let low = 0;
  let high = spans.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (spans[mid]![coordinate] <= at) low = mid + 1;
    else high = mid;
  }
  return spans[low - 1];
}

function boundariesOf(value: string): number[] {
  const offsets: number[] = [];
  const parts = segments(value);
  if (parts) {
    for (const { index } of parts) offsets.push(index);
  } else {
    let index = 0;
    for (const point of value) {
      offsets.push(index);
      index += point.length;
    }
  }
  offsets.push(value.length);
  return offsets;
}

/** Editing coordinates for one sanitized single-line value. */
export class Graphemes {
  readonly value: string;
  readonly length: number;
  private readonly spans?: readonly Span[];

  constructor(value: string) {
    this.value = value;
    const first = value.length < 2 ? -1 : value.search(nonLatin1);
    if (first === -1) {
      this.length = value.length;
      return;
    }

    // Keep both edges of each run. A preceding Prepend can absorb the first
    // unit and a following mark can absorb the last. Only runs of three or
    // more have an interior that can be skipped.
    const runs = /[^\u0100-\uffff]{3,}/g;
    runs.lastIndex = first;
    const spans: Span[] = [];
    let extra = 0;
    let offset = Math.max(first - 1, 0);
    for (;;) {
      // Match a whole run before applying the cost threshold. A large
      // minimum in the regexp makes near misses retry at every position.
      let gap;
      do {
        gap = runs.exec(value);
      } while (gap && gap[0].length < 128);
      const end = gap ? gap.index + 1 : value.length;
      if (end - offset > 1) {
        const boundaries = boundariesOf(value.slice(offset, end));
        const difference = end - offset - (boundaries.length - 1);
        if (difference) {
          spans.push({ index: offset - extra, offset, boundaries });
          extra += difference;
        }
      }
      if (!gap) break;
      offset = runs.lastIndex - 1;
    }
    this.length = value.length - extra;
    if (extra) this.spans = spans;
  }

  offsetAt(index: number): number {
    if (index >= this.length) return this.value.length;
    if (!this.spans) return index;
    const span = preceding(this.spans, "index", index);
    if (!span) return index;
    const local = index - span.index;
    const last = span.boundaries.length - 1;
    return (
      span.offset + (local < last ? span.boundaries[local]! : span.boundaries[last]! + local - last)
    );
  }

  indexAt(offset: number, roundUp = false): number {
    if (offset >= this.value.length) return this.length;
    if (!this.spans) return offset;
    const span = preceding(this.spans, "offset", offset);
    if (!span) return offset;
    const local = offset - span.offset;
    const { boundaries } = span;
    let low = 0;
    let high = boundaries.length - 1;
    if (local >= boundaries[high]!) return span.index + high + local - boundaries[high]!;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (boundaries[mid]! < local) low = mid + 1;
      else high = mid;
    }
    const index = span.index + low;
    return roundUp || boundaries[low] === local ? index : index - 1;
  }

  wordBoundary(caret: number, direction: -1 | 1): number {
    let kind: "word" | "other" | undefined;
    while (direction < 0 ? caret > 0 : caret < this.length) {
      const index = direction < 0 ? caret - 1 : caret;
      const current = characterKind(
        this.value.slice(this.offsetAt(index), this.offsetAt(index + 1)),
      );
      if (kind && kind !== current) break;
      if (current !== "space") kind = current;
      caret += direction;
    }
    return caret;
  }
}
