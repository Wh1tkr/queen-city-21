# Room material sources

These are unmodified 1024 × 1024 JPEG texture maps downloaded from Poly Haven. They are self-hosted with the game; gameplay makes no requests to Poly Haven's API or CDN.

| Material | Files | Source | Authors |
| --- | --- | --- | --- |
| Wooden Floor 01 | `wooden_floor_01_diff_1k.jpg`, `wooden_floor_01_nor_gl_1k.jpg`, `wooden_floor_01_rough_1k.jpg` | https://polyhaven.com/a/wooden_floor_01 | Charlotte Baglioni (scanning), Rico Cilliers (processing) |
| Stone Wall | `stone_wall_diff_1k.jpg`, `stone_wall_nor_gl_1k.jpg`, `stone_wall_rough_1k.jpg` | https://polyhaven.com/a/stone_wall | Charlotte Baglioni (photography), Dario Barresi (processing) |

Both assets are published under **CC0**: https://polyhaven.com/license. Poly Haven's website text, logos and example renders are not included.

The diffuse maps supply the photographed color. OpenGL normal maps and roughness maps provide surface relief and light response without increasing geometry detail. Each source represents approximately two meters of material. The renderer loads the maps only for worlds that use them, retains a procedural material while loading, and releases world resources when the selected world changes.

Official download URL format:

`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<asset>/<asset>_<diff|nor_gl|rough>_1k.jpg`

The six files total 3,971,950 bytes. They were added on December 13, 2026.
