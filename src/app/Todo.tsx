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
function TodoNav({ list }: { list: TodoItem[] }) {
  return (
    <nav className="todo-nav" aria-label="To do list" data-rows="">{list.map((item, i) => {
      const [name, preview] = todoPreview(item);
      return (
        <button key={i} className={`todo-item${item.kind === "noForm" ? "" : " need-item"}`} data-act="pick" data-i={i} data-k={`ti-${i}`} aria-current={i === view.idx ? "true" : undefined} onClick={() => act.pick(i)}>
          {" "}<span className="todo-n">{i + 1}</span><span className="todo-text"><span>{name}</span><small className="q">{preview}</small></span></button>
      );
    })}</nav>
  );
}

export function TodoHome() {
  const list = Mock.todo(), s = Mock.summary();
  view.idx = list.length ? view.idx % list.length : 0;
  const body = list.length ? (
    <section className="card" data-panel="" data-rows="">
      {" "}{list.length > 1 ? <button className="link nextbtn" data-act="next" data-k="nx" onClick={act.next}>Next</button> : null}
      {" "}<TodoBody item={list[view.idx]} /></section>
  ) : null;
  return (
    <div className={`home${list.length > 1 ? " todo-layout" : ""}`}><div className="narrow"><BigLine />
      {" "}<p className="sub">{`best draft found\u2002${s.placed} of ${s.teachers} teachers placed`}</p>{body}</div>{list.length > 1 ? <TodoNav list={list} /> : null}</div>
  );
}
