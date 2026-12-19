// Invented office files for the Import screen's tests: reworded headers, typed course names, a repeat form, a typo'd
// email, a Singapore form whose courses are not on the course list. Invented names and domain only.
import { toBook } from "../../src/importer/guess.ts";
import type { Book } from "../../src/importer/guess.ts";
import type { Cell } from "../../src/types.ts";

export const D = "harbourview.example";
const e = (local: string) => `${local}@${D}`;
const blanks = (n: number): string[] => Array(n).fill("");

export function officeFiles(): Record<string, Cell[][]> {
  return {
    "Trips on offer 2031.xlsx": [
      ["Interim trips 2031"],
      ["Trip title", "Provider", "City you land in", "Destination country", "Places"],
      ["Coral Reef Survey", "v1", "Portside", "Marovia", 3],
      ["Glacier Camp: Ice & Snow", "v2", "Morv", "Tasland", ""],
      ["Children's Garden Project", "v3", "Elm", "Vestria", 2],
      ["Desert Stars", "v4", "Sandy", "Ostrava", ""],
    ],
    "who is repeating.xlsx": [
      ["E-mail", "Next spring I would like to...", "Previous trip code"],
      [e("aoak"), "Repeat my trip from last year", "MARO-2"],
      [e("bpine"), "Try something new", "TASL-1"],
      [e("cfir"), "Repeat my trip from last year", "OSTR-9"],
    ],
    "International R1 responses.xlsx": [
      ["Submitted at", "Your school email", "1st choice", "2nd choice", "3rd choice", "4th choice", "5th choice", "6th choice", "7th choice", "How could you enhance learning or safety?", "Priorities?", "Final questions?"],
      ["2031-03-01 09:00:00", e("dyew"), "Marovia — Coral Reef Survey", "Tasland - Glacier Camp – Ice and Snow", "Vestria: Childrens Garden Project", ...blanks(4), "a1", "p1", "f1"],
      ["2031-03-02 09:00:00", e("DYew"), "Ostrava - Desert Stars", ...blanks(6), "a2", "", ""],
      ["2031-03-01 10:00:00", e("eash"), "Ostrava - Dessert Stars", "Atlantis - Sunken City", ...blanks(5), "", "", ""],
      ["2031-03-01 11:00:00", "fbirch@harbourview,example", "Coral Reef Survey", ...blanks(6), "", "", ""],
    ],
    "Singapore week.xlsx": [
      ["Timestamp", "Email Address", "First Preference", "Second Preference", "Third Preference", "Fourth Preference", "Fifth Preference", "Anything additional?"],
      ["46154.5", e("aoak"), "Kayak the Straits", "Hawker Food Trail", "On-Deck Role (stay at school)", "", "", "x"],
      ["46154.6", e("gelm"), "Hawker Food Trail", "", "", "", "", ""],
    ],
    "final placements.xlsx": [
      ["Trip Code", "Trip", "Sponsor 1", "Sponsor 2", "Sponsor 3"],
      ["MARO-2", "MARO-2 Coral Reef Survey", "Ann Oak", "Dan Yew", ""],
      ["OSTR-9", "OSTR-9 Old Desert Stars", "Cal Fir", "", ""],
      ["TASL-1", "TASL-1 Glacier Camp: Ice & Snow", "Bo Pine", "Eli Ash", "Gus Elm"],
    ],
  };
}

export const officeBooks = (files = officeFiles()): Book[] => Object.entries(files).map(([file, rows], i) => toBook(`b${i}`, file, [{ name: "Sheet1", rows }]));
