# Gender rule

Owner's request, 2026-12-19: every course needs at least one male and one female sponsor (International and Singapore).
The office holds no gender data, so teachers state it on the preference Google forms and the page reads it. Anyone
whose answer is not MALE or FEMALE is never placed automatically and is reported for the office to check. The owner
also took "gender" off the forbidden-words list ("mixed" stays).

## Data

- `Gender` is the last column of `round1.xlsx`, `round2.xlsx`, `singapore.xlsx` and `returning.xlsx` (returning sponsors
  fill the repeat form, not a preference form). Last year's forms are unchanged.
- Each answer is read as Male or Female in any letter case or spacing, anything else as Other, a blank as no answer. What
  was typed is never kept. `Teacher.genderAnswers` holds them by source; `Teacher.gender` is the one they all agree on,
  or null (no answer, Other, or two that differ). Add forms replaces that round's answer and works it out again.
- Someone with no form has no answer, so the no-form group is never placed by the draft any more.

## Draft

- Only a teacher with a gender gets solver variables. A returning sponsor stays on their own course whatever theirs is.
- A course of 2+ seats with no returning sponsor (and, with Add forms, nobody kept on it) runs only with at least one
  Male and one Female sponsor: hard.
- A course that runs anyway (returning sponsor, or someone kept) gets a slack for each of Male and Female it lacks; the
  new first stage minimises them, ahead of empty seats. Values are now [gaps, short, (owed), score, no-form, (fit…)].
- One seat cannot hold both. The owner says there should never be one: Start refuses a course list with a one-seat
  course ("seats must be 2 or more, for a male and a female sponsor"), the Import screen marks the seats red and never
  takes fewer than 2 from last year, and `tools/convert.ts` sets 2 and reports it. The solver and recheck still exempt
  one seat, for the made-up schools in unit tests.
- `recheck` adds GENDER (a placed teacher without Male or Female, off their own returning course) and MIX (a full,
  non-returning course of 2+ seats lacking one). `tools/expected.py` models the same, independently.

## Screens and download

- A course with sponsors that lacks one shows "Needs a male/female sponsor" as a flag and is on To do; Leave short
  (only for a short course) accepts it. The course card's line says so only where no certificate line is; Could sponsor
  lists only teachers of the gender it lacks.
- A teacher with a form and no gender: flag "Gender not Male or Female" and reason "Not placed. Gender not Male or
  Female, so the office places them." Download Status: "Not placed, gender not Male or Female". No Gender column is
  written, so the download carries no more about anyone than before.
- The Import screen and `tools/convert.ts` find a Gender (or Sex) column on forms and the returning list and copy it; it
  is never needed, and `tools/hash.ts` keeps it.
- After Build the draft opens scrolled to the top (a longer To do list kept Start's scroll offset).

## Invented data

`tools/make_school.ts` draws Gender from its own seed (4, the fullest of seeds 1 to 12), makes each returning pair one of
each, and gives three senders answers for the office: a blank, "Prefer not to say", and two forms that disagree. The
draft places 85 of 96 on 42 courses; To do has 13 items.
