#!/usr/bin/env python3
"""Losslessly convert Coki K53 study images to WebP.

Original raster files are retained unchanged. Converted WebP files preserve
pixel appearance, dimensions, transparency and available ICC/EXIF metadata.
Only study imagery is processed; logos and PWA/app icons are excluded.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
IMAGE_DIRS = [
    ROOT / "assets" / "control-diagrams",
    ROOT / "assets" / "road-signs",
    ROOT / "tests" / "k53-beta-test" / "images",
]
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
            image = opened.copy()
            if image.mode not in ("RGB", "RGBA"):
                image = image.convert("RGBA" if "A" in image.getbands() or "transparency" in opened.info else "RGB")
            save_options = {
                "lossless": True,
                "method": 6,
                "exact": True,
            }
            if opened.info.get("icc_profile"):
                save_options["icc_profile"] = opened.info["icc_profile"]
            if opened.info.get("exif"):
                save_options["exif"] = opened.info["exif"]
            image.save(target, "WEBP", **save_options)
        converted[source.relative_to(ROOT).as_posix()] = target.relative_to(ROOT).as_posix()
        saved_before += source.stat().st_size
        saved_after += target.stat().st_size

# Rewrite only exact references to source files that were converted.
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

print(f"Converted {len(converted)} study images to lossless WebP.")
print(f"Original raster total: {saved_before:,} bytes")
print(f"WebP total: {saved_after:,} bytes")
if saved_before:
    print(f"Size change: {(1 - saved_after / saved_before) * 100:.1f}%")
