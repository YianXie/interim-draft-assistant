// The Import screen's own budget (2026-12-19), set from its first measurement and locked by import-lock.json, as the
// 2028-season design asks of a new screen. BUDGETS in measure-source.mjs are untouched. It allows three colours: blue for
// what can be pressed, red for what needs the office, green for what is done. maxWordsInRow is not counted here: a
// row's dropdown lists every column or course, and the measure reads all of them as the row's words.
export const IMPORT_BUDGET = { chromeWords: 120, words: 130, rows: 14, controlsOutsideRows: 10, filledButtons: 1, wordsUnder15px: 0, colours: 3, biggestCount: 1 };
