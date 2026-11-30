# Market hall roof viewed near Bruno's gym

The walking screenshot shows the Market Hall from the rear/side at about 18 m from the Bruno objective. WebGL reproduction at player world (165.18, −101.96), eye (158.50, 2.63, −106.87), near street level. Ray hits place both disconnected green bands on the two Market Hall vaults, not on the Ferris wheel, camera or the nearby generic roofs.

The original barrel roof closed both ends with inward-facing triangles. From the street the correct near end was culled and the far interior roof could read as pointed strips. Walking view closes the actual end caps with outward winding, fits their colors to the patina, and seats the overhang on a continuous roofline fascia. No object relocation or camera adjustment. The fascia is in the overhead-detail mesh excluded from the pedestrian raster; the caps are vertical, and no walk surface or route changes.

Run `node qa/free-walk-city/market-vault-caps.cjs` with the old DEV 2.09 commit present. It checks all four cap normals and the lower eave from the two exterior ends at both qualities. The original overhead map's solid position, normal, and color buffers match byte for byte.
