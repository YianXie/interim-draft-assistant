// The Import screen: invented office files, reworded and mistyped, turned into the files Start reads, then built.
// Invented data only.
import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeBook } from "../../src/xlsx.ts";
import { officeFiles } from "../unit/importer-fixture.ts";
import { ORIGIN, buildButton, visibleStrings, watchPage } from "./helpers.ts";
import { forbiddenIn } from "./words.ts";
import { INSPECT } from "./measure-source.mjs";
import { IMPORT_BUDGET } from "./import-budget.mjs";
import type { Cell } from "../../src/types.ts";

interface Report { [k: string]: unknown; colours: string[]; minFont: number; biggestPx: number; scrollsSideways: boolean }

async function officeDir(files: Record<string, Cell[][]> = officeFiles()) {
  const dir = mkdtempSync(join(tmpdir(), "interim-office-"));
  for (const [name, rows] of Object.entries(files)) writeFileSync(join(dir, name), await writeBook([{ name: "Sheet1", rows }]));
  return Object.keys(files).map((name) => join(dir, name));
}

// The screen against its own budget, from the top of the page, in the window the other screens are measured in.
async function measureImport(page: Page, problems: string[]) {
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const r = await page.evaluate<Report>(INSPECT);
  const over = Object.entries(IMPORT_BUDGET).filter(([k, max]) => (k === "colours" ? r.colours.length : (r[k] as number)) > max).map(([k]) => `${k} ${JSON.stringify(k === "colours" ? r.colours : r[k])}`);
  if (r.minFont < 15) over.push(`minFont ${r.minFont}`);
  if (r.biggestPx < 26) over.push(`biggest text ${r.biggestPx}px`);
  if (r.scrollsSideways) over.push("page scrolls sideways");
  expect(over, JSON.stringify(r)).toEqual([]);
  expect(problems).toEqual([]);
}

const step = (page: Page, i: number) => page.locator(`[data-k="step-${i}"]`).click();
const heading = (page: Page) => page.locator("h1[data-big]");

async function openImport(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Import office files" }).click();
  await expect(heading(page)).toHaveText("Drop the office's files here");
}

test("the office's files go through the five steps onto Start, and a draft is built from them", async ({ page }) => {
  const { problems, listenForCsp, csp } = watchPage(page);
  await listenForCsp();
  const seen: string[] = [];
  page.on("request", (r) => seen.push(r.url()));
  await openImport(page);
  const words = async (where: string) => expect(forbiddenIn(await visibleStrings(page)), where).toEqual([]);
  await measureImport(page, problems);

  await page.locator('[data-k="import-files"]').setInputFiles(await officeDir());
  await expect(page.locator("[data-book]")).toHaveCount(5);
  await expect(heading(page)).toHaveText("Every file is known");
  await expect(page.getByLabel("What Trips on offer 2031.xlsx is")).toHaveValue("courses");
  await expect(page.getByLabel("What final placements.xlsx is")).toHaveValue("placements");
  await expect(page.locator('[data-left="round2"]')).toBeVisible();
  await words("files");
  await measureImport(page, problems);

  await step(page, 1);
  await expect(heading(page)).toHaveText("Check each column");
  await expect(page.locator('[data-columns="who is repeating.xlsx"] [data-field="course"]')).toContainText("MARO-2");
  await words("columns");
  await measureImport(page, problems);

  await step(page, 2);
  await expect(heading(page)).toHaveText("Answer 6 questions");
  await expect(page.locator('[data-step="2"] .step-n')).toHaveText("6");
  await words("matches");
  await measureImport(page, problems);
  await page.getByLabel("Answer for Atlantis - Sunken City").selectOption({ label: "Leave this choice out" });
  await page.getByLabel(/Answer for OSTR-9/).selectOption({ label: "Desert Stars" });
  // The rest are guesses: each waits for its own yes.
  for (let left = 4; left > 0; left--) {
    await expect(heading(page)).toHaveText(`Answer ${left} question${left === 1 ? "" : "s"}`);
    await page.getByRole("button", { name: "Yes, that's it" }).first().click();
  }
  await expect(heading(page)).toHaveText("Everything matches");
  await expect(page.locator("[data-item]")).toHaveCount(6);

  await step(page, 3);
  await expect(page.locator('[data-course-name="Kayak the Straits"]')).toContainText("SING-1");
  await page.getByLabel("Seats on Desert Stars").fill("3");
  await expect(page.getByLabel("Seats on Desert Stars")).toHaveValue("3");
  await words("courses");
  await measureImport(page, problems);

  await step(page, 4);
  await expect(heading(page)).toHaveText("Ready for Start");
  await expect(page.locator("[data-tiles]")).toContainText("3Round 1 forms");
  await words("finish");
  await measureImport(page, problems);
  const [zip] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download as a zip" }).click()]);
  expect(zip.suggestedFilename()).toBe("interim-files.zip");

  await page.getByRole("button", { name: "Use these files" }).click();
  for (const file of ["courses.xlsx", "staff.xlsx", "returning.xlsx", "round1.xlsx", "singapore.xlsx"]) {
    await expect(page.locator(`[data-slot="${file}"] [data-line]`)).toHaveText("ready");
  }
  await expect(buildButton(page)).toBeEnabled();
  await buildButton(page).click();
  await expect(page.locator("[data-result]")).toBeVisible({ timeout: 60_000 });
  expect(await csp()).toEqual([]);
  expect(problems).toEqual([]);
  expect(seen.filter((u) => !u.startsWith(ORIGIN))).toEqual([]);
});

test("a wrong guess is put right by a dropdown, and a column picked by hand is remembered next time", async ({ page }) => {
  const { problems } = watchPage(page);
  const files = officeFiles();
  // A course list whose name column says nothing the page knows.
  files["Trips on offer 2031.xlsx"][1][0] = "Label";
  const paths = await officeDir(files);
  await openImport(page);
  await page.locator('[data-k="import-files"]').setInputFiles(paths);
  await expect(page.locator("[data-book]")).toHaveCount(5);
  await expect(page.locator('[data-step="1"] .step-n')).toHaveText("1");
  await step(page, 1);
  await expect(heading(page)).toHaveText("Pick 1 missing column");
  await page.getByLabel("Column for Course name in Trips on offer 2031.xlsx").selectOption({ label: "A: Label" });
  await expect(heading(page)).toHaveText("Check each column");
  await expect(page.locator('[data-columns="Trips on offer 2031.xlsx"] [data-field="name"]')).toContainText("Coral Reef Survey");

  // A file taken for the wrong kind is changed on the Files step; two files of one kind are both red.
  await step(page, 0);
  await page.getByLabel("What Singapore week.xlsx is").selectOption({ label: "Round 1 form" });
  await expect(page.locator(".imp-file.r-need")).toHaveCount(2);
  await expect(heading(page)).toHaveText("Say what each file is");
  await page.getByLabel("What Singapore week.xlsx is").selectOption({ label: "Singapore form" });
  await expect(page.locator(".imp-file.r-need")).toHaveCount(0);

  // Next time, the same header is read as the course name without asking.
  await page.reload();
  await openImport(page);
  await page.locator('[data-k="import-files"]').setInputFiles(paths);
  await expect(page.locator("[data-book]")).toHaveCount(5);
  await expect(page.locator('[data-step="1"] .step-n svg')).toBeVisible();
  expect(problems).toEqual([]);
});

test("a file that is not a workbook is listed in red, and the needed kinds missing are red too", async ({ page }) => {
  const { problems } = watchPage(page);
  const dir = mkdtempSync(join(tmpdir(), "interim-office-"));
  writeFileSync(join(dir, "notes.csv"), "a,b\n1,2\n");
  await openImport(page);
  await page.locator('[data-k="import-files"]').setInputFiles([join(dir, "notes.csv")]);
  await expect(page.locator('[data-book="notes.csv"]')).toContainText("save it as .xlsx");
  await expect(page.locator('[data-left="courses"].c-need')).toBeVisible();
  await expect(page.locator('[data-left="round1"].c-need')).toBeVisible();
  await expect(page.locator('[data-left="staff"].c-off')).toBeVisible();
  await expect(page.locator('[data-step="0"] .step-n')).toHaveText("3");
  await page.getByRole("button", { name: "Remove notes.csv" }).click();
  await expect(page.locator("[data-book]")).toHaveCount(0);
  await page.getByRole("button", { name: "Back to Start" }).click();
  await expect(page.getByRole("button", { name: "Use sample data" })).toBeVisible();
  expect(problems).toEqual([]);
});
