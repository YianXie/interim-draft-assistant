// The mock's logic, ported to an ES module. Call Mock.init(school, snapshots) to load a School, then Mock.build(draft) once.
// Mock.on(fn) re-renders after any change; Mock.onSnapshot(fn) hears each new Snapshot. No Node modules, no solver imports.
import type { Asked, Course, FitRow, Flag, LastYear, Option, Pair, Pref, Round, School, Snapshot, Teacher, TodoItem } from "./types";

export interface MockState {
  listeners: (() => void)[];
  snapListeners: ((snap: Snapshot) => void)[];
  placements: Record<string, string | null>;
  moved: Map<string, string | null>;
  left: Set<string>;
  short: Set<string>;
  namesOn: boolean;
  version: number;
  savedAt: string;
  history: Snapshot[];
}

export interface Summary {
  teachers: number; responded: number; placed: number; notPlaced: number; ranked: number; top3: number;
  returning: number; coursesRunning: number; coursesStaffed: number; coursesShort: number; version: number; savedAt: string;
}

export interface MockApi {
  state: MockState;
  school(): School;
  on(fn: () => void): number;
  onSnapshot(fn: (snap: Snapshot) => void): number;
  init(school: School, snapshots?: Snapshot[]): void;
  build(draft: Record<string, string | null>): void;
  teacher(id: string): Teacher;
  course(id: string): Course;
  teachers(): Teacher[];
  courses(): Course[];
  allCourses(): Course[];
  label(id: string): string;
  contact(id: string): string;
  placedOn(tid: string): string | null;
  sponsors(cid: string): string[];
  seatsLeft(cid: string): number;
  choice(tid: string, cid: string): Pref | null;
  choiceText(tid: string, cid: string): string;
  past(): { unmatched: string[] } | null;
  lastYear(tid: string): LastYear | null;
  lastYearLine(tid: string): string;
  thisYear(tid: string): string;
  fit(): boolean;
  fitLine(tid: string): string;
  fitSearch(tid: string): string;
  fitTags(tid: string): string[];
  status(cid: string): string;
  reason(tid: string): string;
  teacherFlags(tid: string): Flag[];
  courseFlags(cid: string): Flag[];
  noCert(tid: string): string;
  genderKnown(tid: string): boolean;
  genderGaps(cid: string): string[];
  todo(): TodoItem[];
  done(): TodoItem[];
  summary(): Summary;
  optionsFor(tid: string): Option[];
  whoAsked(cid: string): Asked[];
  othersQualify(cid: string): boolean;
  move(tid: string, cid: string | null): void;
  leave(tids: string[]): void;
  leaveShort(cid: string): void;
  addForms(school: School, pairs: Pair[], rounds: string[], senders: string[]): void;
  undo(): void;
  canUndo(): boolean;
  restore(version: number): void;
  setNames(on: boolean): void;
  describe(snap: Snapshot): string;
  handOff(): string[];
  history(): Snapshot[];
}

// The fields of each kind of Snapshot event, as append writes them and describe reads them back.
interface Events {
  build: object;
  move: { t: string; to: string | null };
  leave: { t: string[] };
  short: { c: string };
  forms: { rounds: string[]; placed: number };
  undo: object;
  restore: { v: number };
}
type Event = { [K in keyof Events]: { type: K } & Events[K] }[keyof Events];

const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
let D: School = { teachers: [], courses: [] };
let T = new Map<string, Teacher>();
let C = new Map<string, Course>();
// Filled in by init; until then only the listener lists are used.
const S = { listeners: [], snapListeners: [] } as unknown as MockState;

const on = (fn: () => void) => S.listeners.push(fn);
const onSnapshot = (fn: (snap: Snapshot) => void) => S.snapListeners.push(fn);
const emit = () => S.listeners.forEach((f) => f());
// short is newer than the first saved versions, so a version without it has no course left short.
const load = (snap: Snapshot) => Object.assign(S, { placements: { ...snap.placements }, moved: new Map(snap.moved), left: new Set(snap.left), short: new Set(snap.short || []) });

// Load a School. With saved Snapshots the newest is restored; without, the state stays empty until build(). Listeners stay registered.
function init(school: School, snapshots?: Snapshot[]) {
  D = school;
  T = new Map(D.teachers.map((t) => [t.id, t]));
  C = new Map(D.courses.map((c) => [c.id, c]));
  Object.assign(S, { placements: {}, moved: new Map(), left: new Set(), short: new Set(), namesOn: false, version: 0, savedAt: "", history: [] });
  if (snapshots && snapshots.length) {
    S.history = [...snapshots].sort((a, b) => b.version - a.version);
    load(S.history[0]);
    S.version = S.history[0].version;
    S.savedAt = fmtTime(S.history[0].when);
  }
  emit();
}

// Every change is one new Snapshot: who is placed where, who was moved by hand, who was left unplaced, which courses were
// left short. T numbers and course codes only.
function append(event: Event, prev: number | null) {
  const version = S.history.length ? S.history[0].version + 1 : 1;
  const when = new Date().toISOString();
  const snap: Snapshot = { version, prev, when, event, placements: { ...S.placements }, moved: [...S.moved], left: [...S.left], short: [...S.short] };
  S.history.unshift(snap);
  S.version = version;
  S.savedAt = fmtTime(when);
  S.snapListeners.forEach((f) => f(snap));
  emit();
}
const shown = () => (S.history.length ? S.history[0].version : null);

// The solver's draft becomes the first Snapshot.
function build(draft: Record<string, string | null>) {
  S.placements = Object.fromEntries(D.teachers.map((t) => [t.id, (draft && draft[t.id]) || null]));
  S.moved = new Map();
  S.left = new Set();
  S.short = new Set();
  S.history = [];
  append({ type: "build" }, null);
}

const ord = (n: number) => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0] || "th");
const BONUS: Record<Round, number> = { "Round 1": 20, "Round 2": 10, Singapore: 0 };
const score = (p: Pref) => 8 - p.rank + BONUS[p.round];

const teacher = (id: string) => T.get(id)!;
const course = (id: string) => C.get(id)!;
const teachers = () => D.teachers;
const courses = () => D.courses.filter((c) => c.running);
const allCourses = () => D.courses;
const label = (id: string) => (S.namesOn ? T.get(id)!.name : T.get(id)!.id);
const contact = (id: string) => (S.namesOn ? T.get(id)!.email : "");
const placedOn = (tid: string) => S.placements[tid] || null;
const sponsors = (cid: string) => D.teachers.filter((t) => S.placements[t.id] === cid).map((t) => t.id);
const seatsLeft = (cid: string) => C.get(cid)!.seats - sponsors(cid).length;
// Their best-scoring listing of this course, where it was ranked more than once.
const choice = (tid: string, cid: string): Pref | null => T.get(tid)!.prefs.filter((p) => p.course === cid).sort((a, b) => score(b) - score(a))[0] || null;
const choiceText = (tid: string, cid: string) => { const c = choice(tid, cid); return c ? `${ord(c.rank)} choice, ${c.round}` : "Not on their list"; };

// Last year, when the past files were added. Its own line on the teacher, never part of a reason.
const past = () => D.past || null;
const lastYear = (tid: string) => T.get(tid)!.lastYear || null;
const LAST_YEAR: Record<string, string> = { none: "none of their choices", notFound: "not on the allocation", noForm: "no form" };
function lastYearLine(tid: string) {
  const was = past() && lastYear(tid);
  return was ? `Last year: ${LAST_YEAR[was.result] || `${ord(was.rank!)} choice`}` : "";
}
// How this year stands for them in the draft as it is now, for setting against last year.
function thisYear(tid: string) {
  const t = T.get(tid)!;
  const cid = S.placements[tid];
  if (!cid) return "notPlaced";
  if (t.returning && t.returningCourse === cid) return "returning";
  if (!t.submitted) return "noForm";
  const ch = choice(tid, cid);
  if (!ch) return "notRanked";
  return ch.rank <= 4 ? "top4" : "5to7";
}

// What the office checked from their form, when fit.xlsx was added. Its own line on the teacher, never part of a reason.
// The line names only the course they are on now; every row is in the download. Names off: Kinds only, never a Fact or Quote.
const fit = () => !!D.fit;
const fitRows = (tid: string) => (fit() && T.get(tid)!.fit) || [];
const factText = (r: FitRow) => (r.kind === "Limitation" ? `Limitation: ${r.fact}` : r.fact);
function fitLine(tid: string) {
  const rows = fitRows(tid);
  const cid = S.placements[tid] || null;
  const here = cid ? rows.filter((r) => r.course === cid) : [];
  const others = rows.length - here.length;
  if (!here.length) return others ? `From their form: ${others} in the download` : "";
  const shown = S.namesOn ? here.slice(0, 2).map(factText) : [...new Set(here.map((r) => r.kind))];
  const more = S.namesOn ? rows.length - Math.min(2, here.length) : others;
  return `From their form: ${shown.join(", ")}${more ? `, ${more} more in the download` : ""}`;
}
// What the Teachers list search also matches: the Fact labels, with names on only.
const fitSearch = (tid: string) => (S.namesOn ? fitRows(tid).map((r) => r.fact).join(" ") : "");
// The Tags column on the Teachers list: each Fact label once with names on, each Kind once with names off.
const fitTags = (tid: string) => [...new Set(fitRows(tid).map((r) => (S.namesOn ? factText(r) : r.kind)))];

function status(cid: string) {
  const c = C.get(cid)!;
  const n = sponsors(cid).length;
  if (!c.running) return "not running";
  if (n === 0) return "too few sponsors to run";
  if (n > c.seats) return "over";
  return n === c.seats ? "full" : "short";
}

// One true thing about a course on this person's list.
function verb(t: Teacher, cid: string) {
  const c = C.get(cid)!;
  const st = status(cid);
  if (st === "not running") return "is not running";
  if (c.needs && !t.certificates.includes(c.needs)) return `needs ${/^[aeiou]/i.test(c.needs) ? "an" : "a"} ${c.needs.toLowerCase()}`;
  if (st === "full" || st === "over") return "is full";
  return st === "short" ? "has a free seat" : "did not run";
}
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
// A listed choice by name, with its round when it is not the one already being talked about.
const which = (p: Pref, round: Round | null) => (p.round === round ? `Their ${ord(p.rank)} choice` : `Their ${p.round} ${ord(p.rank)} choice`);

// One line, facts only, at most 20 words. Never names another teacher, never says anyone had priority.
function reason(tid: string) {
  const t = T.get(tid)!;
  const cid = S.placements[tid] || null;
  const ch = cid ? choice(tid, cid) : null;
  const own = ch ? `Their ${ord(ch.rank)} choice in ${ch.round}.` : "Not on their list.";
  if (S.moved.has(tid)) return `Moved by the office. ${cid ? own : "Not placed."}`;
  if (!cid) {
    if (!t.submitted) return "No form received. Not placed yet.";
    if (!genderKnown(tid)) return `Not placed. ${GENDER_NOT}, so the office places them.`;
    const top = [...t.prefs].sort((a, b) => score(b) - score(a))[0];
    return top ? `Not placed. ${which(top, null)}, ${C.get(top.course)!.name}, ${verb(t, top.course)}.` : "Not placed.";
  }
  if (t.returning && t.returningCourse === cid) return "Returning sponsor, staying on this course.";
  if (!t.submitted) return "No form received. Suggested to fill a seat, check with them first.";
  if (!ch) return "Not on their list. Placed here by the office.";
  const better = t.prefs.filter((p) => p.course !== cid && score(p) > score(ch)).sort((a, b) => score(b) - score(a))[0];
  if (!better) return own;
  const full = `${own} ${which(better, ch.round)}, ${C.get(better.course)!.name}, ${verb(t, better.course)}.`;
  return words(full) <= 20 ? full : own;
}

// What is unusual about this teacher: [{level:'needs'|'check'|'info', text}]
function teacherFlags(tid: string) {
  const t = T.get(tid)!;
  const cid = S.placements[tid];
  const out: Flag[] = [];
  if (!cid && t.submitted) out.push({ level: "needs", text: "Not placed" });
  if (!t.submitted && !t.returning) out.push({ level: "check", text: "No form received" });
  if (cid) {
    const ch = choice(tid, cid);
    if (ch && ch.rank >= 5) out.push({ level: "check", text: `${ord(ch.rank)} choice` });
    if (!ch && t.submitted && !(t.returning && t.returningCourse === cid)) out.push({ level: "check", text: "Not on their list" });
    if (noCert(tid)) out.push({ level: "needs", text: noCert(tid) });
  }
  if (!genderKnown(tid) && (t.submitted || t.returning)) out.push({ level: "needs", text: GENDER_NOT });
  return out;
}

// The gender rule (added 2026-12-19 by the owner): a course runs with at least one Male and one Female sponsor, and only
// a teacher whose form says Male or Female is placed by the draft. Anyone else is for the office to check.
const GENDER_NOT = "Gender not Male or Female";
const genderKnown = (tid: string) => { const g = T.get(tid)!.gender; return g === "Male" || g === "Female"; };
// What a course with sponsors lacks: "male", "female", both, or nothing. A course with nobody on it needs sponsors first,
// and one with a single seat cannot hold both.
function genderGaps(cid: string) {
  const here = sponsors(cid).map((t) => T.get(t)!.gender);
  return here.length && C.get(cid)!.seats >= 2 ? (["Male", "Female"] as const).filter((g) => !here.includes(g)).map((g) => g.toLowerCase()) : [];
}

// The certificate this teacher lacks for the course they are on, in the words the options list uses. "" when nothing is missing.
function noCert(tid: string) {
  const c = S.placements[tid] ? C.get(S.placements[tid]!)! : null;
  return c && c.needs && !T.get(tid)!.certificates.includes(c.needs) ? `No ${c.needs.toLowerCase()} on file` : "";
}
// A course the office's own moves put past a rule: more sponsors than seats, or a sponsor without its certificate.
const pastRule = (cid: string) => sponsors(cid).length > C.get(cid)!.seats || sponsors(cid).some(noCert);

// What is unusual about this course: [{level, text}]
function courseFlags(cid: string) {
  const c = C.get(cid)!;
  const list = sponsors(cid);
  const out: Flag[] = [];
  // A course the office left short still says so, but no longer as something that needs them.
  const level: Flag["level"] = S.short.has(cid) ? "check" : "needs";
  if (list.length === 0) out.push({ level, text: `Needs sponsors: 0 of ${c.seats}` });
  else if (list.length < c.seats) out.push({ level, text: `Needs sponsors: ${list.length} of ${c.seats}` });
  if (list.length > c.seats) out.push({ level: "check", text: `Over by ${list.length - c.seats}` });
  if (list.some(noCert)) out.push({ level: "needs", text: "Certificate missing" });
  // Left short by the office, it runs with the sponsors it has, so a missing one is a check, not something that needs them.
  const gaps = genderGaps(cid);
  if (gaps.length) out.push({ level, text: `Needs a ${gaps.join(" and a ")} sponsor` });
  return out;
}

// What still needs the office, in the order it is shown: offered courses that are short, empty, over their seats, have a
// sponsor without the certificate or lack a Male or a Female sponsor, people with a form not placed, then one group for everyone with no form who is not placed.
// Anyone the office left unplaced is done, and so is a course it left short, unless a hand move also put it past a rule.
function todo(): TodoItem[] {
  if (!S.history.length) return [];
  const out = courses().filter((c) => ((sponsors(c.id).length < c.seats || genderGaps(c.id).length) && !S.short.has(c.id)) || pastRule(c.id)).map((c): TodoItem => ({ kind: "course", cid: c.id }));
  const open = D.teachers.filter((t) => !S.placements[t.id] && !S.left.has(t.id));
  for (const t of open) if (t.submitted) out.push({ kind: "teacher", tid: t.id });
  const noForm = open.filter((t) => !t.submitted).map((t) => t.id);
  if (noForm.length) out.push({ kind: "noForm", tids: noForm });
  return out;
}

// What was on the To do in some saved version and is not now, so the list beside the open item can show it as done.
// The No form group carries the people it held the last time it was on the list. Worked out again only after a change.
const todoKey = (i: TodoItem) => `${i.kind}:${"cid" in i ? i.cid : "tid" in i ? i.tid : ""}`;
let doneCache: { top: Snapshot | null; school: School | null; items: TodoItem[] } = { top: null, school: null, items: [] };
function done(): TodoItem[] {
  if (doneCache.top === S.history[0] && doneCache.school === D) return doneCache.items;
  const now = { placements: S.placements, moved: S.moved, left: S.left, short: S.short };
  const open = new Set(todo().map(todoKey)), was = new Map<string, TodoItem>();
  for (const snap of [...S.history].reverse()) {
    load(snap);
    for (const i of todo()) if (!open.has(todoKey(i)) && (i.kind !== "teacher" || T.has(i.tid)) && (i.kind !== "course" || C.get(i.cid)?.running)) was.set(todoKey(i), i);
  }
  Object.assign(S, now);
  doneCache = { top: S.history[0] ?? null, school: D, items: [...was.values()] };
  return doneCache.items;
}

function summary(): Summary {
  const placed = D.teachers.filter((t) => S.placements[t.id]);
  const ranked = placed.filter((t) => t.submitted && choice(t.id, S.placements[t.id]!));
  const top3 = ranked.filter((t) => choice(t.id, S.placements[t.id]!)!.rank <= 3).length;
  return {
    teachers: D.teachers.length, responded: D.teachers.filter((t) => t.submitted).length, placed: placed.length,
    notPlaced: D.teachers.length - placed.length, ranked: ranked.length, top3,
    returning: placed.filter((t) => t.returning && t.returningCourse === S.placements[t.id]).length,
    coursesRunning: courses().length, coursesStaffed: courses().filter((c) => sponsors(c.id).length >= c.seats).length,
    coursesShort: courses().filter((c) => sponsors(c.id).length < c.seats).length,
    version: S.version, savedAt: S.savedAt,
  };
}

// Every running course this teacher could go to, their own choices first.
function optionsFor(tid: string): Option[] {
  const t = T.get(tid)!;
  return courses().filter((c) => c.id !== S.placements[tid]).map((c) => {
    const ch = choice(tid, c.id);
    const left = seatsLeft(c.id);
    const warn: string[] = [];
    if (left <= 0) warn.push("This course is full");
    if (!ch && t.submitted) warn.push("They did not rank this");
    if (c.needs && !t.certificates.includes(c.needs)) warn.push(`No ${c.needs.toLowerCase()} on file`);
    if (t.returning && t.returningCourse && c.id !== t.returningCourse) warn.push("Returning sponsor");
    return { cid: c.id, name: c.name, kind: c.kind, choice: ch ? `${ord(ch.rank)} choice, ${ch.round}` : "Not on their list", rank: ch ? score(ch) : -1,
             seats: left > 0 ? `${left} seat${left === 1 ? "" : "s"} left` : "Full", warn };
  }).sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name));
}

// Whether anyone not already sponsoring this course holds the certificate it needs. True for a course that needs none.
const othersQualify = (cid: string) => {
  const c = C.get(cid)!;
  return !c.needs || D.teachers.some((t) => S.placements[t.id] !== cid && t.certificates.includes(c.needs!));
};

// Everyone who asked for this course, best choice first.
function whoAsked(cid: string): Asked[] {
  return (D.teachers.map((t) => ({ tid: t.id, p: choice(t.id, cid) })).filter((x) => x.p) as { tid: string; p: Pref }[]).sort((a, b) => score(b.p) - score(a.p))
    .map((x) => ({ tid: x.tid, choice: `${ord(x.p.rank)} choice, ${x.p.round}`, placedHere: S.placements[x.tid] === cid, placedOn: S.placements[x.tid] ? C.get(S.placements[x.tid]!)!.name : "Not placed" }));
}

// Place someone, or put them on Not placed (cid null). Moving to Not placed is the office's decision, so it also clears them from the To do.
function move(tid: string, cid: string | null) {
  const to = cid || null;
  if (!T.has(tid) || (to && !C.has(to)) || (S.placements[tid] || null) === to) return;
  if (!S.moved.has(tid)) S.moved.set(tid, S.placements[tid] || null);
  // A course left short is the office's call on its sponsors as they were: a move on or off it asks again.
  const from = S.placements[tid];
  if (from) S.short.delete(from);
  if (to) S.short.delete(to);
  S.placements[tid] = to;
  if (to) S.left.delete(tid); else S.left.add(tid);
  append({ type: "move", t: tid, to }, shown());
}
// The office decides these people stay unplaced.
function leave(tids: string[]) {
  const ids = [...new Set(tids)].filter((id) => T.has(id) && !S.placements[id] && !S.left.has(id));
  if (!ids.length) return;
  ids.forEach((id) => S.left.add(id));
  append({ type: "leave", t: ids }, shown());
}
// The office decides this course runs short of sponsors. Only a short course can be left short.
function leaveShort(cid: string) {
  const c = C.get(cid);
  if (!c || !c.running || S.short.has(cid) || sponsors(cid).length >= c.seats) return;
  S.short.add(cid);
  append({ type: "short", c: cid }, shown());
}
const canUndo = () => S.history.length > 0 && S.history[0].prev !== null;
// Back to the version the newest one replaced. That is written as a new version whose own prev is that version's prev.
function undo() {
  if (!canUndo()) return;
  const back = S.history.find((h) => h.version === S.history[0].prev)!;
  load(back);
  append({ type: "undo" }, back.prev);
}
function restore(version: number) {
  const h = S.history.find((x) => x.version === version);
  if (!h) return;
  const was = shown();
  load(h);
  append({ type: "restore", v: version }, was);
}
// Round 2 or Singapore forms added to a built draft: the new School comes in (history stays), the solver's new placements
// are added, and nobody already on a course moves. Anyone now placed, or who sent one of the added forms, is no longer left.
// Teachers the office moved to Not placed by hand: not on a course, and moved. Add forms leaves them where they are.
// Leave unplaced does not count: it never moves anyone.
const handOff = () => D.teachers.filter((t) => !S.placements[t.id] && S.moved.has(t.id)).map((t) => t.id);
function addForms(school: School, pairs: Pair[], rounds: string[], senders: string[]) {
  D = school;
  T = new Map(D.teachers.map((t) => [t.id, t]));
  C = new Map(D.courses.map((c) => [c.id, c]));
  for (const [t, c] of pairs) { S.placements[t] = c; S.moved.delete(t); S.short.delete(c); }
  // A sender comes back to the To do, unless the office moved them to Not placed by hand.
  const sent = new Set(senders), off = new Set(handOff());
  for (const id of [...S.left]) if (S.placements[id] || (sent.has(id) && !off.has(id))) S.left.delete(id);
  append({ type: "forms", rounds: [...rounds], placed: pairs.length }, shown());
}
function setNames(on_: boolean) { S.namesOn = !!on_; emit(); }

// Plain words for a Snapshot, built now so they follow the names switch.
function describe(snap: Snapshot) {
  const e = snap.event as Event;
  const where = (cid: string | null) => (cid ? C.get(cid)!.name : "not placed");
  if (e.type === "build") return "First draft built from the forms";
  if (e.type === "move") return `Moved ${label(e.t)} to ${where(e.to)}`;
  if (e.type === "leave") return e.t.length === 1 ? `Left ${label(e.t[0])} unplaced` : `Left ${e.t.length} people unplaced`;
  if (e.type === "short") return `Left ${C.get(e.c)!.name} short`;
  if (e.type === "forms") return `Added ${e.rounds.join(" and ")} forms, placed ${e.placed}`;
  if (e.type === "restore") return `Restored version ${e.v}`;
  return "Undid the last change";
}

export const Mock: MockApi = { state: S, school: () => D, on, onSnapshot, init, build, teacher, course, teachers, courses, allCourses, label, contact, placedOn, sponsors, seatsLeft, choice, choiceText, past, lastYear, lastYearLine, thisYear, fit, fitLine, fitSearch, fitTags, status, reason,
  teacherFlags, courseFlags, noCert, genderKnown, genderGaps, todo, done, summary, optionsFor, whoAsked, othersQualify, move, leave, leaveShort, addForms, undo, canUndo, restore, setNames, describe, handOff, history: () => [...S.history] };
