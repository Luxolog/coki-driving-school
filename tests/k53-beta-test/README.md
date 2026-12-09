# Coki K53 Beta Test

The 128-question source assessment is divided into two independent tests:

- **Test 1:** source questions 1–64, displayed sequentially as Question 1 of 64 through Question 64 of 64.
- **Test 2:** source questions 65–128, displayed sequentially as Question 1 of 64 through Question 64 of 64.

Question order is fixed. Answer choices remain in the original A/B/C order; neither questions nor answers are shuffled. The learner sees immediate correct/incorrect feedback after selecting an answer. The answer key remains in a separate JSON file.

## Original image handling

- The named source illustrations are served from this test's `images/` directory.
- Q55 displays its three original image answer choices separately from `tests/assets/test-images/question-image-27.webp`, `question-image-28.webp`, and `question-image-29.webp`.
- Q96 displays both original diagrams separately from `question-image-50.webp` and `question-image-51.webp`.
- Images retain their proportions and are not cropped or stretched.

## Source review flags retained

The source PDF contains irregularities, including the duplicate option label in Q63 and the missing original option B in Q85. These have not been silently rewritten. Q85 displays the source omission as a note rather than inventing an answer option.

## Verification

The answer-key audit dated 8 December 2026 compared all 128 red-marked answers in the supplied Word/PDF source against both repository answer keys: **128/128 matched**. See `tests/LUX-TEST-ANSWER-AUDIT-STATUS.md`.

This is a development beta. Browser and responsive QA remain required before release.
