// A file's row, as Start and the Add forms card list it, and the links both screens share.
import { act, ui } from "./controller";
import { many } from "./text";
import { OPTIONAL, PAST_SLOTS, FIT } from "../import.ts";
import type { ReactNode } from "react";
import type { HeldFile, Slots } from "../types";

// What each file holds, under its name on Start, so which files are wanted is never a guess.
const ABOUT: Record<string, string> = {
  "courses.xlsx": "Every course: code, name, type, seats, offered, certificate, arrival, vendor",
  "staff.xlsx": "Every teacher who can sponsor: email, name, certificates held",
  "returning.xlsx": "Sponsors coming back to the course they ran: email and course code",
  "round1.xlsx": "Round 1 forms: time, email, up to seven choices, three answers",
  "round2.xlsx": "Round 2 forms: time, email and up to three course choices",
  "singapore.xlsx": "Singapore course forms: time, email, up to five choices, two answers",
  "past-allocation.xlsx": "Last year's final list: each course and its sponsors by name",
  "past-round1.xlsx": "Last year's Round 1 forms, laid out like round1.xlsx",
  "past-round2.xlsx": "Last year's Round 2 forms, laid out like round2.xlsx",
  "past-singapore.xlsx": "Last year's Singapore forms, laid out like singapore.xlsx",
  [FIT]: "Optional: what the reader found in the answers, checked by the office",
};

// An icon only, so the row keeps its words. Removing a file lets the same name be dropped again.
const XIcon = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
);
// Beside "ready", so a file that is in reads differently from one still missing without another word.
const TickIcon = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
const GhIcon = () => (
  <svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
);

// The project's own page on GitHub. A plain link: nothing is fetched from it, and the page's policy still blocks every outside request.
const REPO = "https://github.com/YianXie/interim-draft-assistant";
export const RepoLink = ({ withText }: { withText: boolean }) => (
  <a className="repo" data-repo="" data-k="repo" href={REPO} target="_blank" rel="noopener noreferrer" {...(withText ? {} : { "aria-label": "GitHub", title: "GitHub" })}>
    <GhIcon />{withText ? <span>GitHub</span> : null}
  </a>
);
// The documentation page, /docs, in a new tab: files held on Start live in this tab's memory and would be lost on leaving it.
export const DocsLink = ({ cls }: { cls: string }) => (
  <a className={cls} data-docs="" data-k="docs" href="/docs" target="_blank" rel="noopener">Documentation</a>
);

// Start passes nothing and reads its own files; the Add forms card passes its own, so neither ever sees the other's.
export function SlotRow({ name, s = ui.slots, h = ui.held }: { name: string; s?: Slots; h?: Map<string, HeldFile> }) {
  const x = h.has(name);
  const remove = x ? <button className="x" data-act="remove" data-file={name} aria-label={`Remove ${name}`} onClick={() => act.remove(name)}><XIcon /></button> : null;
  const v = s[name], about = ABOUT[name] ? <small className="q about">{ABOUT[name]}</small> : null;
  // Entries on last year's allocation that matched nobody on the staff list: a number only, never the entries.
  const lost = name === PAST_SLOTS[0] && ui.parsed && ui.parsed.past ? ui.parsed.past.unmatched.length : 0;
  const certs = name === "staff.xlsx" && s === ui.slots ? ui.otherCerts : 0;
  const head = <span><b>{name}</b>{about}</span>;
  const row = (cls: string, attrs: Record<string, string>, kids: ReactNode) => (
    <div className={x ? `row r-x ${cls}` : `row ${cls}`} data-row="" aria-atomic="true" {...attrs}>{kids}{remove}</div>
  );
  if (v === OPTIONAL) return row("r-two r-file", { "data-slot": name }, <>{head}<span className="q" data-line="">optional, not added</span></>);
  if (v === "ready") return row("r-two r-file", { "data-slot": name }, <>{head}<span className="ok" data-line=""><TickIcon />{`ready${lost ? `, ${lost} not matched` : ""}${certs ? `, ${many(certs, "certificate")} no course needs` : ""}`}</span></>);
  if (!v || v.endsWith("file not added")) {
    // A past file before any of the four is added is a placeholder only: it is not a slot until one of them arrives.
    return row("r-two r-file", v ? { "data-slot": name } : { "data-placeholder": name }, <>{head}<span className="q" data-line="">file not added</span></>);
  }
  // A file with any other name has no description, so its line keeps the name. A known file's name is already in bold above.
  if (!about) return row("r-file", { "data-slot": name }, <span className="need" data-line="">{v}</span>);
  const problem = v.startsWith(name) ? v.slice(name.length).replace(/^[,:]\s*/, "") : v;
  return row("r-file", { "data-slot": name }, <>{head}<span className="need" data-line="">{problem.charAt(0).toUpperCase() + problem.slice(1)}</span></>);
}
