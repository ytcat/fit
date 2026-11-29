# 2.00 fleet reconstruction checkpoint

The original mixed-traffic candidate is not in the workspace or remote. This checkpoint restores **routing and envelopes**, not the requested visible mix. The compact car remains the only activated model in this slice.

- Brake and queue using the actual vehicle size, including mixed leader/follower pairs.
- Reserve outgoing road turns only for road links that fit the model, using snapped endpoints and the same Market Row exclusion as the old traffic graph. Legacy graph and pedestrian connectivity are unchanged.
- Cast each collision and pedestrian yield against its physical envelope independently of LOD.
- The van envelope (2.53 m × 1.25 m half-extents) matches the older Harbor archive's exported geometry bounds, not a claim to have recovered the newer approved Portline model. Other noncompact envelopes are planning dimensions until bound to their actual models.
- Recoverable vehicle authoring archive: the 25 Nov editable three-vehicle Library ZIP; Harbor-Delivery-Van/gloryland-delivery-van.glb has 11,414 triangles, 92 object draws before batching, 8 materials, bounds x −2.522 … 2.481, z ±1.24, visible smoke-blue glass is **opaque**, and no approved newer cabin/driver was recovered. Do not just activate or recolor it: first preserve/batch the source, create a real open cabin and interior with properly translucent glazing, validate model orientation and chassis scale, driver and crossing behavior in situ. This archive is not proof of the later Portline redo, moving truck, two-wheelers or current user review.
- Next: truthful model-dependent route assignment/LOD and rendering, mobile visibility and braking, then other city/character work. No publication from this checkpoint.
