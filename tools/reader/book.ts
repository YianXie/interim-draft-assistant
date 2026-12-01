// The reader's workbook: the fit.xlsx rows on Fit, and every answer on Answers.
import { FIT, HEADERS } from "../../src/import.ts";
import { writeBook } from "../../src/xlsx.ts";
import type { Cell } from "../../src/types.ts";

export const fitBook = ({ rows, answersSheet }: { rows: Cell[][]; answersSheet: Cell[][] }): Promise<Uint8Array<ArrayBuffer>> => writeBook([
  { name: "Fit", rows: [HEADERS[FIT], ...rows] },
  { name: "Answers", rows: [["Email", "Form", "Answer"], ...answersSheet] },
]);
