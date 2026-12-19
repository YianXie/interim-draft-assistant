import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { readBook } from "../../src/xlsx.ts";
import { readPastSchool, pastFiles } from "./past-fixture.ts";
import type { Cell, Teacher } from "../../src/types.ts";

const dir = new URL("../../fixtures/", import.meta.url);
const [ALLOCATION, ...FORMS] = pastFiles;
const LEFT = "Sponsor who left";
const choices = (n: number) => Array.from({ length: n }, (_, i) => `Choice ${i + 1}`);
// Laid out like this year's forms: Timestamp, Email, the choices, then the written answers.
const FORM_HEADERS = {
  "past-round1.xlsx": ["Timestamp", "Email", ...choices(7), "Enhancing Learning or Safety", "Notable Priorities", "Final Questions or Comments"],
  "past-round2.xlsx": ["Timestamp", "Email", ...choices(3)],
  "past-singapore.xlsx": ["Timestamp", "Email", ...choices(5), "Enhancing Learning or Safety", "Additional Comments or Questions"],
};
const CHOICES = { "past-round1.xlsx": 7, "past-round2.xlsx": 3, "past-singapore.xlsx": 5 };
// A past form row's email and its choice cells, blanks included so a choice keeps its column number.
const formRow = (file: string, r: Cell[]) => ({ email: r[1] as string, picks: r.slice(2, 2 + CHOICES[basename(file) as keyof typeof CHOICES]) });
// The six files and the expected values as they were last written: the past year leaves them alone.
const SCHOOL_SHA256 = {
  "courses.xlsx": "062dc936e7cb972fd478852b22e674a9ad5f052ff4c56558464620ce86c558da",
  "returning.xlsx": "70b54c03e8dc89b517870c737fb9bded61455854930397e6c8fe04a04f269a09",
  "round1.xlsx": "467fc9f4762c3878e1d3076737c15a5d411659eaf3ada311d510a9eff61b0bf9",
  "round2.xlsx": "3a916fd84645f0fa9fb8a26996dc4c39067942b49f31dc46c6e7d34ab720e203",
  "singapore.xlsx": "d87b6f047f0d589c87ed18179c67a31727530fb3fcb30de93fcb145afcba837c",
  "staff.xlsx": "37193c61f764933eb3805646c033a7bdfde7823c1c477aad780bfe33672817b8",
};

const blank = (v: Cell) => v === null || v === undefined || v === "";
async function load(file: string | URL) {
  return readBook(new Uint8Array(await readFile(file)));
}
async function table(file: string | URL) {
  const [sheet] = await load(file);
  const [head, ...rows] = sheet.rows;
  return { head: head as string[], rows: rows.filter((r) => r.some((c) => !blank(c))) };
}
const school = (name: string) => table(new URL(`school/${name}.xlsx`, dir));
const filled = (row: Cell[], from: number) => row.slice(from).filter((c) => !blank(c));

test("the four past files have sheet Fernhollow and the agreed headers", async () => {
  for (const file of pastFiles) assert.equal((await load(file))[0].name, "Fernhollow", basename(file));
  const { head } = await table(ALLOCATION);
  assert.ok(head.length >= 3, "at least one Sponsor column");
  assert.deepEqual(head, ["Course Code", "Course Name", ...head.slice(2).map((_, i) => `Sponsor ${i + 1}`)]);
  for (const file of FORMS) assert.deepEqual((await table(file)).head, FORM_HEADERS[basename(file) as keyof typeof FORM_HEADERS], basename(file));
});

test("all past emails are on fernhollow.example", async () => {
  for (const file of FORMS) {
    const { rows } = await table(file);
    assert.ok(rows.length > 0, basename(file));
    for (const r of rows) assert.match(formRow(file, r).email, /^[a-z.]+@fernhollow\.example$/, basename(file));
  }
});

test("no gender columns in the past files", async () => {
  for (const file of pastFiles) {
    const { head } = await table(file);
    for (const h of head) assert.doesNotMatch(h, /gender/i, basename(file));
  }
});

test("every past name and course name already exists in fixtures/school", async () => {
  const staff = (await school("staff")).rows;
  const emails = new Set(staff.map((r) => r[0]));
  const names = new Set(staff.map((r) => r[1]));
  const courses = (await school("courses")).rows;
  const nameOf = new Map(courses.map((r) => [r[0], r[1]]));
  const courseNames = new Set(nameOf.values());

  const allocation = (await table(ALLOCATION)).rows;
  assert.ok(allocation.length > 0);
  for (const r of allocation) {
    assert.equal(r[1], nameOf.get(r[0]), `course ${r[0]} keeps its name`);
    for (const sponsor of filled(r, 2)) assert.ok(sponsor === LEFT || names.has(sponsor), `a sponsor of ${r[0]} is not on the staff list`);
  }
  for (const file of FORMS) {
    for (const r of (await table(file)).rows) {
      const { email, picks } = formRow(file, r);
      assert.ok(emails.has(email), `${basename(file)}: an email is not on the staff list`);
      for (const c of picks.filter((c) => !blank(c))) assert.ok(courseNames.has(c), `${basename(file)}: ${c}`);
    }
  }
});

test("the past year looks like an ordinary year", async () => {
  const { teachers, past } = await readPastSchool();
  const byEmail = new Map(teachers.map((t) => [t.email, t]));
  const result = (t: Teacher) => (t.lastYear === null ? null : t.lastYear!.result);
  const count = (r: string | null) => teachers.filter((t) => result(t) === r).length;
  const staff = (await school("staff")).rows;
  const courses = (await school("courses")).rows;
  const allocation = (await table(ALLOCATION)).rows;
  const sponsorsOf = new Map(allocation.map((r) => [r[0], filled(r, 2)]));
  const courseOf = new Map(allocation.flatMap((r) => filled(r, 2).map((name) => [name, r[1]]))); // sponsor name -> course name
  const forms = [];
  for (const file of FORMS) forms.push((await table(file)).rows.map((r) => formRow(file, r)));
  const sentPast = new Set(forms.flat().map((r) => r.email));

  // 1. This year's returning sponsors were on that course last year. Most sent no form then; a few did.
  const returning = (await school("returning")).rows as string[][];
  for (const [email, code] of returning) {
    assert.ok((sponsorsOf.get(code) ?? []).includes(byEmail.get(email)!.name), `a returning sponsor of ${code} was not on it last year`);
  }
  const noFormThen = returning.filter(([email]) => result(byEmail.get(email)!) === "noForm").length;
  assert.ok(noFormThen > returning.length / 2, `most returning sponsors sent no past form, found ${noFormThen} of ${returning.length}`);
  const formThen = returning.filter(([email]) => sentPast.has(email)).length;
  assert.ok(formThen >= 2, `at least 2 returning sponsors sent a past form, found ${formThen}`);

  // 2. Everyone on a course that needs a certificate holds it.
  const needing = courses.filter((r) => !blank(r[5]));
  assert.ok(needing.length >= 1 && needing.some((r) => sponsorsOf.has(r[0])), "the Scuba course ran last year");
  for (const [code, , , , , certificate] of needing) {
    const holders = new Set(staff.filter((r) => String(r[2] ?? "").split(";").map((c) => c.trim()).includes(certificate as string)).map((r) => r[1]));
    for (const name of sponsorsOf.get(code) ?? []) assert.ok(holders.has(name), `a sponsor of ${code} does not hold the ${certificate}`);
  }

  // 3. No course over its seats, at most 4 that ran under their seats, at least 84 of the 96 placed.
  // There are more seats than staff, so some courses did not run at all; those have no sponsors.
  for (const [code, , , seats] of courses) assert.ok((sponsorsOf.get(code) ?? []).length <= (seats as number), `${code} is over its seats`);
  const under = courses.filter(([code, , , seats]) => (sponsorsOf.get(code) ?? []).length > 0 && sponsorsOf.get(code)!.length < (seats as number)).length;
  assert.ok(under <= 4, `at most 4 courses that ran under their seats, found ${under}`);
  assert.equal(staff.length, 96);
  const placed = staff.filter((r) => courseOf.has(r[1])).length;
  assert.ok(placed >= 84, `at least 84 staff placed last year, found ${placed}`);

  // 4. A few staff are new: no past record at all.
  const noRecord = count(null);
  assert.ok(noRecord >= 7 && noRecord <= 9, `7 to 9 staff with no past record, found ${noRecord}`);

  // 5. None of their choices: 10 to 14, most of whom the new priority can help this year.
  const none = count("none");
  assert.ok(none >= 10 && none <= 14, `10 to 14 with none, found ${none}`);
  const owed = teachers.filter((t) => result(t) === "none" && t.submitted && !t.returning).length;
  assert.ok(owed >= 8, `at least 8 with none, a form this year and not returning, found ${owed}`);

  // 6. The other results.
  assert.ok(count("top4") >= 45, `at least 45 on a top-4 choice, found ${count("top4")}`);
  assert.ok(count("5to7") >= 6, `at least 6 on a 5th to 7th choice, found ${count("5to7")}`);
  assert.ok(count("noForm") >= 3, `at least 3 placed without a form, found ${count("noForm")}`);
  assert.ok(count("notFound") >= 1, "notFound");

  // 7. One sponsor entry that matches nobody.
  assert.deepEqual(past!.unmatched, [LEFT]);
  assert.equal([...sponsorsOf.values()].flat().filter((e) => e === LEFT).length, 1);

  // 8. A course listed on two past forms by the same person, and someone whose result needs the earliest-form rule:
  // placed on a course they ranked 5th to 7th on the earlier form and 1st to 4th on a later one.
  const listed = new Map<string, number[]>(); // email|course -> ranks, in the order Round 1, Round 2, Singapore
  for (const rows of forms) {
    for (const { email, picks } of rows) {
      picks.forEach((c, i) => {
        if (!blank(c)) listed.set(`${email}|${c}`, [...(listed.get(`${email}|${c}`) ?? []), i + 1]);
      });
    }
  }
  assert.ok([...listed.values()].some((ranks) => ranks.length >= 2), "a course listed on two past forms by one person");
  const byRule = teachers.filter((t) => {
    const [first, ...later] = listed.get(`${t.email}|${courseOf.get(t.name)}`) ?? [];
    return first >= 5 && later.some((rank) => rank <= 4) && result(t) === "5to7";
  }).length;
  assert.ok(byRule >= 1, "someone placed on a course ranked 5th to 7th on the earlier form and 1st to 4th on a later one");
});

test("expected-past has five values and no spread", async () => {
  const e = JSON.parse(await readFile(new URL("expected-past.json", dir), "utf8"));
  assert.deepEqual(Object.keys(e).sort(), ["owed", "placedMax", "placedMin", "runningMax", "runningMin", "values"]);
  assert.equal(e.values.length, 5);
  assert.equal(e.placedMin, e.placedMax);
  assert.equal(e.runningMin, e.runningMax);
});

test("fixtures/school and expected.json are untouched", async () => {
  for (const [name, sha] of Object.entries(SCHOOL_SHA256)) {
    const bytes = await readFile(new URL(`school/${name}`, dir));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), sha, name);
  }
  const e = JSON.parse(await readFile(new URL("expected.json", dir), "utf8"));
  assert.deepEqual(e, { values: [1, 1, 1550, 0], placedMin: 85, placedMax: 85, runningMin: 42, runningMax: 42 });
  assert.equal(e.values.length, 4);
});

test("every past form row has a timestamp in dd/mm/yyyy h:mm:ss from a year earlier, in the order sent", async () => {
  const STAMP = /^(\d\d)\/(\d\d)\/(\d{4}) ([1-9]?\d):(\d\d):(\d\d)$/;
  const when = (s: string) => {
    const [, d, m, y, h, mi, se] = s.match(STAMP)!.map(Number);
    return Date.UTC(y, m - 1, d, h, mi, se);
  };
  for (const file of FORMS) {
    const { rows } = await table(file);
    for (const r of rows) assert.match(r[0] as string, STAMP, basename(file));
    const times = rows.map((r) => when(r[0] as string));
    for (const t of times) assert.equal(new Date(t).toISOString().slice(0, 7), "2026-09", basename(file));
    assert.deepEqual(times, [...times].sort((a, b) => a - b), `${basename(file)} rows are in the order sent`);
  }
});
