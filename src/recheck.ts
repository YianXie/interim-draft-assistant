// A plain re-check of every rule on a draft. Imports nothing, least of all the solver.
// pairs is a list of [tid, cid], so one teacher placed twice stays visible.
import type { Pair, School } from "./types";

export interface Problem { code: string; id: string }

export function recheck(school: School, pairs: Pair[]): Problem[] {
  const out: Problem[] = [];
  const teachers = new Map(school.teachers.map((t) => [t.id, t]));
  const courses = new Map(school.courses.map((c) => [c.id, c]));
  const placed = new Map<string, number>(), filled = new Map<string, string[]>();
  for (const [t, c] of pairs) {
    placed.set(t, (placed.get(t) ?? 0) + 1);
    filled.set(c, [...(filled.get(c) ?? []), t]);
  }
  for (const [t, n] of placed) if (n > 1) out.push({ code: "ONE_COURSE", id: t });
  for (const [t, c] of pairs) {
    const teacher = teachers.get(t), course = courses.get(c);
    if (!course || !course.running) { out.push({ code: "NOT_OFFERED", id: c }); continue; }
    if (!teacher) { out.push({ code: "NOT_A_TEACHER", id: t }); continue; }
    // Anyone who sent a form, even a blank one, goes only on a course they listed or the one they return to.
    if ((teacher.submitted || teacher.prefs.length) && !teacher.prefs.some((p) => p.course === c) && teacher.returningCourse !== c) out.push({ code: "NOT_RANKED", id: t });
    if (course.needs && !teacher.certificates.includes(course.needs)) out.push({ code: "CERTIFICATE", id: t });
    // Only a Male or Female teacher is placed; a returning sponsor stays on their own course whatever their answer.
    if (teacher.gender !== "Male" && teacher.gender !== "Female" && teacher.returningCourse !== c) out.push({ code: "GENDER", id: t });
  }
  for (const t of school.teachers) {
    if (t.returning && t.returningCourse && !(filled.get(t.returningCourse) ?? []).includes(t.id)) out.push({ code: "RETURNING_MOVED", id: t.id });
  }
  for (const course of school.courses) {
    const here = filled.get(course.id) ?? [];
    if (here.length > course.seats) out.push({ code: "OVER_SEATS", id: course.id });
    const hasReturning = school.teachers.some((t) => t.returning && t.returningCourse === course.id);
    // A course that runs has a Male and a Female sponsor, unless a returning sponsor keeps it running anyway, or it has one
    // seat, which cannot hold both. One already short of its seats is found once, as short.
    const has = (g: string) => here.some((t) => teachers.get(t)?.gender === g);
    if (here.length && here.length < course.seats && !hasReturning) out.push({ code: "UNDER_SEATS", id: course.id });
    else if (here.length && course.seats >= 2 && !hasReturning && (!has("Male") || !has("Female"))) out.push({ code: "MIX", id: course.id });
  }
  return out;
}

// Problems in allPairs that keptPairs alone did not already have, matched by code and id.
export function newProblems(school: School, keptPairs: Pair[], allPairs: Pair[]): Problem[] {
  const had = new Set(recheck(school, keptPairs).map((p) => p.code + "|" + p.id));
  return recheck(school, allPairs).filter((p) => !had.has(p.code + "|" + p.id));
}
