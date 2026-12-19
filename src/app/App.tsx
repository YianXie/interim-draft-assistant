// The whole page. Start until a draft is built; then the top bar in #top, a screen in #main and the bottom line in #done.
import { useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { top_, ui, view } from "./controller";
import { Start } from "./Start";
import { BottomLine, TopBar } from "./Bars";
import { FrameView } from "./Cards";
import { TodoHome } from "./Todo";
import { CoursesHome, TeachersHome } from "./Lists";
import { Import } from "./Import";

export function App({ head, done }: { head: HTMLElement; done: HTMLElement }) {
  const onDraft = ui.phase === "draft";
  useLayoutEffect(() => { head.hidden = done.hidden = !onDraft; });
  if (!onDraft) return ui.phase === "loading" ? null : ui.phase === "import" ? <Import /> : <Start />;
  const f = top_();
  return (
    <>
      {createPortal(<TopBar />, head)}
      {f ? <FrameView f={f} /> : view.tab === "todo" ? <TodoHome /> : view.tab === "courses" ? <CoursesHome /> : <TeachersHome />}
      {createPortal(<BottomLine />, done)}
    </>
  );
}
