# First-party executable source policy

The game uses an early document CSP with fixed SHA-256 authorizations for its two inline scripts. The legacy chapter redirect permits only its existing inline script and no active subresources. All 140 static script paths, the dynamic city kit, the procedural paws worker, and offline service worker were reviewed at DEV 2.20.3 release a95ed424. No recognizable mining code, browser-runtime WebAssembly, or WebSocket usage was observed in the reviewed sources.

Keep scripts and Workers local; do not widen script/worker sources or enable eval to fix assets. Existing GLB textures retain blob/data resource permissions, not script/worker permissions. To update an inline script, compute base64 SHA-256 of its exact HTML-newline-normalized script text and update the corresponding CSP hash. Run `node --test tests/executable-source-policy.test.cjs`, then the normal game and offline checks.

This is defense-in-depth, not a guarantee against compromise of trusted code, the publisher, browser extensions, or the device. Meta CSP protects these documents, not independent worker response headers or the entire origin. It does not provide frame-ancestors or report-only. See [CSP Level 3](https://www.w3.org/TR/CSP3/#meta-element).
