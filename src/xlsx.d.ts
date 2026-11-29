// Types for xlsx.js, which stays plain JavaScript.
import type { Sheet } from "./export.js";

export function readBook(bytes: Uint8Array): Promise<Sheet[]>;
export function writeBook(sheets: Sheet[], properties?: object): Promise<Uint8Array<ArrayBuffer>>;
