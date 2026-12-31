---
name: danex-content-audit
description: Audit the MakanApaMY food catalogue, image licences, credits, and bilingual copy for honesty, attribution completeness, and community sensitivity. Use when adding/editing dishes, images, credits, or Malay/English copy.
---

# Danex Content Audit

1. Run `npm run audit:data` and `npm run audit:images`. Both must pass.
2. Every dish: unique id, Malay + English name/description, primary state + `states` associations, category, MYR estimate (`priceMin <= priceMax`), meals, weather suitability, dietary tags, image path, complete image credit, ≥1 source link.
3. Images: only `public/food/*.webp` + neutral fallback. Each non-fallback image must come from Wikimedia Commons with an accepted free licence (CC0, public domain, CC BY, CC BY-SA), have author + licence + source URL in `foods.json` and `docs/CREDITS.md`. Review a contact sheet for mismatches.
4. Honesty: prices are estimates; dietary tags are ingredient/preparation guidance, not halal/vegan/vegetarian certification; no invented nutrition facts or certifications.
5. Language: Bahasa Melayu Malaysia is natural and consistent; English is idiomatic. Humour is inclusive and never stereotypes ethnicity, religion, gender, region, or body type.
6. When editing the source list, verify URLs respond (or mark uncertain) and keep the fetch script reproducible.
