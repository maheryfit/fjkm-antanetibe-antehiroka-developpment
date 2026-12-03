# Régénère src/image-sizes.js (dimensions réelles de toutes les images) : python3 scripts/gen-sizes.py
import json, os
from PIL import Image
root = "public/images"
out = {}
for d, _, fs in os.walk(root):
    for f in sorted(fs):
        if f.lower().endswith(".jpg"):
            p = os.path.join(d, f)
            w, h = Image.open(p).size
            out[os.path.relpath(p, "public").replace(".jpg", "")] = [w, h]
open("src/image-sizes.js", "w").write(
    "// généré : dimensions réelles des images (évite tout saut de mise en page)\n"
    f"export const SIZES = {json.dumps(out, separators=(',', ':'))};\n\n"
    "export const sizeAttr = (key) => (SIZES[key] ? ` width=\"${SIZES[key][0]}\" height=\"${SIZES[key][1]}\"` : \"\");\n"
)
print(len(out), "images")
