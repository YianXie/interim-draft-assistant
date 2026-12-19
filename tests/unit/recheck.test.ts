import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readSchool } from "./school-fixture.ts";
import { loadHighs, solveDraft } from "../../src/solver.ts";
import { recheck, newProblems } from "../../src/recheck.ts";
import type { Problem } from "../../src/recheck.ts";
import type { Pair, School, Teacher } from "../../src/types.ts";

const ALL_CODES = ["ONE_COURSE", "RETURNING_MOVED", "NOT_RANKED", "CERTIFICATE", "OVER_SEATS", "UNDER_SEATS", "NOT_OFFERED", "NOT_A_TEACHER", "GENDER"];
let school: School, pairs: Pair[], courseOf: Map<string, string>;
before(async () => {
  school = await readSchool();
  pairs = solveDraft(await loadHighs({}), school).pairs;
  courseOf = new Map(pairs);
});
const without = (t: string) => pairs.filter(([x]) => x !== t);
const has = (list: Problem[], code: string) => list.some((f) => f.code === code);
const returningCourses = () => new Set(school.teachers.filter((t) => t.returning && t.returningCourse).map((t) => t.returningCourse));

const broken: Record<string, () => Pair[]> = {
  ONE_COURSE: () => {
    const [t, c] = pairs[0];
    const other = pairs.find(([, x]) => x !== c)![1];
    return [...pairs, [t, other]];
  },
  RETURNING_MOVED: () => {
    const t = school.teachers.find((x) => x.returning && x.returningCourse && courseOf.has(x.id))!;
    const other = school.courses.find((c) => c.running && c.id !== t.returningCourse)!.id;
    return [...without(t.id), [t.id, other]];
  },
  NOT_RANKED: () => {
    const t = school.teachers.find((x) => x.submitted && x.prefs.length && courseOf.has(x.id))!;
    const ranked = new Set(t.prefs.map((p) => p.course));
    const other = school.courses.find((c) => c.running && !ranked.has(c.id))!.id;
    return [...without(t.id), [t.id, other]];
  },
  CERTIFICATE: () => {
    const c = school.courses.find((x) => x.running && x.needs)!;
    const t = school.teachers.find((x) => !x.certificates.includes(c.needs!) && courseOf.has(x.id))!;
    return [...without(t.id), [t.id, c.id]];
  },
  OVER_SEATS: () => {
    const c = school.courses.find((x) => x.running && pairs.filter(([, id]) => id === x.id).length === x.seats)!;
    const extra = school.teachers.find((x) => !courseOf.has(x.id))!;
    return [...pairs, [extra.id, c.id]];
  },
  UNDER_SEATS: () => {
    const rc = returningCourses();
    const [t] = pairs.find(([, c]) => !rc.has(c))!;
    return without(t);
  },
  NOT_A_TEACHER: () => {
    const [t, c] = pairs[0];
    return [...without(t), ["T0", c], [t, c]];
  },
  GENDER: () => {
    // Someone whose form says neither Male nor Female, put on a course they ranked.
    const t = school.teachers.find((x) => x.submitted && !x.gender && !courseOf.has(x.id) && x.prefs.some((p) => school.courses.find((c) => c.id === p.course)!.running))!;
    const c = t.prefs.find((p) => school.courses.find((x) => x.id === p.course)!.running)!.course;
    return [...pairs, [t.id, c]];
  },
  NOT_OFFERED: () => {
    const c = school.courses.find((x) => !x.running)!;
    const [t] = pairs[0];
    return [...without(t), [t, c.id]];
  },
};
for (const code of ALL_CODES) {
  test(`broken draft is rejected: ${code}`, () => {
    assert.ok(has(recheck(school, broken[code]()), code), code);
  });
}

test("a returning course may run short, others may not", () => {
  const rc = returningCourses();
  // INT-01 has a returning sponsor and runs at 1 of 2 in the draft; that passes.
  assert.equal(pairs.filter(([, c]) => c === "INT-01").length, 1);
  assert.deepEqual(recheck(school, pairs), []);
  // A full returning course that loses an ordinary teacher (not a sponsor) still passes.
  const full = [...rc].find((c) => pairs.filter(([, x]) => x === c).length === 2);
  const [drop] = pairs.find(([, c]) => c === full)!;
  const ordinary = { ...school, teachers: school.teachers.map((t) => (t.id === drop ? { ...t, returning: false, returningCourse: null } : t)) };
  assert.deepEqual(recheck(ordinary, without(drop)), []);
  // Any other course at 1 of 2 is a finding.
  const plain = school.courses.find((c) => c.running && c.seats === 2 && !rc.has(c.id) && pairs.some(([, x]) => x === c.id))!;
  const [t] = pairs.find(([, c]) => c === plain.id)!;
  assert.deepEqual(recheck(school, without(t)), [{ code: "UNDER_SEATS", id: plain.id }]);
});

test("a course without a returning sponsor needs a Male and a Female sponsor", () => {
  const rc = returningCourses();
  const c = school.courses.find((x) => x.running && !rc.has(x.id) && pairs.filter(([, id]) => id === x.id).length === x.seats)!;
  const here = pairs.filter(([, id]) => id === c.id).map(([t]) => t);
  const g = school.teachers.find((t) => t.id === here[0])!.gender;
  // The same draft, with every sponsor there answering as the first one did: a course of one gender.
  const same = { ...school, teachers: school.teachers.map((t) => (here.includes(t.id) ? { ...t, gender: g } : t)) };
  assert.deepEqual(recheck(same, pairs), [{ code: "MIX", id: c.id }]);
  // A returning course may lack one: INT-01 runs with its returning sponsor alone.
  assert.ok(!recheck(school, pairs).some((p) => p.id === "INT-01"));
});

test("a returning sponsor left unplaced is flagged", () => {
  const t = school.teachers.find((x) => x.returning && x.returningCourse && courseOf.get(x.id) === x.returningCourse)!;
  assert.ok(has(recheck(school, without(t.id)), "RETURNING_MOVED"));
  assert.deepEqual(recheck(school, without(t.id)).filter((f) => f.code === "RETURNING_MOVED"), [{ code: "RETURNING_MOVED", id: t.id }]);
});

// newProblems: a small invented school, so each case names exactly what it adds.
const mini = {
  teachers: [
    { id: "T1", prefs: [{ course: "A" }, { course: "B" }], certificates: [], returning: false, returningCourse: null, gender: "Male" },
    { id: "T2", prefs: [{ course: "A" }], certificates: [], returning: false, returningCourse: null, gender: "Female" },
    { id: "T3", prefs: [{ course: "A" }, { course: "B" }], certificates: [], returning: false, returningCourse: null, gender: "Female" },
    { id: "T4", prefs: [{ course: "C" }], certificates: [], returning: false, returningCourse: null, gender: "Male" },
  ],
  courses: [
    { id: "A", seats: 1, running: true, needs: null },
    { id: "B", seats: 2, running: true, needs: "LAB" },
    { id: "C", seats: 2, running: true, needs: null },
  ],
} as unknown as School;
const withTeacher = (id: string, patch: Partial<Teacher>) => ({ ...mini, teachers: mini.teachers.map((t) => (t.id === id ? { ...t, ...patch } : t)) });

test("a broken kept draft with nothing added has no new problems", () => {
  const kept: Pair[] = [["T1", "A"], ["T2", "A"]];
  assert.ok(has(recheck(mini, kept), "OVER_SEATS"));
  assert.deepEqual(newProblems(mini, kept, kept), []);
});

test("a new pair on a course without the certificate is a new problem", () => {
  const kept: Pair[] = [["T4", "C"], ["T2", "A"]];
  const all: Pair[] = [...kept, ["T3", "B"], ["T1", "B"]];
  assert.deepEqual(newProblems(mini, kept, all), [{ code: "CERTIFICATE", id: "T3" }, { code: "CERTIFICATE", id: "T1" }]);
  const one = withTeacher("T1", { certificates: ["LAB"] });
  assert.deepEqual(newProblems(one, kept, [...kept, ["T1", "B"], ["T3", "B"]]), [{ code: "CERTIFICATE", id: "T3" }]);
});

test("a kept teacher who is now NOT_RANKED is not a new problem", () => {
  const kept: Pair[] = [["T2", "C"]];
  assert.ok(has(recheck(mini, kept), "NOT_RANKED"));
  assert.deepEqual(newProblems(mini, kept, [...kept, ["T4", "C"]]), []);
});

test("a new course left short is a new problem", () => {
  const kept: Pair[] = [["T2", "A"]];
  assert.deepEqual(newProblems(mini, kept, [...kept, ["T4", "C"]]), [{ code: "UNDER_SEATS", id: "C" }]);
});

test("filling a short kept course removes a problem and adds none", () => {
  const kept: Pair[] = [["T4", "C"]];
  assert.deepEqual(recheck(mini, kept), [{ code: "UNDER_SEATS", id: "C" }]);
  const two = { ...mini, teachers: [...mini.teachers, { id: "T5", prefs: [{ course: "C" }], certificates: [], returning: false, returningCourse: null, gender: "Female" }] } as School;
  assert.deepEqual(newProblems(two, kept, [...kept, ["T5", "C"]]), []);
});
