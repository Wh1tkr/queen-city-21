"""Stamp the page and its scene dependencies for the between-hands updater."""
from pathlib import Path
import hashlib
import re

root = Path(__file__).resolve().parents[1]
page = root / "index.html"
source = page.read_bytes().replace(b"\r\n", b"\n")
assets = ("table-scene.js", "table-scene.css", "vendor/three.module.min.js",
          "img/worlds/casino.png", "img/worlds/orbital.png", "img/worlds/grove.png",
          "img/worlds/abyss.png", "img/worlds/volcanic.png", "img/worlds/christmas.png")
fingerprint = hashlib.sha256()
for name in assets:
    fingerprint.update(name.encode() + b"\0" + (root / name).read_bytes())
stamp = b"<!-- Scene assets: " + fingerprint.hexdigest()[:16].encode() + b" -->"
if re.search(rb"<!-- Scene assets: [0-9a-f]+ -->", source):
    source = re.sub(rb"<!-- Scene assets: [0-9a-f]+ -->", stamp, source)
else:
    source = source.replace(b'<link rel="stylesheet" href="table-scene.css">',
                            stamp + b'\n<link rel="stylesheet" href="table-scene.css">', 1)
marker = re.search(rb"const BUILD='([^']+)'", source)
if marker is None:
    raise SystemExit("Missing BUILD marker")
start, end = marker.span(1)
digest = hashlib.sha256(source[:start] + source[end:]).hexdigest()[:12]
value = ("Queen City 21 · " + digest).encode()
page.write_bytes(source[:start] + value + source[end:])
print(value.decode())
