// The Import screen's work: the office's workbooks (with their kinds and columns) and the office's answers in; the
// course list, everything still to be answered, notes, and, once nothing is open, the rows of the files Start reads out.
// Nothing uncertain is written in without an answer: a near spelling is offered as a guess that waits for a tick.
// Pure: runs in the browser and in Node, and imports no Node modules.
import { HEADERS } from "../import.ts";
import { courseIndex, loose, marker, nameKeys, role, stripMarker } from "./match.ts";
import { FORM_FILE, KIND_NAME, NEEDED_KINDS, fieldsFor, missingColumns } from "./guess.ts";
import type { Book, Kind } from "./guess.ts";
import type { Cell } from "../types";

export type Group = "choice" | "returning" | "answer" | "email";
export interface Option { value: string; label: string }
// Something the page cannot settle alone. Its answer is decisions[id]; until there is one it is open, even with a guess.
export interface Item { id: string; group: Group; text: string; where: string; count: number; options: Option[]; guess: string | null }
export type CourseType = "International" | "Singapore";
export interface CourseOut {
  code: string; name: string; type: CourseType; seats: number; offered: boolean; certificate: string;
  country: string; city: string; vendor: string;
  codeFrom: "file" | "last year" | "made"; seatsFrom: "file" | "last year" | "set" | "default"; from: "list" | "form" | "added";
}
export interface Settled {
  courses: CourseOut[];
  items: Item[];
  open: number;
  notes: string[];
  missing: string[]; // needed kinds and columns not given, as lines
  counts: { teachers: number; returning: number; forms: Record<string, number>; named: number };
  files: Record<string, Cell[][]> | null; // the rows of each file Start reads, once nothing is open or missing
}
export type Decisions = Record<string, string>;

export const SKIP = "skip";
export const NEW = "new";
export const YES = "yes";
export const NO = "no";
const COURSE = "c:";
const EMAIL = "e:";

const blank = (v: unknown) => v === null || v === undefined || String(v).trim() === "";
const text = (v: unknown): string => (blank(v) ? "" : v instanceof Date ? v.toISOString() : String(v).trim());
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const at = (book: Book, key: string, cells: Cell[]): Cell => (book.cols[key] ?? -1) >= 0 ? cells[book.cols[key]] : null;

// A form's timestamp as a number to compare: a date cell, a number, a number written as text (an Excel serial), or a
// year-first text date. "01/04/2031" could be either month, so it is not read.
export function stamp(v: unknown): number {
  if (v instanceof Date) return v.getTime();
  if (typeof v === "number") return v;
  const t = text(v);
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  return /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?$/.test(t) ? Date.parse(t.replace(" ", "T")) : NaN;
}

// One address with a dot in its domain and no comma or semicolon: "a@school,example" is a typo, not an address.
export function cleanEmail(raw: unknown): string | null {
  const e = text(raw).toLowerCase();
  return /^[^@\s,;]+@[^@\s,;.]+(\.[^@\s,;.]+)+$/.test(e) ? e : null;
}
// A typed address with its common slips mended (a comma for a dot, spaces, a dot at the end), or null.
const mended = (raw: unknown): string | null => cleanEmail(text(raw).replace(/,/g, ".").replace(/\s+/g, "").replace(/\.+$/, ""));

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

// Whether an answer in the repeat column means coming back, for the guess only: the office always confirms it.
export function guessAnswer(answer: string): string | null {
  const t = loose(answer);
  if (!t) return null;
  if (/\b(not|no|new|different|another|change|none)\b/.test(t)) return NO;
  if (/\b(repeat|return|returning|same|yes|again|continue|stay)\b/.test(t)) return YES;
  return null;
}

const prefixOf = (c: { country: string; type: CourseType }) => {
  const p = loose(c.country).replace(/ /g, "").slice(0, 4).toUpperCase();
  return p || (c.type === "Singapore" ? "SING" : "INTL");
};

export function settle(books: Book[], decisions: Decisions): Settled {
  const notes: string[] = [];
  const items = new Map<string, Item>();
  const ask = (id: string, make: () => Omit<Item, "id" | "count">) => {
    const had = items.get(id);
    if (had) { had.count += 1; return; }
    items.set(id, { id, count: 1, ...make() });
  };
  const decided = (id: string) => decisions[id];
  const one = (kind: Kind) => books.filter((b) => b.kind === kind);
  const book = (kind: Kind) => (one(kind).length === 1 ? one(kind)[0] : null);

  // What is missing: a needed kind, two files of one kind, or a needed column.
  const missing: string[] = [];
  for (const kind of NEEDED_KINDS) if (!one(kind).length) missing.push(`${KIND_NAME[kind]}: no file yet`);
  for (const kind of new Set(books.map((b) => b.kind))) if (kind !== "none" && one(kind).length > 1) missing.push(`${KIND_NAME[kind]}: ${one(kind).length} files, pick one`);
  for (const b of books) if (b.kind !== "none" && one(b.kind).length === 1) for (const label of missingColumns(b)) missing.push(`${b.file}: no column for ${label}`);
  const usable = (b: Book | null): b is Book => !!b && !missingColumns(b).length;

  const blankCounts = { teachers: 0, returning: 0, forms: {}, named: 0 };
  const list = book("courses");
  if (!usable(list)) return { courses: [], items: [], open: 0, notes, missing, counts: blankCounts, files: null };

  // Last year's placements: code -> course name, and how many sponsors each course had, for codes, seats and names.
  const last = new Map<string, string>(); // code (upper case) -> name
  const lastByName = new Map<string, { code: string; sponsors: number }>();
  const sponsors: string[] = [];
  const placed = book("placements");
  if (usable(placed)) {
    const sCols = fieldsFor("placements").filter((f) => f.key.startsWith("s")).map((f) => placed.cols[f.key]).filter((c) => c >= 0);
    for (const { cells } of placed.rows) {
      const code = text(at(placed, "code", cells));
      let name = text(at(placed, "name", cells));
      if (code && loose(name).startsWith(loose(code))) name = name.slice(code.length).replace(/^[\s—–:-]+/, "");
      // A code written only at the front of the name ("AUST-1 Great Ocean Road") is read from there.
      const front = !code ? name.match(/^([A-Za-z]{2,6}-\d+)\s+(.+)$/) : null;
      const c = front ? front[1] : code, n = front ? front[2] : name;
      const names = sCols.map((i) => text(cells[i])).filter(Boolean);
      sponsors.push(...names);
      if (c) last.set(c.toUpperCase(), n);
      if (n) lastByName.set(loose(n), { code: c, sponsors: names.length });
    }
  }

  // Courses from the course list, in its order.
  const courses: CourseOut[] = [];
  const markers = new Map<string, string>();
  const mark = (name: string, raw: unknown) => { const m = marker(raw); if (m && !markers.has(name)) markers.set(name, m); };
  const seen = new Set<string>();
  {
    for (const { n, cells } of list.rows) {
      const raw = at(list, "name", cells);
      const name = stripMarker(text(raw));
      if (!name) continue;
      if (seen.has(loose(name))) { notes.push(`${list.file}, row ${n}: "${name}" is on the course list twice; the first row is used`); continue; }
      seen.add(loose(name));
      mark(name, raw);
      const country = text(at(list, "country", cells));
      const t = loose(at(list, "type", cells));
      const type: CourseType = t.includes("singapore") || t === "sg" || (!t && loose(country) === "singapore") ? "Singapore" : "International";
      const s = at(list, "seats", cells);
      const seats = typeof s === "number" ? s : /^\d+$/.test(text(s)) ? Number(text(s)) : NaN;
      const off = loose(at(list, "offered", cells));
      courses.push({
        code: text(at(list, "code", cells)), name, type, country, city: text(at(list, "city", cells)), vendor: text(at(list, "vendor", cells)),
        seats: Number.isInteger(seats) && seats > 0 ? seats : 0, offered: !/^(no|n|false|cancelled|canceled|not offered)$/.test(off),
        certificate: text(at(list, "certificate", cells)), codeFrom: "file", seatsFrom: "file", from: "list",
      });
    }
  }
  const fileCodes = new Map(courses.filter((c) => c.code).map((c) => [c.code.toUpperCase(), c]));

  // Singapore courses: when the course list has none, every course named on the Singapore form is one.
  const sgForm = book("singapore");
  const sgChoiceCols = usable(sgForm) ? fieldsFor("singapore").filter((f) => /^c\d+$/.test(f.key)).map((f) => sgForm.cols[f.key]).filter((c) => c >= 0) : [];
  if (usable(sgForm) && !courses.some((c) => c.type === "Singapore")) {
    const added: string[] = [];
    for (const { cells } of sgForm.rows) for (const i of sgChoiceCols) {
      const v = text(cells[i]);
      if (!v || role(v)) continue;
      const name = stripMarker(v);
      if (seen.has(loose(name))) continue;
      seen.add(loose(name));
      courses.push({ code: "", name, type: "Singapore", country: "Singapore", city: "", vendor: "", seats: 0, offered: true, certificate: "", codeFrom: "made", seatsFrom: "default", from: "form" });
      added.push(name);
    }
    if (added.length) notes.push(`The course list has no Singapore courses, so ${many(added.length, "course")} on the Singapore form ${added.length === 1 ? "was" : "were"} added as Singapore courses`);
  }

  // Course choices on the forms: settled when the name matches loosely, else asked, with a near spelling as the guess.
  const byType = (type: CourseType) => courses.filter((c) => c.type === type);
  const options = (type: CourseType): Option[] => [
    ...byType(type).map((c) => ({ value: COURSE + c.name, label: c.name })),
    { value: NEW, label: `Add as a new ${type} course` },
    { value: SKIP, label: "Leave this choice out" },
  ];
  const forms = Object.keys(FORM_FILE).map((kind) => ({ kind: kind as Kind, b: book(kind as Kind) })).filter((f): f is { kind: Kind; b: Book } => usable(f.b));
  const roles = new Map<string, number>();
  const choiceKey = (type: CourseType, v: string) => `choice:${type}:${loose(v)}`;
  for (const { kind, b } of forms) {
    const type: CourseType = kind === "singapore" ? "Singapore" : "International";
    const index = courseIndex(byType(type));
    for (const { cells } of b.rows) for (const f of fieldsFor(kind).filter((x) => /^c\d+$/.test(x.key))) {
      const v = text(at(b, f.key, cells));
      if (!v) continue;
      const r = role(v);
      if (r) { roles.set(r, (roles.get(r) ?? 0) + 1); continue; }
      const found = index.find(v);
      if (found) { mark(found.name, v); continue; }
      const guess = index.near(v);
      ask(choiceKey(type, v), () => ({ group: "choice", text: stripMarker(v), where: KIND_NAME[kind], options: options(type), guess: guess ? COURSE + guess.name : null }));
    }
  }
  // New courses the office asked for, added before anything is matched to them.
  for (const it of items.values()) {
    if (it.group !== "choice" || decided(it.id) !== NEW) continue;
    const type: CourseType = it.id.startsWith("choice:Singapore") ? "Singapore" : "International";
    if (seen.has(loose(it.text))) continue;
    seen.add(loose(it.text));
    courses.push({ code: "", name: it.text, type, country: type === "Singapore" ? "Singapore" : "", city: "", vendor: "", seats: 0, offered: true, certificate: "", codeFrom: "made", seatsFrom: "default", from: "added" });
  }
  const named = new Map(courses.map((c) => [c.name, c]));
  // An answer naming a course that is no longer there (the files changed since) is no answer.
  const courseFor = (id: string): CourseOut | null | undefined => {
    const d = decided(id);
    if (d === SKIP) return null;
    if (d === NEW) return named.get(items.get(id)?.text ?? "");
    if (d && d.startsWith(COURSE)) return named.get(d.slice(COURSE.length));
    return undefined;
  };

  // Codes: the file's own, else last year's code for the same course, else the first four letters of the country and a
  // number, as the office writes them. A made code never takes one of last year's codes, so a returning sponsor's old
  // code can't point at another course.
  const used = new Set([...courses.map((c) => c.code.toUpperCase()).filter(Boolean), ...last.keys()]);
  const taken = new Set<string>();
  for (const c of courses) {
    const code = c.code.toUpperCase();
    if (c.code && !taken.has(code)) { taken.add(code); continue; }
    if (c.code) notes.push(`"${c.name}" has the same course code as another course, so it was given a new one`);
    const before = lastByName.get(loose(c.name));
    if (before && before.code && !taken.has(before.code.toUpperCase())) {
      c.code = before.code;
      c.codeFrom = "last year";
    } else {
      let n = 1;
      while (used.has(`${prefixOf(c)}-${n}`) || taken.has(`${prefixOf(c)}-${n}`)) n++;
      c.code = `${prefixOf(c)}-${n}`;
      c.codeFrom = "made";
    }
    taken.add(c.code.toUpperCase());
  }
  // Seats: the file's own, else last year's sponsors on the same course, else 2. The office can change any of them.
  for (const c of courses) {
    const set = decided(`seats:${c.name}`);
    if (set && /^\d+$/.test(set) && Number(set) > 0) { c.seats = Number(set); c.seatsFrom = "set"; continue; }
    if (c.seats > 0) continue;
    const before = lastByName.get(loose(c.name));
    // A course needs a Male and a Female sponsor, so never fewer than 2, even when last year had one.
    if (before && before.sponsors > 0) { c.seats = Math.max(2, before.sponsors); c.seatsFrom = "last year"; } else { c.seats = 2; c.seatsFrom = "default"; }
  }
  for (const c of courses) {
    const set = decided(`offered:${c.name}`);
    if (set === YES || set === NO) c.offered = set === YES;
  }

  // Emails. With a staff list, every email must be on it; without one, the known emails are every address given.
  const staffBook = book("staff");
  const staff = new Map<string, { name: string; certificates: string }>();
  if (usable(staffBook)) {
    let bad = 0;
    for (const { cells } of staffBook.rows) {
      const e = cleanEmail(at(staffBook, "email", cells));
      if (!e) { if (!blank(at(staffBook, "email", cells))) bad++; continue; }
      if (staff.has(e)) continue;
      staff.set(e, { name: text(at(staffBook, "name", cells)), certificates: text(at(staffBook, "certificates", cells)) });
    }
    if (bad) notes.push(`${staffBook.file}: ${many(bad, "row")} with an email that is not one address ${bad === 1 ? "was" : "were"} left out`);
  }
  const ret = book("returning");
  const emailCells: Cell[] = [];
  for (const { b } of forms) for (const { cells } of b.rows) emailCells.push(at(b, "email", cells));
  if (usable(ret)) for (const { cells } of ret.rows) emailCells.push(at(ret, "email", cells));
  const known = staff.size ? [...staff.keys()] : [...new Set(emailCells.map(cleanEmail).filter((e): e is string => !!e))];
  const knownSet = new Set(known);
  const added = new Set<string>(); // teachers the office added from a form, with a staff list
  const emailFor = (raw: Cell, where: string): string | null | undefined => {
    const e = cleanEmail(raw);
    if (e && knownSet.has(e)) return e;
    const id = `email:${text(raw).toLowerCase()}`;
    ask(id, () => {
      const typed = text(raw).toLowerCase();
      const fix = mended(raw);
      const near = known.filter((k) => k !== fix).map((k) => ({ k, d: distance(typed, k) })).sort((a, b) => a.d - b.d || a.k.localeCompare(b.k)).slice(0, 5).filter((x) => x.d <= 3);
      const guess = fix && fix !== e ? fix : near.length && (near.length === 1 || near[1].d > near[0].d) && near[0].d <= 2 ? near[0].k : null;
      return {
        group: "email", text: text(raw) || "(no email)", where,
        options: [...(fix && fix !== e ? [fix] : []), ...near.map((x) => x.k)].map((k) => ({ value: EMAIL + k, label: k }))
          .concat(e ? [{ value: NEW, label: "Add as a new teacher" }] : [], [{ value: SKIP, label: "Leave this form out" }]),
        guess: guess ? EMAIL + guess : null,
      };
    });
    const d = decided(id);
    if (d === SKIP) return null;
    if (d === NEW && e) { added.add(e); return e; }
    const picked = d && d.startsWith(EMAIL) ? cleanEmail(d.slice(EMAIL.length)) : null;
    if (picked) { if (!knownSet.has(picked)) added.add(picked); return picked; }
    return undefined;
  };

  // Returning sponsors: who is coming back (the repeat column, when there is one) and to which course this year.
  const returning: [string, string, string][] = [];
  if (usable(ret)) {
    const index = courseIndex(courses);
    const once = new Set<string>();
    for (const { cells } of ret.rows) {
      // A row whose answer is not settled yet is still read for its course, so every question shows from the start.
      let pending = false;
      if ((ret.cols.answer ?? -1) >= 0) {
        const answer = text(at(ret, "answer", cells));
        const id = `answer:${loose(answer)}`;
        // Asked even once answered, so the answer stays on the screen to be changed.
        ask(id, () => ({ group: "answer", text: answer || "(no answer)", where: KIND_NAME.returning, options: [{ value: YES, label: "Coming back" }, { value: NO, label: "Not coming back" }], guess: guessAnswer(answer) }));
        const d = decided(id);
        if (d === NO) continue;
        if (d !== YES) pending = true;
      }
      const e = emailFor(at(ret, "email", cells), KIND_NAME.returning);
      const code = text(at(ret, "course", cells));
      if (!code) continue;
      const lastName = last.get(code.toUpperCase());
      const found = fileCodes.get(code.toUpperCase()) ?? (lastName ? index.find(lastName) : null) ?? index.find(code);
      let course: CourseOut | null | undefined = found;
      if (!found) {
        const id = `returning:${code.toUpperCase()}`;
        const guess = index.near(lastName ?? code, { words: false });
        ask(id, () => ({
          group: "returning", text: lastName ? `${code} (last year: ${lastName})` : code, where: KIND_NAME.returning,
          options: [...courses.map((c) => ({ value: COURSE + c.name, label: c.name })), { value: SKIP, label: "Not coming back" }],
          guess: guess ? COURSE + guess.name : null,
        }));
        course = courseFor(id);
      }
      if (pending || !e || !course) continue;
      if (once.has(e)) { notes.push(`${ret.file}: ${e} is on the returning list twice; the first row is used`); continue; }
      once.add(e);
      returning.push([e, course.code, text(at(ret, "gender", cells))]);
    }
  }

  // Forms: one row per teacher, the newest when a teacher sent the form again; choices written as the course names.
  const formRows: Record<string, Cell[][]> = {};
  const counts: Record<string, number> = {};
  for (const { kind, b } of forms) {
    const type: CourseType = kind === "singapore" ? "Singapore" : "International";
    const fields = fieldsFor(kind);
    const choiceFields = fields.filter((f) => /^c\d+$/.test(f.key));
    const answerFields = fields.filter((f) => /^a\d+$/.test(f.key));
    const index = courseIndex(byType(type));
    const best = new Map<string, { n: number; t: number; row: Cell[] }>();
    let repeats = 0;
    for (const { n, cells } of b.rows) {
      const e = emailFor(at(b, "email", cells), KIND_NAME[kind]);
      const choices: string[] = [];
      for (const f of choiceFields) {
        const v = text(at(b, f.key, cells));
        if (!v || role(v)) continue;
        const c = index.find(v) ?? courseFor(choiceKey(type, v));
        if (c) choices.push(c.name);
      }
      if (!e) continue;
      while (choices.length < choiceFields.length) choices.push("");
      const time = at(b, "time", cells);
      const entry = { n, t: stamp(time), row: [time ?? "", e, ...choices, ...answerFields.map((f) => text(at(b, f.key, cells))), text(at(b, "gender", cells))] };
      const had = best.get(e);
      if (!had) { best.set(e, entry); continue; }
      repeats++;
      const newer = Number.isNaN(entry.t) || Number.isNaN(had.t) ? true : entry.t >= had.t;
      if (newer) best.set(e, entry);
    }
    if (repeats) notes.push(`${KIND_NAME[kind]}: ${many(repeats, "teacher")} sent it more than once; the newest form is used`);
    formRows[FORM_FILE[kind]] = [...best.values()].sort((a, c) => a.n - c.n).map((x) => x.row);
    counts[FORM_FILE[kind]] = best.size;
  }
  for (const [r, n] of roles) notes.push(`The ${r} role was picked ${many(n, "time")}; it is not a course, so it was left out of the choices`);
  for (const [name, m] of markers) notes.push(`"${name}" is marked (${m}) on the files; the draft does not read this, so check who is placed on it`);

  // Staff: the staff list with any teachers added from a form, or else everyone on a form or the returning list.
  const people = new Map<string, { name: string; certificates: string }>(staff);
  for (const e of added) people.set(e, { name: "", certificates: "" });
  if (!staff.size) {
    for (const rows of Object.values(formRows)) for (const r of rows) people.set(r[1] as string, { name: "", certificates: "" });
    for (const [e] of returning) people.set(e, { name: "", certificates: "" });
  }
  // A name from last year's placements when exactly one sponsor fits the email (first initial and surname) and that
  // sponsor fits no other email; else the part of the email before the "@".
  const fits = new Map<string, string[]>();
  for (const full of new Set(sponsors)) {
    const hit = [...people.keys()].filter((e) => nameKeys(full).some((k) => new RegExp(`^${k}\\d*@`).test(e)));
    if (hit.length === 1) fits.set(hit[0], [...(fits.get(hit[0]) ?? []), full]);
  }
  let byEmail = 0;
  for (const [e, p] of people) {
    if (p.name) continue;
    const fit = fits.get(e);
    if (fit && fit.length === 1) { p.name = fit[0]; continue; }
    p.name = e.split("@")[0];
    byEmail++;
  }
  if (byEmail) notes.push(`${many(byEmail, "teacher")} ${byEmail === 1 ? "is" : "are"} named by email, since no name was found${staff.size ? " on the staff list" : "; add a staff list to use names"}`);

  const list_ = [...items.values()];
  const open = list_.filter((it) => {
    const d = decided(it.id);
    return !d || !it.options.some((o) => o.value === d);
  }).length;
  const ready = !open && !missing.length;
  const files: Record<string, Cell[][]> | null = ready ? {
    "courses.xlsx": [HEADERS["courses.xlsx"], ...courses.map((c) => [c.code, c.name, c.type, c.seats, c.offered ? "Yes" : "No", c.certificate, c.country, c.city, c.vendor])],
    "staff.xlsx": [HEADERS["staff.xlsx"], ...[...people].sort((a, b) => a[0].localeCompare(b[0])).map(([e, p]) => [e, p.name, p.certificates])],
    "returning.xlsx": [HEADERS["returning.xlsx"], ...returning],
    ...Object.fromEntries(Object.entries(formRows).map(([file, rows]) => [file, [HEADERS[file], ...rows]])),
  } : null;
  return {
    courses, items: list_, open, notes, missing,
    counts: { teachers: people.size, returning: returning.length, forms: counts, named: people.size - byEmail },
    files,
  };
}
