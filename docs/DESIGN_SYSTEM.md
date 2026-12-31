# DanexLab Design System — “Kopitiam Poster, Zine Energy”

MakanApaMY should feel like a hand-pasted food poster on a kopitiam wall, reimagined by a studio that loves grid lines, fluorescent price stickers, and ridiculous headlines. Editorial, loud, useful. Never a SaaS dashboard.

## 1. Palette

| Token | Hex | Role |
| --- | --- | --- |
| Ink | `#141613` | Primary text, thick rules, hard shadows, dark canvas |
| Lime | `#D4FA45` | DanexLab signature accent, primary CTA, sticker fills, dark-theme highlight |
| Paper | `#F5F2E9` | Warm print canvas (light theme), text on ink |
| Chilli | `#FF6347` | Alert/hot/spicy/price tags, small accents — never large body copy backgrounds with white text |
| White | `#FFFFFF` | Cards/photo mats and quiet surfaces |
| Lime-ink | `#2A3308` | Supporting lime tones for texture mixes |
| Chilli-deep | `#9B2C17` | Accessible chilli text on paper/light surfaces (AA) |

Dark theme uses Ink as canvas, warm off-white `#F1EFE6` text, Lime accent, and Paper cards. Chilli is used as a highlight, not a reading surface. Functional text meets WCAG AA; Lime is paired with Ink text (high contrast), never white text on lime.

## 2. Typography

| Role | Family | Usage |
| --- | --- | --- |
| Display | **Space Grotesk** 700/600 | Hero headline, section titles, wordmark, numbers |
| Body / UI | **Plus Jakarta Sans** 400/500/600/700 | Paragraphs, buttons, forms, navigation |
| Meta | **IBM Plex Mono** 400/500/600 | Eyebrows, labels, prices, stamps, ticker, table data, credits |

- Eyebrows: mono, uppercase, 11–12 px, tracked `0.14em`, preceded by a small lime square or rule.
- Hero headline: clamp ~2.9rem–6.8rem, tight leading `0.9`, tight tracking, mixed weight and italic-accent line, highlighted word inside a lime slab.
- Never all-caps long paragraphs. No letter-spacing on Malay body copy.
- Font loading: self-hosted WOFF2, `font-display: swap`, fallback stacks `Arial Narrow`/system.

## 3. Layout & surface language

- **Edges, not bubbles.** Cards use 2px ink borders, 6–10px radius max, hard offset shadows `4px 4px 0 Ink` or `6px 6px 0 Lime/Chilli`; no glassmorphism, no blurred purple blobs.
- **Poster grid.** 12-column desktop grid with visible hairlines in hero/feature sections; content max-width 1240px; generous 96–128px section rhythm; mobile 16–20px gutters.
- **Print textures.** Halftone dot fields (CSS radial-gradient / SVG pattern), coarse paper noise via CSS gradient, torn-paper / tape accents, rotated stamp stickers, barcode-like meta strips.
- **Photography.** 4:3 photo in ink frame, rounded 4px, offset chilli/lime block behind, mono caption strip with licence/author.
- **No generic AI tells.** No purple/blue gradients, no three-column icon-card grid of sameness, no floating glass nav, no emoji-heavy headings, no meaningless blob illustrations, no centered-everything.

## 4. Signature components

| Component | Description |
| --- | --- |
| **Wordmark** | `danexlab` lowercase Space Grotesk with custom lime `d` mark and chilli dot; paired lockup “DanexLab / Experiment 001” |
| **Product lockup** | `makanapa` + chilli `MY` sticker in a rotated ink/lime slab |
| **Ticker** | Infinite mono marquee: “NASI LEMAK • ROTI CANAI • …” on lime, pauses with reduced motion |
| **Mode chips** | Hard-edged sticker buttons with mode icon + short name; active = Ink bg + Lime text + pressed offset |
| **Roulette** | Horizontal / vertical reel of dish thumbnails and names behind an ink-framed “window”, settles on the seeded pick with spring; reduced-motion skips animation |
| **Result card** | Editorial food card: giant dish name, state stamp, price sticker, reason bullets, dietary chips, action row (Share, Favourite, Another) |
| **Stamp** | Rotated circular/rectangular outlined stencil used for passports and “DANEXLAB VERIFIED VIBES” type marks |
| **Price sticker** | Mono `RM 5–8` on lime/chilli/ink with “ANGGARAN” microcopy |
| **Nav** | Sticky paper/ink bar with thick bottom rule, mono menu, active underline block; mobile full-screen sheet |

## 5. Motion

- Library: `motion` (Motion for React) + CSS.
- Durations 140–420 ms for UI feedback; roulette ~1.6 s (reduced-motion: ≤150 ms or instant).
- Signature moments: hero ticker drift, roulette settle + stamp press, result card paper-flip, stamp thump in passport, button press translate onto hard shadow.
- `prefers-reduced-motion: reduce` disables ticker drift, roulette spin and transform animations globally.

## 6. Voice & humour

- Bahasa Melayu first: conversational, self-aware, lightly dramatic. English mirrors the energy without translating literally.
- Examples: “Dompet tengah nazak? Kami dengar.” / “Wallet on life support? We hear you.”; “Diet esok. Hari ini kita uruskan emosi dulu.” / “Diet starts tomorrow. Today we handle our feelings first.”; “Hujan? Masa untuk menyelesaikan masalah dengan sup.” / “Raining? Time to solve problems with soup.”; empty state: “Tiada yang padan. Jangan risau, bukan rezeki anda hari ini — longgarkan satu syarat.” / “Nothing matches. Not your day — loosen one filter.”
- Restrictions: no stereotypes about ethnicity, religion, gender, region, class, body size; no politics; no vulgarity; no mocking of poverty — “pokai” humour targets the relatable student experience, never shames people. Dietary and health notes stay respectful and non-medical.

## 7. Iconography & imagery

- Lucide icons, 1.75–2 px stroke, 18–22px, paired with labels (never icon-only without accessible name).
- Food photos always carry credit metadata; fallback illustration is an original flat ink/lime/paper bowl-and-chopsticks composition, not clip art.
- App icons: Ink rounded-square field, Lime “M”/bowl monogram with Chilli dot; maskable safe zone 80%.

## 8. Accessibility rules

- Body text on Paper/White uses Ink. Mono labels minimum 12px at high contrast.
- Focus ring: 3px Chilli outline with 2px offset plus 1px Ink/Tape so it is visible on lime and ink.
- Interactive hit areas ≥44×44px.
- Colour never carries meaning alone (mode, favourites, dietary tags all have text/icons).
- Dialogs trap focus, close on Escape, restore focus, use `role="dialog" aria-modal="true"`.
- Live regions for recommendation changes and map fetch status.
- Contrast targets: Ink on Paper ≈ 16:1; Ink on Lime ≈ 14:1; Ink on Chilli ≈ 5.7:1; Chilli-deep on Paper ≥ 6:1.
