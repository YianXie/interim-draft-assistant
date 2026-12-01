// To do: what needs the office, one item open, every item listed beside it.
import { act, view } from "./controller";
import { CourseBody, NoFormBody, TeacherBody } from "./Cards";
import { many, shortNeed, worst } from "./text";
import { Mock } from "../state.ts";
import type { TodoItem } from "../types";

export function BigLine() {
  const n = Mock.todo().length;
  return <h1 className="big" data-big="">{n ? `${many(n, "thing")} need${n === 1 ? "s" : ""} you` : "Nothing needs you"}</h1>;
}

function TodoBody({ item }: { item: TodoItem }) {
  if (item.kind === "course") return <CourseBody cid={item.cid} />;
  return item.kind === "teacher" ? <TeacherBody id={item.tid} /> : <NoFormBody tids={item.tids} />;
}
// One line and a preview per To do item, for the side list beside the open item.
function todoPreview(item: TodoItem): [string, string] {
  if (item.kind === "course") {
    const f = worst(item.cid);
    return [Mock.course(item.cid).name, f ? shortNeed(f.text) : ""];
  }
  if (item.kind === "teacher") return [Mock.label(item.tid), "Not placed"];
  return ["No form", item.tids.length === 1 ? "1 person" : `${item.tids.length} people`];
}
// The open items and the ones already dealt with, in the order the To do lists them: courses, people with a form, then No form.
function navOrder(list: TodoItem[]): { item: TodoItem; n: number | null }[] {
  const cs = Mock.courses().map((c) => c.id), ts = Mock.teachers().map((t) => t.id);
  const at = (i: TodoItem) => i.kind === "course" ? cs.indexOf(i.cid) : i.kind === "teacher" ? cs.length + ts.indexOf(i.tid) : cs.length + ts.length;
  const all = [...list.map((item, i) => ({ item, n: i as number | null })), ...Mock.done().map((item) => ({ item, n: null }))];
  return all.sort((a, b) => at(a.item) - at(b.item));
}
// An item already dealt with stays where it was, its number now a check, and can no longer be picked.
function TodoNav({ list }: { list: TodoItem[] }) {
  return (
    <nav className="todo-nav" aria-label="To do list" data-rows="">{navOrder(list).map(({ item, n }) => {
      const [name, preview] = todoPreview(item);
      if (n === null) return (
        <div key={`d-${item.kind}-${"cid" in item ? item.cid : "tid" in item ? item.tid : ""}`} className="todo-item todo-done">
          {" "}<span className="todo-n" role="img" aria-label="Done">{"\u2713"}</span><span className="todo-text"><span>{name}</span></span></div>
      );
      return (
        <button key={n} className={`todo-item${item.kind === "noForm" ? "" : " need-item"}`} data-act="pick" data-i={n} data-k={`ti-${n}`} aria-current={n === view.idx ? "true" : undefined} onClick={() => act.pick(n)}>
          {" "}<span className="todo-n">{n + 1}</span><span className="todo-text"><span>{name}</span><small className="q">{preview}</small></span></button>
      );
    })}</nav>
  );
}

export function TodoHome() {
  const list = Mock.todo(), s = Mock.summary(), side = list.length + Mock.done().length > 1;
  view.idx = list.length ? view.idx % list.length : 0;
  const body = list.length ? (
    <section className="card" data-panel="" data-rows="">
      {" "}{list.length > 1 ? <button className="link nextbtn" data-act="next" data-k="nx" onClick={act.next}>Next</button> : null}
      {" "}<TodoBody item={list[view.idx]} /></section>
  ) : null;
  return (
    <div className={`home${side ? " todo-layout" : ""}`}><div className="narrow"><BigLine />
      {" "}<p className="sub">{`best draft found\u2002${s.placed} of ${s.teachers} teachers placed`}</p>{body}</div>{side ? <TodoNav list={list} /> : null}</div>
  );
}
