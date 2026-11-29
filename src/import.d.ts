// Types for import.js, which stays plain JavaScript.
import type { HeldFile, School, Slots } from "./types";

export const SLOTS: string[];
export const PAST_SLOTS: string[];
export const FIT: string;
export const KINDS: string[];
export const OPTIONAL_SLOTS: string[];
export const OPTIONAL: string;
export const LATER: string[];
export const HEADERS: Record<string, string[]>;
export function slotName(name: string): string;
export function secureRandom(n: number): number;
export function parseFiles(files: HeldFile[], random?: (n: number) => number): Promise<{ school: School | null; slots: Slots; otherCerts: number }>;
export function readForms(school: School, files: HeldFile[]): Promise<{ school: School | null; slots: Slots; rounds: string[]; senders: string[] }>;
