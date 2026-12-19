import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { IMPORT_BUDGET } from "../e2e/import-budget.mjs";

test("the Import screen's budget is unchanged", () => {
  const { sha256 } = JSON.parse(readFileSync(new URL("../e2e/import-lock.json", import.meta.url), "utf8"));
  assert.equal(createHash("sha256").update(JSON.stringify(IMPORT_BUDGET)).digest("hex"), sha256);
});
