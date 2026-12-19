// The page's state and everything it does, outside React. The components in this folder only read it and call these
// actions. render() draws the page again at once, as the page always has: by the time it returns the screen is up to date.
import { flushSync } from "react-dom";
import { Mock } from "../state.ts";
import { parseFiles, readForms, slotName, SLOTS, PAST_SLOTS, FIT } from "../import.ts";
import { loadHighs, solveDraft, toDraft } from "../solver.ts";
import { recheck, newProblems } from "../recheck.ts";
import { sheetsFor, fileName } from "../export.ts";
import { expand } from "../drop.ts";
import { writeBook } from "../xlsx.ts";
import { addFiles as importFiles, importAct, redrawWith } from "./importer.ts";
import { addSnapshot, loadAll, replaceUpload, saveUpload, wipe } from "../store.ts";
import type { HeldFile, NamedFile, Pair, School, Slots, Snapshot, TodoItem } from "../types";

export type Phase = "loading" | "start" | "building" | "draft" | "import";
export type Tab = "todo" | "teachers" | "courses";
export type List = "courses" | "teachers";
export type FrameKind = "teacher" | "course" | "move" | "asked" | "history" | "forms";
export interface Frame { k: FrameKind; id?: string; y?: number }
export interface Sort { key: string; dir: number }

export const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);

// sort is per list, { key, dir } once a header is clicked, null before; it lives here so it outlasts a tab switch.
export const view = {
  tab: "todo" as Tab,
  stack: [] as Frame[],
  idx: 0,
  q: { courses: "", teachers: "" } as Record<List, string>,
  sort: { courses: null, teachers: null } as Record<List, Sort | null>,
};
export const top_ = (): Frame | undefined => view.stack[view.stack.length - 1];

interface LaterRead { school: School; slots: Slots; rounds: string[]; senders: string[] }

/* Start: files stay in memory, keyed by name, until Build. Nothing is stored. */
export const ui = {
  held: new Map<string, HeldFile>(),
  phase: "loading" as Phase,
  buildFailed: false, // the last Build gave no draft: Start says so, with the same files still listed, until they change
  slots: {} as Slots,
  parsed: null as School | null,
  otherCerts: 0, // certificates on staff.xlsx that no course asks for, counted on its row
  reading: 0,
  startTab: "now" as "now" | "past", // which files Start lists. Either tab takes any file dropped.
  loadFailed: false,
  saveFailed: false,
  savedVersion: null as number | null,
  downloadFailed: false, // until the page next changes or a download works
  // Add forms: the card's own files, never Start's.
  laterHeld: new Map<string, HeldFile>(),
  laterSlots: {} as Slots,
  laterRead: null as LaterRead | null, // readForms' answer once every file is ready
  laterReading: 0,
  placing: false,
  laterFailed: false,
};
let wasReady = false; // Build could be pressed at the last render
let queue: Promise<unknown> = Promise.resolve();

/* Drawing. React draws from ui, view and Mock; main.tsx hands over how, and refresh() makes it draw now. */
let draw = () => {};
export const drawWith = (fn: () => void) => { draw = fn; };
// Draws again with nothing else: for a line that changes on its own, such as Saved, or the list filtered as the office types.
export function refresh() {
  flushSync(draw);
}
// How many times render() has drawn the page. A search box takes the typed words again only then, never while typing.
let renders = 0;
export const renderCount = () => renders;

/* Saving: one write at a time, in order. A write that fails stops the line, so "saved" is never claimed over a gap.
   After a failed load nothing is written or wiped for the whole session: a draft may still be on disk.
   Either way the line says Not saved from then on, so the office knows a reload would lose work. */
let saveId: string | null = null; // the stored upload this tab writes to; another tab's upload makes every write here fail
let saving: Promise<unknown> = Promise.resolve();
function inOrder(job: () => Promise<unknown>) {
  if (ui.loadFailed) return;
  saving = saving.then(job);
  saving.catch(() => { ui.saveFailed = true; refresh(); });
}
function remember(snap: Snapshot) {
  inOrder(async () => {
    await addSnapshot(snap, saveId);
    ui.savedVersion = snap.version;
    refresh();
    tell({ saveId, version: snap.version });
  });
}
function startOver() {
  if (!window.confirm("Delete the draft, every version and what was read from the files? This cannot be undone.")) return;
  const toStart = () => location.reload();
  saving.catch(() => {}).then((): unknown => ui.loadFailed || wipe(saveId)).then(() => tell({ saveId: null })).then(toStart, toStart);
}

/* Other tabs of the page, in this browser only: after every save each one is told, and loads what was saved, so a
   second tab works on the newest draft instead of an older one whose next change would be refused and lost. */
interface Message { saveId: string | null; version?: number }
const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("interim-demo") : null;
function tell(msg: Message) {
  try { channel?.postMessage(msg); } catch { /* a tab that cannot be told reloads by hand, as before */ }
}
let catchingUp: Promise<unknown> = Promise.resolve();
let missed = false; // another tab saved while this one was Placing: that placing is stopped, then this tab catches up
channel?.addEventListener("message", (e) => {
  catchingUp = catchingUp.then(() => catchUp(e.data)).catch((err) => console.warn(err));
});
async function catchUp(msg: unknown) {
  if (ui.loadFailed || !msg || typeof msg !== "object") return;
  // Files dropped here and not built yet are the office's own: never thrown away for another tab's draft.
  if (ui.phase === "start") { if (!ui.held.size && !ui.reading) location.reload(); return; }
  if (ui.phase !== "draft") return;
  // Another tab started over or built a new draft: this one's draft is gone from the browser, so show what is there now.
  if ((msg as Message).saveId !== saveId) { location.reload(); return; }
  // Wait for this tab's own writes, then load the newest saved version unless this tab already shows it.
  await saving.catch(() => {});
  if (ui.placing) { missed = true; return; }
  if (ui.saveFailed) return;
  const saved = await loadAll();
  if (!saved || saved.saveId !== saveId) { location.reload(); return; }
  const newest = saved.snapshots.at(-1)!.version;
  if (newest === Mock.state.version) return;
  const names = Mock.state.namesOn;
  const list = Mock.todo(), openItem = view.tab === "todo" && list.length ? todoKey(list[view.idx % list.length]) : null;
  ui.savedVersion = newest;
  Mock.init(saved.school, saved.snapshots);
  if (names) Mock.setNames(true);
  // The open To do item stays the same item, wherever it now sits in the list.
  if (openItem !== null) { const at = Mock.todo().findIndex((i) => todoKey(i) === openItem); if (at >= 0) view.idx = at; }
  render();
  // Forms picked on the Add forms card are read again against the draft as it now is; a placing just stopped still says so.
  if (ui.laterHeld.size) addLaterFiles([], null, ui.laterFailed);
}
const todoKey = (i: TodoItem) => `${i.kind}:${"cid" in i ? i.cid : "tid" in i ? i.tid : ""}`;

export const KNOWN = [...SLOTS, ...PAST_SLOTS, FIT];
const readBytes = (f: NamedFile) => f.arrayBuffer().then((b) => new Uint8Array(b), () => new Uint8Array());
// A dropped file is held under the slot its name picks, so "Courses (1).xlsx" replaces courses.xlsx and is listed as it.
const namedFor = (f: NamedFile): NamedFile => { const name = slotName(f.name); return { name, arrayBuffer: () => f.arrayBuffer() }; };
// The files a drop or the chooser holds, with folders opened and zips unpacked. Taken at once: a drop's items, and the
// chooser's list once it is cleared, are gone after the event.
const dropped = (e: DragEvent) => expand([...(e.dataTransfer?.items ?? [])].filter((i) => i.kind === "file").map((i) => ({ entry: i.webkitGetAsEntry?.() ?? null, file: i.getAsFile() })));
const chosen = (input: HTMLInputElement) => expand([...(input.files ?? [])].map((file) => ({ entry: null, file })));
type FileList_ = NamedFile[] | Promise<NamedFile[]>;
// list: files, or a promise of them. Drops and removals are handled strictly in order, so a later file always replaces
// an earlier one of the same name.
function addFiles(list: FileList_, remove: string | null = null) {
  if (ui.phase !== "start") return;
  const files = Promise.resolve(list).then((l) => [...l].map(namedFor));
  ui.reading += 1;
  ui.parsed = null;
  ui.buildFailed = false;
  render();
  queue = queue.then(async () => {
    try {
      if (remove !== null) ui.held.delete(remove);
      for (const f of await files) ui.held.set(f.name, { name: f.name, bytes: await readBytes(f) });
      // Last year's files are read together with the six, so the School carries last year.
      const named = (yes: boolean) => [...ui.held.values()].filter((f) => KNOWN.includes(f.name) === yes);
      // A file with any other name keeps its one line but never holds up Build.
      const out = await parseFiles(named(true));
      ui.slots = { ...(await parseFiles(named(false))).slots, ...out.slots };
      ui.parsed = out.school;
      ui.otherCerts = out.otherCerts;
    } catch {
      ui.parsed = null;
      ui.otherCerts = 0;
    } finally {
      ui.reading -= 1;
      render();
    }
  });
}
// The invented school, fetched from this page's own server and read like dropped files. A file that fails to arrive reads as empty.
// On the Last year tab it is last year's four, plus any of the six not added yet, so the sample builds either way
// and files the office already dropped are never replaced.
const sampleFiles = (): NamedFile[] => {
  const names = ui.startTab === "past" ? [...SLOTS.filter((name) => !ui.held.has(name)), ...PAST_SLOTS] : SLOTS;
  return names.map((name) => ({ name, arrayBuffer: () => fetch(`sample/${name}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())) }));
};
// The solver file is asked for at every Build and Add and place. The copy taken when the page loaded is used only when that
// fails, so a server stopped since then (the Terminal window closed) does not read as a problem with the files.
const solverFile = () => fetch("highs.wasm").then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("no solver file"))));
const solverAtLoad = solverFile().catch(() => null);
async function solver() {
  const bytes = await solverFile().catch(() => solverAtLoad);
  if (!bytes) throw new Error("no solver file");
  const module = await WebAssembly.compile(bytes);
  return loadHighs({ instantiateWasm: (imports: WebAssembly.Imports, done: (i: WebAssembly.Instance) => void) => { WebAssembly.instantiate(module, imports).then(done); return {}; } });
}
export const canBuild = () => ui.phase === "start" && ui.reading === 0 && !!ui.parsed;

async function build() {
  if (!canBuild()) return;
  const parsed = ui.parsed!;
  // T numbers are random, so T-number order says nothing about names or the order of the staff file. The solver sorts its own input.
  const school: School = { ...parsed, teachers: [...parsed.teachers].sort(byId) };
  ui.buildFailed = false;
  ui.phase = "building";
  render();
  try {
    const { status, pairs } = solveDraft(await solver(), school);
    if (status !== "Optimal" || recheck(school, pairs).length) { failBuild(); return; }
    const id = crypto.randomUUID();
    saveId = id;
    inOrder(() => saveUpload(school, id));
    Mock.init(school);
    Mock.build(toDraft(school, pairs));
    ui.held.clear();
    ui.phase = "draft";
  } catch {
    failBuild();
    return;
  }
  render();
  // The draft opens at its top, whatever Start was scrolled to: a long To do list would otherwise keep that offset.
  window.scrollTo(0, 0);
}
// Back to Start with the files still held, so the office can swap one and press Build again without dropping all of them.
function failBuild() {
  ui.phase = "start";
  ui.buildFailed = true;
  render();
  window.scrollTo(0, 0); // after render, which puts focus back on Build further down
}

/* Add forms: round2.xlsx or singapore.xlsx brought into the built draft. The card's files are its own, never Start's,
   and stay in memory until Add and place. Everyone on a course stays; only open seats and unplaced teachers are solved. */
let laterQueue: Promise<unknown> = Promise.resolve();
let laterGen = 0; // a read still running when the card is opened again is dropped
function laterReset() {
  laterGen += 1;
  ui.laterHeld.clear();
  ui.laterSlots = {};
  ui.laterRead = null;
  ui.laterFailed = false;
}
// failed: a placing that just stopped still says so; drawn straight away, its line is never taken out and put back.
function addLaterFiles(list: FileList_, remove: string | null = null, failed = false) {
  if (ui.phase !== "draft") return;
  const files = Promise.resolve(list).then((l) => [...l].map(namedFor)), gen = laterGen;
  ui.laterReading += 1;
  ui.laterRead = null;
  ui.laterFailed = failed;
  render();
  laterQueue = laterQueue.then(async () => {
    try {
      if (gen !== laterGen) return;
      if (remove !== null) ui.laterHeld.delete(remove);
      for (const f of await files) ui.laterHeld.set(f.name, { name: f.name, bytes: await readBytes(f) });
      const out = ui.laterHeld.size ? await readForms(Mock.school(), [...ui.laterHeld.values()]) : { school: null, slots: {}, rounds: [], senders: [] };
      ui.laterSlots = out.slots;
      ui.laterRead = out.school ? (out as LaterRead) : null;
    } catch {
      ui.laterRead = null;
    } finally {
      ui.laterReading -= 1;
      render();
    }
  });
}
export const canAdd = () => ui.phase === "draft" && ui.laterReading === 0 && !!ui.laterRead && !ui.placing;
async function addLater() {
  if (!canAdd()) return;
  const read = ui.laterRead!;
  // An earlier failure's line goes while placing, so a second failure puts it back and is heard.
  ui.placing = true;
  ui.laterFailed = false;
  render();
  try {
    const highs = await solver();
    if (ui.phase !== "draft") return;
    // Another tab saved meanwhile: these placements would be worked out on an older draft and refused, so none are made.
    if (missed) { ui.laterFailed = true; return; }
    // Read after the await: from here to addForms nothing yields, so a move made while Placing is in keep and stands.
    const keep = Mock.teachers().filter((t) => Mock.placedOn(t.id)).map((t): Pair => [t.id, Mock.placedOn(t.id)!]);
    const { status, pairs } = solveDraft(highs, read.school, keep, Mock.handOff());
    if (status !== "Optimal" || newProblems(read.school, keep, [...keep, ...pairs]).length) { ui.laterFailed = true; return; }
    // The upload is written first; the snapshot addForms makes is queued after it, so a failed upload write stops it too.
    const next = Mock.state.version + 1; // the version Mock.addForms writes below
    inOrder(() => replaceUpload(read.school, saveId, next));
    ui.placing = false;
    laterReset();
    Mock.addForms(read.school, pairs, read.rounds, read.senders);
    if (top_() && top_()!.k === "forms") pop();
  } catch {
    ui.laterFailed = true;
  } finally {
    ui.placing = false;
    render();
    if (missed) { missed = false; catchingUp = catchingUp.then(() => catchUp({ saveId })).catch((err) => console.warn(err)); }
  }
}

// Draws the page again, as the office left it: the control that had focus has it again (a search box keeps its caret),
// nothing scrolls, and focus anywhere else in what was drawn again is let go, as when those parts were drawn afresh.
export function render() {
  const active = document.activeElement as HTMLElement | null;
  const k = active && active.dataset ? active.dataset.k : null;
  const sel = active?.matches?.("input[data-search]") ? [(active as HTMLInputElement).selectionStart, (active as HTMLInputElement).selectionEnd] : null;
  const head = document.getElementById("top")!, main = document.getElementById("main")!, done = document.getElementById("done")!;
  const onDraft = ui.phase === "draft";
  const drawn = onDraft ? [head, main, done] : [main];
  const box = active ? drawn.find((part) => part.contains(active)) : undefined;
  if (onDraft) ui.downloadFailed = false; // the top bar is drawn afresh
  renders += 1;
  refresh();
  const el = k ? document.querySelector<HTMLElement>(`[data-k="${CSS.escape(k)}"]`) : null;
  if (el) {
    // Never scrolls, and a search box keeps its caret, so a render the office did not cause (another tab's save) moves nothing.
    el.focus({ preventScroll: true });
    if (sel && el instanceof HTMLInputElement) el.setSelectionRange(sel[0], sel[1]);
  } else if (box) {
    // Focus was in a part drawn again and has no control to go back to: it is let go, and Tab starts again from the top
    // of that part, as when the part was drawn afresh.
    box.tabIndex = -1;
    box.focus({ preventScroll: true });
    box.blur();
    box.removeAttribute("tabindex");
  }
  // Last year's rows make Start longer, so Build can end up below a short window just as it unlocks. Only then: a later
  // render, such as a Start tab, leaves the page where the office put it.
  const ready = canBuild();
  if (ready && !wasReady && PAST_SLOTS.some((name) => ui.slots[name])) document.querySelector('[data-k="build"]')!.scrollIntoView({ block: "nearest" });
  wasReady = ready;
}

function push(f: Frame) {
  f.y = window.scrollY; view.stack.push(f); render();
  window.scrollTo(0, 0);
  const h = document.querySelector<HTMLElement>("#main h2"); if (h) h.focus({ preventScroll: true });
}
function pop() {
  const f = view.stack.pop(); render();
  if (f) window.scrollTo(0, f.y!);
}
function setNames(on: boolean) {
  // What was typed may be a name; it must not outlive the switch.
  if (!on) view.q = { courses: "", teachers: "" };
  Mock.setNames(on);
}

// Builds the workbook from the draft as it is now, on the current switch, and hands it to the browser as a download.
// If that fails, the button says so until the page next changes or a download works.
async function download() {
  try {
    const blob = new Blob([await writeBook(sheetsFor(Mock))], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fileName(Mock);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    ui.downloadFailed = false; // a try that works after one that failed
  } catch (err) {
    console.warn(err);
    ui.downloadFailed = true;
  }
  refresh();
}

// Before any click, the header that matches the list's own order is shown as the sort. Teachers with names on are in
// placement order, which no column matches.
export const sortOf = (which: List): Sort | null => view.sort[which] ?? (which === "courses" ? { key: "status", dir: 1 } : Mock.state.namesOn ? null : { key: "name", dir: 1 });

/* What each control does. */
export const act = {
  sort(which: List, key: string) {
    const s = sortOf(which);
    view.sort[which] = { key, dir: s && s.key === key ? -s.dir : 1 };
    render();
  },
  startTab(tab: "now" | "past") { ui.startTab = tab; render(); },
  download() { download(); },
  tab(tab: Tab) { view.tab = tab; view.stack = []; render(); window.scrollTo(0, 0); },
  names() { setNames(!Mock.state.namesOn); },
  teacher(id: string) { push({ k: "teacher", id }); },
  course(id: string) { push({ k: "course", id }); },
  build() { build(); },
  sample() { addFiles(sampleFiles()); },
  remove(file: string) { if (ui.phase === "draft") addLaterFiles([], file); else addFiles([], file); },
  open(to: FrameKind, id?: string) {
    if (to === "forms") { if (top_()?.k === "forms") return; laterReset(); }
    push({ k: to, id });
  },
  addLater() { addLater(); },
  back() { pop(); },
  next() { view.idx += 1; render(); },
  pick(i: number) { view.idx = i; render(); },
  moveTo(id: string, c: string) { Mock.move(id, c || null); if (top_() && top_()!.k === "move") pop(); },
  leave(id: string) { Mock.leave([id]); },
  leaveShort(cid: string) { Mock.leaveShort(cid); },
  leaveGroup() { Mock.leave((Mock.todo().find((i) => i.kind === "noForm") as { tids: string[] } | undefined)?.tids ?? []); },
  restore(v: number) { Mock.restore(v); },
  undo() { Mock.undo(); },
  startOver() { startOver(); },
  search(which: List, value: string) { view.q[which] = value; refresh(); },
  files(input: HTMLInputElement) { addFiles(chosen(input)); input.value = ""; },
  // The Import screen: opened from Start, and left for Start with the files it made, or with none.
  importer() { if (ui.phase !== "start") return; ui.phase = "import"; render(); window.scrollTo(0, 0); },
  importFiles(input: HTMLInputElement) { importFiles(chosen(input)); input.value = ""; },
  leaveImport() { if (ui.phase !== "import") return; ui.phase = "start"; render(); window.scrollTo(0, 0); },
  async useImport() {
    if (ui.phase !== "import") return;
    const held = await importAct.files();
    if (!held || ui.phase !== "import") return;
    ui.phase = "start";
    ui.startTab = "now";
    ui.held.clear();
    addFiles(held.map((f): NamedFile => ({ name: f.name, arrayBuffer: async () => f.bytes.slice().buffer as ArrayBuffer })));
    window.scrollTo(0, 0);
  },
  laterFiles(input: HTMLInputElement) { addLaterFiles(chosen(input)); input.value = ""; },
};

// A file, folder or zip dropped anywhere on the page counts, and never makes the browser navigate to it.
// While the Add forms card is open, a drop goes to the card; otherwise to Start.
// While files are dragged over the page, the body is marked so the place they will land shows it. Enter and leave fire for
// every element crossed, so they are counted; the count is back to 0 when the files leave the window or are dropped.
function listen() {
  let over = 0;
  const mark = () => document.body.classList.toggle("dragging", over > 0);
  const files = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].includes("Files");
  window.addEventListener("dragenter", (e) => { if (files(e)) { over++; mark(); } });
  window.addEventListener("dragleave", (e) => { if (files(e)) { over = Math.max(0, over - 1); mark(); } });
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    over = 0; mark();
    const list = dropped(e);
    if (ui.phase === "draft" && top_()?.k === "forms") addLaterFiles(list);
    else if (ui.phase === "import") importFiles(list);
    else addFiles(list);
  });
}

// Asks the browser not to clear the saved draft when the disk runs low. Asked once a draft exists; a no changes nothing.
const keepStorage = () => { try { navigator.storage?.persist?.().catch(() => {}); } catch { /* not offered here */ } };

export async function boot() {
  listen();
  redrawWith(render);
  Mock.on(render);
  Mock.onSnapshot(remember);
  Mock.onSnapshot(keepStorage);
  const saved = await loadAll().catch((err) => {
    console.error(err);
    ui.loadFailed = true;
    return null;
  });
  if (saved) {
    ui.savedVersion = saved.snapshots.at(-1)!.version;
    saveId = saved.saveId;
    ui.phase = "draft";
    Mock.init(saved.school, saved.snapshots);
    keepStorage();
  } else {
    ui.phase = "start";
    addFiles([]);
  }
}

