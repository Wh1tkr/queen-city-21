"""Stamp the page and its runtime dependencies for the between-hands updater."""
from pathlib import Path
import hashlib
import re

root = Path(__file__).resolve().parents[1]
page = root / "index.html"
source = page.read_bytes().replace(b"\r\n", b"\n")
assets = ('snd/jessica-reactions-v1.mp3', 'snd/roger-reactions-v1.mp3', 'snd/jessica-jokes-v1.mp3', 'snd/roger-jokes-v1.mp3', 'snd/floor-v1.mp3', 'snd/skyship-wind-v1.mp3', 'snd/manor-storm-v1.mp3', 'snd/manor-thunder-v1.mp3', "snd/jessica-v1.mp3", "snd/roger-v1.mp3", "chip-art.js", "session-guard.js", "journey.js", "daily.js", "club.js", "journey-ui.js", "journey-ui.css", "casino-room.js", "skyship-deck.js", "haunted-manor.js", "table-scene.js", "table-scene.css", "table-2d.css", "vendor/three.module.min.js", "vendor/qc21-post.js", "vendor/qc21-trees.js", "sw.js",
          "img/terrace-wide.webp", "img/terrace-tall.webp",
          "img/train/lesson1.webp", "img/train/lesson2.webp", "img/train/lesson3.webp", "img/train/lesson4.webp", "img/train/lesson5.webp", "img/train/lesson6.webp",
          "cards/back-riverboat.webp", "cards/back-peacock.webp", "cards/back-celestial.webp", "cards/back-botanical.webp", "cards/back-koi.webp", "cards/back-glass.webp", "img/club/dealer-emerald.webp", "img/club/dealer-tuxedo.webp", "img/club/dealer-riverboat.webp", "img/club/dealer-evening.webp",
          "img/worlds/casino.png", "img/worlds/orbital.png", "img/worlds/grove.png",
          "img/worlds/abyss.png", "img/worlds/volcanic.png", "img/worlds/christmas.png", "img/worlds/skyship.png",
          "img/worlds/casino-exterior-v3.webp", "img/worlds/casino-back-bar-v1.webp", "img/worlds/casino-bartender-v1.mp4",
          "img/worlds/grove-front.webp", "img/worlds/abyss-front.webp", "img/worlds/volcanic-front.webp", "img/worlds/skyship-front.webp",
          "img/worlds/grove-hd.webp", "img/worlds/abyss-hd.webp", "img/worlds/volcanic-hd.webp", "img/worlds/skyship-hd.webp",
          "img/worlds/casino-preview.webp", "img/worlds/orbital-preview.webp", "img/worlds/grove-preview.webp",
          "img/worlds/abyss-preview.webp", "img/worlds/volcanic-preview.webp", "img/worlds/christmas-preview.webp", "img/worlds/skyship-preview.webp", "img/worlds/manor-preview.webp",
          "img/worlds/manor-garden.webp", "img/worlds/manor-eyes.webp", "img/worlds/manor-portrait-lady.webp", "img/worlds/manor-portrait-gentleman.webp", "img/worlds/manor-portrait-child.webp", "img/worlds/manor-ghost-lady.webp", "img/worlds/manor-ghost-child.webp", "img/worlds/manor-ghost-butler.webp", "img/worlds/manor-ghost-wraith.webp", "img/worlds/manor-ghost-face.webp",
          "img/materials/wooden_floor_01_diff_1k.webp", "img/materials/wooden_floor_01_nor_gl_1k.webp", "img/materials/wooden_floor_01_rough_1k.webp",
          "img/materials/stone_wall_diff_1k.webp", "img/materials/stone_wall_nor_gl_1k.webp", "img/materials/stone_wall_rough_1k.webp",
          "img/materials/dark_wood_diff_1k.webp", "img/materials/dark_wood_nor_gl_1k.webp", "img/materials/dark_wood_rough_1k.webp",
          "img/materials/marble_01_diff_1k.webp", "img/materials/marble_01_nor_gl_1k.webp", "img/materials/marble_01_rough_1k.webp",
          "img/materials/brown_mud_leaves_01_diff_1k.webp", "img/materials/brown_mud_leaves_01_nor_gl_1k.webp", "img/materials/brown_mud_leaves_01_rough_1k.webp",
          "img/materials/rock_ground_diff_1k.webp", "img/materials/rock_ground_nor_gl_1k.webp", "img/materials/rock_ground_rough_1k.webp",
          "img/materials/bark_brown_02_diff_1k.webp", "img/materials/bark_brown_02_nor_gl_1k.webp", "img/materials/bark_brown_02_rough_1k.webp",
          "img/materials/wood_planks_diff_1k.webp", "img/materials/wood_planks_nor_gl_1k.webp", "img/materials/wood_planks_rough_1k.webp",
          "img/materials/table/caban_grey_1k.webp", "img/materials/table/caban_nor_gl_1k.webp", "img/materials/table/leather_white_grey_1k.webp", "img/materials/table/leather_white_nor_gl_1k.webp", "img/materials/table/leather_white_rough_512.webp", "img/materials/table/rough_linen_grey_512.webp", "img/materials/table/rough_linen_nor_gl_1k.webp", "img/materials/table/scuba_suede_grey_512.webp", "img/materials/table/scuba_suede_nor_gl_1k.webp", "img/materials/table/velour_velvet_grey_512.webp", "img/materials/table/velour_velvet_nor_gl_1k.webp", "img/materials/table/wood_table_001_nor_gl_1k.webp", "img/materials/table/wood_table_001_rough_512.webp", "img/materials/table/wood_table_001_tint_1k.webp")
fingerprint = hashlib.sha256()
for name in assets:
    fingerprint.update(name.encode() + b"\0" + (root / name).read_bytes())
stamp = b"<!-- Scene assets: " + fingerprint.hexdigest()[:16].encode() + b" -->"
if re.search(rb"<!-- Scene assets: [0-9a-f]+ -->", source):
    source = re.sub(rb"<!-- Scene assets: [0-9a-f]+ -->", stamp, source)
else:
    source = re.sub(rb'(<link rel="stylesheet" href="table-scene\.css(?:\?v=[0-9a-f]+)?">)',
                    lambda match: stamp + b"\n" + match[1], source, count=1)
# A fresh page must also request its matching session guard, room builder, renderer and stylesheets when an
# older browser HTTP cache exists before the offline helper takes control.
for name in ("chip-art.js", "session-guard.js", "journey.js", "daily.js", "club.js", "journey-ui.js", "journey-ui.css", "casino-room.js", "skyship-deck.js", "haunted-manor.js", "table-scene.js", "table-scene.css", "table-2d.css"):
    version = hashlib.sha256((root / name).read_bytes()).hexdigest()[:16].encode()
    pattern = rb'((?:src|href)="' + re.escape(name.encode()) + rb')(?:\?v=[0-9a-f]+)?(")'
    source, count = re.subn(pattern, lambda match: match[1] + b"?v=" + version + match[2], source)
    if count != 1:
        raise SystemExit(f"Expected one page dependency: {name}")
# The renderer imports its modules by plain name; the page's import map sends
# those names to the exact version, for every module that asks.
for name in ("vendor/three.module.min.js", "vendor/qc21-post.js", "vendor/qc21-trees.js"):
    version = hashlib.sha256((root / name).read_bytes()).hexdigest()[:16].encode()
    pattern = rb'("\./' + re.escape(name.encode()) + rb'":"\./' + re.escape(name.encode()) + rb')(?:\?v=[0-9a-f]+)?(")'
    source, count = re.subn(pattern, lambda match: match[1] + b"?v=" + version + match[2], source)
    if count != 1:
        raise SystemExit(f"Expected one import map entry: {name}")
marker = re.search(rb"const BUILD='([^']+)'", source)
if marker is None:
    raise SystemExit("Missing BUILD marker")
start, end = marker.span(1)
digest = hashlib.sha256(source[:start] + source[end:]).hexdigest()[:12]
value = ("Queen City 21 · " + digest).encode()
page.write_bytes(source[:start] + value + source[end:])
print(value.decode())
