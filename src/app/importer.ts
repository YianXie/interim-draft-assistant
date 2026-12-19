// The Import screen's state and actions, beside the page's own in controller.ts. The office's workbooks are held in
// memory only, as on Start; only the column choices (header text and the field picked) are remembered in this browser.
import { readBook, writeBook } from "../xlsx.ts";
import { parseFiles } from "../import.ts";
import { toBook, guessColumns, memoryKey, missingColumns, NEEDED_KINDS, KINDS } from "../importer/guess.ts";
import { settle } from "../importer/settle.ts";
import { zipSync } from "fflate";
import type { Book, Kind, Memory } from "../importer/guess.ts";
import type { Decisions, Settled } from "../importer/settle.ts";
import type { HeldFile, NamedFile } from "../types";

export const STEPS = ["Files", "Columns", "Matches", "Courses", "Finish"] as const;
export type Step = 0 | 1 | 2 | 3 | 4;

export const imp = {
  books: [] as Book[],
  unread: [] as { id: string; file: string }[], // files that are not a readable .xlsx
  decisions: {} as Decisions,
  step: 0 as Step,
  reading: 0,
  // Start's reading of the files made here: null while it runs or before there are files; else its problem lines.
  check: null as string[] | null,
  downloadFailed: false,
};

let redraw = () => {};
export const redrawWith = (fn: () => void) => { redraw = fn; };

const MEMORY = "interim-import-columns";
const memory = (): Memory => { try { return JSON.parse(localStorage.getItem(MEMORY) ?? "{}") ?? {}; } catch { return {}; } };
const remember = (kind: Kind, header: unknown, key: string) => {
  try {
    const m = memory();
    for (const k of Object.keys(m)) if (k.startsWith(`${kind}|`) && m[k] === key) delete m[k];
    if (key) m[memoryKey(kind, header as string)] = key;
    localStorage.setItem(MEMORY, JSON.stringify(m));
  } catch { /* a browser that keeps nothing still works, it only guesses again next time */ }
};

let made: { key: string; out: Settled } | null = null;
let version = 0; // bumped on every change, so settle runs once per change and a slow check never lands on newer files
export function settled(): Settled {
  const key = String(version);
  if (!made || made.key !== key) made = { key, out: settle(imp.books, imp.decisions) };
  return made.out;
}

// What is wrong on each step, as a count: the red number on the step bar.
export function problems(): Record<Step, number> {
  const s = settled();
  const kinds: Kind[] = imp.books.map((b) => b.kind).filter((k) => k !== "none");
  const twice = new Set(kinds.filter((k, i) => kinds.indexOf(k) !== i));
  const files = imp.unread.length + NEEDED_KINDS.filter((k: Kind) => !kinds.includes(k)).length + imp.books.filter((b) => twice.has(b.kind)).length;
  const columns = imp.books.filter((b) => b.kind !== "none" && !twice.has(b.kind)).reduce((n, b) => n + missingColumns(b).length, 0);
  return { 0: files, 1: columns, 2: s.open, 3: 0, 4: s.files && imp.check && !imp.check.length ? 0 : 1 };
}

let ids = 0;
const changed = () => {
  version += 1;
  imp.check = null;
  imp.downloadFailed = false;
  redraw();
  checkLater();
};

// Start's own reading of the files, so Finish only says ready when Start would take them.
let checking = 0;
async function heldFiles(files: Record<string, unknown[][]>): Promise<HeldFile[]> {
  return Promise.all(Object.entries(files).map(async ([name, rows]) => ({ name, bytes: await writeBook([{ name: "Sheet1", rows: rows as never }]) })));
}
function checkLater() {
  const s = settled(), mine = ++checking;
  if (!s.files) return;
  heldFiles(s.files).then((held) => parseFiles(held)).then(({ slots }) => {
    if (mine !== checking) return;
    imp.check = Object.values(slots).filter((v) => v !== "ready" && v !== "optional");
    redraw();
  }, () => { if (mine === checking) { imp.check = ["The files could not be written"]; redraw(); } });
}

// Dropped or chosen files: each .xlsx becomes a book, its kind and columns guessed; anything else is listed as unread.
export async function addFiles(list: NamedFile[] | Promise<NamedFile[]>) {
  imp.reading += 1;
  redraw();
  try {
    for (const f of await list) {
      const id = `f${++ids}`;
      try {
        const bytes = new Uint8Array(await f.arrayBuffer());
        imp.books.push(toBook(id, f.name, await readBook(bytes), memory()));
      } catch {
        imp.unread.push({ id, file: f.name });
      }
    }
  } finally {
    imp.reading -= 1;
    changed();
  }
}

export const importAct = {
  kind(id: string, kind: Kind) {
    const b = imp.books.find((x) => x.id === id);
    if (!b || !KINDS.includes(kind)) return;
    b.kind = kind;
    b.cols = guessColumns(kind, b.head, memory());
    changed();
  },
  column(id: string, key: string, col: number) {
    const b = imp.books.find((x) => x.id === id);
    if (!b) return;
    // A column holds one thing: picking it here takes it from any other field of the same file.
    for (const k of Object.keys(b.cols)) if (b.cols[k] === col && k !== key) { b.cols[k] = -1; remember(b.kind, b.head[col], ""); }
    b.cols[key] = col;
    if (col >= 0) remember(b.kind, b.head[col], key);
    changed();
  },
  remove(id: string) {
    imp.books = imp.books.filter((b) => b.id !== id);
    imp.unread = imp.unread.filter((u) => u.id !== id);
    changed();
  },
  decide(id: string, value: string) {
    if (value) imp.decisions[id] = value; else delete imp.decisions[id];
    changed();
  },
  step(step: Step) {
    imp.step = step;
    redraw();
    window.scrollTo(0, 0);
  },
  reset() {
    imp.books = [];
    imp.unread = [];
    imp.decisions = {};
    imp.step = 0;
    changed();
  },
  // The files Start reads, as held files, or null while anything is open.
  async files(): Promise<HeldFile[] | null> {
    const s = settled();
    return s.files ? heldFiles(s.files) : null;
  },
  async download() {
    try {
      const held = await importAct.files();
      if (!held) return;
      const zip = zipSync(Object.fromEntries(held.map((f) => [f.name, f.bytes])));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([zip as BlobPart], { type: "application/zip" }));
      a.download = "interim-files.zip";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      imp.downloadFailed = false;
    } catch (err) {
      console.warn(err);
      imp.downloadFailed = true;
    }
    redraw();
  },
};
