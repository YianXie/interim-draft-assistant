import { test, expect } from "@playwright/test";
import { ORIGIN, buildDraft, dropSchool, visibleStrings, watchPage } from "./helpers.ts";
import { forbiddenIn } from "./words.ts";

const POLICY = `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; form-action 'none'; base-uri 'none'`;

test("/docs has every section in its sidebar, the same policy, no outside requests and no forbidden words", async ({ page, context }) => {
  const watch = watchPage(page);
  await watch.listenForCsp();
  const seen: string[] = [];
  context.on("request", (r) => seen.push(r.url()));
  await page.goto("/docs");
  await expect(page.locator("h1")).toHaveText("Documentation");
  // The policy is the first element in head, as on the page itself.
  expect(await page.evaluate(() => { const m = document.head.firstElementChild as HTMLMetaElement; return m.httpEquiv === "Content-Security-Policy" && m.content; })).toBe(POLICY);
  for (const id of ["start", "files", "import", "import-steps", "sample", "fit", "how", "rules", "priority", "after", "data", "words"]) {
    await expect(page.locator(`.docs-nav a[href="#${id}"]`)).toHaveCount(1);
    await expect(page.locator(`#${id}`)).toHaveCount(1);
  }
  await page.locator('.docs-nav a[href="#fit"]').click();
  await expect(page).toHaveURL(/#fit$/);
  await expect(page.locator("#fit h2")).toBeInViewport();
  expect(forbiddenIn(await visibleStrings(page))).toEqual([]);
  expect(seen.filter((u) => !u.startsWith(ORIGIN))).toEqual([]);
  expect(await watch.csp()).toEqual([]);
  expect(watch.problems).toEqual([]);
});

test("/docs links each file in The files to its sample, and every one downloads", async ({ page }) => {
  await page.goto("/docs");
  const links = page.locator("#files td:first-child a[download]");
  const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
  const names = ["courses", "staff", "returning", "round1", "round2", "singapore", "past-allocation", "past-round1", "past-round2", "past-singapore", "fit"];
  expect(hrefs).toEqual(names.map((n) => `/sample/${n}.xlsx`));
  for (const href of hrefs) {
    const r = await page.request.get(href);
    expect(r.status(), href).toBe(200);
    // An .xlsx is a zip: it starts with PK.
    expect((await r.body()).subarray(0, 2).toString(), href).toBe("PK");
  }
});

test("Start and the draft each link to /docs in a new tab, and Start no longer folds How it works", async ({ page }) => {
  await page.goto("/");
  const link = page.locator("[data-docs]");
  await expect(link).toHaveAttribute("href", "/docs");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(page.getByText("How it works")).toHaveCount(0);
  // A new tab, so files held on Start are not lost.
  const [docs] = await Promise.all([page.context().waitForEvent("page"), link.click()]);
  await expect(docs.locator("h1")).toHaveText("Documentation");
  await docs.close();
  await dropSchool(page);
  await buildDraft(page);
  await expect(page.locator("#done [data-docs]")).toHaveAttribute("href", "/docs");
  await expect(page.locator("#done [data-docs]")).toHaveAttribute("target", "_blank");
});
