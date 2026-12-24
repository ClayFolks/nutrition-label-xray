import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("canonical, web, and mobile nutrition.json are identical and contain 60+ additives", () => {
  const d1 = readFileSync(path.join(root, "data/nutrition.json"), "utf8");
  const d2 = readFileSync(path.join(root, "web/data/nutrition.json"), "utf8");
  const d3 = readFileSync(path.join(root, "mobile/data/nutrition.json"), "utf8");
  assert.equal(d1, d2);
  assert.equal(d1, d3);
  const parsed = JSON.parse(d1);
  assert.ok(parsed.additives.length >= 60);
  assert.ok(parsed.sugarAliases.length >= 30);
  assert.ok(parsed.presets.length >= 10);
});
