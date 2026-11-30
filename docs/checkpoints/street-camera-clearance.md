# GOTR-0135 City camera, exploratory checkpoint (not for release)

Base ce9162f (2.04). User sees the camera zoom into the lion approaching street objects. No map, navigation, version or release changes. qa/approved-city/street-camera-touch.cjs exercises the real inputs, scene, movement/collision, and camera at 60 simulated ticks/s on Chromium with 393×852 mobile/CDP touch. GPU drawing/warmup is explicitly skipped; no physical iPhone visual claim.

Baseline: all 16 adversarial walkable Market swipes compressed 11.5 m boom to 0.08 m, worst 9.39 m contraction for one tick. Typical low-counter signals: 3.36 m obstacle top adjacent to 2.60 m chest focus, where body-margin samples occur before the eye reaches the obstacle. The full hard clamp is intentional. Narrowing the proximal ray or pitch alone did not resolve it. Yaw dodge alone changed the course of a held joystick and was rejected.

This **experimental** implementation predicts a raised orbit rail for low obstacles, keeping requested yaw, framing target and zoom separate and rechecking the actual eye rail. Five Market stress routes remain at full 11.50 m. Several improve partially; tight/tall edges still clamp, and at least one glancing case can contract faster than baseline. **Do not integrate or deploy as a complete repair.** Next inspect contours/source triangles on the exact combined Market build and distinguish low stalls from tall side-wall cases; constrain rail eligibility or alternative safe framing until A/B is no worse outside fixed cases. No clipping loosening as workaround.

Focused Node command: node --test tests/free-walk*.test.cjs tests/offline-version-match.test.cjs (10 suites). Capture repro / results first, then run full-pipeline GPU visual and verify combined build before integration.
