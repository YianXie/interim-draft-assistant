// The Import screen's work on invented office files: what it settles alone, what it asks, and the files it writes once
// everything is answered, as Start reads them. Invented data only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { settle, stamp, guessAnswer, cleanEmail, NEW, SKIP, YES, NO } from "../../src/importer/settle.ts";
import { parseFiles, HEADERS } from "../../src/import.ts";
import { writeBook } from "../../src/xlsx.ts";
import { D, officeBooks, officeFiles } from "./importer-fixture.ts";
import type { Decisions } from "../../src/importer/settle.ts";

// Every question the fixture raises, answered as the office would.
const ANSWERS: Decisions = {
  "choice:International:ostrava dessert stars": "c:Desert Stars",
  "choice:International:atlantis sunken city": SKIP,
  "answer:repeat my trip from last year": YES,
  "answer:try something new": NO,
  [`email:fbirch@harbourview,example`]: `e:fbirch@${D}`,
  "returning:OSTR-9": "c:Desert Stars",
};
const ids = (d: Decisions = {}) => settle(officeBooks(), d).items.map((i) => i.id).sort();

test("loose spellings are settled alone; a near spelling is a guess that still waits for an answer", () => {
  const s = settle(officeBooks(), {});
  const dessert = s.items.find((i) => i.id === "choice:International:ostrava dessert stars")!;
  assert.equal(dessert.guess, "c:Desert Stars");
  assert.equal(s.items.find((i) => i.id === "choice:International:atlantis sunken city")!.guess, null);
  // Dashes, a colon, "and" for "&", a missing apostrophe and a missing country all matched without a question.
  assert.ok(!s.items.some((i) => /coral|glacier|garden/i.test(i.text)));
  assert.equal(s.open, s.items.length);
  assert.equal(s.files, null);
});

test("a course choice can be matched, added as a new course, or left out", () => {
  const s = settle(officeBooks(), { ...ANSWERS, "choice:International:atlantis sunken city": NEW });
  const added = s.courses.find((c) => c.name === "Atlantis - Sunken City")!;
  assert.equal(added.type, "International");
  assert.equal(added.from, "added");
  const row = s.files!["round1.xlsx"].find((r) => r[1] === `eash@${D}`)!;
  assert.deepEqual(row.slice(2, 4), ["Desert Stars", "Atlantis - Sunken City"]);
  const left = settle(officeBooks(), ANSWERS).files!["round1.xlsx"].find((r) => r[1] === `eash@${D}`)!;
  assert.deepEqual(left.slice(2, 4), ["Desert Stars", ""]);
});

test("repeat answers are always asked, with a guess", () => {
  assert.equal(guessAnswer("Repeat my course from last year"), YES);
  assert.equal(guessAnswer("Choose a new course"), NO);
  assert.equal(guessAnswer("Not repeating"), NO);
  assert.equal(guessAnswer("Maybe"), null);
  const s = settle(officeBooks(), {});
  assert.equal(s.items.find((i) => i.id === "answer:repeat my trip from last year")!.count, 2);
});

test("a returning sponsor's old code finds this year's course through last year's placements, or is asked", () => {
  const before = ids();
  assert.ok(before.includes("returning:OSTR-9"));
  assert.ok(!before.includes("returning:MARO-2"));
  const s = settle(officeBooks(), ANSWERS);
  assert.deepEqual(s.files!["returning.xlsx"], [HEADERS["returning.xlsx"], [`aoak@${D}`, "MARO-2", ""], [`cfir@${D}`, "OSTR-1", ""]]);
});

test("codes come from last year for the same course, else are made from the country; seats from the file, last year, or 2", () => {
  const s = settle(officeBooks(), ANSWERS);
  const by = Object.fromEntries(s.courses.map((c) => [c.name, c]));
  assert.deepEqual([by["Coral Reef Survey"].code, by["Coral Reef Survey"].codeFrom, by["Coral Reef Survey"].seats, by["Coral Reef Survey"].seatsFrom], ["MARO-2", "last year", 3, "file"]);
  assert.deepEqual([by["Glacier Camp: Ice & Snow"].code, by["Glacier Camp: Ice & Snow"].seats, by["Glacier Camp: Ice & Snow"].seatsFrom], ["TASL-1", 3, "last year"]);
  assert.deepEqual([by["Children's Garden Project"].code, by["Children's Garden Project"].codeFrom], ["VEST-1", "made"]);
  // OSTR-9 was last year's code for another course, so a made code never takes it.
  assert.deepEqual([by["Desert Stars"].code, by["Desert Stars"].seats, by["Desert Stars"].seatsFrom], ["OSTR-1", 2, "default"]);
  const set = settle(officeBooks(), { ...ANSWERS, "seats:Desert Stars": "4", "offered:Coral Reef Survey": NO });
  const desert = set.courses.find((c) => c.name === "Desert Stars")!;
  assert.deepEqual([desert.seats, desert.seatsFrom], [4, "set"]);
  assert.equal(set.files!["courses.xlsx"].find((r) => r[1] === "Coral Reef Survey")![4], "No");
});

test("Singapore courses come from the Singapore form when the course list has none; a role is left out", () => {
  const s = settle(officeBooks(), ANSWERS);
  assert.deepEqual(s.courses.filter((c) => c.type === "Singapore").map((c) => [c.code, c.name]), [["SING-1", "Kayak the Straits"], ["SING-2", "Hawker Food Trail"]]);
  assert.deepEqual(s.files!["singapore.xlsx"][1].slice(1, 6), [`aoak@${D}`, "Kayak the Straits", "Hawker Food Trail", "", ""]);
  assert.ok(s.notes.some((n) => n.includes("On-Deck")));
});

test("a teacher who sent a form twice is read once, from the newest form", () => {
  const s = settle(officeBooks(), ANSWERS);
  const rows = s.files!["round1.xlsx"].filter((r) => r[1] === `dyew@${D}`);
  assert.equal(rows.length, 1);
  assert.equal(rows[0][2], "Desert Stars");
  assert.equal(stamp("46154.5") < stamp("46154.6"), true);
  assert.ok(Number.isNaN(stamp("01/04/2031")));
});

test("a mistyped email is mended as a guess; a known email is offered when one is close", () => {
  assert.equal(cleanEmail("a@b,example"), null);
  const s = settle(officeBooks(), {});
  const it = s.items.find((i) => i.group === "email")!;
  assert.equal(it.guess, `e:fbirch@${D}`);
  assert.ok(it.options.some((o) => o.value === SKIP));
});

test("with a staff list, an email not on it is asked, with the nearest staff emails offered", () => {
  const files = officeFiles();
  files["staff.xlsx"] = [["Email", "Full name", "Certifications"],
    ...["aoak", "bpine", "cfir", "dyew", "eash", "fbirch"].map((l) => [`${l}@${D}`, `Name ${l}`, ""]), [`gelms@${D}`, "Gail Elm", "First Aid"]];
  const s = settle(officeBooks(files), {});
  const gelm = s.items.find((i) => i.id === `email:gelm@${D}`)!;
  assert.equal(gelm.guess, `e:gelms@${D}`);
  assert.ok(gelm.options.some((o) => o.value === NEW));
  const done = settle(officeBooks(files), { ...ANSWERS, [`email:gelm@${D}`]: `e:gelms@${D}` });
  assert.deepEqual(done.files!["staff.xlsx"].find((r) => r[0] === `gelms@${D}`), [`gelms@${D}`, "Gail Elm", "First Aid"]);
  assert.equal(done.counts.named, 7);
});

test("names come from last year's placements by first initial and surname, else the email", () => {
  const s = settle(officeBooks(), ANSWERS);
  const names = Object.fromEntries(s.files!["staff.xlsx"].slice(1).map((r) => [r[0], r[1]]));
  assert.equal(names[`aoak@${D}`], "Ann Oak");
  assert.equal(names[`dyew@${D}`], "Dan Yew");
  assert.equal(names[`fbirch@${D}`], "fbirch");
  assert.ok(s.notes.some((n) => n.includes("named by email")));
});

test("a missing course list or Round 1 form, or a missing column, is listed and nothing is asked", () => {
  const books = officeBooks().filter((b) => b.kind !== "round1");
  assert.deepEqual(settle(books, ANSWERS).missing, ["Round 1 form: no file yet"]);
  const noName = officeBooks().map((b) => (b.kind === "courses" ? { ...b, cols: { ...b.cols, name: -1 } } : b));
  const s = settle(noName, {});
  assert.deepEqual(s.missing, ["Trips on offer 2031.xlsx: no column for Course name"]);
  assert.equal(s.items.length, 0);
});

test("once everything is answered, Start reads the files without a problem", async () => {
  const s = settle(officeBooks(), ANSWERS);
  assert.equal(s.open, 0);
  const held = await Promise.all(Object.entries(s.files!).map(async ([name, rows]) => ({ name, bytes: await writeBook([{ name: "Sheet1", rows }]) })));
  const { school, slots } = await parseFiles(held);
  assert.deepEqual(Object.values(slots).filter((v) => v !== "ready" && v !== "optional"), []);
  assert.ok(school);
  assert.equal(school!.teachers.length, s.counts.teachers);
  assert.equal(school!.teachers.filter((t) => t.returning).length, 2);
});

test("an answered question stays on the list, so it can be changed", () => {
  assert.deepEqual(ids(ANSWERS), ids());
  assert.equal(settle(officeBooks(), ANSWERS).items.length, 6);
});
