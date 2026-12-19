// Import: the office's own workbooks in, the files Start reads out. Five steps, each with a green tick when it is done
// and a red number when something needs the office, and one big line saying what to do now.
import type { ReactNode } from "react";
import { act } from "./controller";
import { imp, importAct, problems, settled, STEPS } from "./importer.ts";
import type { Step } from "./importer.ts";
import { FORM_FILE, KINDS, KIND_NAME, NEEDED_KINDS, fieldsFor, letter, sample } from "../importer/guess.ts";
import type { Book, Kind } from "../importer/guess.ts";
import type { CourseOut, Group, Item } from "../importer/settle.ts";

const plural = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

// The three marks the screen uses: done (green tick), needs you (red), and not needed (grey dash).
type Mark = "ok" | "need" | "off";
const Tick = () => <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const Bang = () => <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 3.5v5.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /><circle cx="8" cy="12.3" r="1.3" fill="currentColor" /></svg>;
const Dash = () => <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 8h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
const MARK_LABEL: Record<Mark, string> = { ok: "Done", need: "Needs you", off: "Not needed" };
const Dot = ({ m }: { m: Mark }) => <span className={`mark m-${m}`} role="img" aria-label={MARK_LABEL[m]}>{m === "ok" ? <Tick /> : m === "need" ? <Bang /> : <Dash />}</span>;

function StepBar() {
  const p = problems();
  return (
    <ol className="steps" aria-label="Steps">
      {STEPS.map((name, i) => {
        const n = p[i as Step];
        // A step after one that still needs the office is not done yet, so it shows no tick.
        const ahead = STEPS.slice(0, i).some((_, j) => p[j as Step] > 0);
        const mark: Mark = n && i < 4 ? "need" : ahead || (i === 4 && n) ? "off" : "ok";
        return (
          <li key={name}>
            <button className={`step${imp.step === i ? " on" : ""} s-${mark}`} data-step={i} data-k={`step-${i}`} aria-current={imp.step === i ? "step" : undefined} onClick={() => importAct.step(i as Step)}>
              <span className="step-n">{mark === "ok" ? <Tick /> : mark === "need" ? n : i + 1}</span>
              <span>{name}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// The one line that says what to do on this step.
function heading(): string {
  const p = problems(), s = settled();
  switch (imp.step) {
    case 0: return !imp.books.length && !imp.unread.length ? "Drop the office's files here" : p[0] ? "Say what each file is" : "Every file is known";
    case 1: return p[1] ? `Pick ${plural(p[1], "missing column")}` : "Check each column";
    case 2: return s.missing.length ? "Finish the first two steps" : s.open ? `Answer ${plural(s.open, "question")}` : "Everything matches";
    case 3: return s.missing.length ? "Finish the first two steps" : "Check seats and courses";
    default: return !p[4] ? "Ready for Start" : "Not ready yet";
  }
}

function Choose() {
  return <label className="link choose">Choose files<input type="file" multiple accept=".xlsx,.zip" data-k="import-files" onChange={(e) => act.importFiles(e.target)} /></label>;
}

/* Step 1: what each file is. */
function FilesStep() {
  const kinds = imp.books.map((b) => b.kind);
  const twice = (k: Kind) => k !== "none" && kinds.filter((x) => x === k).length > 1;
  const left = KINDS.filter((k) => k !== "none" && !kinds.includes(k));
  return (
    <>
      <div className="drop imp-drop" data-drop="">
        <p>Course list, forms, returning list, last year's placements, staff list: any names, any order.</p>
        <div className="links"><Choose /></div>
        {imp.reading ? <p className="q" aria-live="polite">Reading</p> : null}
      </div>
      {imp.books.length || imp.unread.length ? (
        <div className="imp-list" data-rows="">
          {imp.books.map((b) => {
            const m: Mark = twice(b.kind) ? "need" : b.kind === "none" ? "off" : "ok";
            return (
              <div key={b.id} className={`row imp-file r-${m}`} data-row="" data-book={b.file}>
                <Dot m={m} />
                <span className="imp-name"><b>{b.file}</b><small className="q">{plural(b.rows.length, "row")}{twice(b.kind) ? <span className="need">{`, another file is the ${KIND_NAME[b.kind]}`}</span> : null}</small></span>
                <select className="field" aria-label={`What ${b.file} is`} data-k={`kind-${b.id}`} value={b.kind} onChange={(e) => importAct.kind(b.id, e.target.value as Kind)}>
                  {KINDS.map((k) => <option key={k} value={k}>{KIND_NAME[k]}</option>)}
                </select>
                <button className="x" aria-label={`Remove ${b.file}`} data-k={`remove-${b.id}`} onClick={() => importAct.remove(b.id)}>×</button>
              </div>
            );
          })}
          {imp.unread.map((u) => (
            <div key={u.id} className="row imp-file r-need" data-row="" data-book={u.file}>
              <Dot m="need" />
              <span className="imp-name"><b>{u.file}</b><small className="need">Not an Excel file: save it as .xlsx</small></span>
              <span />
              <button className="x" aria-label={`Remove ${u.file}`} data-k={`remove-${u.id}`} onClick={() => importAct.remove(u.id)}>×</button>
            </div>
          ))}
        </div>
      ) : null}
      {left.length ? (
        <div className="imp-left">
          <h2 className="imp-h">Not added yet</h2>
          <ul className="chips">
            {left.map((k) => <li key={k} className={NEEDED_KINDS.includes(k) ? "chip c-need" : "chip c-off"} data-left={k}>{NEEDED_KINDS.includes(k) ? <Bang /> : <Dash />}{KIND_NAME[k]}{NEEDED_KINDS.includes(k) ? " (needed)" : ""}</li>)}
          </ul>
        </div>
      ) : null}
    </>
  );
}

/* Step 2: which column holds what. */
function ColumnsStep() {
  const used = imp.books.filter((b) => b.kind !== "none");
  if (!used.length) return <Empty step={0} text="Add the files first" />;
  return (
    <>
      {used.map((b) => <BookColumns key={b.id} b={b} />)}
    </>
  );
}
function BookColumns({ b }: { b: Book }) {
  return (
    <section className="imp-card" data-columns={b.file}>
      <h2 className="imp-h">{KIND_NAME[b.kind]}<small className="q">{b.file}</small></h2>
      <div data-rows="">
        {fieldsFor(b.kind).map((f) => {
          const col = b.cols[f.key] ?? -1;
          const m: Mark = col >= 0 ? "ok" : f.need ? "need" : "off";
          const value = sample(b, col);
          return (
            <div key={f.key} className={`row imp-col r-${m}`} data-row="" data-field={f.key}>
              <Dot m={m} />
              <span className={m === "off" ? "q" : ""}>{f.label}{m === "need" ? <small className="need"> needed</small> : null}</span>
              <select className="field" aria-label={`Column for ${f.label} in ${b.file}`} data-k={`col-${b.id}-${f.key}`} value={col} onChange={(e) => importAct.column(b.id, f.key, Number(e.target.value))}>
                <option value={-1}>Not in this file</option>
                {b.head.map((h, i) => (String(h ?? "").trim() ? <option key={i} value={i}>{`${letter(i)}: ${String(h).trim().slice(0, 60)}`}</option> : null))}
              </select>
              <span className="imp-sample q" title={value}>{value ? value.slice(0, 40) : ""}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* Step 3: what the page is not sure of. */
const GROUPS: { g: Group; title: string; col: string }[] = [
  { g: "choice", title: "Course choices on the forms", col: "Which course is it?" },
  { g: "returning", title: "Returning sponsors' courses", col: "Which course this year?" },
  { g: "answer", title: "Answers on the returning list", col: "Coming back?" },
  { g: "email", title: "Emails", col: "Which teacher is it?" },
];
function MatchesStep() {
  const s = settled();
  if (s.missing.length) return <Missing />;
  if (!s.items.length) return <p className="imp-all"><Dot m="ok" />Every course, email and answer matched by itself.</p>;
  return (
    <>
      {GROUPS.map(({ g, title, col }) => {
        const list = s.items.filter((it) => it.group === g);
        if (!list.length) return null;
        const open = list.filter((it) => !isDone(it)).length;
        return (
          <section key={g} className="imp-card" data-group={g}>
            <h2 className="imp-h">{title}{open ? <small className="need">{`${open} to answer`}</small> : <small className="ok-text">done</small>}</h2>
            <div className="row imp-item imp-head" aria-hidden="true"><span /><span>Written in the files</span><span>{col}</span><span /></div>
            <div data-rows="">{list.map((it) => <ItemRow key={it.id} it={it} />)}</div>
          </section>
        );
      })}
    </>
  );
}
const isDone = (it: Item) => { const d = imp.decisions[it.id]; return !!d && it.options.some((o) => o.value === d); };
function ItemRow({ it }: { it: Item }) {
  const done = isDone(it);
  const value = done ? imp.decisions[it.id] : it.guess ?? "";
  const many = it.group === "answer" ? plural(it.count, "teacher") : it.group === "email" ? it.where : `${it.where}, ${plural(it.count, "time")}`;
  return (
    <div className={`row imp-item r-${done ? "ok" : "need"}`} data-row="" data-item={it.id}>
      <Dot m={done ? "ok" : "need"} />
      <span className="imp-said"><b>{`“${it.text}”`}</b><small className="q">{many}</small></span>
      <select className={`field${!done && it.guess ? " guessed" : ""}`} aria-label={`Answer for ${it.text}`} data-k={`item-${it.id}`} value={value} onChange={(e) => importAct.decide(it.id, e.target.value)}>
        {!it.guess || done ? <option value="" disabled>Pick one</option> : null}
        {it.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {!done && it.guess ? <button className="btn yes" data-k={`yes-${it.id}`} onClick={() => importAct.decide(it.id, it.guess!)}>Yes, that's it</button> : <span />}
    </div>
  );
}

/* Step 4: the course list as Start will read it. */
const FROM: Record<string, string> = { "last year": "last year", made: "new", set: "", default: "", file: "", list: "", form: "from the Singapore form", added: "added" };
function CoursesStep() {
  const s = settled();
  if (s.missing.length) return <Missing />;
  const types: CourseOut["type"][] = ["International", "Singapore"];
  return (
    <>
      {types.map((type) => {
        const list = s.courses.filter((c) => c.type === type);
        if (!list.length) return null;
        return (
          <section key={type} className="imp-card" data-type={type}>
            <h2 className="imp-h">{`${type} courses`}<small className="q">{`${plural(list.length, "course")}, ${list.filter((c) => c.offered).length} offered`}</small></h2>
            <div className="row imp-course imp-head" aria-hidden="true"><span>Code</span><span>Course</span><span>Seats</span><span>Offered</span></div>
            <div data-rows="">
              {list.map((c) => (
                <div key={c.name} className={`row imp-course${c.offered ? "" : " off"}`} data-row="" data-course-name={c.name}>
                  <span className="code">{c.code}{FROM[c.codeFrom] ? <small>{FROM[c.codeFrom]}</small> : null}</span>
                  <span>{c.name}{FROM[c.from] ? <small className="q">{FROM[c.from]}</small> : null}</span>
                  <span className={`seats${c.seats < 2 ? " need" : ""}`} {...(c.seats < 2 ? { "data-one-seat": "" } : {})}>
                    <input className="field" type="number" min={2} max={30} aria-label={`Seats on ${c.name}`} data-k={`seats-${c.name}`} value={c.seats}
                      onChange={(e) => { const v = e.target.value; if (/^\d+$/.test(v) && Number(v) > 0) importAct.decide(`seats:${c.name}`, v); }} />
                    {c.seatsFrom === "last year" || c.seatsFrom === "default" ? <small className="q">{c.seatsFrom === "default" ? "usual" : "last year"}</small> : null}
                  </span>
                  <label className="tick"><input type="checkbox" checked={c.offered} aria-label={`${c.name} offered`} data-k={`offered-${c.name}`} onChange={(e) => importAct.decide(`offered:${c.name}`, e.target.checked ? "yes" : "no")} /></label>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

/* Step 5: what was made, and the way to Start. */
function FinishStep() {
  const s = settled(), p = problems();
  if (p[4]) {
    const left: [Step, string][] = [];
    if (p[0]) left.push([0, `Files: ${plural(p[0], "thing")} to fix`]);
    if (p[1]) left.push([1, `Columns: ${plural(p[1], "column")} to pick`]);
    if (p[2]) left.push([2, `Matches: ${plural(p[2], "question")} to answer`]);
    if (!left.length && s.files && imp.check === null) return <p className="q" aria-live="polite">Checking the files</p>;
    return (
      <div className="imp-card" data-left="">
        {left.map(([step, line]) => (
          <button key={step} className="row imp-todo r-need" data-row="" data-k={`goto-${step}`} onClick={() => importAct.step(step)}><Dot m="need" /><span>{line}</span><span className="go">Go</span></button>
        ))}
        {(imp.check ?? []).map((line) => <p key={line} className="row imp-todo r-need" data-row=""><Dot m="need" /><span>{`Start would say: ${line}`}</span></p>)}
      </div>
    );
  }
  const forms = Object.entries(FORM_FILE).filter(([, file]) => file in s.counts.forms);
  const tiles: [number, string][] = [
    [s.courses.filter((c) => c.offered).length, "courses offered"],
    [s.counts.teachers, "teachers"],
    [s.counts.returning, "returning"],
    ...forms.map(([kind, file]): [number, string] => [s.counts.forms[file], KIND_NAME[kind as Kind].replace(" form", " forms")]),
  ];
  return (
    <>
      <ul className="tiles" data-tiles="">{tiles.map(([n, what]) => <li key={what}><b>{n}</b><span>{what}</span></li>)}</ul>
      <p className="imp-all"><Dot m="ok" />Start reads these files without a problem.</p>
      {s.notes.length ? (
        <section className="imp-card">
          <h2 className="imp-h">Good to know</h2>
          <ul className="notes">{s.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </section>
      ) : null}
      <div className="acts">
        <button className="btn fill" data-k="use-import" onClick={() => act.useImport()}>Use these files</button>
        <button className="btn" data-k="download-import" onClick={() => importAct.download()}>{imp.downloadFailed ? "Download failed, try again" : "Download as a zip"}</button>
      </div>
    </>
  );
}

function Missing() {
  return (
    <div className="imp-card" data-left="">
      {settled().missing.map((line) => <p key={line} className="row imp-todo r-need" data-row=""><Dot m="need" /><span>{line}</span></p>)}
    </div>
  );
}
function Empty({ step, text }: { step: Step; text: string }) {
  return <p><button className="link" data-k={`goto-${step}`} onClick={() => importAct.step(step)}>{text}</button></p>;
}

export function Import() {
  const body: ReactNode = [<FilesStep key="0" />, <ColumnsStep key="1" />, <MatchesStep key="2" />, <CoursesStep key="3" />, <FinishStep key="4" />][imp.step];
  const next = imp.step < 4 ? (imp.step + 1) as Step : null;
  return (
    <div className="importer" data-import="">
      <button className="link back" data-k="leave-import" onClick={act.leaveImport}>Back to Start</button>
      <h1 className="big" data-big="" aria-live="polite">{heading()}</h1>
      <StepBar />
      <div className="imp-body" data-step-body={imp.step}>{body}</div>
      {next !== null ? (
        <div className="acts imp-next">
          <button className={`btn${problems()[imp.step] ? "" : " fill"}`} data-k="next" onClick={() => importAct.step(next)}>{`Next: ${STEPS[next]}`}</button>
          {imp.step === 0 && imp.books.length ? <button className="link" data-k="clear-import" onClick={importAct.reset}>Start again</button> : null}
        </div>
      ) : null}
    </div>
  );
}
