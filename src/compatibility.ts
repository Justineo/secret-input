import "./compatibility.css";
import chromeIcon from "./assets/browser-logos/chrome.png";
import edgeIcon from "./assets/browser-logos/edge.png";
import firefoxIcon from "./assets/browser-logos/firefox.png";
import safariIcon from "./assets/browser-logos/safari.png";

type Support = "supported" | "caveats" | "unsupported";
type Assessment = readonly [status: Support, detail: string, ...details: string[]];
type BrowserSupport = readonly [Assessment, Assessment, Assessment, Assessment];
type MatrixRow = {
  label: string;
  solutions: readonly [
    BrowserSupport,
    BrowserSupport,
    BrowserSupport,
    BrowserSupport,
    BrowserSupport,
  ];
};

function allBrowsers(status: Support, ...details: [string, ...string[]]): BrowserSupport {
  const assessment = [status, ...details] as const;
  return [assessment, assessment, assessment, assessment];
}

const browsers = [
  {
    name: "Chrome",
    icon: chromeIcon,
  },
  {
    name: "Edge",
    icon: edgeIcon,
  },
  {
    name: "Firefox",
    icon: firefoxIcon,
  },
  {
    name: "Safari",
    icon: safariIcon,
  },
] as const;

const supportLabels: Record<Support, string> = {
  supported: "Supported",
  caveats: "Supported with caveats",
  unsupported: "Unsupported",
};

const nativeValueConcealment = allBrowsers("supported", "The actual value is not read out.");

const nativePasswordRecognition = allBrowsers(
  "supported",
  "Recognized as a password field by assistive technology.",
);

const cssValueConcealment: BrowserSupport = [
  ["supported", "The actual value is not read out."],
  ["supported", "The actual value is not read out."],
  ["supported", "The actual value is not read out."],
  ["unsupported", "The actual characters are read out."],
];

const noAutomaticFill: BrowserSupport = [
  ["supported", "No automatic fill observed."],
  ["supported", "No automatic fill observed."],
  ["supported", "No automatic fill observed."],
  ["supported", "Safari requires user action to fill."],
];

const nativeClipboard = allBrowsers(
  "supported",
  "Copy and cut are blocked; menu items are disabled.",
);

const cssClipboard: BrowserSupport = [
  ["caveats", "Copies bullets; cut also deletes the selection."],
  ["caveats", "Copies bullets; cut also deletes the selection."],
  ["unsupported", "Copies the actual value; cut also deletes the selection."],
  ["caveats", "Copies bullets; cut also deletes the selection."],
];

const supportMatrix = [
  {
    label: "No automatic autofill",
    solutions: [
      [
        [
          "unsupported",
          "The browser marks the field for autofill on load and exposes the saved password on interaction.",
        ],
        [
          "unsupported",
          "The browser marks the field for autofill on load and exposes the saved password on interaction.",
        ],
        ["unsupported", "The browser fills the secret field automatically."],
        noAutomaticFill[3],
      ],
      noAutomaticFill,
      noAutomaticFill,
      noAutomaticFill,
      noAutomaticFill,
    ],
  },
  {
    label: "Avoids autofill UI",
    solutions: [
      [
        ["unsupported", "Password suggestions remain available."],
        ["unsupported", "Password suggestions remain available."],
        ["unsupported", "Password suggestions remain available."],
        ["unsupported", "The secret field shows password suggestions on focus."],
      ],
      [
        ["unsupported", "Secret field shows password suggestions on focus."],
        ["unsupported", "Secret field shows password suggestions on focus."],
        ["unsupported", "The secret field shows password suggestions on focus."],
        ["unsupported", "Password suggestions appear on focus."],
      ],
      [
        ["supported", "No password suggestions observed."],
        ["supported", "No password suggestions observed."],
        ["supported", "No password suggestions observed."],
        ["unsupported", "The secret field shows password suggestions on focus."],
      ],
      allBrowsers("supported", "No password suggestions observed."),
      allBrowsers("supported", "No password suggestions observed."),
    ],
  },
  {
    label: "Hides actual value from assistive tech*",
    solutions: [
      nativeValueConcealment,
      nativeValueConcealment,
      cssValueConcealment,
      cssValueConcealment,
      allBrowsers("supported", "The actual value is not read out."),
    ],
  },
  {
    label: "Copy/cut",
    solutions: [
      nativeClipboard,
      nativeClipboard,
      cssClipboard,
      cssClipboard,
      allBrowsers("supported", "Copy and cut are blocked; menu items remain enabled."),
    ],
  },
  {
    label: "Undo/redo",
    solutions: [
      allBrowsers("supported", "Native undo/redo."),
      allBrowsers("supported", "Native undo/redo."),
      allBrowsers("supported", "Native undo/redo."),
      allBrowsers("supported", "Native undo/redo."),
      allBrowsers(
        "caveats",
        "Keyboard undo/redo supported.",
        "Edit grouping and menu support may differ from native inputs.",
      ),
    ],
  },
  {
    label: "IME handling",
    solutions: [
      allBrowsers("supported", "IME is disabled."),
      allBrowsers("supported", "IME is disabled."),
      [
        ["caveats", "IME is available initially, then disabled after two characters."],
        ["unsupported", "IME remains active; composition drafts are not filtered."],
        ["supported", "Disabled via ime-mode: disabled."],
        ["unsupported", "IME remains active; composition drafts are not filtered."],
      ],
      [
        ["supported", "Handled by the browser."],
        ["unsupported", "IME remains active; composition drafts are not filtered."],
        ["supported", "Disabled via ime-mode: disabled."],
        ["unsupported", "IME remains active; composition drafts are not filtered."],
      ],
      [
        ["supported", "Prewarmed with two mask characters to disable IME, even while empty."],
        ["caveats", "Confirmed text is committed once; composition drafts are not shown."],
        ["supported", "Disabled via ime-mode: disabled."],
        ["caveats", "Confirmed text is committed once; composition drafts are not shown."],
      ],
    ],
  },
  {
    label: "Recognized as a password field†",
    solutions: [
      nativePasswordRecognition,
      nativePasswordRecognition,
      allBrowsers("unsupported", "Recognized as a regular text field by assistive technology."),
      allBrowsers("unsupported", "Recognized as a text area by assistive technology."),
      allBrowsers("unsupported", "Recognized as a regular text field by assistive technology."),
    ],
  },
] as const satisfies readonly MatrixRow[];

export function renderSupportMatrix(): void {
  const body = document.querySelector<HTMLTableSectionElement>("#support-matrix")!;
  if (body.childElementCount) return;
  for (const icon of document.querySelectorAll<HTMLImageElement>("#compatibility-legend img")) {
    icon.src = chromeIcon;
  }
  const detailOutput = document.querySelector<HTMLElement>("#support-detail")!;
  const columns = body.closest("table")!.querySelectorAll<HTMLTableCellElement>("thead th");
  let tabStop: HTMLButtonElement | undefined;
  const buttonRows: HTMLButtonElement[][] = [];
  const cells = new Map<HTMLButtonElement, { row: number; column: number; details: string[] }>();

  for (const [rowIndex, row] of supportMatrix.entries()) {
    const rowButtons: HTMLButtonElement[] = [];
    buttonRows.push(rowButtons);
    const tableRow = document.createElement("tr");
    const heading = document.createElement("th");
    heading.scope = "row";
    heading.textContent = row.label;
    tableRow.append(heading);

    for (const [solutionIndex, statuses] of row.solutions.entries()) {
      const cell = document.createElement("td");
      const column = columns[solutionIndex + 1]!;
      if (column.dataset.recommended) cell.dataset.recommended = "true";

      tableRow.append(cell);
      const group = document.createElement("span");
      group.className = "browser-support";
      group.setAttribute("role", "group");

      for (const [browserIndex, [status, ...details]] of statuses.entries()) {
        const browser = browsers[browserIndex];
        if (!browser) {
          throw new RangeError(`Missing browser at index ${browserIndex}.`);
        }

        const description = `${browser.name}: ${supportLabels[status]}`;
        const icon = document.createElement("img");
        icon.className = "browser-icon";
        icon.src = browser.icon;
        icon.alt = "";
        icon.width = 18;
        icon.height = 18;
        icon.dataset.support = status;
        icon.title = `${description}. ${details.join(" ")}`;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "browser-detail";
        button.tabIndex = tabStop ? -1 : 0;
        tabStop ??= button;
        const columnIndex = solutionIndex * browsers.length + browserIndex;
        rowButtons[columnIndex] = button;
        button.setAttribute("aria-label", description);
        if (status === "caveats") {
          const marker = document.createElement("span");
          marker.className = "browser-caveat";
          marker.append(icon);
          button.append(marker);
        } else {
          button.append(icon);
        }
        cells.set(button, { row: rowIndex, column: columnIndex, details });
        group.append(button);
      }

      group.setAttribute("aria-label", `${row.label}: ${column.textContent.trim()}`);
      cell.append(group);
    }

    body.append(tableRow);
  }

  function showDetail(event: Event): void {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (!button || button.hasAttribute("aria-current")) return;
    const cell = cells.get(button);
    if (!cell) return;
    if (tabStop && tabStop !== button) {
      tabStop.tabIndex = -1;
      tabStop.removeAttribute("aria-current");
      button.tabIndex = 0;
      tabStop = button;
    }
    button.setAttribute("aria-current", "true");
    const notes = document.createElement("ul");
    notes.className = "support-detail-notes";
    for (const detail of cell.details) {
      const note = document.createElement("li");
      note.textContent = detail;
      notes.append(note);
    }
    detailOutput.replaceChildren(notes);
  }

  body.addEventListener("focus", showDetail, true);
  body.addEventListener("click", showDetail);
  body.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (!(event.target instanceof HTMLButtonElement)) return;
    const cell = cells.get(event.target);
    if (!cell) return;
    let { row, column } = cell;
    switch (event.key) {
      case "ArrowLeft":
        column--;
        break;
      case "ArrowRight":
        column++;
        break;
      case "ArrowUp":
        row--;
        break;
      case "ArrowDown":
        row++;
        break;
      default:
        return;
    }
    event.preventDefault();
    const next = buttonRows[row]?.[column];
    if (!next) return;
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  });
}
