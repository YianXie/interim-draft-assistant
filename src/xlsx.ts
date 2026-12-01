// The only file that imports hucre. Everything else reads and writes workbooks through these two functions.
import { readXlsx, writeXlsx } from "hucre";
import type { WorkbookProperties } from "hucre";
import type { Sheet } from "./types";

export async function readBook(bytes: Uint8Array): Promise<Sheet[]> {
  const book = await readXlsx(bytes);
  return book.sheets.map((s) => ({ name: s.name, rows: s.rows }));
}

// properties is optional; a fixed { modified } date makes the bytes repeatable, as the fixture tools need.
export async function writeBook(sheets: Sheet[], properties?: WorkbookProperties): Promise<Uint8Array<ArrayBuffer>> {
  // hucre types the bytes as a Uint8Array on any buffer; they are always on a plain ArrayBuffer, as a Blob needs.
  return writeXlsx({ sheets: sheets.map((s) => ({ name: s.name, rows: s.rows })), ...(properties && { properties }) }) as Promise<Uint8Array<ArrayBuffer>>;
}
