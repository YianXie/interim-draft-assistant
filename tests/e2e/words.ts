// Words that must not appear on any screen. "gender" was taken off on 2026-12-19 by the owner, for the gender rule. Whole-word and case-insensitive, over the strings visibleStrings() returns.
export const FORBIDDEN = ["Open folder", "Open your work folder", "Change folder", "Sample school", "Draft summary", "How this draft was made",
  "Worth a check", "Keep", "Kept", "Redo the rest", "Swap", "Reviewed", "mixed", "proven", "optimal", "secure"];

const PATTERNS = FORBIDDEN.map((w): [string, RegExp] => [w, new RegExp(`\\b${w.replace(/ /g, "\\s+")}\\b`, "i")]);

export const forbiddenIn = (strings: string[]) => PATTERNS.filter(([, re]) => strings.some((s) => re.test(s))).map(([w]) => w);
