#!/usr/bin/env python3
"""Record built Android candidates and their real merged permissions, without keys."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
from xml.etree import ElementTree
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "android/app/build"
OUTPUT = ROOT / "artifacts/android-audit"
OUTPUT.mkdir(parents=True, exist_ok=True)
ANDROID = "{http://schemas.android.com/apk/res/android}"


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


manifests = []
for path in sorted((BUILD / "intermediates").rglob("AndroidManifest.xml")):
    if not {"merged_manifest", "merged_manifests", "packaged_manifests"}.intersection(path.parts):
        continue
    root = ElementTree.parse(path).getroot()
    manifests.append({
        "path": path.relative_to(ROOT).as_posix(), "sha256": sha256(path),
        "package": root.get("package"),
        "permissions": sorted({element.get(ANDROID + "name") for element in root
                               if element.tag.startswith("uses-permission") and element.get(ANDROID + "name")}),
        "application": [{"name": element.get(ANDROID + "name"), "exported": element.get(ANDROID + "exported")}
                        for application in root.findall("application") for element in application
                        if element.tag in {"activity", "service", "receiver", "provider"}],
    })
if not manifests:
    raise SystemExit("No real merged Android manifest found after build.")

apksigner = Path(os.environ["ANDROID_HOME"]) / "build-tools/36.0.0/apksigner"
candidates = []
for folder, extension in [("apk/debug", ".apk"), ("apk/release", ".apk"), ("bundle/release", ".aab")]:
    found = sorted((BUILD / "outputs" / folder).glob("*" + extension))
    if not found:
        raise SystemExit("Missing candidate: " + folder)
    for path in found:
        with ZipFile(path) as archive:
            names = archive.namelist()
            forbidden = [name for name in names if name.lower().endswith(("release.p12", "release.properties", ".pfx"))]
            if forbidden:
                raise SystemExit("Forbidden signing material in a candidate archive.")
            jar_signature = any(name.upper().startswith("META-INF/") and name.upper().endswith((".RSA", ".DSA", ".EC", ".SF")) for name in names)
        if extension == ".apk":
            check = subprocess.run([str(apksigner), "verify", str(path)], capture_output=True, check=False)
            signed = check.returncode == 0
            expected = folder.endswith("debug")
            if signed != expected:
                raise SystemExit("Unexpected signing state for " + path.name)
        else:
            signed = jar_signature
            if signed:
                raise SystemExit("The validation AAB must remain unsigned.")
        candidates.append({"path": path.relative_to(ROOT).as_posix(), "bytes": path.stat().st_size,
                           "sha256": sha256(path), "signed": signed,
                           "signaturePurpose": "public debug test identity" if signed else "unsigned candidate"})

report = {"format": "scancam-android-build-audit/v1",
          "commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
          "htmlSha256": sha256(ROOT / "dist/ScanCam.html"),
          "candidates": candidates, "mergedManifests": manifests,
          "limits": ["Merged permissions are not a network traffic audit.",
                     "Unsigned candidates cannot be submitted until real signing is configured."]}
(OUTPUT / "audit.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
(OUTPUT / "SHA256SUMS.txt").write_text("".join(f"{item['sha256']}  {item['path']}\n" for item in candidates), encoding="utf-8")
print(json.dumps({"candidates": len(candidates), "mergedManifests": len(manifests), "result": "PASS"}))
