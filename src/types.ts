// The shapes the page works with, as src/import.ts and src/state.ts make them. Types only: nothing here runs.
export type Round = "Round 1" | "Round 2" | "Singapore";

export interface Pref { course: string; rank: number; round: Round }
export interface FitRow { course: string | null; kind: string; fact: string; quote: string }
export interface LastYear { result: string; rank?: number | null; round?: Round | null }

export interface Teacher {
  id: string;
  name: string;
  email: string;
  returning: boolean;
  returningCourse: string | null;
  submitted: boolean;
  certificates: string[];
  prefs: Pref[];
  fit?: FitRow[];
  lastYear?: LastYear | null;
  // Male or Female when every Gender answer they gave says so; null otherwise, and then the draft never places them.
  // Absent on an upload saved before the column was added, which reads as null.
  gender?: "Male" | "Female" | null;
  // Each Gender answer, by where it was given: "returning", "Round 1", "Round 2" or "Singapore".
  genderAnswers?: Record<string, GenderAnswer>;
}
export type GenderAnswer = "Male" | "Female" | "Other";

export interface Course { id: string; name: string; kind: string; seats: number; running: boolean; needs: string | null }

export interface School {
  courses: Course[];
  teachers: Teacher[];
  fit?: boolean;
  past?: { unmatched: string[] };
}

export type Pair = [string, string];

export interface Snapshot {
  version: number;
  prev: number | null;
  when: string;
  event: { type: string; [k: string]: unknown };
  placements: Record<string, string | null>;
  moved: [string, string | null][];
  left: string[];
  short?: string[]; // absent in versions saved before courses could be left short
}

export interface Flag { level: "needs" | "check" | "info"; text: string }

export type TodoItem =
  | { kind: "course"; cid: string }
  | { kind: "teacher"; tid: string }
  | { kind: "noForm"; tids: string[] };

export interface Option { cid: string; name: string; kind: string; choice: string; rank: number; seats: string; warn: string[] }
export interface Asked { tid: string; choice: string; placedHere: boolean; placedOn: string }

// A file as the page holds it: a name, and its bytes read later.
export interface NamedFile { name: string; arrayBuffer: () => Promise<ArrayBuffer> }
export interface HeldFile { name: string; bytes: Uint8Array }
export type Slots = Record<string, string>;

// One cell of a workbook as src/xlsx.ts reads and writes it, and one sheet: its name and its rows.
export type Cell = string | number | boolean | Date | null;
export interface Sheet { name: string; rows: Cell[][] }
