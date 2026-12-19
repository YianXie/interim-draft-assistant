// The draft: each priority is its own solve, pinned before the next. Runs HiGHS on the page.
import highsLoader from "highs";
import type { InitOptions, LegacyHighs, LegacyHighsSolution } from "highs";
import type { Pair, Pref, Round, School } from "./types";

export type Highs = LegacyHighs;

// What toInstance hands the model builder: plain ids, numbers and lists, in a fixed order.
interface Instance {
  teachers: { id: string; quals: string[]; repeater: boolean; incumbent: string | null; gender: "Male" | "Female" | null }[];
  courses: { id: string; min: number; max: number; requires: string[] }[];
  prefs: { t: string; c: string; rank: number; round: Round }[];
  sent: string[];
  unticked: string[];
  owed: string[] | null;
  fits: string[] | null;
  weights: number[];
  bonus: Record<Round, number>;
  kept?: { t: string; c: string }[];
  out?: string[];
}
interface Var { name: string; t: string; c: string }
type Term = [number, string];
type Sense = "min" | "max";
interface Model { vars: Var[]; rows: string[]; bins: string[]; conts: string[]; stages: [Sense, Term[]][] }

const OPTIONS = { output_flag: false, mip_rel_gap: 0, mip_abs_gap: 0.9, time_limit: 60, random_seed: 0 };
const WEIGHTS = [7, 6, 5, 4, 3, 2, 1];
const BONUS: Record<Round, number> = { "Round 1": 20, "Round 2": 10, Singapore: 0 };
const ROUNDS: Round[] = ["Round 1", "Round 2", "Singapore"];

// options may also carry Emscripten's instantiateWasm, which the page uses and InitOptions does not list.
export function loadHighs(options?: object): Promise<Highs> {
  return highsLoader(options as InitOptions);
}

const key = (s: string) => s.trim().toLowerCase();
const byKey = <T>(f: (x: T) => string) => (a: T, b: T) => (f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : 0);

// The rank the page shows for a course: the one on the earliest of Round 1, Round 2, Singapore that lists it.
export function displayedRank(prefs: Pref[], courseId: string): number | null {
  const listings = prefs.filter((p) => p.course === courseId);
  listings.sort((a, b) => ROUNDS.indexOf(a.round) - ROUNDS.indexOf(b.round) || a.rank - b.rank);
  return listings.length ? listings[0].rank : null;
}

// keep: [[tid, cid], …] for every teacher on a course now, or null for a fresh draft.
// out: T numbers held off every course, the teachers the office moved to Not placed by hand. Used with keep only.
export function toInstance(school: School, keep: Pair[] | null = null, out: string[] = []): Instance {
  const teachers = [...school.teachers].sort(byKey((t) => key(t.email)));
  const courses = [...school.courses].sort(byKey((c) => c.id));
  const inst: Instance = {
    teachers: teachers.map((t) => ({
      id: t.id,
      quals: t.certificates,
      repeater: t.returning,
      incumbent: t.returningCourse,
      gender: t.gender ?? null,
    })),
    courses: courses.map((c) => ({ id: c.id, min: c.seats, max: c.seats, requires: c.needs ? [c.needs] : [] })),
    prefs: teachers.flatMap((t) => t.prefs.map((p) => ({ t: t.id, c: p.course, rank: p.rank, round: p.round }))),
    sent: teachers.filter((t) => t.submitted).map((t) => t.id),
    unticked: courses.filter((c) => !c.running).map((c) => c.id),
    owed: school.past ? teachers.filter((t) => t.lastYear && t.lastYear.result === "none").map((t) => t.id) : null,
    // "tid|cid" for each teacher and course with a row in fit.xlsx that is not a Limitation; by email, then course code.
    fits: school.fit ? [...new Set(teachers.flatMap((t) =>
      [...new Set(t.fit!.filter((r) => r.kind !== "Limitation" && r.course !== null).map((r) => r.course as string))].sort().map((c) => t.id + "|" + c)))] : null,
    weights: WEIGHTS,
    bonus: BONUS,
  };
  if (keep) {
    // By teacher email, then course code.
    const email = new Map(school.teachers.map((t) => [t.id, key(t.email)]));
    const k = (p: { t: string; c: string }) => (email.get(p.t) ?? "") + "\u0000" + p.c;
    inst.kept = keep.map(([t, c]) => ({ t, c })).sort(byKey(k));
    inst.out = [...out].sort(byKey((t) => email.get(t) ?? ""));
  }
  return inst;
}

const wrap = (t: string[]) => {
  const l: string[] = [];
  for (let i = 0; i < t.length; i += 12) l.push(" " + t.slice(i, i + 12).join(" "));
  return l.join("\n");
};
const term = ([c, n]: Term) => (c < 0 ? `- ${-c} ${n}` : `+ ${c} ${n}`);

function build(inst: Instance): Model {
  // A course listed more than once counts at its best single listing, never the rank of one with the round of another.
  const best = new Map<string, number>();
  for (const p of inst.prefs) {
    const k = p.t + "|" + p.c, s = inst.weights[p.rank - 1] + inst.bonus[p.round];
    if (!best.has(k) || s > best.get(k)!) best.set(k, s);
  }
  // Anyone who sent a form, even one with no choice filled in, goes only on a course they listed.
  const submitters = new Set(inst.sent), unticked = new Set(inst.unticked);
  // With a kept draft nobody is forced: a returning sponsor not on a course now was taken off it by the office.
  // Kept teachers and those held out get no variables.
  const kept = inst.kept ?? null, keptT = new Set(kept ? [...kept.map((k) => k.t), ...inst.out!] : []), keptOn = new Map<string, number>();
  if (kept) for (const k of kept) keptOn.set(k.c, (keptOn.get(k.c) ?? 0) + 1);
  const on = (c: string) => keptOn.get(c) ?? 0;
  const repeaterOn: Map<string, string> = kept ? new Map() : new Map(inst.teachers.filter((t) => t.repeater && t.incumbent).map((t) => [t.id, t.incumbent as string]));
  const lockedCourses = kept
    ? new Set(inst.courses.filter((c) => !unticked.has(c.id) && on(c.id) > 0).map((c) => c.id))
    : new Set([...repeaterOn.values()].filter((c) => !unticked.has(c)));
  // Only a teacher whose gender is Male or Female is placed. A returning sponsor stays on their course whatever it is.
  const gender = new Map(inst.teachers.map((t) => [t.id, t.gender]));
  const keptMen = new Map<string, number>(), keptWomen = new Map<string, number>();
  if (kept) for (const k of kept) {
    const g = gender.get(k.t), at = g === "Male" ? keptMen : g === "Female" ? keptWomen : null;
    if (at) at.set(k.c, (at.get(k.c) ?? 0) + 1);
  }
  const vars: Var[] = [], byT = new Map(inst.teachers.map((t) => [t.id, [] as Var[]])), byC = new Map(inst.courses.map((c) => [c.id, [] as Var[]]));
  const forced: string[] = [];
  for (const c of inst.courses) {
    if (unticked.has(c.id) || on(c.id) >= c.max) continue;
    for (const t of inst.teachers) {
      if (keptT.has(t.id)) continue;
      const inc = repeaterOn.get(t.id);
      if (inc && inc !== c.id) continue;
      if (inc !== c.id && !t.gender) continue;
      if (!c.requires.every((r) => t.quals.includes(r))) continue;
      if (submitters.has(t.id) && !best.has(t.id + "|" + c.id) && inc !== c.id) continue;
      const v = { name: "x" + vars.length, t: t.id, c: c.id };
      vars.push(v); byT.get(t.id)!.push(v); byC.get(c.id)!.push(v);
      if (inc === c.id) forced.push(v.name);
    }
  }
  const rows: string[] = [], bins = vars.map((v) => v.name), conts: string[] = [];
  let r = 0;
  for (const n of forced) rows.push(` r${r++}: ${n} = 1`);
  for (const [, vs] of byT) if (vs.length) rows.push(` r${r++}:\n${wrap(vs.map((v) => "+ " + v.name))}\n <= 1`);
  const shortTerms: Term[] = [], mixTerms: Term[] = [];
  inst.courses.forEach((c, i) => {
    if (unticked.has(c.id)) return;
    const here = byC.get(c.id)!.map((v) => "+ " + v.name);
    const of = (g: string) => byC.get(c.id)!.filter((v) => gender.get(v.t) === g).map((v) => "+ " + v.name);
    if (lockedCourses.has(c.id)) {
      if (on(c.id) >= c.max) return; // already full or over: nobody new, nothing short.
      // A course that runs anyway still wants a Male and a Female sponsor; each one it lacks counts in the first priority.
      for (const [g, had, tag] of [["Male", keptMen, "m"], ["Female", keptWomen, "f"]] as const) {
        if (c.max < 2 || (had.get(c.id) ?? 0) > 0) continue;
        const s = tag + i; conts.push(s); mixTerms.push([1, s]);
        rows.push(` r${r++}:\n${wrap([...of(g), "+ " + s])}\n >= 1`);
      }
      const s = "s" + i; conts.push(s); shortTerms.push([1, s]);
      rows.push(` r${r++}:\n${wrap([...here, "+ " + s])}\n >= ${c.min - on(c.id)}`);
      if (here.length || !kept) rows.push(` r${r++}:\n${wrap(here)}\n <= ${c.max - on(c.id)}`);
    } else {
      const y = "y" + i; bins.push(y);
      if (here.length) {
        rows.push(` r${r++}:\n${wrap([...here, `- ${c.min} ${y}`])}\n >= 0`);
        rows.push(` r${r++}:\n${wrap([...here, `- ${c.max} ${y}`])}\n <= 0`);
        // A new course runs only with at least one Male and one Female sponsor. One seat cannot hold both, so is exempt.
        if (c.max >= 2) for (const g of ["Male", "Female"]) rows.push(of(g).length ? ` r${r++}:\n${wrap([...of(g), `- 1 ${y}`])}\n >= 0` : ` r${r++}: ${y} = 0`);
      } else rows.push(` r${r++}: ${y} = 0`);
    }
  });
  const score = vars.flatMap((v): Term[] => { const s = best.get(v.t + "|" + v.c); return s === undefined ? [] : [[s, v.name]]; });
  const noForm = vars.filter((v) => !submitters.has(v.t) && !repeaterOn.has(v.t)).map((v): Term => [1, v.name]);
  const stages: [Sense, Term[]][] = [["min", mixTerms], ["min", shortTerms], ["max", score], ["min", noForm]];
  if (inst.owed !== null) {
    // Those who got none of their choices last year, on a 1st to 4th choice this year. A returning sponsor is fixed, so not counted.
    const owed = new Set(inst.owed), listed = new Map(inst.owed.map((t) => [t, [] as Pref[]]));
    for (const p of inst.prefs) if (owed.has(p.t)) listed.get(p.t)!.push({ course: p.c, rank: p.rank, round: p.round });
    const top4 = (v: Var) => { const rank = displayedRank(listed.get(v.t)!, v.c); return rank !== null && rank <= 4; };
    stages.splice(2, 0, ["max", vars.filter((v) => owed.has(v.t) && !repeaterOn.has(v.t) && top4(v)).map((v): Term => [1, v.name])]);
  }
  return { vars, rows, bins, conts, stages };
}

function lpText(m: Model, sense: Sense, terms: Term[], pins: [Term[], number][]) {
  const pinRows = pins.map(([ts, val], i) => ` pin${i}:\n${wrap(ts.map(term))}\n = ${val}`);
  return [
    sense === "max" ? "Maximize" : "Minimize", " obj:", wrap(terms.length ? terms.map(term) : ["0 " + m.bins[0]]),
    "Subject To", m.rows.join("\n"), ...(pinRows.length ? [pinRows.join("\n")] : []),
    ...(m.conts.length ? ["Bounds", m.conts.map((s) => ` ${s} >= 0`).join("\n")] : []),
    "Binaries", wrap(m.bins), "End", "",
  ].join("\n");
}

// values: [gender gaps (min), short seats (min), score (max), no-form placed (min)], or with last year's files
// [gender gaps (min), short seats (min), owed on a top-4 choice (max), score (max), no-form placed (min)]. Gender gaps are the
// Male or Female sponsor missing on each course that runs anyway (one with a returning sponsor, or someone kept on it). pairs: one [tid, cid] per placed column.
// With fit.xlsx, two more values follow: teachers on a course they fit (max), then teachers on the same course as in
// the plain draft, the one built without fit.xlsx (max).
// With keep ([[tid, cid], …], everyone on a course now), those teachers stay put and pairs holds only the new placements.
// out lists teachers the office moved to Not placed by hand: they stay off every course.
export function solveDraft(highs: Highs, school: School, keep: Pair[] | null = null, out: string[] = []): { status: string; values: number[]; pairs: Pair[] } {
  const inst = toInstance(school, keep, out), m = build(inst), pins: [Term[], number][] = [], values: number[] = [];
  let res: LegacyHighsSolution | undefined;
  // An infeasible solution's columns have no Primal; this is only read after an Optimal one.
  const placed = () => (res ? m.vars.filter((v) => res!.Columns[v.name] && (res!.Columns[v.name] as { Primal: number }).Primal > 0.5) : []);
  const run = (sense: Sense, terms: Term[]) => {
    if (!terms.length) { values.push(0); return true; }
    res = highs.solve(lpText(m, sense, terms, pins), OPTIONS);
    if (res.Status !== "Optimal") return false;
    const v = Math.round(res.ObjectiveValue);
    values.push(v); pins.push([terms, v]);
    return true;
  };
  const failed = () => ({ status: res!.Status, values, pairs: [] });
  for (const [sense, terms] of m.stages) if (!run(sense, terms)) return failed();
  if (inst.fits !== null) {
    const fits = new Set(inst.fits), plain = new Set(placed().map((v) => v.name));
    if (!run("max", m.vars.filter((v) => fits.has(v.t + "|" + v.c)).map((v): Term => [1, v.name]))) return failed();
    if (!run("max", m.vars.filter((v) => plain.has(v.name)).map((v): Term => [1, v.name]))) return failed();
  }
  return { status: "Optimal", values, pairs: placed().map((v): Pair => [v.t, v.c]) };
}

export function toDraft(school: School, pairs: Pair[]): Record<string, string | null> {
  const draft: Record<string, string | null> = Object.fromEntries(school.teachers.map((t) => [t.id, null]));
  for (const [t, c] of pairs) draft[t] = c;
  return draft;
}
