// Made by Farbod Yekta.
import { FREE_PRESETS, analyzeProduct, compareProducts, exportAnalysesCSV } from "./engine.js";

const PANTRY_KEY = "nlx_pantry_v1";
const $ = (id) => document.getElementById(id);

let db = null;
let pro = null;
let activePresetId = "frosted-cereal";
let currentProduct = null;
let currentAnalysis = null;
let pantry = [];

function isPro() {
  return Boolean(pro && pro.isUnlocked());
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function loadPantry() {
  try { pantry = JSON.parse(localStorage.getItem(PANTRY_KEY) || "[]"); } catch { pantry = []; }
}

function savePantryStore() {
  try { localStorage.setItem(PANTRY_KEY, JSON.stringify(pantry)); } catch {}
}

function fillForm(p) {
  $("inName").value = p.name || "";
  $("inPrice").value = p.priceUsd ?? "";
  $("inServings").value = p.servingsPerContainer ?? 1;
  $("inCalories").value = p.calories ?? 0;
  $("inProtein").value = p.proteinG ?? 0;
  $("inSodium").value = p.sodiumMg ?? 0;
  $("inAddedSugar").value = p.addedSugarG ?? 0;
  $("inTotalSugar").value = p.totalSugarG ?? 0;
  $("inFiber").value = p.fiberG ?? 0;
  $("inSatFat").value = p.satFatG ?? 0;
  $("inFat").value = p.fatG ?? 0;
  $("inIngredients").value = p.ingredients || "";
}

function readForm() {
  return {
    id: activePresetId || "custom",
    name: $("inName").value.trim() || "Custom Product",
    priceUsd: Number($("inPrice").value) || 0,
    servingsPerContainer: Number($("inServings").value) || 1,
    calories: Number($("inCalories").value) || 0,
    proteinG: Number($("inProtein").value) || 0,
    sodiumMg: Number($("inSodium").value) || 0,
    addedSugarG: Number($("inAddedSugar").value) || 0,
    totalSugarG: Number($("inTotalSugar").value) || 0,
    fiberG: Number($("inFiber").value) || 0,
    satFatG: Number($("inSatFat").value) || 0,
    fatG: Number($("inFat").value) || 0,
    ingredients: $("inIngredients").value,
  };
}

function highlightIngredients(raw, analysis) {
  if (!raw.trim()) return '<span class="muted">Enter an ingredient list above to highlight additives and hidden sugars.</span>';
  const tokens = [];
  for (const item of analysis.additives.items) {
    tokens.push({ phrase: item.matched, cls: item.severity === "high" ? "hl-high" : "hl-mod" });
  }
  for (const sugar of analysis.sugars.aliasesFound) {
    tokens.push({ phrase: sugar, cls: "hl-sugar" });
  }
  tokens.sort((a, b) => b.phrase.length - a.phrase.length);
  const classByLower = new Map();
  const patterns = [];
  for (const t of tokens) {
    const k = t.phrase.toLowerCase();
    if (classByLower.has(k)) continue;
    classByLower.set(k, t.cls);
    patterns.push(t.phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  }
  if (!patterns.length) return esc(raw);
  const combined = new RegExp("(?<![a-z0-9])(" + patterns.join("|") + ")(?![a-z0-9])", "gi");
  let out = "";
  let last = 0;
  for (const m of raw.matchAll(combined)) {
    const idx = m.index ?? 0;
    out += esc(raw.slice(last, idx));
    const cls = classByLower.get(m[0].toLowerCase()) || "hl-mod";
    out += '<span class="' + cls + '">' + esc(m[0]) + "</span>";
    last = idx + m[0].length;
  }
  out += esc(raw.slice(last));
  return out;
}

function renderPresets() {
  const host = $("presetPills");
  host.innerHTML = "";
  for (const p of db.presets) {
    const locked = !FREE_PRESETS.has(p.id) && !isPro();
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-pill" + (activePresetId === p.id ? " active" : "");
    btn.innerHTML = esc(p.name) + (locked ? ' <span class="cf-lock-pill">🔒 Pro</span>' : "");
    btn.addEventListener("click", () => {
      if (locked) { pro?.requirePro(p.name + " preset"); return; }
      activePresetId = p.id;
      fillForm(p);
      runXRay();
      renderPresets();
    });
    host.appendChild(btn);
  }
}

function runXRay() {
  currentProduct = readForm();
  currentAnalysis = analyzeProduct(currentProduct, db);
  const a = currentAnalysis;

  // Score gauge
  $("scoreNum").textContent = String(a.score);
  $("scoreGrade").textContent = "Grade " + a.grade;
  const arc = $("gaugeArc");
  const offset = 314 - (314 * a.score) / 100;
  arc.setAttribute("stroke-dashoffset", String(offset));
  arc.style.stroke = a.score >= 74 ? "#22c55e" : a.score >= 50 ? "#f59e0b" : "#ef4444";

  // NOVA badge
  const nb = $("novaBadge");
  nb.textContent = "NOVA " + a.nova.group + " · " + a.nova.label;
  nb.className = "nova-badge nova-" + a.nova.group;
  $("novaReason").textContent = a.nova.reason;

  // Protein economics
  $("costPerGram").textContent = a.protein.costPerGramUsd != null ? "$" + a.protein.costPerGramUsd.toFixed(3) : "N/A";
  $("costPer30g").textContent = a.protein.costPer30gUsd != null ? "$" + a.protein.costPer30gUsd.toFixed(2) : "—";
  $("calPerGram").textContent = a.protein.caloriesPerGram != null ? a.protein.caloriesPerGram + " kcal" : "—";
  $("proteinCalPct").textContent = a.protein.proteinCaloriePct + "%";

  // Sodium bar
  $("sodiumStat").textContent = a.sodium.mgPerServing + " mg (" + a.sodium.pctDailyLimitServing + "% DV)";
  const sBar = $("sodiumBar");
  sBar.style.width = Math.min(100, a.sodium.pctDailyLimitServing) + "%";
  sBar.style.background = a.sodium.alertLevel === "high" ? "#ef4444" : a.sodium.alertLevel === "moderate" ? "#f59e0b" : "#22c55e";
  $("sodiumContainerNote").textContent = "Whole package (" + a.macros.servings + " serv): " + a.sodium.pctDailyLimitContainer + "% of daily 2,300 mg sodium limit.";

  // Sugar bar
  $("sugarStat").textContent = a.sugars.addedSugarG + " g added (" + a.sugars.addedSugarPctDV + "% DV) · " + a.sugars.aliasCount + " aliases";
  const sugBar = $("sugarBar");
  sugBar.style.width = Math.min(100, a.sugars.addedSugarPctDV) + "%";
  sugBar.style.background = a.sugars.addedSugarPctDV >= 25 || a.sugars.aliasCount >= 2 ? "#ef4444" : a.sugars.addedSugarPctDV >= 10 ? "#f59e0b" : "#22c55e";
  $("sugarAliasesChips").innerHTML = a.sugars.aliasesFound.length
    ? a.sugars.aliasesFound.map((s) => '<span class="sugar-chip">🍬 ' + esc(s) + "</span>").join("")
    : '<span class="clean-chip">✓ Zero hidden sugar aliases detected</span>';

  // Highlighted ingredients
  $("highlightedIngredients").innerHTML = highlightIngredients(currentProduct.ingredients, a);

  // Additives list
  $("additiveCounts").textContent = a.additives.total + " flagged (" + a.additives.high + " high · " + a.additives.moderate + " mod)";
  const list = $("additiveList");
  if (!a.additives.items.length) {
    list.innerHTML = '<div class="add-item sev-low"><div class="add-top"><span class="add-name">✓ Clean Label — Zero Flagged Industrial Additives</span></div><p class="add-why">No artificial dyes, nitrates, synthetic emulsifiers, artificial sweeteners, or trans-fat markers detected.</p></div>';
  } else {
    list.innerHTML = a.additives.items.map((item) =>
      '<div class="add-item sev-' + item.severity + '">' +
        '<div class="add-top"><span class="add-name">' + esc(item.name) + '</span><span class="sev-tag ' + item.severity + '">' + item.severity + "</span></div>" +
        '<p class="add-why">' + esc(item.why) + "</p>" +
        '<p class="add-eu">Category: ' + esc(item.category) + " · " + esc(item.euNote) + "</p>" +
      "</div>"
    ).join("");
  }
}

function renderCompare() {
  const host = $("compareGateHost");
  if (!isPro()) {
    window.ClayFolksGate?.overlay(host, "Side-by-Side Product Comparison", "Compare any two packaged foods across X-Ray Score, NOVA group, sodium load, and $/g protein with Pro.");
    host.querySelectorAll("[data-cf-locked]").forEach((el) => el.addEventListener("click", () => pro?.open()));
    return;
  }
  window.ClayFolksGate?.removeOverlay(host);

  const allItems = [...db.presets, ...pantry];
  const selA = $("cmpSelectA");
  const selB = $("cmpSelectB");
  if (!selA.options.length) {
    allItems.forEach((item, idx) => {
      selA.add(new Option(item.name, String(idx)));
      selB.add(new Option(item.name, String(idx)));
    });
    selA.value = "0";
    selB.value = "1";
  }
  const prodA = allItems[Number(selA.value)] || db.presets[0];
  const prodB = allItems[Number(selB.value)] || db.presets[1];
  const cmp = compareProducts(prodA, prodB, db);
  const w = cmp.winners;

  const rows = [
    ["X-Ray Health Score", cmp.productA.score + " (" + cmp.productA.grade + ")", cmp.productB.score + " (" + cmp.productB.grade + ")", w.overallScore],
    ["NOVA Processing Group", "NOVA " + cmp.productA.nova.group, "NOVA " + cmp.productB.nova.group, w.lessProcessed],
    ["Flagged Additives", cmp.productA.additives.total + " (" + cmp.productA.additives.high + " high)", cmp.productB.additives.total + " (" + cmp.productB.additives.high + " high)", w.fewerAdditives],
    ["Sodium / Serving", cmp.productA.sodium.mgPerServing + " mg (" + cmp.productA.sodium.pctDailyLimitServing + "%)", cmp.productB.sodium.mgPerServing + " mg (" + cmp.productB.sodium.pctDailyLimitServing + "%)", w.lowerSodium],
    ["Added Sugar / Serving", cmp.productA.sugars.addedSugarG + " g (" + cmp.productA.sugars.aliasCount + " aliases)", cmp.productB.sugars.addedSugarG + " g (" + cmp.productB.sugars.aliasCount + " aliases)", w.lowerAddedSugar],
    ["Cost / Gram Protein", cmp.productA.protein.costPerGramUsd != null ? "$" + cmp.productA.protein.costPerGramUsd.toFixed(3) : "N/A", cmp.productB.protein.costPerGramUsd != null ? "$" + cmp.productB.protein.costPerGramUsd.toFixed(3) : "N/A", w.cheaperProtein],
  ];

  $("compareResults").innerHTML =
    '<table class="cmp-table"><thead><tr><th>Metric</th><th>' + esc(cmp.productA.name) + "</th><th>" + esc(cmp.productB.name) + "</th></tr></thead><tbody>" +
    rows.map(([label, va, vb, win]) =>
      "<tr><td>" + label + '</td><td class="' + (win === "A" ? "win-cell" : "") + '">' + esc(va) + (win === "A" ? " ✓" : "") +
      '</td><td class="' + (win === "B" ? "win-cell" : "") + '">' + esc(vb) + (win === "B" ? " ✓" : "") + "</td></tr>"
    ).join("") + "</tbody></table>";
}

function renderDatabase() {
  const host = $("dbGateHost");
  if (!isPro()) {
    window.ClayFolksGate?.overlay(host, "Full 64-Additive Encyclopedia", "Search and filter all 64 food additives with health rationale and EU regulatory notes in Pro.");
    host.querySelectorAll("[data-cf-locked]").forEach((el) => el.addEventListener("click", () => pro?.open()));
    return;
  }
  window.ClayFolksGate?.removeOverlay(host);

  const q = ($("dbSearch").value || "").toLowerCase();
  const cat = $("dbCategory").value;
  const list = db.additives.filter((a) =>
    (!cat || a.category === cat) &&
    (!q || a.name.toLowerCase().includes(q) || a.why.toLowerCase().includes(q) || a.aliases.some((al) => al.includes(q)))
  );

  $("dbGrid").innerHTML = list.map((item) =>
    '<div class="add-item sev-' + item.severity + '">' +
      '<div class="add-top"><span class="add-name">' + esc(item.name) + '</span><span class="sev-tag ' + item.severity + '">' + item.severity + "</span></div>" +
      '<p class="add-why">' + esc(item.why) + "</p>" +
      '<p class="add-eu">' + esc(item.euNote) + "</p>" +
    "</div>"
  ).join("");
}

function renderPantry() {
  const host = $("pantryGateHost");
  if (!isPro()) {
    window.ClayFolksGate?.overlay(host, "Pantry Tracker & CSV/JSON Export", "Save scanned products, track your cleanest protein sources, and export CSV/JSON reports with Pro.");
    host.querySelectorAll("[data-cf-locked]").forEach((el) => el.addEventListener("click", () => pro?.open()));
    return;
  }
  window.ClayFolksGate?.removeOverlay(host);

  const list = $("pantryList");
  if (!pantry.length) {
    list.innerHTML = '<p class="muted">No products saved yet. Click "+ Save to Pantry" in the X-Ray Scanner to track your groceries.</p>';
    return;
  }
  list.innerHTML = pantry.map((p, idx) => {
    const a = analyzeProduct(p, db);
    return '<div class="pantry-row"><div><strong>' + esc(a.name) + '</strong> <span class="muted">· Score ' + a.score + " (" + a.grade + ") · NOVA " + a.nova.group + " · " + a.additives.total + " additives · " + (a.protein.costPerGramUsd != null ? "$" + a.protein.costPerGramUsd.toFixed(3) + "/g protein" : "—") + '</span></div>' +
      '<button class="btn btn-ghost btn-sm" data-del-pantry="' + idx + '" type="button">Remove</button></div>';
  }).join("");
  list.querySelectorAll("[data-del-pantry]").forEach((b) => {
    b.addEventListener("click", () => {
      pantry.splice(Number(b.dataset.delPantry), 1);
      savePantryStore();
      renderPantry();
    });
  });
}

function downloadFile(name, content, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function renderAllViews() {
  renderPresets();
  runXRay();
  renderCompare();
  renderDatabase();
  renderPantry();
}

function bindEvents() {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-tab").forEach((b) => { b.classList.remove("active"); b.setAttribute("aria-selected", "false"); });
      document.querySelectorAll(".view").forEach((v) => { v.classList.remove("active"); v.hidden = true; });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      const target = $("view-" + btn.dataset.view);
      if (target) { target.classList.add("active"); target.hidden = false; }
      renderCompare();
      renderDatabase();
      renderPantry();
    });
  });

  ["inName", "inPrice", "inServings", "inCalories", "inProtein", "inSodium", "inAddedSugar", "inTotalSugar", "inFiber", "inSatFat", "inFat", "inIngredients"].forEach((id) => {
    $(id).addEventListener("input", () => {
      activePresetId = null;
      runXRay();
    });
  });

  $("btnNewCustom").addEventListener("click", () => {
    if (!isPro()) { pro?.requirePro("Unlimited Custom Label Scans"); return; }
    activePresetId = null;
    fillForm({ name: "My Custom Product", priceUsd: 4.99, servingsPerContainer: 4, calories: 180, proteinG: 12, sodiumMg: 320, addedSugarG: 4, totalSugarG: 6, fiberG: 3, satFatG: 2, fatG: 6, ingredients: "" });
    runXRay();
    renderPresets();
  });

  $("btnSavePantry").addEventListener("click", () => {
    if (!isPro()) { pro?.requirePro("Pantry Tracker"); return; }
    pantry.unshift(readForm());
    savePantryStore();
    renderPantry();
  });

  $("cmpSelectA").addEventListener("change", renderCompare);
  $("cmpSelectB").addEventListener("change", renderCompare);
  $("dbSearch").addEventListener("input", renderDatabase);
  $("dbCategory").addEventListener("change", renderDatabase);

  $("btnExportCsv").addEventListener("click", () => {
    if (!isPro()) { pro?.requirePro("CSV Export"); return; }
    const items = (pantry.length ? pantry : db.presets).map((p) => analyzeProduct(p, db));
    downloadFile("nutrition-xray-report.csv", exportAnalysesCSV(items), "text/csv");
  });
  $("btnExportJson").addEventListener("click", () => {
    if (!isPro()) { pro?.requirePro("JSON Export"); return; }
    const items = (pantry.length ? pantry : db.presets).map((p) => analyzeProduct(p, db));
    downloadFile("nutrition-xray-report.json", JSON.stringify(items, null, 2), "application/json");
  });
}

async function init() {
  const res = await fetch("data/nutrition.json");
  db = await res.json();
  loadPantry();

  if (window.ClayFolksPro && window.ClayFolksProConfig) {
    const cfg = window.ClayFolksProConfig;
    pro = window.ClayFolksPro.init({
      app: cfg.slug,
      buyAppUrl: cfg.buyAppUrl,
      buyAllUrl: cfg.buyAllUrl,
      appLicenseListed: cfg.appLicenseListed,
      mount: "#proBadgeSlot",
      freeLabel: "Free Mode",
      onChange: () => renderAllViews(),
    });
  }

  bindEvents();
  const starter = db.presets.find((p) => p.id === activePresetId) || db.presets[0];
  fillForm(starter);
  renderAllViews();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

init();
