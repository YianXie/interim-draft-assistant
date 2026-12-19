// The Import screen's guesses about invented office files. Invented data only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { guessColumns, guessKind, memoryKey, missingColumns, sample, toBook } from "../../src/importer/guess.ts";
import { officeBooks } from "./importer-fixture.ts";

test("each office file is taken for what it is, from its name and headers", () => {
  assert.deepEqual(officeBooks().map((b) => b.kind), ["courses", "returning", "round1", "singapore", "placements"]);
});

test("a form's kind follows its number of choices when the name says nothing", () => {
  const head = (n: number) => ["Timestamp", "Email", ...Array.from({ length: n }, (_, i) => `Preference ${i + 1}`)];
  assert.equal(guessKind("responses.xlsx", head(7)), "round1");
  assert.equal(guessKind("responses.xlsx", head(3)), "round2");
  assert.equal(guessKind("responses.xlsx", head(5)), "singapore");
  assert.equal(guessKind("notes.xlsx", ["a", "b"]), "none");
});

test("a title row above the headers is passed over", () => {
  const [courses] = officeBooks();
  assert.equal(courses.head[0], "Trip title");
  assert.equal(courses.rows[0].n, 3);
});

test("reworded headers still find their columns", () => {
  const [courses, returning, round1, singapore, placements] = officeBooks();
  assert.deepEqual(courses.cols, { name: 0, code: -1, country: 3, city: 2, vendor: 1, seats: 4, type: -1, offered: -1, certificate: -1 });
  assert.deepEqual(returning.cols, { email: 0, course: 2, answer: 1, gender: -1 });
  assert.deepEqual(round1.cols, { time: 0, email: 1, c1: 2, c2: 3, c3: 4, c4: 5, c5: 6, c6: 7, c7: 8, a1: 9, a2: 10, a3: 11, gender: -1 });
  assert.equal(singapore.cols.a2, 7);
  assert.equal(singapore.cols.a1, -1);
  assert.equal(placements.cols.code, 0);
  assert.equal(placements.cols.name, 1);
  assert.deepEqual([placements.cols.s1, placements.cols.s2, placements.cols.s3, placements.cols.s4], [2, 3, 4, -1]);
  for (const b of officeBooks()) assert.deepEqual(missingColumns(b), [], b.file);
});

test("a remembered choice wins over the key words", () => {
  const head = ["Mail", "Where they went before", "Notes"];
  assert.deepEqual(guessColumns("returning", head), { email: -1, course: -1, answer: -1, gender: -1 });
  const memory = { [memoryKey("returning", "Mail")]: "email", [memoryKey("returning", "where they went  before")]: "course" };
  assert.deepEqual(guessColumns("returning", head, memory), { email: 0, course: 1, answer: -1, gender: -1 });
});

test("a Gender column is found on a form and on the returning list, and is never needed", () => {
  assert.equal(guessColumns("round1", ["Timestamp", "Email", "First preference", "What is your gender?"]).gender, 3);
  assert.equal(guessColumns("returning", ["Email", "Prior Course", "Sex"]).gender, 2);
  const [, returning] = officeBooks();
  assert.deepEqual(missingColumns(returning), []);
});

test("choice 1 never takes a choice 10 column", () => {
  const cols = guessColumns("round1", ["Email", "Choice 10", "Choice 1"]);
  assert.equal(cols.c1, 2);
});

test("the sample is the first value under a column", () => {
  const b = toBook("x", "t.xlsx", [{ name: "S", rows: [["Email", "Name"], ["", ""], ["", "Ann"]] }]);
  assert.equal(sample(b, 1), "Ann");
  assert.equal(sample(b, -1), "");
});
