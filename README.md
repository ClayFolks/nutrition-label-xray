# NutritionLabel X-Ray

A fast, privacy-first **packaged-food ingredient & nutrition-label analyzer** that runs 100% offline. Pick from curated real-world food presets or paste any Nutrition Facts & ingredient list to instantly expose **ultra-processed additives**, **hidden sugar aliases**, **sodium daily-limit load**, **NOVA processing group (1–4)**, **cost-per-gram of protein**, and **side-by-side product comparisons**.

**Live App:** [https://clayfolks.github.io/nutrition-label-xray/](https://clayfolks.github.io/nutrition-label-xray/)

![NutritionLabel X-Ray Desktop View](docs/screenshots/desktop.png)

## Key Features

- **64-Additive X-Ray Scanner:** Flags artificial dyes (Red 40, Yellow 5, Titanium Dioxide), nitrates/nitrites, TBHQ/BHA/BHT, gut-disrupting emulsifiers (Polysorbate 80, CMC, DATEM), artificial sweeteners & sugar alcohols, and trans-fat/industrial oil markers — with plain-English health explanations and EU regulatory context.
- **37 Hidden Sugar Aliases:** Spots stacked sugars (`high fructose corn syrup`, `maltodextrin`, `dextrose`, `evaporated cane juice`, `brown rice syrup`, etc.) and highlights them inline inside the ingredient text.
- **NOVA Processing Estimator & X-Ray Score (0–100):** Transparent scoring and NOVA 1–4 classification.
- **Protein Economics:** Instantly calculates **$/gram of protein**, **$/30g protein serving**, **kcal/g protein**, and **% of calories from protein**.
- **Full Stack:** Zero-build offline PWA (`web/`), zero-dependency Node REST API (`api/server.js`), canonical JSON dataset (`data/nutrition.json`), and React Native (Expo) companion (`mobile/`).

## Mobile View

<p align="center">
  <img src="docs/screenshots/mobile.png" alt="NutritionLabel X-Ray Mobile View" width="320" />
</p>

## Free vs. Pro

| Capability | Free | Pro ([NutritionLabel X-Ray Pro — $4.99](https://payhip.com/b/Ux9pM)) |
| --- | --- | --- |
| 4 Starter Food Presets + Instant Ingredient &amp; Macro X-Ray | Included | Included |
| Inline Additive &amp; Hidden Sugar Highlighter + Protein $/g | Included | Included |
| All 10 Curated Food Presets + Unlimited Custom Label Scans | — | Included |
| Side-by-Side 2-Product Comparison Matrix | — | Included |
| Searchable 64-Additive Encyclopedia | — | Included |
| Saved Pantry Tracker + CSV / JSON Report Export | — | Included |

Unlock Pro with the **[$4.99 NutritionLabel X-Ray Pro License](https://payhip.com/b/Ux9pM)**. You can also get [ClayFolks Bundle 2 (10 New Apps, $24.99)](https://payhip.com/b/SZ2GI) or the **[ClayFolks All-Access Pass ($29.99)](https://payhip.com/b/DQT94)**, whose one key unlocks every ClayFolks app offline.

## Quick Start & REST API

```bash
npm start   # Runs REST API + static PWA at http://127.0.0.1:3082
npm test    # Runs all unit tests
```

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/health` | `GET` | Service health &amp; database counts |
| `/api/presets` | `GET` | 10 curated packaged-food presets |
| `/api/additives` | `GET` | Filterable 64-additive database (`?category=&q=`) |
| `/api/sugar-aliases` | `GET` | 37 hidden sugar alias patterns |
| `/api/analyze` | `POST` | Analyze a product's ingredients &amp; macros |
| `/api/compare` | `POST` | Side-by-side comparison of `productA` vs `productB` |

## License

MIT — Copyright (c) 2026 ClayFolks.
