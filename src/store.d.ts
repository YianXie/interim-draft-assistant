// Types for store.js, which stays plain JavaScript.
import type { School, Snapshot } from "./types";

export function openStore(): Promise<IDBDatabase>;
export function saveUpload(school: School, saveId: string): Promise<void>;
export function replaceUpload(school: School, saveId: string | null, next: number): Promise<void>;
export function addSnapshot(s: Snapshot, saveId: string | null): Promise<void>;
export function wipe(saveId: string | null): Promise<void>;
export function loadAll(): Promise<{ school: School; saveId: string; snapshots: Snapshot[] } | null>;
