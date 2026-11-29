// Types for recheck.js, which stays plain JavaScript.
import type { Pair, School } from "./types";

export interface Problem { code: string; id: string }
export function recheck(school: School, pairs: Pair[]): Problem[];
export function newProblems(school: School, keptPairs: Pair[], allPairs: Pair[]): Problem[];
