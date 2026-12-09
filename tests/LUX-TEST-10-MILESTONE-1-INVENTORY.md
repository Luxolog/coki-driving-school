# Lux Test — Milestone 1 Repository and Source Inventory

**Date:** 2026-12-06  
**Repository:** `Luxolog/coki-driving-school`  
**Working branch:** `lux-test-unified-logic`  
**Existing PR:** [#5](https://github.com/Luxolog/coki-driving-school/pull/5)  
**Status:** PASS — inventory completed; no existing implementation overwritten.

## 1. Repository baseline

- Confirmed that branch `lux-test-unified-logic` exists.
- Confirmed PR #5 is open and unmerged.
- PR title: “Correct Lux Test source mappings and fixed answer order”.
- PR description records the known release gates: install the original binary assets, verify the answer key against the marked Word document, and perform real-browser desktop/mobile checks.
- Branch files inspected:
  - `tests/lux-test.json` — blob SHA `50e3c231b8abad7c70114da26bad07cee6ab97b9`
  - `tests/lux-test.html` — blob SHA `d3926d18cfc6eb5c442bced89d3ece76611c592d`
  - `.github/workflows/install-lux-test-assets.yml` — blob SHA `e185e1b940747b6e76d9c90ea8d3d33a3324f59e`
  - `tests/LUX-TEST-IMAGE-INSTALL.md` — blob SHA `e7aa0cc1eb2dd0f336992cdc28df83f951613021`
- The source image manifest is present in the original archive but not at `tests/image-manifest.json` on the inspected branch.
- The installation workflow expects the original archive at repository root as `Lux-Test-Coki-Driving-School.zip`; the PR records that it has not yet been staged and the binary assets are not installed in the branch.

## 2. Original source inventory

Files located and inspected in the working environment:

| Source | Location | SHA-256 |
|---|---|---|
| Original Lux Test package | `/mnt/data/files/Lux-Test-Coki-Driving-School_2.zip` | `b4674bb06907688d1eb1565d88754c7f4485b79393aa4e977abddedf0fa55bf8` |
| Original named-image archive | `/mnt/data/files/Images_2.zip` | `0deeddffaa1d7eae23ee1915102d967c27dce8082620920b5c645aa11d1111b6` |
| Marked Word test source | `/mnt/data/TEST 1 (002)(4).doc` | `3c7e72e495593395272ff2087538429629dc958eade8c8423f2189e117ec3c1e` |
| PDF rendering of marked test | `/mnt/data/work/TEST 1 (002)(4).pdf` | `c951efb390c396d5fa562c94505f67bca8a3a5714608a86a460cf8b711896a57` |

The original package archive contains 141 entries, including:
- `README.txt`
- `INSTALL-LUX-TEST.txt`
- `tests/lux-test.json`
- `tests/lux-test.html`
- `tests/image-manifest.json`
- `tests/assets/images/` — 62 WebP files
- `tests/assets/test-images/` — 68 WebP files

The Word document is a separate 30-page source file; it is not embedded in the original ZIP. Its PDF rendering is also available locally. The installation instructions explicitly state that correct answers come from the red-highlighted answers in the supplied Word document.

## 3. Source data inventory

Static inventory of the original package JSON confirms:
- 128 question records.
- IDs are sequential from 1 through 128.
- Every record contains an integer `correctIndex` in the valid range 0–2.
- 68 image references, each with a distinct referenced path.
- 62 named WebP assets and 68 question-specific WebP assets are present in the archive.
- Question 55 has three image answer choices.
- Question 96 has two diagram images.

This is inventory only. It does **not** certify that the answer key matches the Word document, nor does it constitute the full wording/options audit.

## 4. Existing implementation assessment

The inspected PR branch contains a 128-question JSON representation with fixed order metadata and A/B/C answer labels, an HTML learner player, and a workflow intended to install original assets from the supplied archive.

The repository representation differs structurally from the original archive JSON:
- Original archive: question `id`, `question`, options array, `correctIndex`.
- PR branch: `number`, `text`, options object keyed A/B/C, `correctAnswer`.

That transformation must be checked question-by-question in Milestone 2 and answer-by-answer in Milestone 3.

A static code-review candidate was noted in the inspected player: the feedback expression references `correct.letter`, although the surrounding render function defines `correctLetter`. This is recorded for functional verification and correction in Milestone 6; no code was changed in this inventory milestone.

## 5. Outstanding work register

1. Compare all 128 original question texts and A/B/C choices against the branch JSON.
2. Independently compare all 128 answer keys against the marked Word/PDF source.
3. Verify image mappings and pixel integrity; retain legitimate duplicates.
4. Stage/install the 130 original WebP files into the repository and validate all references.
5. Audit and correct assessment logic, including the feedback expression noted above.
6. Execute actual browser, responsive, accessibility, network, security and end-to-end checks.
7. Re-review PR #5 and prepare release/rollback evidence.

## 6. Milestone 1 conclusion

**PASS — Repository and source inventory completed.**

All key repository locations and original source materials were identified. The current branch and PR were inspected without overwriting existing work. Content accuracy, answer-key correctness, browser functionality and release readiness remain separate gates and are not certified by this milestone.

**No merge, production deployment or publication was performed.**


## Addendum — 8 December 2026

The 6 December snapshot above is superseded for asset installation. The three original asset parts were subsequently added to the working branch, and workflow run [48125749676](https://github.com/Luxolog/coki-driving-school/actions/runs/48125749676) completed successfully. It extracted all three parts and passed the 128-question sequence, fixed A/B/C order, 62 named-image count, 68 question-image count, and all referenced-image existence checks. The workflow found no asset changes to commit because the extracted files were already installed. See `LUX-TEST-IMAGE-INSTALL.md` for the run evidence.
