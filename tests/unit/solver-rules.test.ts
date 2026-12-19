import { test, before } from "node:test";
import assert from "node:assert/strict";
import { loadHighs, solveDraft, toDraft } from "../../src/solver.ts";
import { recheck } from "../../src/recheck.ts";
import { Mock } from "../../src/state.ts";
import type { Highs } from "../../src/solver.ts";
import type { Course, Pair, Pref, Round, Teacher } from "../../src/types.ts";

let highs: Highs;
before(async () => {
  highs = await loadHighs({});
});

// Made-up schools, used only here. No files.
const course = (id: string, seats = 1) => ({ id, name: `Course ${id}`, kind: "International", seats, running: true, needs: null });
const listed = (c: string, rank: number, round: Round = "Round 1"): Pref => ({ course: c, rank, round });
// Anyone who sent a form or is returning answered Gender (Male unless given); someone with no form answered nothing.
type G = "Male" | "Female" | null;
const teacher = (id: string, { prefs = [], submitted = prefs.length > 0, returningCourse = null, gender }: { prefs?: Pref[]; submitted?: boolean; returningCourse?: string | null; gender?: G } = {}): Teacher => ({
  id, name: id, email: `${id.toLowerCase()}@fernhollow.example`, returning: returningCourse !== null, returningCourse,
  submitted, certificates: [], prefs, gender: gender !== undefined ? gender : submitted || returningCourse !== null ? "Male" : null,
});
const mk = (courses: Course[], teachers: Teacher[]) => ({ school: "Made up", year: "Made up", courses, teachers });
const placed = (r: { pairs: Pair[] }) => Object.fromEntries(r.pairs);

// A lists X 7th in Round 1 and 1st in Round 2, and Y 2nd in Round 1. B lists Y 1st and X 2nd, both Round 1.
// Each listing scores on its own: A's X is worth 21 (its Round 1 listing), not 7 + 20 = 27 from two listings.
// A on Y and B on X scores 26 + 26 = 52. A on X and B on Y scores 21 + 27 = 48.
test("a course listed in two rounds counts at its better listing, never a mix of the two", () => {
  const school = mk([course("X"), course("Y")], [
    teacher("A", { prefs: [listed("X", 7), listed("Y", 2), listed("X", 1, "Round 2")] }),
    teacher("B", { prefs: [listed("Y", 1), listed("X", 2)] }),
  ]);
  const r = solveDraft(highs, school);
  assert.equal(r.status, "Optimal");
  assert.equal(r.values[2], 52);
  assert.deepEqual(placed(r), { A: "Y", B: "X" });
});

// R has a returning sponsor and two seats. C sent a form with no choice filled in, D sent no form at all.
const blankForm = () => mk([course("R", 2)], [
  teacher("A", { returningCourse: "R" }),
  teacher("C", { submitted: true }),
  teacher("D"),
]);

test("someone who sent a blank form is placed on no course, as they listed none", () => {
  const school = blankForm();
  const r = solveDraft(highs, school);
  assert.equal(r.status, "Optimal");
  // D sent no form, so gave no Gender answer, and is not placed either.
  assert.deepEqual(placed(r), { A: "R" });
  assert.deepEqual(recheck(school, r.pairs), []);
});

test("the re-check refuses a blank-form sender on any course but their returning one", () => {
  const school = blankForm();
  const bad = recheck(school, [["A", "R"], ["C", "R"]]);
  assert.ok(bad.some((p) => p.code === "NOT_RANKED" && p.id === "C"), JSON.stringify(bad));
  const returning = mk([course("R", 1)], [teacher("A", { returningCourse: "R", submitted: true })]);
  assert.deepEqual(recheck(returning, [["A", "R"]]), []);
});

test("a blank-form sender left unplaced by the draft is on the To do, not in the no-form group", () => {
  const school = blankForm();
  Mock.init(school);
  Mock.build(toDraft(school, solveDraft(highs, school).pairs));
  assert.equal(Mock.placedOn("C"), null);
  assert.equal(Mock.reason("C"), "Not placed.");
  assert.ok(Mock.todo().some((i) => i.kind === "teacher" && i.tid === "C"));
  assert.ok(!Mock.todo().some((i) => i.kind === "noForm" && i.tids.includes("C")));
});

// The gender rule (added 2026-12-19 by the owner): a course runs with at least one Male and one Female sponsor, and only a
// teacher whose answers say Male or Female is placed by the draft.
test("a new two-seat course runs only with a Male and a Female sponsor", () => {
  const men = mk([course("X", 2)], [
    teacher("A", { prefs: [listed("X", 1)], gender: "Male" }),
    teacher("B", { prefs: [listed("X", 1)], gender: "Male" }),
  ]);
  assert.deepEqual(placed(solveDraft(highs, men)), {}, "two men: the course does not run");
  const both = mk([course("X", 2)], [
    teacher("A", { prefs: [listed("X", 1)], gender: "Male" }),
    teacher("B", { prefs: [listed("X", 7)], gender: "Male" }),
    teacher("C", { prefs: [listed("X", 7)], gender: "Female" }),
  ]);
  const r = solveDraft(highs, both);
  assert.deepEqual(placed(r), { A: "X", C: "X" });
  assert.deepEqual(recheck(both, r.pairs), []);
  // One seat cannot hold both, so it runs with anyone.
  const one = mk([course("Y", 1)], [teacher("A", { prefs: [listed("Y", 1)], gender: "Female" })]);
  assert.deepEqual(placed(solveDraft(highs, one)), { A: "Y" });
});

test("a teacher whose answers say neither Male nor Female is not placed, and is on the To do with the reason", () => {
  const school = mk([course("X", 2)], [
    teacher("A", { prefs: [listed("X", 1)], gender: "Male" }),
    teacher("B", { prefs: [listed("X", 1)], gender: null }),
    teacher("C", { prefs: [listed("X", 2)], gender: "Female" }),
  ]);
  const r = solveDraft(highs, school);
  assert.deepEqual(placed(r), { A: "X", C: "X" });
  assert.ok(recheck(school, [["A", "X"], ["B", "X"]]).some((p) => p.code === "GENDER" && p.id === "B"));
  Mock.init(school);
  Mock.build(toDraft(school, r.pairs));
  assert.equal(Mock.reason("B"), "Not placed. Gender not Male or Female, so the office places them.");
  assert.ok(Mock.teacherFlags("B").some((f) => f.text === "Gender not Male or Female"));
  assert.ok(Mock.todo().some((i) => i.kind === "teacher" && i.tid === "B"));
});

test("a returning sponsor's course first gets the gender it lacks, even over a better-scoring choice", () => {
  const school = mk([course("R", 2)], [
    teacher("S", { returningCourse: "R", gender: "Male" }),
    teacher("M", { prefs: [listed("R", 1)], gender: "Male" }),
    teacher("F", { prefs: [listed("R", 7, "Singapore")], gender: "Female" }),
  ]);
  const r = solveDraft(highs, school);
  assert.deepEqual(r.values.slice(0, 2), [0, 0]);
  assert.deepEqual(placed(r), { S: "R", F: "R" });
  // With no woman to ask, it fills its seat and counts the gap; the To do says what it needs, until it is left short.
  const noWoman = mk([course("R", 3)], [teacher("S", { returningCourse: "R", gender: "Male" }), teacher("M", { prefs: [listed("R", 1)], gender: "Male" })]);
  const n = solveDraft(highs, noWoman);
  assert.deepEqual(n.values.slice(0, 2), [1, 1]);
  assert.deepEqual(recheck(noWoman, n.pairs), []);
  Mock.init(noWoman);
  Mock.build(toDraft(noWoman, n.pairs));
  assert.deepEqual(Mock.genderGaps("R"), ["female"]);
  assert.ok(Mock.courseFlags("R").some((f) => f.level === "needs" && f.text === "Needs a female sponsor"));
  Mock.leaveShort("R");
  assert.ok(!Mock.todo().some((i) => i.kind === "course"));
  assert.ok(Mock.courseFlags("R").every((f) => f.level === "check"));
});

test("a full course that lacks a gender stays on the To do", () => {
  const school = mk([course("R", 2)], [teacher("S", { returningCourse: "R", gender: "Male" }), teacher("M", { prefs: [listed("R", 1)], gender: "Male" })]);
  Mock.init(school);
  Mock.build({ S: "R", M: "R" });
  assert.deepEqual(Mock.todo(), [{ kind: "course", cid: "R" }]);
  Mock.leaveShort("R");
  assert.deepEqual(Mock.todo(), [{ kind: "course", cid: "R" }], "a full course cannot be left short");
});
