# Room material sources

These are unmodified 1024 × 1024 JPEG texture maps downloaded from Poly Haven. They are self-hosted with the game; gameplay makes no requests to Poly Haven's API or CDN.

| Material | Files | Source | Authors |
| --- | --- | --- | --- |
| Wooden Floor 01 | `wooden_floor_01_diff_1k.jpg`, `wooden_floor_01_nor_gl_1k.jpg`, `wooden_floor_01_rough_1k.jpg` | https://polyhaven.com/a/wooden_floor_01 | Charlotte Baglioni (scanning), Rico Cilliers (processing) |
| Stone Wall | `stone_wall_diff_1k.jpg`, `stone_wall_nor_gl_1k.jpg`, `stone_wall_rough_1k.jpg` | https://polyhaven.com/a/stone_wall | Charlotte Baglioni (photography), Dario Barresi (processing) |
| Dark Wood | `dark_wood_diff_1k.jpg`, `dark_wood_nor_gl_1k.jpg`, `dark_wood_rough_1k.jpg` | https://polyhaven.com/a/dark_wood | Dario Barresi (baking), Dimitrios Savva (photography), Rico Cilliers (tiling) |
| Marble 01 | `marble_01_diff_1k.jpg`, `marble_01_nor_gl_1k.jpg`, `marble_01_rough_1k.jpg` | https://polyhaven.com/a/marble_01 | Rob Tuytel |

These assets are published under **CC0**: https://polyhaven.com/license. Poly Haven's website text, logos and example renders are not included.

The diffuse maps supply the photographed color. OpenGL normal maps and roughness maps provide surface relief and light response without increasing geometry detail. Color maps use sRGB; normal and roughness data remain linear. The Grand Casino joinery and stone use a consistent world-space texture scale instead of stretching each map over differently sized objects. The renderer loads maps only for worlds that use them, retains a fallback material while loading, and releases world resources when the selected world changes.

Official download URL format:

`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<asset>/<asset>_<diff|nor_gl|rough>_1k.jpg`

The original six files total 3,971,950 bytes. The Grand Casino pilot adds six maps totaling 2,180,614 bytes; all twelve total 6,152,564 bytes. They were added on December 13, 2026. [Grand Casino source manifest](casino-sources.json) records the new maps' original URLs, sizes, dimensions and SHA-256 hashes.
