// Writes the six invented Fernhollow files from a fixed seed. Everything here is made up.
// Usage: node tools/make_school.ts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { writeBook } from "../src/xlsx.ts";
import { HEADERS } from "../src/import.ts";
import { mulberry32, stamps, travel, enhancing, priorities, finalWords, singaporeWords } from "./answers.ts";
import type { Cell } from "../src/types.ts";

interface Course { code: string; name: string; type: string; seats: number; offered: boolean; cert: string }
interface Person { name: string; email: string; cert: string; returning: string | null; form: boolean; gender: string }

const SEED = 20261109;
const ANSWER_SEED = 20261115; // timestamps and written answers only, so the choices below never move
const GENDER_SEED = 4; // Gender answers only, drawn last, so nothing above moves. Picked from seeds 1 to 12 for the fullest draft (85 placed)
const N3 = 2; // free offered courses with 3 seats; the rest keep 2
const N_INT = 44; // international courses; the last four are not offered
const out = new URL("../fixtures/school/", import.meta.url);

const rnd = mulberry32(SEED);
function shuffle<T>(a: T[]): T[] {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function pickWeighted<T>(items: T[], weights: number[], k: number): T[] {
  const pool = items.map((it, i) => ({ it, w: weights[i] }));
  const got: T[] = [];
  while (got.length < k && pool.length) {
    const total = pool.reduce((s, p) => s + p.w, 0);
    let r = rnd() * total, i = 0;
    while (r >= pool[i].w && i < pool.length - 1) { r -= pool[i].w; i++; }
    got.push(pool.splice(i, 1)[0].it);
  }
  return got;
}

const FIRST = "Ada Bram Cora Dov Esme Finn Greer Hollis Ines Jory Kestrel Linus Mirel Nico Orla Perrin Quill Rosamund Silas Tamsin Ulric Vesper Wren Xanthe Yorick Zinnia Alder Briar Calder Delphine Emeric Fenna".split(" ");
const LAST = "Quillfeather Tollivant Ambletide Hazelrook Thornquist Marrowby Fernwhistle Lindqvale Ashdowne Brambleton Copperfold Dunmorrow Elderhaven Foxglenn Gorsewick Hollowmere Inglethorn Juniperlee Kettlewick Larkmoor Mossgrove Nettlefield Orchardley Pinewhistle Quarrystone Rookhollow Sedgemoor Tansywell Underhill Vetchley Willowmere Yarrowby".split(" ");
const REGION = "Talloway Eskmere Ombrine Kelvane Sundaril Verrano Quillon Marrowdale Hesperin".split(" ");
const ACTIVITY = ["Coast Kayaking", "Highland Trek", "Reef Science", "Wildlife Survey", "Temple Arts", "Cycling Tour", "Village Service", "Photography Walk"];
const LOCAL = ["Urban Gardens", "Hawker Heritage", "River Clean-up", "Tech Makers", "Community Theatre", "Coding for Seniors", "Mangrove Walks", "Bird Watching", "Zero Waste Lab", "Museum Curators", "Kitchen Science"];

const renames: Record<string, string> = JSON.parse(await readFile(new URL("renames.json", import.meta.url), "utf8"));
const rename = (s: string): string => renames[s] ?? s;

// Courses
const intNames = shuffle(REGION.flatMap((r) => ACTIVITY.map((a) => `${r} ${a}`)));
const SCUBA_COURSE = "Kelvane Reef Diving";
const intPool = intNames.slice(0, N_INT - 1);
const courses: Course[] = [];
for (let i = 1; i <= N_INT; i++) courses.push({ code: `INT-${String(i).padStart(2, "0")}`, name: i === 1 ? SCUBA_COURSE : intPool[i - 2], type: "International" } as Course);
const sgNames = shuffle(LOCAL).slice(0, 10);
for (let i = 1; i <= 10; i++) courses.push({ code: `SG-${String(i).padStart(2, "0")}`, name: sgNames[i - 1], type: "Singapore" } as Course);
const notOffered = new Set(["INT-41", "INT-42", "INT-43", "INT-44", "SG-09", "SG-10"]);
const pairCourses = ["INT-02", "INT-03", "INT-04", "INT-05", "INT-06", "SG-01", "SG-02", "SG-03", "SG-04"];
const free = courses.filter((c) => !notOffered.has(c.code) && c.code !== "INT-01" && !pairCourses.includes(c.code));
const threes = new Set(shuffle(free.map((c) => c.code)).slice(0, N3));
for (const c of courses) {
  c.seats = threes.has(c.code) ? 3 : 2;
  c.offered = !notOffered.has(c.code);
  c.cert = c.code === "INT-01" ? "Scuba certificate" : "";
  c.name = rename(c.name);
}

// People
const pairs = shuffle(FIRST.flatMap((f) => LAST.map((l) => `${f} ${l}`))).slice(0, 96);
const people = pairs.map((n): Person => {
  const name = rename(n);
  const [f, l] = name.split(" ");
  return { name, email: `${f}.${l}@fernhollow.example`.toLowerCase(), cert: "", returning: null, form: true, gender: "" };
});
let k = 0;
people[k].cert = "Scuba certificate"; people[k].returning = "INT-01"; people[k].form = false; k++;
for (const code of pairCourses) for (let j = 0; j < 2; j++) { people[k].returning = code; people[k].form = false; k++; }
people[k].returning = "INT-42"; k++; // returning sponsor on a not-offered course, sends a form
for (let j = 0; j < 6; j++) people[k++].form = false;
const staff = shuffle(people);

// Choices, skewed to a few popular courses
const intCodes = courses.filter((c) => c.type === "International");
const sgCodes = courses.filter((c) => c.type === "Singapore");
const pop = (c: Course): number => (c.offered ? 0.4 + Math.pow(rnd(), 2.2) * 9 : 0.3) * (c.code === "INT-01" ? 0.3 : 1);
const intW = intCodes.map(pop), sgW = sgCodes.map(pop);
const r1: string[][] = [], r2: string[][] = [], sg: string[][] = [];
for (const p of staff.filter((p) => p.form)) {
  let got = false;
  if (rnd() < 0.85) { r1.push([p.email, ...pickWeighted(intCodes, intW, 7).map((c) => c.name)]); got = true; }
  if (rnd() < 0.35) { r2.push([p.email, ...pickWeighted(intCodes, intW, 3).map((c) => c.name)]); got = true; }
  if (rnd() < 0.6 || !got) sg.push([p.email, ...pickWeighted(sgCodes, sgW, 5).map((c) => c.name)]);
}

// Gender, from its own seed: Male or Female at random, each returning pair one of each so their course can run, and three
// answers the office must look at: one "Prefer not to say", one blank, and one person whose two forms disagree. A few are
// typed in capitals or with spaces, as a form might give them. People with no form have no answer anywhere.
const sex = mulberry32(GENDER_SEED);
for (const p of people) p.gender = sex() < 0.5 ? "Male" : "Female";
for (const code of pairCourses) {
  const [a, b] = people.filter((p) => p.returning === code);
  b.gender = a.gender === "Male" ? "Female" : "Male";
}
const senders = staff.filter((p) => p.form && !p.returning);
const both = senders.filter((p) => r1.some((r) => r[0] === p.email) && sg.some((r) => r[0] === p.email));
const odd = new Map<string, [string, string]>(); // email -> [Round 1 or only answer, Singapore answer]
odd.set(senders[3].email, ["Prefer not to say", "Prefer not to say"]);
odd.set(senders[11].email, ["", ""]);
odd.set(both[5].email, ["Male", "Female"]);
const spelled = (p: Person, i: number) => (i % 9 === 4 ? p.gender.toUpperCase() : i % 13 === 6 ? ` ${p.gender.toLowerCase()} ` : p.gender);
const genderFor = (form: string) => (email: string): string => {
  const p = staff.find((q) => q.email === email)!, i = staff.indexOf(p);
  const o = odd.get(email);
  return o ? (form === "singapore" ? o[1] : o[0]) : spelled(p, i);
};

// Each form row as the office gets it: the time it was sent, then email and choices, then the written answers.
const say = mulberry32(ANSWER_SEED);
const others = (email: string): string[] => staff.filter((p) => p.email !== email).map((p) => p.name);
const sent = (form: string, rows: string[][], answers: (email: string, picks: string[]) => string[]): Cell[][] => {
  const times = stamps(say, form, rows.length);
  const n = HEADERS[`${form}.xlsx`].filter((h) => h.startsWith("Choice ")).length;
  const gender = genderFor(form);
  return rows.map(([email, ...picks], i) => [times[i], email, ...picks, ...Array(n - picks.length).fill(""), ...answers(email, picks), gender(email)]);
};
const files = {
  courses: [HEADERS["courses.xlsx"], ...courses.map((c) => [c.code, c.name, c.type, c.seats, c.offered ? "Yes" : "No", c.cert, ...travel(c)])],
  staff: [HEADERS["staff.xlsx"], ...staff.map((p) => [p.email, p.name, p.cert])],
  returning: [HEADERS["returning.xlsx"], ...staff.filter((p) => p.returning).map((p) => [p.email, p.returning, genderFor("returning")(p.email)])],
  round1: [HEADERS["round1.xlsx"], ...sent("round1", r1, (email, picks) => [enhancing(say, picks, "International"), priorities(say, others(email)), finalWords(say, picks)])],
  round2: [HEADERS["round2.xlsx"], ...sent("round2", r2, () => [])],
  singapore: [HEADERS["singapore.xlsx"], ...sent("singapore", sg, (_email, picks) => [enhancing(say, picks, "Singapore"), singaporeWords(say, picks)])],
};
await mkdir(out, { recursive: true });
for (const [name, rows] of Object.entries(files)) await writeFile(new URL(`${name}.xlsx`, out), await writeBook([{ name: "Fernhollow", rows }], { modified: new Date(Date.UTC(2026, 10, 15, 7, 50, 35)) })); // a fixed date: same tables, same bytes
const seats = courses.filter((c) => c.offered).reduce((n, c) => n + c.seats, 0);
if (seats < staff.length) throw new Error(`offered seats ${seats} are fewer than the ${staff.length} staff`);
console.log(`school written: ${staff.length} staff, ${courses.length} courses, ${courses.filter((c) => c.seats === 3 && c.offered).length} three-seat, ${seats} offered seats`);
