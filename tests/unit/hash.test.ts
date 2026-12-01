// tools/hash: the invented six with names, emails and answers taken out, and a key that gives them back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, mkdtemp } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readBook, writeBook } from "../../src/xlsx.ts";
import { parseFiles, SLOTS } from "../../src/import.ts";
import { hashSix, idFor } from "../../tools/hash/hash.ts";
import type { Cell } from "../../src/types.ts";

const run = promisify(execFile);
const TOOL = fileURLToPath(new URL("../../tools/hash.ts", import.meta.url));
const SCHOOL = fileURLToPath(new URL("../../fixtures/school/", import.meta.url));
const SECRET = "ab".repeat(32);

type Rows = Cell[][];
interface Hashed { files: Record<string, Rows>; key: [string, string, string][]; answers: [string, string, string, string][] }

async function books() {
  const out: Record<string, Rows> = {};
  for (const name of SLOTS) out[name] = (await readBook(new Uint8Array(await readFile(join(SCHOOL, name)))))[0].rows;
  return out;
}

test("no name, email or answer is left, and Start takes the files", async () => {
  const raw = await books();
  const { files, key, answers } = hashSix(raw, SECRET) as unknown as Hashed;
  const all = JSON.stringify(Object.values(files)).toLowerCase();
  for (const [, email, name] of key) {
    assert.ok(!all.includes(email), email);
    if (name) assert.ok(!all.includes(name.toLowerCase()), name);
  }
  for (const [, , , answer] of answers) assert.ok(!all.includes(answer.toLowerCase().slice(0, 40)));
  assert.ok(answers.length > 0);
  const written = await Promise.all(Object.entries(files).map(async ([name, rows]) => ({ name, bytes: await writeBook([{ name: "Sheet1", rows }]) })));
  const { school, slots } = await parseFiles(written);
  assert.ok(school, JSON.stringify(slots));
  assert.equal(school.teachers.length, raw["staff.xlsx"].length - 1);
});

test("the key gives every ID back, and the same secret gives the same IDs", async () => {
  const raw = await books();
  const a = hashSix(raw, SECRET) as unknown as Hashed, b = hashSix(raw, SECRET) as unknown as Hashed, c = hashSix(raw, "cd".repeat(32)) as unknown as Hashed;
  assert.deepEqual(a.files, b.files);
  assert.notDeepEqual(a.files, c.files);
  const staff = raw["staff.xlsx"].slice(1) as string[][];
  for (const [email, name] of staff) {
    const row = a.key.find((k) => k[0] === idFor(SECRET, email.trim().toLowerCase()));
    assert.deepEqual(row!.slice(1), [email.trim().toLowerCase(), name.trim()]);
  }
});

test("the tool will not write the key inside the repository", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hash-"));
  const key = fileURLToPath(new URL("../../hash-key-test.xlsx", import.meta.url));
  await assert.rejects(run(process.execPath, [TOOL, "--in", SCHOOL, "--out", join(dir, "six"), "--key", key]), /inside this repository/);
  assert.ok(!existsSync(key));
  assert.ok(!existsSync(join(dir, "six")));
});
