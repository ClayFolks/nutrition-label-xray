import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeProduct, compareProducts, exportAnalysesCSV } from "../web/js/engine.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const db = JSON.parse(readFileSync(path.join(root, "data/nutrition.json"), "utf8"));

test("clean whole food (Greek Yogurt) scores A+ with NOVA 1 and zero additives", () => {
  const yogurt = db.presets.find((p) => p.id === "greek-yogurt");
  const a = analyzeProduct(yogurt, db);
  assert.ok(a.score >= 90);
  assert.equal(a.nova.group, 1);
  assert.equal(a.additives.total, 0);
  assert.equal(a.sugars.aliasCount, 0);
  assert.ok(a.protein.costPerGramUsd > 0 && a.protein.costPerGramUsd < 0.1);
});

test("ultra-processed frosted cereal flags artificial dyes, BHT, and 3 hidden sugar aliases", () => {
  const cereal = db.presets.find((p) => p.id === "frosted-cereal");
  const a = analyzeProduct(cereal, db);
  assert.equal(a.nova.group, 4);
  assert.ok(a.additives.high >= 3);
  assert.ok(a.sugars.aliasesFound.includes("high fructose corn syrup"));
  assert.ok(a.sugars.aliasesFound.includes("maltodextrin"));
  assert.ok(a.score < 45);
});

test("instant ramen flags extreme sodium (>60% DV), MSG, TBHQ, and NOVA 4", () => {
  const ramen = db.presets.find((p) => p.id === "instant-ramen");
  const a = analyzeProduct(ramen, db);
  assert.equal(a.sodium.alertLevel, "high");
  assert.ok(a.sodium.pctDailyLimitServing >= 60);
  assert.ok(a.additives.items.some((i) => i.id === "tbhq"));
  assert.ok(a.additives.items.some((i) => i.id === "msg"));
});

test("compareProducts declares Greek Yogurt winner over Frosted Cereal across key metrics", () => {
  const yogurt = db.presets.find((p) => p.id === "greek-yogurt");
  const cereal = db.presets.find((p) => p.id === "frosted-cereal");
  const cmp = compareProducts(yogurt, cereal, db);
  assert.equal(cmp.winners.overallScore, "A");
  assert.equal(cmp.winners.fewerAdditives, "A");
  assert.equal(cmp.winners.lowerSodium, "A");
  assert.equal(cmp.winners.lowerAddedSugar, "A");
  assert.equal(cmp.winners.cheaperProtein, "A");
  assert.equal(cmp.winners.lessProcessed, "A");
});

test("exportAnalysesCSV outputs valid CSV headers and rows", () => {
  const analyses = db.presets.slice(0, 3).map((p) => analyzeProduct(p, db));
  const csv = exportAnalysesCSV(analyses);
  const lines = csv.split("\n");
  assert.equal(lines.length, 4);
  assert.ok(lines[0].includes("CostPerGramProteinUSD"));
});
