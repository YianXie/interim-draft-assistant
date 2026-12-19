// Replaces each teacher's name and email in the six with an ID made from their email, and empties the written answers,
// so the six can be shared and shown. The key rows tie each ID back to the email, the name and the answers taken out.
// Works on row arrays (header first), as readBook gives them; nothing here reads or writes a file.
import { createHmac } from "node:crypto";
import { GENDER, HEADERS, SLOTS } from "../../src/import.ts";
import type { Cell } from "../../src/types.ts";

// Every written-answer column in the forms: whatever is under a form header after the choices, except Gender, which the
// draft reads and which names nobody, so it stays.
const ANSWERS = Object.fromEntries(SLOTS.map((file) => {
  const head = HEADERS[file];
  const last = head.findLastIndex((h) => h.startsWith("Choice "));
  return [file, last < 0 ? [] : head.slice(last + 1).filter((h) => h !== GENDER)];
}));

const blank = (v: unknown): boolean => v === null || v === undefined || String(v).trim() === "";
const text = (v: unknown): string => (blank(v) ? "" : String(v).trim());
// The same email is the same teacher whatever its letter case or spacing, as on Start.
const normEmail = (v: unknown): string => text(v).toLowerCase();

// The ID is a keyed hash of the email: the same secret gives the same ID, and without the secret an email list cannot
// be hashed to find who is who. 10 hex characters, so a clash in one school is all but impossible, and checked anyway.
export const idFor = (secret: string, email: string): string => "H" + createHmac("sha256", secret).update(email).digest("hex").slice(0, 10);
export const hashedEmail = (id: string): string => `${id.toLowerCase()}@example.invalid`;

// books: { "staff.xlsx": rows, ... } for the files there are. secret: a hex string.
// Returns { files, key, answers }: files in the same shape, key rows [ID, Email, Name] and answer rows [ID, File, Question, Answer].
export type Rows = Cell[][];
export interface Hashed { files: Record<string, Rows>; key: [string, string, string][]; answers: [string, string, string, string][] }

export function hashSix(books: Record<string, Rows | undefined>, secret: string): Hashed {
  const people = new Map<string, { id: string; name: string }>(); // email -> { id, name }
  const ids = new Map<string, string>(); // id -> email
  const person = (email: string): { id: string; name: string } => {
    if (!people.has(email)) {
      const id = idFor(secret, email);
      if (ids.has(id) && ids.get(id) !== email) throw new Error(`two emails gave the same ID ${id}; run again with a new key`);
      ids.set(id, email);
      people.set(email, { id, name: "" });
    }
    return people.get(email)!;
  };

  const files: Record<string, Rows> = {}, answers: Hashed["answers"] = [];
  for (const file of SLOTS) {
    const rows = books[file];
    if (!rows) continue;
    const [head = [], ...body] = rows;
    const headText = head.map(text);
    const at = (h: string) => headText.indexOf(h);
    const emailAt = at("Email"), nameAt = file === "staff.xlsx" ? at("Name") : -1;
    const answerAt = ANSWERS[file].map((h): [string, number] => [h, at(h)]).filter(([, i]) => i >= 0);
    files[file] = [head, ...body.map((cells) => {
      const out = [...cells];
      if (emailAt < 0) return out;
      const email = normEmail(cells[emailAt]);
      if (!email) return out;
      const p = person(email);
      out[emailAt] = hashedEmail(p.id);
      if (nameAt >= 0) {
        if (text(cells[nameAt])) p.name = text(cells[nameAt]);
        out[nameAt] = p.id;
      }
      for (const [h, i] of answerAt) {
        if (!blank(cells[i])) answers.push([p.id, file, h, text(cells[i])]);
        out[i] = "";
      }
      return out;
    })];
  }
  const key = [...people].map(([email, p]): [string, string, string] => [p.id, email, p.name]).sort((a, b) => a[0].localeCompare(b[0]));
  return { files, key, answers };
}
