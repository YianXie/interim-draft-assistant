// The Import screen's guesses: what each of the office's workbooks is, and which of its columns holds what the page
// needs. Every guess is shown and can be changed on the screen, so a guess only has to be right most of the time.
// Pure: runs in the browser and in Node, and imports no Node modules.
import { HEADERS } from "../import.ts";
import { loose } from "./match.ts";
import type { Cell, Sheet } from "../types";

export type Kind = "courses" | "returning" | "round1" | "round2" | "singapore" | "placements" | "staff" | "none";
// In the order the screen lists them.
export const KINDS: Kind[] = ["courses", "returning", "round1", "round2", "singapore", "placements", "staff", "none"];
export const KIND_NAME: Record<Kind, string> = {
  courses: "Course list",
  returning: "Returning list",
  round1: "Round 1 form",
  round2: "Round 2 form",
  singapore: "Singapore form",
  placements: "Last year's placements",
  staff: "Staff list",
  none: "Not used",
};
// Without these two there is nothing to draft from. Every other kind is optional.
export const NEEDED_KINDS: Kind[] = ["courses", "round1"];
export const FORM_KINDS: Kind[] = ["round1", "round2", "singapore"];
export const FORM_FILE: Record<string, string> = { round1: "round1.xlsx", round2: "round2.xlsx", singapore: "singapore.xlsx" };

export interface Field { key: string; label: string; need: boolean; words: string[][] }
// A workbook as the screen holds it: its first sheet with data, the header row, and the rows under it.
export interface Book { id: string; file: string; kind: Kind; head: Cell[]; rows: { n: number; cells: Cell[] }[]; cols: Record<string, number> }

const ORD = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
const NTH = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"];
const field = (key: string, label: string, need: boolean, ...words: string[][]): Field => ({ key, label, need, words });
const EMAIL = field("email", "Email", true, ["email"], ["e mail"], ["address"]);
const TIME = field("time", "Timestamp", false, ["timestamp"], ["time"], ["date"], ["submitted"]);
// The teacher's own answer to Gender, on each form and the returning list. Not needed to read the file: left out, everyone
// on it is for the office to check, since only Male or Female is placed.
const GENDER = field("gender", "Gender", false, ["gender"], ["sex"]);
const choice = (i: number, need: boolean) => field(`c${i + 1}`, `Choice ${i + 1}`, need,
  [ORD[i], "preference"], [ORD[i], "choice"], [`preference ${i + 1}`], [`choice ${i + 1}`], [NTH[i], "preference"], [NTH[i], "choice"],
  [`option ${i + 1}`], [ORD[i]], [NTH[i]]);
// Key words for each written answer the page's form files carry, by the page's own header.
const ANSWER_WORDS: Record<string, string[][]> = {
  "Enhancing Learning or Safety": [["enhanc"], ["learning"], ["safety"]],
  "Notable Priorities": [["priorit"]],
  "Final Questions or Comments": [["final"], ["question"]],
  "Additional Comments or Questions": [["additional"], ["comment"], ["anything"]],
};

export function fieldsFor(kind: Kind): Field[] {
  if (kind === "courses") {
    return [
      field("name", "Course name", true, ["course", "name"], ["course", "title"], ["name"], ["course"], ["title"], ["trip"]),
      field("code", "Course code", false, ["code"], ["course", "id"]),
      field("country", "Country", false, ["country"], ["destination"]),
      field("city", "Arrival city", false, ["city"], ["arrival"]),
      field("vendor", "Vendor", false, ["vendor"], ["provider"], ["link"]),
      field("seats", "Seats", false, ["seats"], ["seat"], ["sponsors", "needed"], ["places"]),
      field("type", "Type", false, ["type"], ["international", "or", "singapore"]),
      field("offered", "Offered", false, ["offered"], ["running"], ["runs"]),
      field("certificate", "Certificate", false, ["certificat"], ["qualification"]),
    ];
  }
  if (kind === "returning") {
    return [
      EMAIL,
      field("course", "Last year's course", true, ["prior"], ["previous"], ["course", "code"], ["trip", "code"], ["last", "year"], ["course"], ["code"], ["trip"]),
      field("answer", "Coming back?", false, ["choose"], ["repeat"], ["return"], ["coming", "back"], ["plan"], ["intend"], ["would", "like"], ["next"]),
      GENDER,
    ];
  }
  if (kind === "placements") {
    return [
      field("code", "Course code", false, ["trip", "code"], ["course", "code"], ["code"]),
      field("name", "Course name", true, ["course", "name"], ["name"], ["course"], ["trip"]),
      ...Array.from({ length: 6 }, (_, i) => field(`s${i + 1}`, `Sponsor ${i + 1}`, i === 0, ["sponsor", String(i + 1)], [ORD[i], "sponsor"], ["teacher", String(i + 1)], ...(i === 0 ? [["sponsor"], ["teacher"]] : []))),
    ];
  }
  if (kind === "staff") {
    return [EMAIL, field("name", "Name", true, ["full", "name"], ["name"], ["teacher"]), field("certificates", "Certificates", false, ["certificat"], ["qualification"])];
  }
  if (FORM_KINDS.includes(kind)) {
    const want = HEADERS[FORM_FILE[kind]];
    const n = want.filter((h) => h.startsWith("Choice ")).length;
    const answers = want.slice(2 + n).filter((h) => h !== GENDER.label);
    return [TIME, EMAIL, ...Array.from({ length: n }, (_, i) => choice(i, i === 0)), ...answers.map((h, i) => field(`a${i + 1}`, h, false, ...ANSWER_WORDS[h])), GENDER];
  }
  return [];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// A key word matches at the start of a word, so "priorit" finds "priorities"; a number must end there, so "choice 1"
// never finds "choice 10".
const holds = (header: string, word: string) => new RegExp(`(^| )${escape(loose(word))}${/\d$/.test(word) ? "(?![0-9])" : ""}`).test(header);
const scoreOf = (f: Field, header: string): number => {
  const at = f.words.findIndex((set) => set.every((w) => holds(header, w)));
  return at < 0 ? 0 : 100 - at;
};

// Remembered choices, by kind and header text: "round1|first preference" -> "c1". Set when the office picks a column.
export type Memory = Record<string, string>;
export const memoryKey = (kind: Kind, header: Cell) => `${kind}|${loose(header)}`;

// Which column holds each field, or -1. Remembered choices first, then the best key-word scores, each column used once.
export function guessColumns(kind: Kind, head: Cell[], memory: Memory = {}): Record<string, number> {
  const fields = fieldsFor(kind);
  const cols: Record<string, number> = Object.fromEntries(fields.map((f) => [f.key, -1]));
  const used = new Set<number>();
  head.forEach((h, i) => {
    const key = memory[memoryKey(kind, h)];
    if (key && key in cols && cols[key] < 0 && loose(h)) { cols[key] = i; used.add(i); }
  });
  const scored: { f: number; c: number; s: number }[] = [];
  fields.forEach((f, fi) => {
    if (cols[f.key] >= 0) return;
    head.forEach((h, c) => { const s = scoreOf(f, loose(h)); if (s) scored.push({ f: fi, c, s }); });
  });
  scored.sort((a, b) => b.s - a.s || a.f - b.f || a.c - b.c);
  for (const { f, c } of scored) {
    const key = fields[f].key;
    if (cols[key] >= 0 || used.has(c)) continue;
    cols[key] = c;
    used.add(c);
  }
  return cols;
}

// What a workbook is, from its file name and headers; "none" when nothing points anywhere.
export function guessKind(fileName: string, head: Cell[]): Kind {
  const name = loose(fileName.replace(/\.xlsx$/i, "").replace(/([a-z])(\d)/gi, "$1 $2"));
  const heads = head.map(loose).filter(Boolean);
  const any = (...words: string[]) => heads.some((h) => words.some((w) => holds(h, w)));
  const named = (...words: string[]) => words.some((w) => holds(name, w));
  const score: Record<Kind, number> = { courses: 0, returning: 0, round1: 0, round2: 0, singapore: 0, placements: 0, staff: 0, none: 0 };
  const choices = heads.filter((h) => /(^| )(preference|choice|option)( |$)/.test(h) || ORD.some((o) => holds(h, o) && (holds(h, "preference") || holds(h, "choice")))).length;
  const hasEmail = any("email", "e mail");
  if (named("offering", "courses", "course list", "trips")) score.courses += 3;
  if (named("repeat", "repeating", "returning", "return")) score.returning += 3;
  if (named("round 1", "first round", "r 1")) score.round1 += 3;
  if (named("round 2", "second round", "r 2")) score.round2 += 3;
  if (named("singapore", "sg", "local")) score.singapore += 3;
  if (named("placement", "placements", "allocation", "final")) score.placements += 3;
  if (named("staff", "hr", "teachers", "directory", "faculty")) score.staff += 3;
  if (named("international")) { score.round1 += 1; score.round2 += 1; }
  if (hasEmail && choices) {
    if (choices >= 6) score.round1 += 2;
    else if (choices === 5) score.singapore += 2;
    else score.round2 += 2;
    for (const k of FORM_KINDS) score[k] += 1;
  }
  if (any("sponsor")) score.placements += 4;
  if (hasEmail && !choices && any("prior", "previous", "repeat", "choose", "return")) score.returning += 4;
  if (!hasEmail && any("vendor", "country", "city", "seats", "destination")) score.courses += 4;
  if (hasEmail && !choices && any("name") && !any("prior", "previous", "repeat", "choose")) score.staff += 3;
  const best = KINDS.reduce((a, b) => (score[b] > score[a] ? b : a), "none" as Kind);
  return score[best] > 0 ? best : "none";
}

const blank = (v: unknown) => v === null || v === undefined || String(v).trim() === "";
// The first sheet with data; its header row is the first row with two or more cells filled in (a title row above it is
// passed over). Rows under it that are empty are left out; n is the sheet row number.
export function toBook(id: string, file: string, sheets: Sheet[], memory: Memory = {}): Book {
  const sheet = sheets.find((s) => s.rows.some((r) => r.some((c) => !blank(c)))) ?? { name: "", rows: [] };
  let at = sheet.rows.findIndex((r) => r.filter((c) => !blank(c)).length >= 2);
  if (at < 0) at = sheet.rows.findIndex((r) => r.some((c) => !blank(c)));
  const head = at < 0 ? [] : sheet.rows[at].map((c) => (blank(c) ? "" : c));
  const rows = at < 0 ? [] : sheet.rows.slice(at + 1).map((cells, i) => ({ n: at + i + 2, cells })).filter((r) => r.cells.some((c) => !blank(c)));
  const kind = guessKind(file, head);
  return { id, file, kind, head, rows, cols: guessColumns(kind, head, memory) };
}

// The first value under a column, to show beside it, so the office sees what the column holds.
export function sample(book: Book, col: number): string {
  if (col < 0) return "";
  const v = book.rows.map((r) => r.cells[col]).find((c) => !blank(c));
  if (v === undefined || v === null) return "";
  return v instanceof Date ? v.toISOString().slice(0, 10) : String(v).trim();
}

// 0 -> A, 25 -> Z, 26 -> AA, as Excel names columns.
export const letter = (i: number): string => (i >= 26 ? letter(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));

// Needed fields of a book with no column, by label.
export const missingColumns = (book: Book): string[] => fieldsFor(book.kind).filter((f) => f.need && (book.cols[f.key] ?? -1) < 0).map((f) => f.label);
