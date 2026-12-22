# Room material sources

These are 1024 × 1024 texture maps downloaded from Poly Haven and converted to WebP. They are self-hosted with the game; gameplay makes no requests to Poly Haven's API or CDN.

| Material | Files | Source | Authors |
| --- | --- | --- | --- |
| Wooden Floor 01 | `wooden_floor_01_diff_1k.webp`, `wooden_floor_01_nor_gl_1k.webp`, `wooden_floor_01_rough_1k.webp` | https://polyhaven.com/a/wooden_floor_01 | Charlotte Baglioni (scanning), Rico Cilliers (processing) |
| Stone Wall | `stone_wall_diff_1k.webp`, `stone_wall_nor_gl_1k.webp`, `stone_wall_rough_1k.webp` | https://polyhaven.com/a/stone_wall | Charlotte Baglioni (photography), Dario Barresi (processing) |
| Dark Wood | `dark_wood_diff_1k.webp`, `dark_wood_nor_gl_1k.webp`, `dark_wood_rough_1k.webp` | https://polyhaven.com/a/dark_wood | Dario Barresi (baking), Dimitrios Savva (photography), Rico Cilliers (tiling) |
| Marble 01 | `marble_01_diff_1k.webp`, `marble_01_nor_gl_1k.webp`, `marble_01_rough_1k.webp` | https://polyhaven.com/a/marble_01 | Rob Tuytel |
| Brown Mud Leaves 01 (Grove ground) | `brown_mud_leaves_01_{diff,nor_gl,rough}_1k.webp` | https://polyhaven.com/a/brown_mud_leaves_01 | Rob Tuytel |
| Rock Ground (Volcanic ground) | `rock_ground_{diff,nor_gl,rough}_1k.webp` | https://polyhaven.com/a/rock_ground | Rob Tuytel |
| Bark Brown 02 (Grove trunks and roots) | `bark_brown_02_{diff,nor_gl,rough}_1k.webp` | https://polyhaven.com/a/bark_brown_02 | Rob Tuytel |

These assets are published under **CC0**: https://polyhaven.com/license. Poly Haven's website text, logos and example renders are not included.

The diffuse maps supply the photographed color. OpenGL normal maps and roughness maps provide surface relief and light response without increasing geometry detail. Color maps use sRGB; normal and roughness data remain linear. The Grand Casino joinery and stone use a consistent world-space texture scale instead of stretching each map over differently sized objects. The renderer loads maps only for worlds that use them, retains a fallback material while loading, and releases world resources when the selected world changes.

Official download URL format:

`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<asset>/<asset>_<diff|nor_gl|rough>_1k.jpg`

The twelve room maps (floor, stone, dark wood, marble) were added on December 13, 2026 as unmodified JPEGs totaling 6,152,564 bytes. Since December 22, 2026 they are served as WebP at quality 86 (Pillow, method 6), 1,277,046 bytes in total. [Room source manifest](casino-sources.json) records each original URL, size and SHA-256 and the served file's size.

The three outdoor sets were added on December 19, 2026. They are served as WebP conversions of the 1k JPEGs (nine files, 3,060,180 bytes instead of 8,119,807), so the offline cache grows less on phones. [Outdoor source manifest](outdoor-sources.json) records each original URL, size and SHA-256 and the served file's size.
