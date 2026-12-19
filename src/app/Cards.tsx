// The opened items: a teacher, a course, who asked, a move, History and Add forms. The To do list shows the same bodies.
import { createContext, Fragment, useContext, type ReactNode } from "react";
import { act, byId, canAdd, ui, type Frame } from "./controller";
import { SlotRow } from "./Files";
import { longChoice, many, PANEL_WORDS, warns, whenOf, wordsIn } from "./text";
import { Mock } from "../state.ts";
import { LATER } from "../import.ts";
import type { Asked } from "../types";

const Card = ({ children }: { children: ReactNode }) => <section className="card" data-panel="">{children}</section>;
export const Back = () => <button className="link back" data-act="back" data-k="back" onClick={act.back}>Back</button>;
// An opened card has no big line above it, so there its title is the page's top heading. It stays an h2 for the styles,
// the tests and the focus that look for one; only its level is told to assistive technology.
const Opened = createContext(false);
export const Title = ({ children }: { children: ReactNode }) => {
  const top = useContext(Opened);
  return <h2 tabIndex={-1} {...(top ? { "aria-level": 1 } : {})}>{children}</h2>;
};

// What the teacher's body shows with its first n options listed, as plain data so its words can be counted before it is drawn.
function teacherParts(id: string, opened: boolean, n: number) {
  const c = Mock.placedOn(id);
  const all = Mock.optionsFor(id).filter((o) => o.choice !== "Not on their list");
  let round: string | null = null;
  const rows = all.slice(0, n).map((o) => {
    const [k, r] = o.choice.split(" choice, ");
    const head = r === round ? null : round === null ? "Move to" : "";
    round = r;
    return { o, k, r, head };
  });
  return {
    c,
    label: Mock.label(id),
    under: c ? Mock.course(c).name : "Not placed",
    reason: Mock.reason(id),
    last: opened ? Mock.lastYearLine(id) : "",
    fit: opened ? Mock.fitLine(id) : "",
    mail: Mock.contact(id),
    leave: !c && !Mock.state.left.has(id),
    rows,
  };
}
type TeacherParts = ReturnType<typeof teacherParts>;
// The opened card's words, Back included.
const partsWords = (p: TeacherParts) => wordsIn([
  "Back", p.label, p.under, "Why", p.reason, p.last, p.fit, p.mail, p.leave ? "Leave unplaced" : "",
  ...p.rows.flatMap((x) => [...(x.head === null ? [] : [x.head, x.r ?? ""]), x.o.name, x.k, warns(x.o)]),
  "All options",
]);

// opened: the card reached from a row. A To do item is the same body without the last-year and fit lines, which would not fit there.
export function TeacherBody({ id, opened = false }: { id: string; opened?: boolean }) {
  const fitShown = opened && !!Mock.fitLine(id), lastShown = opened && !!Mock.lastYearLine(id);
  // The fit line is one more line on the card, so one fewer option is listed for it, and one more with the last-year line too.
  // Long Fact labels can still run the opened card over the panel's words, so with the fit line options are dropped until
  // the card, Back included, fits. Every option is still under All options.
  const shorter = fitShown ? (lastShown ? 2 : 1) : 0;
  let n = 5 - shorter;
  if (fitShown) while (n > 0 && partsWords(teacherParts(id, opened, n)) > PANEL_WORDS) n--;
  const p = teacherParts(id, opened, n);
  return (
    <>
      <Title>{p.label}</Title>
      {" "}<p className={`under ${p.c ? "" : "need"}`}>{p.under}</p>
      {" "}<p className="why"><span className="q">Why</span>{"\u2002" + p.reason}</p>
      {p.last ? <>{" "}<p className="q" data-last="">{p.last}</p></> : null}
      {p.fit ? <>{" "}<p className="q" data-fit="">{p.fit}</p></> : null}
      {" "}{p.mail ? <p className="q gap">{p.mail}</p> : null}
      {" "}{p.leave ? <div className="acts"><button className="btn" data-act="leave" data-id={id} data-k="lv" onClick={() => act.leave(id)}>Leave unplaced</button></div> : null}
      {" "}{p.rows.length ? <div className="gap" data-rows="">{p.rows.map(({ o, k, r, head }) => (
        <Fragment key={o.cid}>
          {head === null ? null : <div className="row r-opt head"><span>{head}</span><span>{r}</span><span></span></div>}
          <button className="row r-opt" data-row="" data-act="moveTo" data-id={id} data-c={o.cid} data-k={`o-${o.cid}`} onClick={() => act.moveTo(id, o.cid)}><span>{o.name}</span><span className="q">{k}</span><span className="q">{warns(o)}</span></button>
        </Fragment>
      ))}</div> : null}
      {" "}<div className="links"><button className="link" data-act="open" data-to="move" data-id={id} data-k="all" onClick={() => act.open("move", id)}>All options</button></div>
    </>
  );
}

export function NoFormBody({ tids }: { tids: string[] }) {
  return (
    <>
      <Title>{`${tids.length === 1 ? "1 person" : `${tids.length} people`} with no form`}</Title>
      {" "}<div className="gap" data-rows="">{tids.map((id) => <button key={id} className="row r-two" data-row="" data-teacher={id} data-k={`n-${id}`} onClick={() => act.teacher(id)}><span>{Mock.label(id)}</span></button>)}</div>
      {" "}<div className="acts"><button className="btn" data-act="leaveGroup" data-k="lg" onClick={act.leaveGroup}>Leave them unplaced</button></div>
    </>
  );
}

function AskedRows({ list, first }: { list: Asked[]; first: string }) {
  let round: string | null = null;
  if (!list.length) return <><div className="row r-asked head"><span>{first}</span></div><div className="row q">Nobody</div></>;
  return list.map((x) => {
    const [n, r] = x.choice.split(" choice, ");
    const head = r === round ? null : <div className="row r-asked head"><span>{round === null ? first : ""}</span><span>{r}</span></div>;
    round = r;
    return <Fragment key={x.tid}>{head}<button className="row r-asked" data-row="" data-teacher={x.tid} data-k={`a-${x.tid}`} onClick={() => act.teacher(x.tid)}><span>{Mock.label(x.tid)}</span><span className="q">{n}</span></button></Fragment>;
  });
}

// Who could actually fill a seat here: unplaced teachers who qualify, then qualified teachers who asked for it. A course
// lacking a Male or a Female sponsor lists only teachers who would give it one.
function fillers(cid: string) {
  const c = Mock.course(cid), gaps = Mock.genderGaps(cid);
  const ok = (t: { certificates: string[]; gender?: string | null }) => (!c.needs || t.certificates.includes(c.needs)) && (!gaps.length || gaps.includes(String(t.gender).toLowerCase()));
  const asked = Mock.whoAsked(cid), askedAt = new Map(asked.map((x, i) => [x.tid, i]));
  const free = Mock.teachers().filter((t) => !Mock.placedOn(t.id) && !Mock.state.left.has(t.id) && ok(t))
    .sort((a, b) => (askedAt.get(a.id) ?? 999) - (askedAt.get(b.id) ?? 999) || byId(a, b));
  const elsewhere = asked.filter((x) => !x.placedHere && Mock.placedOn(x.tid) && ok(Mock.teacher(x.tid)));
  return [...free.map((t) => ({ tid: t.id, now: "Not placed" })), ...elsewhere.map((x) => ({ tid: x.tid, now: x.choice.split(" choice")[0] }))].slice(0, 5);
}
function FillRows({ cid }: { cid: string }) {
  const list = fillers(cid);
  if (!list.length) return null;
  return (
    <div className="gap" data-rows=""><div className="row r-fill head"><span>Could sponsor</span><span></span><span></span></div>{list.map((x) =>
      <button key={x.tid} className="row r-fill" data-row="" data-act="moveTo" data-id={x.tid} data-c={cid} data-k={`f-${x.tid}`} onClick={() => act.moveTo(x.tid, cid)}><span>{Mock.label(x.tid)}</span><span className="q">{x.now}</span><span className="go">Move here</span></button>)}</div>
  );
}

export function CourseBody({ cid }: { cid: string }) {
  const c = Mock.course(cid), list = Mock.sponsors(cid), short = list.length < c.seats, over = list.length > c.seats;
  // Left short by the office: still shown, no longer red, and not offered again. When nobody else holds the certificate,
  // the line says so, since no move can fill the seat.
  const left = short && Mock.state.short.has(cid);
  const gaps = Mock.genderGaps(cid);
  // A gap in its Male and Female sponsors is said only where no certificate is: one short line, never two.
  const needs = (!short || !c.needs ? "" : Mock.othersQualify(cid) ? `. Needs ${c.needs.toLowerCase()}` : `. Nobody else has ${/^[aeiou]/i.test(c.needs) ? "an" : "a"} ${c.needs.toLowerCase()}`)
    || (gaps.length ? `. Needs a ${gaps.join(" and a ")} sponsor` : "");
  const asked = Mock.whoAsked(cid).filter((x) => !x.placedHere);
  const sponsorRow = (t: string) => {
    // A sponsor here without the course's certificate: their row says so in place of their choice.
    const missing = Mock.noCert(t);
    return (
      <button key={t} className="row r-two" data-row="" data-teacher={t} data-k={`s-${t}`} onClick={() => act.teacher(t)}>
        <span>{Mock.label(t)}</span><span className={missing ? "need" : "q"} {...(missing ? { "data-no-cert": "" } : {})}>{missing || longChoice(t, cid)}</span>
      </button>
    );
  };
  return (
    <>
      <Title>{c.name}</Title>
      {" "}<p className={`under ${((short || gaps.length) && !left) || over ? "need" : "q"}`}>{`${list.length} of ${many(c.seats, "sponsor")}${needs}`}</p>
      {" "}{list.length ? <div className="gap" data-rows="">{list.map(sponsorRow)}</div> : null}
      {" "}{short ? <FillRows cid={cid} /> : null}
      {" "}{asked.length ? <div className="links"><button className="link" data-act="open" data-to="asked" data-id={cid} data-k="wa" onClick={() => act.open("asked", cid)}>{`Who asked ${asked.length}`}</button></div> : null}
      {" "}{short && !left ? <div className="acts"><button className="btn" data-act="leaveShort" data-c={cid} data-k="ls" onClick={() => act.leaveShort(cid)}>Leave short</button></div> : null}
    </>
  );
}

const ORDER: Record<string, number> = { "Round 1": 0, "Round 2": 1, Singapore: 2 };
function MoveCard({ id }: { id: string }) {
  const c = Mock.placedOn(id), opts = Mock.optionsFor(id), byCourse = new Map(opts.map((o) => [o.cid, o]));
  const t = Mock.teacher(id);
  const prefs = [...t.prefs].sort((a, b) => ORDER[a.round] - ORDER[b.round] || a.rank - b.rank);
  const go = (cid: string, name: string, a: string, b: string, k: string) => (
    <button className="row stack" data-row="" data-act="moveTo" data-id={id} data-c={cid} data-k={k} onClick={() => act.moveTo(id, cid)}>{name}<small>{a ? <span>{a}</span> : null}<b>{b}</b></small></button>
  );
  const fixed = (name: string, a: string, b: string) => <div className="row stack" data-row="">{name}<small><span>{a}</span><b>{b}</b></small></div>;
  let round: string | null = null;
  const own = prefs.map((p, i) => {
    const course = Mock.course(p.course), n = Mock.choiceText(id, p.course).split(" choice")[0];
    const head = p.round === round ? null : <div className="group"><span>{`${p.round} choices`}</span></div>;
    round = p.round;
    const row = !course.running ? fixed(course.name, n, "Not running")
      : p.course === c ? fixed(course.name, n, "Placed here")
      : go(p.course, course.name, n, warns(byCourse.get(p.course)!), `p-${i}`);
    return <Fragment key={i}>{head}{row}</Fragment>;
  });
  const rest = opts.filter((o) => o.choice === "Not on their list").map((o) => <Fragment key={o.cid}>{go(o.cid, o.name, "", warns(o), `o-${o.cid}`)}</Fragment>);
  return (
    <Card>
      <Back /><Title>{`Move ${Mock.label(id)}`}</Title>
      {" "}{c ? <div className="links"><button className="link" data-act="moveTo" data-id={id} data-c="" data-k="np" onClick={() => act.moveTo(id, "")}>Not placed</button>{t.returning && t.returningCourse === c ? <span className="need">Returning sponsor</span> : null}</div> : null}
      {" "}<div data-rows="">{own}<div className="group"><span>{own.length ? "Other courses" : "All courses"}</span></div>{rest}</div>
    </Card>
  );
}

function AskedCard({ id }: { id: string }) {
  const list = Mock.whoAsked(id).filter((x) => !x.placedHere);
  return (
    <Card>
      <Back /><Title>Who asked</Title><p className="under q">{Mock.course(id).name}</p>
      {" "}<div className="gap" data-rows=""><AskedRows list={list} first="" /></div>
    </Card>
  );
}

function HistoryCard() {
  return (
    <Card>
      <Back /><Title>History</Title><div className="gap" data-rows="">{Mock.history().map((h, i) => (
        <Fragment key={h.version}>
          {" "}<div className="row r-two" data-row=""><span><span className="q" data-when="">{`v${h.version}\u2002${whenOf(h.when)}`}</span>{"\u2002" + Mock.describe(h)}</span>{i ? <button className="link" data-act="restore" data-v={h.version} data-k={`h-${h.version}`} onClick={() => act.restore(h.version)}>Restore</button> : null}</div>
        </Fragment>
      ))}</div>
      {" "}<div className="links"><button className="link" data-act="startOver" data-k="so" onClick={act.startOver}>Start over</button></div>
    </Card>
  );
}

function FormsCard() {
  const others = Object.keys(ui.laterSlots).filter((n) => !LATER.includes(n));
  return (
    <Card>
      <div data-drop=""><Back /><Title>Add forms</Title>
        {" "}<p className="q intro" data-later-note="">Forms are read, never stored in this browser, so after Add and place each file says file not added again.</p>
        {" "}<div className="gap" data-rows="" aria-live="polite">{[...LATER, ...others].map((n) => <SlotRow key={n} name={n} s={ui.laterSlots} h={ui.laterHeld} />)}</div>
        {" "}<div className="links"><label className="link choose">Choose files<input type="file" multiple accept=".xlsx,.zip" data-k="later-files" onChange={(e) => act.laterFiles(e.target)} /></label></div>
        {" "}{ui.laterFailed ? <p className="need gap" role="alert" data-failed="">Couldn't place anyone. Nothing changed.</p> : null}
        {" "}<div className="acts"><button className="btn fill" aria-live="polite" data-act="addLater" data-k="addLater" disabled={!canAdd()} onClick={act.addLater}>{ui.placing ? "Placing" : "Add and place"}</button></div></div>
    </Card>
  );
}

export function FrameView({ f }: { f: Frame }) {
  const inner =
    f.k === "teacher" ? <Card><Back /><TeacherBody id={f.id!} opened /></Card>
    : f.k === "course" ? <Card><Back /><CourseBody cid={f.id!} /></Card>
    : f.k === "move" ? <MoveCard id={f.id!} />
    : f.k === "asked" ? <AskedCard id={f.id!} />
    : f.k === "history" ? <HistoryCard />
    : <FormsCard />;
  return <div className="narrow"><Opened.Provider value={true}>{inner}</Opened.Provider></div>;
}
