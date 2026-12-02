# Independent game QA skill and Chapter One audit

2026-12-02. PR #87 begins at `71f1472509981faa4773bce66078b99e481df9e6` on the 2.20.0 baseline. Its original four Node shards and two Chromium lanes passed. The original standalone probe could not start WebKit in this Cloud instance. Official browser downloads and direct public Pages access returned HTTP 403.

The revised probe supports the normal onboarding interaction, records browser/source/runtime identity and touch evidence, and can compare natural or skipped opening handoffs. The GitHub Actions runner checks WebKit and Chromium on the PR head, compares the live version to the PR base, and verifies a release on the real Pages URL after merge.

Next. Verify the new Actions jobs, run the independent Chapter One route using a fresh browser profile, fix reproduced issues, and rerun the exact integrated candidate. Local evidence lives in `/workspace/library-files/gotr-chapter-one-qa/`. Publication is pending.
