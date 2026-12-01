// Types for state.js, which stays plain JavaScript: Node tests and tools import it as it is.
import type { Asked, Course, Flag, LastYear, Option, Pair, Pref, School, Snapshot, Teacher, TodoItem } from "./types";

export interface MockState {
  listeners: (() => void)[];
  snapListeners: ((snap: Snapshot) => void)[];
  placements: Record<string, string | null>;
  moved: Map<string, string | null>;
  left: Set<string>;
  short: Set<string>;
  namesOn: boolean;
  version: number;
  savedAt: string;
  history: Snapshot[];
}

export interface Summary {
  teachers: number; responded: number; placed: number; notPlaced: number; ranked: number; top3: number;
  returning: number; coursesRunning: number; coursesStaffed: number; coursesShort: number; version: number; savedAt: string;
}

export interface MockApi {
  state: MockState;
  school(): School;
  on(fn: () => void): number;
  onSnapshot(fn: (snap: Snapshot) => void): number;
  init(school: School, snapshots?: Snapshot[]): void;
  build(draft: Record<string, string | null>): void;
  teacher(id: string): Teacher;
  course(id: string): Course;
  teachers(): Teacher[];
  courses(): Course[];
  allCourses(): Course[];
  label(id: string): string;
  contact(id: string): string;
  placedOn(tid: string): string | null;
  sponsors(cid: string): string[];
  seatsLeft(cid: string): number;
  choice(tid: string, cid: string): Pref | null;
  choiceText(tid: string, cid: string): string;
  past(): { unmatched: unknown[] } | null;
  lastYear(tid: string): LastYear | null;
  lastYearLine(tid: string): string;
  thisYear(tid: string): string;
  fit(): boolean;
  fitLine(tid: string): string;
  fitSearch(tid: string): string;
  fitTags(tid: string): string[];
  status(cid: string): string;
  reason(tid: string): string;
  teacherFlags(tid: string): Flag[];
  courseFlags(cid: string): Flag[];
  noCert(tid: string): string;
  todo(): TodoItem[];
  done(): TodoItem[];
  summary(): Summary;
  optionsFor(tid: string): Option[];
  whoAsked(cid: string): Asked[];
  othersQualify(cid: string): boolean;
  move(tid: string, cid: string | null): void;
  leave(tids: string[]): void;
  leaveShort(cid: string): void;
  addForms(school: School, pairs: Pair[], rounds: string[], senders: string[]): void;
  undo(): void;
  canUndo(): boolean;
  restore(version: number): void;
  setNames(on: boolean): void;
  describe(snap: Snapshot): string;
  handOff(): string[];
  history(): Snapshot[];
}

export const Mock: MockApi;
