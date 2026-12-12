export interface ManagedField {
  readonly input: HTMLInputElement;
  readonly value: string;
  reset(): void;
}

const controllers = new WeakMap<Element, ManagedField>();
const pendingResets = new WeakMap<HTMLFormElement, Event>();
const installedRoots = new WeakSet<Node>();
const handledFormEvents = new WeakSet<Event>();

export function getController<T extends ManagedField>(element: Element): T | undefined {
  return controllers.get(element) as T | undefined;
}

export function registerController(element: Element, controller: ManagedField): void {
  controllers.set(element, controller);
}

export function isDisabled(input: HTMLInputElement): boolean {
  return input.disabled || input.matches(":disabled");
}

function isFormDataEvent(event: Event): event is FormDataEvent {
  return "formData" in event;
}

function isForm(target: EventTarget | null): target is HTMLFormElement {
  if (!target || typeof target !== "object") return false;
  const proto = Object.getPrototypeOf(target) as object | null;
  if (!proto) return false;
  return (
    Reflect.get(proto, "localName", target) === "form" &&
    Reflect.get(proto, "namespaceURI", target) === "http://www.w3.org/1999/xhtml"
  );
}

function formElements(form: HTMLFormElement): HTMLFormControlsCollection {
  return Reflect.get(
    Object.getPrototypeOf(form) as object,
    "elements",
    form,
  ) as HTMLFormControlsCollection;
}

export function installFormHandlers(input: HTMLInputElement): void {
  const { ownerDocument, form } = input;
  const root = input.getRootNode();
  installRootHandlers(ownerDocument);
  if (root !== ownerDocument) installRootHandlers(root);
  if (form && form !== root) installRootHandlers(form);
}

// Count native entries only to locate managed fields; keep their values, files,
// and order from the browser's FormData rather than serializing the form again.
function entryCount(element: Element): number {
  if (element.matches(":disabled") || element.closest("datalist")) return 0;
  if (element.localName === "textarea") return 1;
  if (element.localName === "select") {
    let count = 0;
    for (const option of (element as HTMLSelectElement).selectedOptions) {
      if (!option.matches(":disabled")) count++;
    }
    return count;
  }
  if (element.localName !== "input") return 0;
  const input = element as HTMLInputElement;
  switch (input.type) {
    case "button":
    case "reset":
    case "submit":
    case "image":
      return 0;
    case "checkbox":
    case "radio":
      return Number(input.checked);
    case "file":
      return Math.max(input.files?.length ?? 0, 1);
    default:
      return 1;
  }
}

function installRootHandlers(root: Node): void {
  if (installedRoots.has(root)) return;
  installedRoots.add(root);
  const proto = Object.getPrototypeOf(root) as EventTarget;
  proto.addEventListener.call(root, "formdata", handleFormData, true);
  proto.addEventListener.call(root, "reset", handleFormReset, true);
}

function handleFormData(event: Event): void {
  if (!isFormDataEvent(event) || !isForm(event.target) || handledFormEvents.has(event)) {
    return;
  }

  handledFormEvents.add(event);
  const { formData } = event;
  const elements = formElements(event.target);
  // Read the live collection's length once. In Safari namedItem() can miss
  // a reassociated control that is present at its indexed position.
  const length = elements.length;
  const byName = new Map<string, (ManagedField | undefined)[]>();
  for (let i = 0; i < length; i++) {
    const name = controllers.get(elements[i]!)?.input.name;
    if (name && !byName.has(name)) byName.set(name, []);
  }
  if (!byName.size) return;

  // The document listener also sees unrelated forms. Only inspect successful
  // controls for names that can actually need a substitution.
  for (let i = 0; i < length; i++) {
    const element = elements[i]!;
    const name = element.getAttribute("name");
    const group = name && byName.get(name);
    if (!group) continue;
    const count = entryCount(element);
    const controller = controllers.get(element);
    for (let index = 0; index < count; index++) group.push(controller);
  }

  let shared = false;
  for (const [name, group] of byName) {
    if (!group.some(Boolean) || formData.getAll(name).length !== group.length) {
      // Submitters, dirname, custom elements, and earlier formdata listeners
      // must use separate names: their entries cannot be mapped to inputs.
      byName.delete(name);
    } else if (group.length > 1) {
      shared = true;
    }
  }
  // set() preserves the position of a unique entry, but removes duplicates.
  if (!shared) {
    for (const [name, group] of byName) formData.set(name, group[0]!.value);
    return;
  }

  const entries = Array.from(formData);
  const names = new Set<string>();
  // Walk both lists backwards so repeated names only need stack pops.
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i]!;
    const name = entry[0];
    names.add(name);
    const field = byName.get(name)?.pop();
    if (field) entry[1] = field.value;
  }
  for (const name of names) formData.delete(name);
  for (const [name, value] of entries) formData.append(name, value);
}

export function settleReset(form: HTMLFormElement | null): void {
  if (!form) return;
  const event = pendingResets.get(form);
  if (!event || event.eventPhase !== Event.NONE) return;
  pendingResets.delete(form);
  if (event.defaultPrevented) return;
  for (const element of formElements(form)) controllers.get(element)?.reset();
}

function handleFormReset(event: Event): void {
  if (!isForm(event.target) || handledFormEvents.has(event)) {
    return;
  }

  handledFormEvents.add(event);
  const form = event.target;
  settleReset(form);
  pendingResets.set(form, event);
  const finishReset = (): void => {
    // Native activation can run microtasks between reset listeners. Wait for
    // dispatch and the browser's own reset before restoring secret state.
    if (event.eventPhase !== Event.NONE) {
      setTimeout(finishReset, 0);
      return;
    }

    settleReset(form);
  };
  queueMicrotask(finishReset);
}
