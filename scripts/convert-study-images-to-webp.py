#!/usr/bin/env python3
"""Convert Coki K53 study diagrams to WebP and update their references.

Original raster files are retained for source fidelity and rollback.
Only study imagery under assets/control-diagrams and assets/road-signs is converted;
PWA/app icons are intentionally left untouched.
"""
from pathlib import Path
import re
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
IMAGE_DIRS = [ROOT / "assets" / "control-diagrams", ROOT / "assets" / "road-signs"]
RASTER_EXTS = {".png", ".jpg", ".jpeg", ".bmp", ".tif", ".tiff"}
TEXT_EXTS = {".html", ".htm", ".js", ".css", ".json", ".md", ".yml", ".yaml", ".webmanifest"}
converted = {}
saved_before = 0
saved_after = 0

for folder in IMAGE_DIRS:
    if not folder.exists():
        continue
    for source in sorted(folder.rglob("*")):
        if not source.is_file() or source.suffix.lower() not in RASTER_EXTS:
            continue
        target = source.with_suffix(".webp")
        with Image.open(source) as opened:
            image = ImageOps.exif_transpose(opened)
            if image.mode not in ("RGB", "RGBA"):
                image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
            image.save(target, "WEBP", quality=92, method=6, exact=True)
        converted[source.relative_to(ROOT).as_posix()] = target.relative_to(ROOT).as_posix()
        saved_before += source.stat().st_size
        saved_after += target.stat().st_size

# Rewrite only references that point to files converted above.
if converted:
    for file in ROOT.rglob("*"):
        if not file.is_file() or file.suffix.lower() not in TEXT_EXTS:
            continue
        if ".git" in file.parts or file == Path(__file__):
            continue
        try:
            original = file.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        updated = original
        for old, new in converted.items():
            updated = updated.replace(old, new)
            updated = updated.replace("./" + old, "./" + new)
        if updated != original:
            file.write_text(updated, encoding="utf-8")

print(f"Converted {len(converted)} study images to WebP.")
print(f"Original raster total: {saved_before:,} bytes")
print(f"WebP total: {saved_after:,} bytes")
if saved_before:
    print(f"Size change: {(1 - saved_after / saved_before) * 100:.1f}%")
