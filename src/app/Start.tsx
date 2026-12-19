// Start: drop or choose the files, see a line about each, and Build.
import type { ReactNode } from "react";
import { act, canBuild, KNOWN, ui } from "./controller";
import { DocsLink, RepoLink, SlotRow } from "./Files";
import { SLOTS, PAST_SLOTS, FIT } from "../import.ts";

function StartTabs() {
  const { slots } = ui;
  const added = PAST_SLOTS.filter((n) => slots[n] && !slots[n].endsWith("file not added")).length;
  const wrong = PAST_SLOTS.some((n) => slots[n] && slots[n] !== "ready" && !slots[n].endsWith("file not added"));
  // One to three of the four lock Build as surely as a refused file, so both are red on the tab whichever tab is open.
  const note = wrong ? <span className="need">needs a look</span> : added ? <span className={added < 4 ? "need" : "q"}>{`${added} of 4`}</span> : <span className="q">optional</span>;
  const tab = (id: "now" | "past", text: ReactNode) => (
    <button className="tab" role="tab" data-start-tab={id} data-k={`start-${id}`} aria-selected={ui.startTab === id} onClick={() => act.startTab(id)}>{text}</button>
  );
  return <div className="tabs start-tabs" role="tablist">{tab("now", "This year")}{tab("past", <>{"Last year "}{note}</>)}</div>;
}

export function Start() {
  const { slots, startTab } = ui;
  const others = Object.keys(slots).filter((n) => !KNOWN.includes(n));
  // fit.xlsx is optional and never holds up Build: a placeholder after the six until it is added. Its row makes the panel
  // one row longer, so the panel's rows sit closer, and a short window that scrolls to Build still shows the heading.
  const six = SLOTS.filter((n) => slots[n]);
  const fitRow = six.length === SLOTS.length;
  const now = [...six, ...(fitRow ? [FIT] : []), ...others.filter((n) => slots[n])];
  const past = PAST_SLOTS;
  return (
    <>
      <div className="narrow drop" data-drop="">
        {" "}<h1 className="big" aria-live={ui.phase === "building" || ui.buildFailed ? "polite" : undefined} data-big="">{ui.buildFailed ? "Couldn't build a draft from these files" : startTab === "now" ? "Drop this year's files here" : "Drop last year's four files here"}</h1>
        {" "}<div className="links"><label className="link choose">Choose files<input type="file" multiple accept=".xlsx,.zip" data-k="files" onChange={(e) => act.files(e.target)} /></label>
        {" "}<button className="link sample" data-act="sample" onClick={act.sample}>Use sample data</button>
        {" "}<a className="link sample-zip" data-k="sample-zip" href={`sample/${startTab === "now" ? "sample-this-year.zip" : "sample-last-year.zip"}`} download>Download sample data</a>
        {" "}<button className="link" data-act="import" data-k="import" onClick={act.importer}>Import office files</button></div>
        {" "}<StartTabs />
        {" "}<div className={`gap${fitRow ? " tight" : ""}`} data-rows="" aria-live="polite" data-start-panel="now" hidden={startTab !== "now"}>
          {" "}<p className="q intro">Needed every year. round2.xlsx and singapore.xlsx are optional, since those forms come after Round 1: a form file left out counts as nobody having sent that form.</p>
          {" "}{now.map((n) => <SlotRow key={n} name={n} />)}</div>
        {" "}<div className="gap" data-rows="" aria-live="polite" data-start-panel="past" hidden={startTab !== "past"}>
          {" "}<p className="q intro">Optional: add all four or none. With them, each teacher's result last year is on their card and in the download, and anyone who got none of their choices last year is put on a top-4 choice first where the rules allow.</p>
          {" "}{past.map((n) => <SlotRow key={n} name={n} />)}</div>
        {" "}<div className="acts"><button className="btn fill" aria-live="polite" data-act="build" data-k="build" disabled={!canBuild()} onClick={act.build}>{ui.phase === "building" ? "Building" : "Build"}</button></div>
        {" "}</div>
      {" "}<p className="narrow repo-line"><DocsLink cls="docs-link" /><RepoLink withText /></p>
    </>
  );
}
