export interface Selection {
  direction?: "forward" | "backward" | "none";
  end: number;
  start: number;
}

interface Snapshot extends Selection {
  value: string;
}

interface HistoryEntry {
  readonly before: Snapshot;
  after: Snapshot;
  readonly inputType: string;
}

const GROUPABLE_INPUT_TYPES = new Set([
  "insertText",
  "deleteContentBackward",
  "deleteContentForward",
]);

const MAX_HISTORY = 200;

interface History {
  hasOpenGroup(): boolean;
  record(inputType: string, before: Snapshot, after: Snapshot): void;
  traverse(inputType: "historyUndo" | "historyRedo"): Snapshot | undefined;
  breakGroup(): void;
  breakGroupIfDifferentType(inputType: string): void;
  breakGroupIfSelectionMoved(selection: Selection): void;
  clear(): void;
}

export function createHistory(): History {
  const undoStack: HistoryEntry[] = [];
  const redoStack: HistoryEntry[] = [];
  let group: HistoryEntry | undefined;

  return {
    hasOpenGroup(): boolean {
      return group !== undefined;
    },

    record(inputType: string, before: Snapshot, after: Snapshot): void {
      const groupable = GROUPABLE_INPUT_TYPES.has(inputType);
      if (
        groupable &&
        before.start === before.end &&
        group?.inputType === inputType &&
        before.start === group.after.start
      ) {
        group.after = after;
      } else {
        const entry: HistoryEntry = { before, after, inputType };
        undoStack.push(entry);
        if (undoStack.length > MAX_HISTORY) {
          undoStack.shift();
        }
        group = groupable ? entry : undefined;
      }
      redoStack.length = 0;
    },

    traverse(inputType: "historyUndo" | "historyRedo"): Snapshot | undefined {
      group = undefined;
      const undo = inputType === "historyUndo";
      const source = undo ? undoStack : redoStack;
      const destination = undo ? redoStack : undoStack;
      const entry = source.pop();
      if (!entry) {
        return undefined;
      }
      // Move the same transaction; later caret movement must not rewrite history.
      destination.push(entry);
      return undo ? entry.before : entry.after;
    },

    breakGroup(): void {
      group = undefined;
    },

    breakGroupIfDifferentType(inputType: string): void {
      if (group && group.inputType !== inputType) {
        group = undefined;
      }
    },

    breakGroupIfSelectionMoved(selection: Selection): void {
      if (group && (selection.start !== selection.end || selection.start !== group.after.start)) {
        group = undefined;
      }
    },

    clear(): void {
      group = undefined;
      undoStack.length = 0;
      redoStack.length = 0;
    },
  };
}

export function historyInputType(
  event: KeyboardEvent,
  key: string,
  platform: string,
): "historyRedo" | "historyUndo" | undefined {
  const apple = /Mac|iPhone|iPad|iPod/i.test(platform);
  if (apple ? !event.metaKey : !event.ctrlKey) return;
  // Preserve Latin layout mappings (e.g. QWERTZ). Other layouts can put
  // marks on Y or punctuation on Shift+Z. Named keys such as Dead stay native.
  const usePhysicalKey =
    !/\p{Script=Latin}/u.test(key) &&
    (/^[\p{Letter}\p{Mark}]$/u.test(key) || (event.shiftKey && /^[\p{P}\p{S}]$/u.test(key)));
  if (usePhysicalKey ? event.code === "KeyZ" : key === "z") {
    return event.shiftKey ? "historyRedo" : "historyUndo";
  }
  if (!apple && !event.shiftKey && (usePhysicalKey ? event.code === "KeyY" : key === "y")) {
    return "historyRedo";
  }
}
