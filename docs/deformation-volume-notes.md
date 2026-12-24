# Deformation volume investigation

CraftOS uses linear blend skinning (LBS) for weighted artwork vertices, with barycentric interpolation of displacement across triangles. This works for both vector paths and raster triangle warping. Rigid binding is the one-influence case.

## Volume loss
Averaging two rotated positions can shrink the radius around a joint. For example, equal weights on opposite 90-degree rotations can collapse a point toward the pivot. Increasing mesh density alone does not fix this.

## Corrective shapes
The current per-vertex corrective offset is driven by a selected bone's signed angular change and reaches full strength at its target angle. It can compensate for local joint collapse without changing the baseline deformation. Pins preserve bind positions. Correctives should be authored and tested at representative joint angles; they are not automatic volume preservation.

## Dual quaternion alternative
Dual-quaternion skinning can reduce rotational collapse but introduces implementation and interpolation complexity, particularly for nonuniform scale and 2D raster warping. Retain LBS as the deterministic baseline; use corrective offsets for art-directed fixes. A future DQ implementation should compare elbow and shoulder bends, opposing rotations, scaling and raster/vector parity before replacing the baseline.
