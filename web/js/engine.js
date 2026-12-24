// Made by Farbod Yekta.
/**
 * NutritionLabel X-Ray — Ingredient & Nutrition Facts Analyzer Engine (zero dependencies, ESM).
 * Scans ingredient strings for 64 ultra-processed additives & 37 hidden sugar aliases,
 * estimates NOVA processing group (1–4), calculates sodium & sugar daily-value loads,
 * computes cost-per-gram of protein, and supports side-by-side product comparison.
 */

export const FREE_PRESETS = new Set(["greek-yogurt", "frosted-cereal", "instant-ramen", "protein-bar"]);

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function makeBoundaryRegex(phrase) {
  const esc = escapeRegex(phrase.trim());
  return new RegExp("(?<![a-z0-9])" + esc + "(?![a-z0-9])", "i");
}

export function analyzeProduct(product, db) {
  const p = product || {};
  const rawIngredients = String(p.ingredients || "").trim();
  const additivesDb = db?.additives || [];
  const sugarAliasesDb = db?.sugarAliases || [];
  const limits = db?.dailyLimits || { sodiumMg: 2300, addedSugarG: 50, satFatG: 20 };

  const flaggedAdditives = [];
  for (const add of additivesDb) {
    let matchedAlias = null;
    for (const alias of add.aliases || []) {
      if (makeBoundaryRegex(alias).test(rawIngredients)) {
        matchedAlias = alias;
        break;
      }
    }
    if (matchedAlias) {
      flaggedAdditives.push({
        id: add.id,
        name: add.name,
        category: add.category,
        severity: add.severity,
        novaImpact: add.novaImpact,
        why: add.why,
        euNote: add.euNote,
        matched: matchedAlias,
      });
    }
  }

  const sevRank = { high: 0, moderate: 1, low: 2 };
  flaggedAdditives.sort((a, b) => (sevRank[a.severity] ?? 3) - (sevRank[b.severity] ?? 3));

  const sortedSugars = [...sugarAliasesDb].sort((a, b) => b.length - a.length);
  const foundSugars = [];
  let maskedText = rawIngredients.toLowerCase();
  for (const alias of sortedSugars) {
    const rx = makeBoundaryRegex(alias);
    if (rx.test(maskedText)) {
      foundSugars.push(alias);
      maskedText = maskedText.replace(new RegExp(rx.source, "gi"), " ");
    }
  }

  const calories = Math.max(0, Number(p.calories) || 0);
  const proteinG = Math.max(0, Number(p.proteinG) || 0);
  const carbsG = Math.max(0, Number(p.carbsG) || 0);
  const totalSugarG = Math.max(0, Number(p.totalSugarG) || 0);
  const addedSugarG = Math.max(0, Number(p.addedSugarG) || 0);
  const fiberG = Math.max(0, Number(p.fiberG) || 0);
  const fatG = Math.max(0, Number(p.fatG) || 0);
  const satFatG = Math.max(0, Number(p.satFatG) || 0);
  const sodiumMg = Math.max(0, Number(p.sodiumMg) || 0);
  const priceUsd = Math.max(0, Number(p.priceUsd) || 0);
  const servings = Math.max(1, Number(p.servingsPerContainer) || 1);

  const sodiumPctServing = Math.round((sodiumMg / limits.sodiumMg) * 100);
  const sodiumPctContainer = Math.round(((sodiumMg * servings) / limits.sodiumMg) * 100);
  const addedSugarPct = Math.round((addedSugarG / limits.addedSugarG) * 100);
  const satFatPct = Math.round((satFatG / limits.satFatG) * 100);

  const totalProteinContainer = proteinG * servings;
  const costPerGramProtein = totalProteinContainer > 0 && priceUsd > 0 ? +(priceUsd / totalProteinContainer).toFixed(3) : null;
  const costPer30gProtein = costPerGramProtein !== null ? +(costPerGramProtein * 30).toFixed(2) : null;
  const caloriesPerGramProtein = proteinG > 0 ? +(calories / proteinG).toFixed(1) : null;
  const proteinCaloriePct = calories > 0 ? Math.round(((proteinG * 4) / calories) * 100) : 0;

  const ingredientCount = rawIngredients ? rawIngredients.split(/,(?![^()]*\))/).map((s) => s.trim()).filter(Boolean).length : 0;
  const hasNova4Additive = flaggedAdditives.some((a) => a.novaImpact >= 4);
  const hasNova3Additive = flaggedAdditives.some((a) => a.novaImpact === 3);

  let novaGroup = 1;
  let novaLabel = "Unprocessed / Minimally Processed";
  let novaReason = "Short whole-food ingredient list with no industrial additives.";

  if (hasNova4Additive || foundSugars.length >= 2 || flaggedAdditives.length >= 2) {
    novaGroup = 4;
    novaLabel = "Ultra-Processed Food (UPF)";
    novaReason = "Contains industrial cosmetic additives, emulsifiers, artificial sweeteners/flavors, or stacked refined sugars.";
  } else if (hasNova3Additive || ingredientCount >= 4 || addedSugarG > 0 || sodiumMg >= 350) {
    novaGroup = 3;
    novaLabel = "Processed Food";
    novaReason = "Combines whole ingredients with salt, sugar, oil, or mild preservation.";
  } else if (ingredientCount >= 2 && (sodiumMg > 100 || fatG > 10)) {
    novaGroup = 2;
    novaLabel = "Processed Culinary Ingredient";
    novaReason = "Minimal culinary processing or basic extraction.";
  }

  const highCount = flaggedAdditives.filter((a) => a.severity === "high").length;
  const modCount = flaggedAdditives.filter((a) => a.severity === "moderate").length;
  const lowCount = flaggedAdditives.filter((a) => a.severity === "low").length;

  let score = 100;
  score -= highCount * 16;
  score -= modCount * 8;
  score -= lowCount * 3;
  score -= Math.min(24, Math.max(0, foundSugars.length - 1) * 5 + Math.round(addedSugarG * 0.9));
  if (sodiumPctServing >= 50) score -= 22;
  else if (sodiumPctServing >= 25) score -= 12;
  else if (sodiumPctServing >= 15) score -= 5;
  if (satFatPct >= 30) score -= 8;
  if (novaGroup === 4) score -= 8;
  if (proteinCaloriePct >= 35) score += 6;
  if (fiberG >= 4) score += 5;
  score = Math.max(0, Math.min(100, Math.round(score)));

  let grade = "F";
  if (score >= 90) grade = "A+";
  else if (score >= 82) grade = "A";
  else if (score >= 74) grade = "B+";
  else if (score >= 65) grade = "B";
  else if (score >= 52) grade = "C";
  else if (score >= 38) grade = "D";

  return {
    name: p.name || "Custom Product",
    brand: p.brand || "Custom Scan",
    score,
    grade,
    nova: { group: novaGroup, label: novaLabel, reason: novaReason },
    ingredientCount,
    additives: {
      total: flaggedAdditives.length,
      high: highCount,
      moderate: modCount,
      low: lowCount,
      items: flaggedAdditives,
    },
    sugars: {
      aliasesFound: foundSugars,
      aliasCount: foundSugars.length,
      totalSugarG,
      addedSugarG,
      addedSugarPctDV: addedSugarPct,
    },
    sodium: {
      mgPerServing: sodiumMg,
      pctDailyLimitServing: sodiumPctServing,
      pctDailyLimitContainer: sodiumPctContainer,
      alertLevel: sodiumPctServing >= 35 ? "high" : sodiumPctServing >= 18 ? "moderate" : "low",
    },
    protein: {
      gramsPerServing: proteinG,
      totalGramsContainer: +(totalProteinContainer).toFixed(1),
      costPerGramUsd: costPerGramProtein,
      costPer30gUsd: costPer30gProtein,
      caloriesPerGram: caloriesPerGramProtein,
      proteinCaloriePct,
    },
    macros: { calories, proteinG, carbsG, fiberG, fatG, satFatG, satFatPctDV: satFatPct, priceUsd, servings },
  };
}

export function compareProducts(prodA, prodB, db) {
  const a = analyzeProduct(prodA, db);
  const b = analyzeProduct(prodB, db);

  const pickWinner = (valA, valB, higherIsBetter) => {
    if (valA == null && valB == null) return "tie";
    if (valA == null) return "B";
    if (valB == null) return "A";
    if (valA === valB) return "tie";
    return (higherIsBetter ? valA > valB : valA < valB) ? "A" : "B";
  };

  return {
    productA: a,
    productB: b,
    winners: {
      overallScore: pickWinner(a.score, b.score, true),
      fewerAdditives: pickWinner(a.additives.total, b.additives.total, false),
      lowerSodium: pickWinner(a.sodium.mgPerServing, b.sodium.mgPerServing, false),
      lowerAddedSugar: pickWinner(a.sugars.addedSugarG, b.sugars.addedSugarG, false),
      cheaperProtein: pickWinner(a.protein.costPerGramUsd, b.protein.costPerGramUsd, false),
      lessProcessed: pickWinner(a.nova.group, b.nova.group, false),
    },
  };
}

export function exportAnalysesCSV(analyses) {
  const cols = [
    "Name", "XRayScore", "Grade", "NOVA", "AdditivesTotal", "HighRiskAdditives",
    "HiddenSugarAliases", "AddedSugarG", "SodiumMg", "SodiumPctDV",
    "ProteinG", "CostPerGramProteinUSD", "Calories"
  ];
  const esc = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  const rows = analyses.map((a) => [
    a.name, a.score, a.grade, a.nova.group, a.additives.total, a.additives.high,
    a.sugars.aliasCount, a.sugars.addedSugarG, a.sodium.mgPerServing, a.sodium.pctDailyLimitServing,
    a.protein.gramsPerServing, a.protein.costPerGramUsd ?? "", a.macros.calories
  ].map(esc).join(","));
  return [cols.join(","), ...rows].join("\n");
}
