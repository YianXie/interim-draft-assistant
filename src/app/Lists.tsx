// The Courses and Teachers lists: a search box, headers that sort, and one row each.
import { useLayoutEffect, useRef } from "react";
import { act, byId, renderCount, sortOf, view, type List } from "./controller";
import { BigLine } from "./Todo";
import { shortNeed, teacherOrder, who, worst } from "./text";
import { Mock } from "../state.js";
import { RESULT_LABEL } from "../past.js";
import type { Course, Teacher } from "../types";

interface Col<T> { key: string; label: string; val: (x: T) => string | number }

// The box holds what was typed. Each time the page is drawn afresh it is set from view.q, value attribute included, so
// turning names off empties it; while the office types it is left alone.
function Tools({ which }: { which: List }) {
  const box = useRef<HTMLInputElement>(null), drawn = useRef(-1);
  useLayoutEffect(() => {
    if (drawn.current === renderCount()) return;
    drawn.current = renderCount();
    // The value first, through the setter React watches, so React knows what the box holds and hears the next change.
    const el = box.current!, q = view.q[which];
    if (el.value !== q) el.value = q;
    el.setAttribute("value", q);
  });
  return (
    <div className="tools"><input ref={box} className="search" type="search" placeholder="Search" aria-label="Search" data-search={which} data-k={`${which}-q`} onChange={(e) => act.search(which, e.target.value)} /></div>
  );
}
// Header cells that sort the list. A blank value always goes last; ties keep the list's own order (sort is stable).
const ABC = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
function sorted<T>(which: List, list: T[], cols: Col<T>[]) {
  const s = sortOf(which), col = s && cols.find((c) => c.key === s.key);
  if (!s || !col) return list;
  const vals = new Map(list.map((x) => [x, col.val(x)]));
  const blank = (v: unknown) => v === "" || v == null;
  return [...list].sort((a, b) => {
    const x = vals.get(a)!, y = vals.get(b)!;
    if (blank(x) || blank(y)) return Number(blank(x)) - Number(blank(y));
    return s.dir * (typeof x === "number" ? x - (y as number) : ABC.compare(x as string, y as string));
  });
}
function HeadCells<T>({ which, cols }: { which: List; cols: Col<T>[] }) {
  const s = sortOf(which);
  return cols.map((c) => {
    const on = !!s && s.key === c.key, arrow = on ? (s.dir > 0 ? "↑" : "↓") : "↕";
    return (
      <span key={c.key}><button className={`sort${on ? " on" : ""}`} data-sort={which} data-key={c.key} data-k={`sort-${which}-${c.key}`} aria-pressed={on ? "true" : undefined} onClick={() => act.sort(which, c.key)}>{c.label}<span className="arrow" aria-hidden="true">{arrow}</span></button></span>
    );
  });
}
// What the search matches on each row, as the office typed it; a row that does not match is hidden.
const searchOf = (which: List) => {
  const q = (view.q[which] || "").trim().toLowerCase();
  return { q, shown: (text: string) => !q || text.toLowerCase().includes(q) };
};
// No matches, only while something is typed and no row matches it.
const Empty = ({ q, rows, shown }: { q: string; rows: { q: string }[]; shown: (text: string) => boolean }) => (
  <div className="row q" data-empty="" hidden={!q || rows.some((r) => shown(r.q))}>No matches</div>
);

const weight = (c: Course) => { const f = worst(c.id); return !f ? 2 : f.level === "needs" ? 0 : 1; };
const COURSE_COLS: Col<Course>[] = [
  { key: "code", label: "Code", val: (c) => c.id },
  { key: "name", label: "Course", val: (c) => c.name },
  { key: "sponsors", label: "Sponsors", val: (c) => Mock.sponsors(c.id).map((t) => Mock.label(t)).join(" ") },
  // Needs first, then other notes, then nothing to say; by name within each, as the list opens.
  { key: "status", label: "Status", val: weight },
];
const TEACHER_COLS: Col<Teacher>[] = [
  { key: "name", label: "Teacher", val: (t) => Mock.label(t.id) },
  { key: "code", label: "Code", val: (t) => Mock.placedOn(t.id) || "" },
  { key: "course", label: "Course", val: (t) => { const c = Mock.placedOn(t.id); return c ? Mock.course(c).name : ""; } },
  { key: "tags", label: "Tags", val: (t) => Mock.fitTags(t.id).join(" ") },
];

export function CoursesHome() {
  const list = sorted("courses", [...Mock.courses()].sort((a, b) => weight(a) - weight(b) || a.name.localeCompare(b.name)), COURSE_COLS);
  const { q: typed, shown } = searchOf("courses");
  const rows = list.map((c) => {
    const sp = Mock.sponsors(c.id);
    return { c, f: worst(c.id), sp, q: c.id + " " + c.name + " " + sp.map(who).join(" ") };
  });
  return (
    <>
      <BigLine /><Tools which="courses" />
      {" "}<div data-rows=""><div className="row r-course head" data-head=""><HeadCells which="courses" cols={COURSE_COLS} /></div>{rows.map(({ c, f, sp, q }) => (
        <button key={c.id} className="row r-course" data-row="" data-course={c.id} data-q={q} data-k={`c-${c.id}`} hidden={!shown(q)} onClick={() => act.course(c.id)}>
          {" "}<span className="code" data-cell="code">{c.id}</span><span data-cell="name">{c.name}</span><span className="pair">{sp.map((t) => <span key={t}>{Mock.label(t)}</span>)}</span>
          {" "}<span className={f && f.level === "needs" ? "need" : "q"}>{f ? shortNeed(f.text) : ""}</span></button>
      ))}<Empty q={typed} rows={rows} shown={shown} /></div>
    </>
  );
}

export function TeachersHome() {
  const order = Mock.state.namesOn ? (a: Teacher, b: Teacher) => teacherOrder(b.id) - teacherOrder(a.id) || byId(a, b) : byId;
  const tags = Mock.fit(), cols = tags ? TEACHER_COLS : TEACHER_COLS.slice(0, 3);
  const list = sorted("teachers", [...Mock.teachers()].sort(order), cols);
  const { q: typed, shown } = searchOf("teachers");
  const rows = list.map((t) => {
    const c = Mock.placedOn(t.id), cn = c ? Mock.course(c).name : "Not placed";
    // Search also finds last year's result, in the card's words and in the download's, and with names on what their form showed.
    const was = Mock.past() && Mock.lastYear(t.id);
    const tagList = tags ? Mock.fitTags(t.id) : [];
    const q = [who(t.id), c, cn, Mock.lastYearLine(t.id), was ? RESULT_LABEL[was.result] : "", Mock.fitSearch(t.id), ...tagList].filter(Boolean).join(" ");
    return { t, c, cn, tagList, q };
  });
  return (
    <>
      <BigLine /><Tools which="teachers" />
      {" "}<div data-rows=""><div className={`row r-teacher${tags ? " r-tags" : ""} head`} data-head=""><HeadCells which="teachers" cols={cols} /></div>{rows.map(({ t, c, cn, tagList, q }) => (
        <button key={t.id} className={`row r-teacher${tags ? " r-tags" : ""}`} data-row="" data-teacher={t.id} data-k={`t-${t.id}`} data-q={q} hidden={!shown(q)} onClick={() => act.teacher(t.id)}>
          {" "}<span data-cell="name">{Mock.label(t.id)}</span><span className="code" data-cell="code">{c ? c : ""}</span><span className={c ? "" : "need"} data-cell="course">{cn}</span>{tags ? <span className="tags" data-cell="tags">{tagList.map((x) => <span key={x} className="tag">{x}</span>)}</span> : null}</button>
      ))}<Empty q={typed} rows={rows} shown={shown} /></div>
    </>
  );
}
