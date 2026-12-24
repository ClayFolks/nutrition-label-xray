import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "../api/server.js";

test("NutritionLabel X-Ray REST API serves health, additives, presets, analyze, and compare", async () => {
  const srv = createServer();
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const { port } = srv.address();
  const base = "http://127.0.0.1:" + port;

  try {
    const health = await (await fetch(base + "/api/health")).json();
    assert.equal(health.ok, true);
    assert.equal(health.service, "nutrition-label-xray");
    assert.ok(health.additives >= 60);

    const dyes = await (await fetch(base + "/api/additives?category=artificial-dye")).json();
    assert.ok(dyes.total >= 8);

    const presets = await (await fetch(base + "/api/presets")).json();
    assert.equal(presets.presets.length, 10);

    const anRes = await fetch(base + "/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(presets.presets[1]),
    });
    assert.equal(anRes.status, 200);
    const an = await anRes.json();
    assert.equal(an.nova.group, 4);

    const cmpRes = await fetch(base + "/api/compare", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ productA: presets.presets[0], productB: presets.presets[1] }),
    });
    assert.equal(cmpRes.status, 200);
    const cmp = await cmpRes.json();
    assert.equal(cmp.winners.overallScore, "A");
  } finally {
    await new Promise((r) => srv.close(r));
  }
});
