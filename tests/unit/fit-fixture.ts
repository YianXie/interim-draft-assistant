// Helper, not a test: parses the invented school with fixtures/fit/fit.xlsx added, with and without last year's four.
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { parseFiles, SLOTS, FIT } from "../../src/import.ts";
import { pastFiles } from "./past-fixture.ts";
import type { School } from "../../src/types.ts";

type Random = (n: number) => number;

const path = (dir: string, name: string) => fileURLToPath(new URL(`../../fixtures/${dir}/${name}`, import.meta.url));

export const fitFile = "fixtures/fit/fit.xlsx";

async function read(paths: string[], random?: Random): Promise<School> {
  const files = await Promise.all(paths.map(async (p) => ({ name: basename(p), bytes: new Uint8Array(await readFile(p)) })));
  const out = await parseFiles(files, random);
  if (!out.school) throw new Error(`fixture school with fit.xlsx refused: ${JSON.stringify(out.slots)}`);
  return out.school;
}

const six = SLOTS.map((name) => path("school", name));
const fit = path("fit", FIT);

export const readFitSchool = (random?: Random) => read([...six, fit], random);
export const readPastFitSchool = (random?: Random) => read([...six, ...pastFiles, fit], random);
