// Types for drop.js, which stays plain JavaScript.
import type { NamedFile } from "./types";

export interface DropItem { entry: FileSystemEntry | null; file: File | null }
export function expand(items: DropItem[]): Promise<NamedFile[]>;
