# Lux Test image installation

The Lux Test player and question mapping are prepared to use 68 original, unique image files from the supplied archive.

To install the exact binary assets, upload the supplied `Lux-Test-Image-Assets.zip` to the repository root with that exact filename. The GitHub Actions workflow in this branch will validate the archive, extract only `tests/assets/`, verify every SHA-256 checksum and reject duplicate image bytes, then commit the assets.

This ZIP is only an asset-transfer bundle for the website repository. Learners will continue to take Lux Test online at `tests/lux-test.html`; they do not download or open a ZIP.

Image display rules:
- Original WebP files are copied byte-for-byte from the supplied archive.
- No crop, resize, recolour, redraw, rotation, or recompression is performed.
- The player preserves intrinsic aspect ratio and uses `object-fit: contain`.
- Question order is fixed from 1 to 128; answer choices are shuffled per attempt.
- Each question image and each picture answer is mapped explicitly in `tests/lux-test.json`.
