// Shared by the browser tests that add last year's four files to the six.
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { pastFiles } from "../unit/past-fixture.ts";
import { buildButton, schoolFiles } from "./helpers.ts";

export const tenFiles = () => [...schoolFiles(), ...pastFiles];

// Through the file input; Build is unlocked when it returns.
export async function dropTen(page: Page) {
  await page.goto("/");
  await page.locator('[data-k="files"]').setInputFiles(tenFiles());
  await expect(buildButton(page)).toBeEnabled();
}
