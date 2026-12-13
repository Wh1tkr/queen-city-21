# Grand Casino geometry review — WORLD-001

The reviewed geometry optimization is included in candidate build **`e739884a764b`**. It preserves the Grand Casino pilot's architecture and material design while reducing excess tessellation. This note compares the earlier, unoptimized pilot with the accepted optimization; it is not a comparison with the previously published room. See [the overall review](WORLD_001_REVIEW.md) for gameplay, recovery and release status.

## Rationale and scope

The original module used 188 triangles for each rounded architectural box, including very narrow brass strips and window mullions. Its 867 rounded boxes accounted for **162,996 triangles**, or **57.6%** of the room inventory. Bottles and decanters contributed another **48,384 triangles**. The modeled city buildings and sky together contributed only **1,232 triangles**, so simplifying them would have offered little benefit.

The accepted changes are confined to `casino-room.js`:

- Non-shadowing parts share a plain box when their smallest dimension is at most 0.16 world units and their effective bevel is at most 0.02 units. Their extents, positions and materials remain the same.
- Small remaining edge bevels use one segment. The original three-segment face curves remain, and explicitly larger furniture/counter bevels retain two bevel segments.
- Bottle, decanter and label radial segments decrease from 24 to 12.

Chair/stool profiles, cylinders, rings, skyline geometry, materials, lighting, object counts and game behavior are outside this optimization. The prototype was prepared in an isolated worktree before being visually compared and adopted.

## Exact module inventory

These counts come from constructing both modules with the bundled Three.js without WebGL. Mesh batches include the separate sky mesh; the module's `resourceInfo.batches` excludes that one mesh.

| Metric | Previous pilot | Accepted geometry |
| --- | ---: | ---: |
| Triangles | 283,132 | **150,780** |
| Mesh batches | 91 | **79** |
| Vertices across all instances | 626,146 | **286,798** |
| Shadow-casting triangles | 71,000 | **45,848** |
| Unique geometries | 78 | **58** |
| Instanced objects | 2,734 | 2,734 |
| Lighting anchors | 19 | 19 |

The room inventory loses **132,352 triangles (46.75%)** and 12 mesh batches. Shader complexity and pixel coverage are not measured by those counts.

## Measured scene results

Paired real-WebGL captures used the same camera and viewport for each comparison. The figures below include the table, equipment, floor and room, rather than only the room module.

| View | Draw calls, before → after | Triangles, before → after | Textures, before → after |
| --- | ---: | ---: | ---: |
| Desktop seated, 1366 × 768 CSS pixels | 236 → **224** | 354,722 → **222,370** | 48 → 48 |
| Phone portrait, 390 × 844, pitch 0.53 | 231 → **219** | 351,314 → **220,866** | 48 → 48 |
| Desktop Maker | 194 → **182** | 352,940 → **220,716** | 40 → 40 |

The corrected captures had no recorded page, console, HTTP or WebGL errors, and source hashes remained unchanged during each capture. Desktop, phone and Maker images were inspected; the corrected room's overall shapes, placements and material composition were preserved. The [Casino Maker preview](../img/worlds/casino-preview.webp) is the corrected actual canvas export.

These checks used Chromium with ANGLE/SwiftShader. Native canvas images exclude page UI. They establish rendered appearance and scene counts, **not hardware FPS, loading time, thermal behavior or Windows Edge performance**. Screenshot/readback duration is not a frame-rate benchmark. Earlier shared-game timeouts do not establish that geometry caused a timing regression; subsequent comparable CI timing did not reproduce both sit-out failures.

## Rejected label regression and correction

The first reduced-segment version produced white vertical stripes on some bottle labels. The bottle had a randomized Y rotation while its label remained at zero. Their coarser polygon faces intersected. A small whole-image pixel difference did not reliably identify this localized defect, so that intermediate version was rejected.

The correction stores the existing sampled bottle yaw and applies it to its label. CPU checks confirmed matching angular phases in the bundled `LatheGeometry` and `CylinderGeometry`, all **84 labels** aligned with their bottles, and positive minimum face clearance of approximately **0.002357 world units**. Corrected desktop and phone captures show solid label bands. This correction retains the geometry savings.

## Preserved invariants and provenance

Syntax and diff checks passed. Geometry construction produced no non-finite positions or transforms. The optimization preserved non-label material assignments, positions, world bounds within 0.001 units and shadow-casting flags. The label correction changed only label yaw: label positions/scales and every non-label transform remained unchanged. Both versions consumed exactly **3,978 seeded random draws** and ended with the same generator state. All 19 lighting anchors matched.

Module SHA-256 identifiers:

- Previous pilot: `e5e64c53d53220d35d2a634b84e8a7f6305a3b3ea7f946b93f1e77b005dfff85`
- Rejected label-striping variant: `f90d41114cbc74d999297c311132523bb254c00b750c728cc531e93ea25a2136`
- Accepted corrected module: `9485183310a184cc0e974b8bdaa028ac03982db0c76343c7a62af458c6e1e4dc`

The nighttime skyline remains deliberately sparse and visibly stylized. It was preserved during this budget change and is a remaining visual limitation. This is a Grand Casino realism pilot, not a claim of finished photorealism or completion of the other worlds. Final lifecycle/gameplay validation and publication are tracked in the overall review and project status.
