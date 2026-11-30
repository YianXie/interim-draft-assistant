// The top bar and the bottom line, around every screen of a built draft.
import { act, ui, view, type Tab } from "./controller";
import { DocsLink, RepoLink } from "./Files";
import { Mock } from "../state.js";

export function TopBar() {
  const s = Mock.summary(), n = Mock.todo().length;
  const running = Mock.courses().filter((c) => Mock.sponsors(c.id).length).length;
  const tab = (id: Tab, text: string) => (
    <button className="tab" role="tab" data-tab={id} data-k={`tab-${id}`} aria-selected={view.tab === id} onClick={() => act.tab(id)}>{text}</button>
  );
  return (
    <div className="wrap bar" data-result="" data-placed={s.placed} data-running={running}>
      {" "}<div className="brand">Interim Draft Assistant</div>
      {" "}<div className="tabs" role="tablist">{tab("todo", n ? `To do ${n}` : "To do")}{tab("teachers", "Teachers")}{tab("courses", "Courses")}</div>
      {" "}<div className="right">
        {" "}<button className="switch" role="switch" data-names="" data-k="names" aria-checked={Mock.state.namesOn} onClick={act.names}>Show names <span className="track"><span className="knob"></span></span></button>
        {" "}<button className="plain" data-download="" data-k="download" title={Mock.state.namesOn ? "Download with names" : "Download with T numbers"} onClick={act.download}>Download<span aria-live="polite">{ui.downloadFailed ? " failed" : ""}</span></button>
        {" "}<RepoLink withText={false} />
        {" "}</div></div>
  );
}

// The saved line: the newest version on disk in data-version, whatever the line says.
function Saved() {
  const { savedVersion } = ui;
  const text = ui.loadFailed || ui.saveFailed ? "Not saved" : savedVersion === null ? "" : savedVersion === Mock.state.version ? "Saved in this browser" : "";
  return <span role="status" data-saved="" data-version={savedVersion ?? undefined}>{text}</span>;
}

export function BottomLine() {
  return (
    <div className="wrap"><Saved />
      {" "}{Mock.canUndo() ? <button className="link" data-act="undo" data-k="un" onClick={act.undo}>Undo</button> : null}
      {" "}<button className="link" data-act="open" data-to="forms" data-k="forms" onClick={() => act.open("forms")}>Add forms</button>
      {" "}<button className="link" data-act="open" data-to="history" data-k="hist" onClick={() => act.open("history")}>History</button>
      {" "}<DocsLink cls="link docs-link" /></div>
  );
}
