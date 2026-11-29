// Types for export.js, which stays plain JavaScript.
import type { MockApi } from "./state.js";

export interface Sheet { name: string; rows: unknown[][] }
export function cleanCell(value: unknown): string;
export function fileName(mock: MockApi): string;
export function sheetsFor(mock: MockApi): Sheet[];
