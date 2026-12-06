# Lux Test source-image installation

The authoritative source is the original `Lux-Test-Coki-Driving-School.zip` supplied for this assessment. Do not substitute the separately generated `Lux-Test-Image-Assets.zip`.

The player expects these repository paths:
- `tests/assets/test-images/` — 68 question/answer images from the original test document
- `tests/assets/images/` — 62 named road-sign and diagram images from the original package

The workflow `.github/workflows/install-lux-test-assets.yml` installs the complete `tests/assets/` directory from the original source ZIP after that ZIP is added to the repository root as `Lux-Test-Coki-Driving-School.zip`. It validates the 128-question sequence and every referenced file. Exact duplicate image bytes are permitted; they are part of the source package and are not automatically errors.

Assessment behaviour:
- Questions remain in original order, 1–128.
- Answer choices remain in original A/B/C order; they are not shuffled.
- Question 55 retains its three original image answer choices.
- Question 96 retains both original diagrams.
- Images use `object-fit: contain`, intrinsic width/height and no cropping or stretching.
- The player blocks the start button when any referenced image fails its preflight load check.

The player and question JSON have been corrected in this branch. The binary source assets are not yet committed, so the test must not be merged or released until the installation workflow succeeds and browser checks pass.
