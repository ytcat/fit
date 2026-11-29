# Midnight Fair: supported lights (isolated preview)

Based on live 2.02. The owner asked to pause publishing and develop small graphics improvements during their play test. No release permission.

- Four strings now run between eight slim poles, with feet, brass mounting collars and physical bulb sockets. The cable/bulb batch is overhead in Free Walk; the poles are solid.
- Ground spill is keyed to the four strands rather than unrelated random places. Night treatment uses the existing shared glow and floor-pool rendering; no extra point lights, model or texture downloads.
- The wheel, carousel, tents and games are unchanged. This preview is separate from GOTR-0145 (removing the Home language shortcut) and the later wheel stairs/gates.
- QA: `node qa/free-walk-city/fair-rebuild.cjs OUTPUT night` on a 393×852 touch viewport. It checks the eight posts, entrance approach, fair circulation, authored wheel and carousel pose/motion; then renders close and wide scene views. The ordinary offline manifest/version consistency test passed.
