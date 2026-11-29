// Words the screens share, worked out from the draft as it is now.
import { Mock } from "../state.js";
import type { Flag, Option } from "../types";

export const many = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
// A History line's day and time: versions made on different days must not look alike.
export const whenOf = (iso: string) => `${new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" })} ${new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
export const who = (id: string) => `${id} ${Mock.label(id)}`;

export function shortNeed(text: string) {
  const m = text.match(/Needs sponsors: (\d+) of (\d+)/);
  return m ? `Needs ${many(Number(m[2]) - Number(m[1]), "sponsor")}` : text;
}
export function worst(cid: string): Flag | null {
  const f = Mock.courseFlags(cid);
  return f.find((x) => x.level === "needs") || f[0] || null;
}
export function longChoice(id: string, c: string) {
  const t = Mock.teacher(id);
  if (t.returning && t.returningCourse === c) return "Returning sponsor";
  if (!t.submitted) return "No form received";
  return Mock.choiceText(id, c);
}
export function teacherOrder(id: string) {
  const t = Mock.teacher(id), c = Mock.placedOn(id);
  if (!c) return 1000;
  if (t.returning && t.returningCourse === c) return -1;
  const ch = Mock.choice(id, c);
  return ch ? ch.rank : 100;
}
export const warns = (o: Option) => o.warn.map((x) => x.replace("This course is full", "Full").replace(" on file", "")).join(", ").replace(/, (\w)/g, (_, c: string) => `, ${c.toLowerCase()}`);

// The opened card's word budget (seed/measure.cjs, detail).
export const PANEL_WORDS = 60;
// Words in the given pieces of text, each piece between tags, counted the way measure.cjs counts them: a piece's & < > and "
// are written out as entities in the page's markup, so each one splits a word.
export const wordsIn = (pieces: string[]) => pieces.map((p) => p.replace(/[&<>"]/g, " ")).join(" ").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
