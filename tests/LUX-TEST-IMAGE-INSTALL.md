# Lux Test source-image installation and validation

**Working branch:** `lux-test-unified-logic`  
**Source archives:** `Lux-Test-Assets-Part-1.zip`, `Lux-Test-Assets-Part-2.zip`, `Lux-Test-Assets-Part-3.zip` (repository root)  
**Workflow:** `.github/workflows/install-lux-test-assets.yml`

## Installed paths

- `tests/assets/images/` — 62 named road-sign and diagram WebP files.
- `tests/assets/test-images/` — 68 question-specific WebP files.

## Successful validation run

- **Workflow run:** [48125749676](https://github.com/Luxolog/coki-driving-school/actions/runs/48125749676)
- **Run result:** SUCCESS
- **Commit tested:** `aab2b6a4d0076b43ea7fc3253babd18025379684`
- **Validation output:** `PASS: 128 sequential questions; 62 named images; 68 question-image files; all references resolve.`

The workflow extracted all three source parts, verified the 128-question sequence and the fixed `A/B/C` answer-choice order, confirmed 68 referenced image paths, and checked that every reference resolved. It also confirmed exactly 62 named WebP files and 68 question-specific WebP files. The final `git add` detected no changes, meaning the assets were already installed identically to the extracted archive contents; no duplicate asset commit was needed.

## Special image handling

- Q55 uses three separate option images: `question-image-27.webp`, `question-image-28.webp`, and `question-image-29.webp`.
- Q96 uses both original diagrams: `question-image-50.webp` and `question-image-51.webp`.
- The beta player loads these directly as WebP files and preserves their proportions.

## Scope of this PASS

This validates archive extraction, file counts, question numbering, fixed answer-choice metadata, and all 68 Lux Test image references. It does **not** replace real-browser desktop/mobile testing, visual pixel-by-pixel comparison, accessibility checks, or end-to-end learner testing.
