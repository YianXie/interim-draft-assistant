// Makes a copy of the six that is safe to share and show: each teacher's name and email becomes an ID, and the written
// answers are emptied. Writes a key file that ties each ID back to the email, the name and the answers taken out.
// Run by hand, never by the page; nothing leaves this machine.
// Usage: node tools/hash.ts --in <folder with the six> --out <new folder> --key <key.xlsx> [--from-key <old key.xlsx>]
// --from-key reuses an earlier key's secret, so the same teacher gets the same ID as last time (for example once
// round2.xlsx is in). The key file holds the real names, emails and answers: keep it outside this repository.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve, relative, isAbsolute, dirname } from "node:path";
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { readBook, writeBook } from "../src/xlsx.ts";
import { parseFiles, SLOTS, OPTIONAL_SLOTS, OPTIONAL } from "../src/import.ts";
import { hashSix } from "./hash/hash.ts";
import type { Cell, HeldFile } from "../src/types.ts";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stop: (line: string) => never = (line) => {
  console.error(line);
  process.exit(1);
};
const inside = (path: string): boolean => {
  const rel = relative(REPO, resolve(path));
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
};

const { values: opt } = parseArgs({
  options: { in: { type: "string" }, out: { type: "string" }, key: { type: "string" }, "from-key": { type: "string" } },
});
if (!opt.in || !opt.out || !opt.key) stop("usage: node tools/hash.ts --in <folder with the six> --out <new folder> --key <key.xlsx> [--from-key <old key.xlsx>]");
if (!opt.key.endsWith(".xlsx")) stop("--key must end in .xlsx");
if (inside(opt.key)) stop(`${opt.key} is inside this repository; the key holds real names, so put it somewhere else`);
if (existsSync(opt.key)) stop(`${opt.key} already exists; pass another --key, nothing was written`);
const taken = SLOTS.filter((name) => existsSync(join(opt.out!, name)));
if (taken.length) stop(`${opt.out} already holds ${taken.join(", ")}; move them or pass another --out, nothing was written`);

// The six must be ones Start takes, so every column is where the page expects it.
const input: HeldFile[] = [];
for (const name of SLOTS) {
  const path = join(opt.in, name);
  if (!existsSync(path)) {
    if (OPTIONAL_SLOTS.includes(name)) continue;
    stop(`${name}: not found in ${opt.in}`);
  }
  input.push({ name, bytes: new Uint8Array(await readFile(path)) });
}
const before = await parseFiles(input);
if (!before.school) {
  const lines = Object.values(before.slots).filter((s) => s !== "ready" && s !== OPTIONAL);
  stop(["Start would refuse these files, so nothing was written:", ...lines.map((l) => `- ${l}`)].join("\n"));
}

let secret: string;
if (opt["from-key"]) {
  try {
    const book = await readBook(new Uint8Array(await readFile(opt["from-key"])));
    secret = String(book.find((s) => s.name === "Secret")?.rows?.[1]?.[0] ?? "");
  } catch {
    stop(`${opt["from-key"]}: not a readable .xlsx file`);
  }
  if (!/^[0-9a-f]{64}$/.test(secret)) stop(`${opt["from-key"]}: no secret on its Secret sheet`);
} else secret = randomBytes(32).toString("hex");

const books: Record<string, Cell[][]> = {};
for (const f of input) books[f.name] = (await readBook(f.bytes))[0].rows;
const { files, key, answers } = hashSix(books, secret);

await mkdir(opt.out, { recursive: true });
const written: HeldFile[] = [];
for (const [name, rows] of Object.entries(files)) {
  const bytes = await writeBook([{ name: "Sheet1", rows }]);
  await writeFile(join(opt.out, name), bytes);
  written.push({ name, bytes });
}
await mkdir(dirname(resolve(opt.key)), { recursive: true });
await writeFile(opt.key, await writeBook([
  { name: "Key", rows: [["ID", "Email", "Name"], ...key] },
  { name: "Answers", rows: [["ID", "File", "Question", "Answer"], ...answers] },
  { name: "Secret", rows: [["Secret (reuse with --from-key; whoever has it can test a guessed email)"], [secret]] },
]));

// The page's own reading of what was written: the same teachers, and Start still takes it.
const after = await parseFiles(written);
const same = after.school && after.school.teachers.length === before.school.teachers.length;
console.log([
  `Wrote ${Object.keys(files).join(", ")} to ${opt.out}.`,
  `Key: ${opt.key} (${key.length} teachers, ${answers.length} answers taken out). Keep it private.`,
  same ? "Start takes these files." : "Start would not take the hashed files; do not share them.",
].join("\n"));
if (!same) process.exit(1);
