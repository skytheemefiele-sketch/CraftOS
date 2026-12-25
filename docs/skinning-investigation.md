# Skinning volume preservation investigation

CraftOS uses normalized linear blend skinning of bone-transformed vertices. The current mesh workflow also supports pinned vertices and angle-driven corrective offsets. The regression suite covers weight normalization and the bind-pose identity; the artwork binding suite covers rigid translation and affine triangle mapping.

Linear blending can collapse volume at large opposing rotations because averaging rotation matrices is not itself a rotation. Dual-quaternion blending is a candidate for rigid bone transforms, but needs consistent quaternion signs, normalization and a separate policy for scale, shear and 2D reflection. It would not by itself fix every silhouette or joint fold. The current 2D editor can use explicit corrective offsets to restore local shape at a chosen angle.

Decision: retain linear blend as the default, use artist-authored corrective offsets for local adjustments, and evaluate dual-quaternion skinning separately before changing saved projects. Compare elbow and shoulder bends, extreme opposing rotations, mirrored rigs and scaled bones against the current baseline. A dual-quaternion implementation is not claimed here.
