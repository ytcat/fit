# Integrated Fair expansion (private)
Base local 6618635e corresponds to public candidate 39dbb4a (critical blobs verified on GitHub). This checkpoint is not a version bump, merge or release. The eventual release additionally requires merging/rebasing after maintenance, repacking the worker and verifying the final integrated head.

- Walking Fair only: four usable entrances, paving, attached lighting, rest bays, bigger uniformly staffed game booths and relocated Boxing. Three families with grounded movement and carried balloons. Seven animated bumper cars in a roofed pavilion: decorative, not driveable. Ring Toss / Duck Targets remain scenery, not additional playable games.
- Three staffed arcade games at night: Basket Toss (#3), The Midnight Bell (#4) and High Striker (#5). Hedge Maze is separate and stays available in ordinary daytime. No new real-money flow. The 5 in-game coin confirmation, shared lease and no charge on cancellation stay in place.
- Native 393×852 low-graphics actual app: Home → Adventure → Continue, authentic new booth prompts, free cancellation, other-tab block, exact debit, native Boxing and Basket wins plus High Striker held swings and exact single payout, returns to same pose. PNGs and pass log under sibling gotr-fair-combined-proof/native/.
- Native chrome night/low family role movement and matched real scene pair in all three zones; repaired integrated midway collision without displacing the kiosk or shortening the loop. This repair has added real-grid day/night coverage to fair-circulation.cjs. Private proof under sibling gotr-fair-combined-proof/families-repaired/.
- Scoped Fair/domain/offline Node tests pass. Production walking QA verifies the approach to every booth and attraction without stale obstacles. At 393×852, six gate/path matched renders were captured using the production Three Town. Hardware iPhone FPS not measured. Main still not touched.

## DEV 2.13.0 candidate

Rebased the private Five-part Fair tree onto verified DEV 2.12.1 squash `f3d81fc47f277aeaa7affbee1bb0caf75b1947d7`; preserve the city and training release. The loader and offline manifest are regenerated together. Check the remote PR for exact Minor regression, branch and publication results. The locally scoped browser smoke supports a deployed URL with a disposable save plus exact version assertion. Prior live [2.12.1 deploy](https://github.com/ytcat/fit/actions/runs/46527124980) is the rollback baseline.

Full-gate preflight detected a teal-tent bollard moved in both modes. Restored the original overhead-only coordinates and light pool height; the walking detour and connected paths stay. Browser geometry assertions still require the entire overhead map to match byte-for-byte.

The native one-stick test now measures the same maximum 18 cm sideways drift relative to the camera facing at touch-down, not hard-coded world north. Near the Fair the visible camera can already be slightly yawed by the collision system. Runtime stick, camera and movement behavior are unchanged.

The Market Hall regression still checks the same footprint, exact triangle count for each cap fan, outward-facing hits and seated fascia in both quality tiers, plus full aerial equality. It no longer conflates intentional Fair street meshes with the Market Hall roof by comparing the total city batch vertex count to historical v2.09.

The integrated High Striker QA sends real Chromium touch presses/releases under a paused browser clock, explicitly advances the clock between touch events, and verifies exact scores plus one debit and one payout. Playwright patches Event.timeStamp with that same clock. This isolates test timing from overloaded runners; live game thresholds are unchanged. One-stick regression uses real CDP two-thumb input and a fixed production update budget in a surveyed open street; it verifies camera-relative drift, camera follow, manual override and Run independently of software draw latency.
