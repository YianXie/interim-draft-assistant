// Types for solver.js, which stays plain JavaScript.
import type { Pair, School } from "./types";

export interface Highs { solve(lp: string, options?: object): unknown }
export function loadHighs(options?: object): Promise<Highs>;
export function solveDraft(highs: Highs, school: School, keep?: Pair[] | null, out?: string[]): { status: string; values: number[]; pairs: Pair[] };
export function toDraft(school: School, pairs: Pair[]): Record<string, string | null>;
