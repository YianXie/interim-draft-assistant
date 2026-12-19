# Import page for the office's own files: design

Status: approved by the owner in conversation, 2026-12-19 ("That sounds good. Ideally the office resolve mismatches on
the page. Keep the UI as clear as possible, such that the office can tell what they are supposed to do by a glance.
They are very visual people."). This is step 7 of the 2028-season design ("The converter moves into the page"), built
first because the office's layout may change every year.

## Why

The page reads only its own six files, with exact headers. The office's real exports (Google Form responses, a course
list, a returning list, last year's placements) differ from that, change wording from year to year, and are typed by
hand, so a course may be written with a dash instead of a colon and a teacher as "Mike" instead of "Michael".
`tools/convert.ts` converts last year's layout from a Terminal, finds columns by fixed key words, and stops when a header
is reworded. The office needs to do this itself, on the page, and fix what does not match by picking, not by editing code.

## Goals, non-goals, anti-goals

- Goal: drop any of the office's workbooks, see at a glance what each is, which column holds what, and what still needs
  a person; settle every mismatch by picking from a list; get the six files, straight onto Start or as a download.
- Goal: a reworded header or a reordered form costs the office one dropdown change, never a code change. Column choices
  are remembered in this browser, so next year starts from this year's answers.
- Non-goals: last year's four files (`past-*`) from the office's files; certificates beyond a staff list's own column;
  reading `.csv`.
- Anti-goals: anything uncertain written in silently (a guessed course must be confirmed); real data, real header text
  or a real domain in the repo (tests use invented look-alikes); any outside request.

## Approaches

- **Guess, show, let the office correct (picked).** The page guesses each file's kind and each column, and shows the
  guess with the file's own header and a sample value; anything unsure is a row with a dropdown.
- Fixed key words in the page (the 2028 plan as written): cheapest, but a reworded header stops the office.
- A fill-in template for the office: leaves the copying by hand that this removes, and Google Forms set the layout.

## Design

A link on Start ("Import the office's files") opens the Import screen in the same tab; "Back to Start" returns. The
screen has five steps, shown as a step bar with a green tick or a red count on each, and one big heading saying what to
do now.

1. **Files.** Drop or choose files. Each file is a row: its name, and a dropdown for what it is (Course list, Returning
   list, Round 1 form, Round 2 form, Singapore form, Last year's placements, Staff list, Not used), guessed from the
   file name and its headers. The kinds not yet given are listed under it: Course list and Round 1 form in red (needed),
   the others in grey (optional). Two files of one kind are both red.
2. **Columns.** For each file, what the page needs from it, each with a dropdown of the file's columns ("C: header")
   and the first row's value beside it. A needed column not found is red; an optional one not found reads "not in this
   file". Choices are remembered by header text.
3. **Matches.** Everything the page is not sure of, grouped, each with what was written, how often, and a dropdown:
   - Course choices on the forms that match no course: a guess (a near spelling) waits for a tick; no guess waits for a
     pick. Options: the courses of that form's type, "Add as a new course", "Leave this choice out".
   - Returning sponsors' prior courses not found this year: matched by this year's code, then last year's placements
     (code to name), then by name. Options: the courses, "Not coming back".
   - Answers in the repeat column (if there is one): each distinct answer as Coming back or Not coming back. Always
     confirmed, since a wrong guess changes who is returning.
   - Emails that are not one address, or not on the staff list when one is given: options are the nearest known emails,
     "Add as a new teacher" (when it is an address), "Leave this form out".
   Loose matches (case, spacing, dashes, colons, curly quotes, accents, "&", a missing or extra country, a
   "(FEMALE)"-style mark) are settled without asking.
4. **Courses.** The course list as the page will read it: code (from the file, or made here as the first four letters
   of the country and a number, like the office's own), name, type, seats and offered, with seats and offered editable.
   Seats come from a seats column, else last year's placements for that course, else 2.
5. **Finish.** Counts (courses, teachers, returning, forms per round), notes (repeat forms with the newest used, roles
   left out, marks the page does not read, teachers named by email), and the page's own reading of the six files
   (`parseFiles`). "Use these files" puts them on Start; "Download" saves them as one zip.

Staff: the staff list when given (email, name, certificates); otherwise every email on the forms and the returning
list, named from last year's placements (first initial and surname against the email, which copes with "Mike" for
"Michael"), else by the part of the email before the "@", with a note saying how many.

Repeat forms: the newest by timestamp is used (a date cell, a number, an Excel serial written as text, or a year-first
text date); when one cannot be read, the lower row.

## Build order

1. `src/importer/match.ts`: the converter's matching helpers, moved so the page can use them (`tools/convert/match.ts`
   re-exports them).
2. `src/importer/guess.ts`: kinds, fields, file and column guesses. Unit tests with invented, reworded layouts.
3. `src/importer/settle.ts`: books plus decisions in; courses, open items, notes and the six files' rows out. Unit
   tests, including the six files read cleanly by `parseFiles`.
4. `src/app/importer.ts` (state and actions) and `src/app/Import.tsx` (the screen); the link on Start; drops routed to
   the Import screen while it is open.
5. Browser tests: a messy invented office set imported end to end, used on Start and built; words and outside-request
   checks; the screen measured against its own budget in `tests/e2e/import-budget.mjs`, locked like the others.

## Left to the builder

Exact key words; dropdown wording; layout. Budget numbers for the new screen are set from the first measurement and
locked; they allow three colours (blue for actions, red for needs you, green for done) since the office reads by colour.
