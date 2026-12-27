#!/usr/bin/env python3
"""Package Dual Subs for YouTube into a clean Chrome Web Store ZIP."""

import json
import os
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def collect_files() -> list[str]:
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    files = {"manifest.json"}

    # Icons
    files.update(manifest.get("icons", {}).values())
    action = manifest.get("action", {})
    files.update(action.get("default_icon", {}).values())

    # Popup + sibling assets
    popup_html = action.get("default_popup")
    if popup_html:
        popup_dir = (ROOT / popup_html).parent
        for p in popup_dir.iterdir():
            if p.is_file():
                files.add(p.relative_to(ROOT).as_posix())

    # Background service worker
    sw = manifest.get("background", {}).get("service_worker")
    if sw:
        files.add(sw)

    # Content scripts & styles
    for cs in manifest.get("content_scripts", []):
        files.update(cs.get("js", []))
        files.update(cs.get("css", []))

    # Locales
    locales_dir = ROOT / "_locales"
    if locales_dir.exists():
        for p in locales_dir.rglob("*.json"):
            files.add(p.relative_to(ROOT).as_posix())

    return sorted(files)


def main() -> None:
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    out_dir = ROOT / "release"
    out_dir.mkdir(exist_ok=True)
    out_zip = out_dir / f"dual-subs-youtube-v{version}.zip"

    files = collect_files()
    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for rel in files:
            src = ROOT / rel
            if not src.exists():
                raise FileNotFoundError(f"Missing manifest asset: {rel}")
            info = zipfile.ZipInfo(rel)
            info.external_attr = 0o644 << 16
            zf.writestr(info, src.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

    with zipfile.ZipFile(out_zip, "r") as zf:
        bad = zf.testzip()
        if bad is not None:
            raise RuntimeError(f"Corrupt ZIP entry: {bad}")

    size_kb = os.path.getsize(out_zip) / 1024
    print(f"Built {out_zip.relative_to(ROOT).as_posix()} ({size_kb:.1f} KB, {len(files)} files):")
    for rel in files:
        print(f"  - {rel}")


if __name__ == "__main__":
    main()
