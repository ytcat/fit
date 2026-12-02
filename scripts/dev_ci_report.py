#!/usr/bin/env python3
"""Count the gating jobs for a named GitHub Actions run, tied to an exact DEV head."""
import argparse
import json
import os
import re
import time
import urllib.request

NODE_AND_GATE = {"node-0", "node-1", "node-2", "node-3", "validate"}
BROWSER_LANES = {
    "Browser regressions (Chromium / interactive)": "browser-interactive",
    "Browser regressions (Chromium / scenes)": "browser-scenes",
}
DONE = {"success", "failure", "timed_out", "action_required", "startup_failure",
        "cancelled", "neutral", "skipped", "stale"}


def counts(jobs):
    latest = {}
    legacy_browser = False
    for j in jobs:
        name = j.get("name", "")
        shard = re.fullmatch(r"regressions \(([0-3])\)", name)
        if name == "Browser regressions (Chromium)":
            legacy_browser = True
        k = (f"node-{shard[1]}" if shard else {
            **BROWSER_LANES, "Browser regressions (Chromium)": "browser", "validate": "validate"
        }.get(name))
        if k and j.get("id", 0) >= latest.get(k, {}).get("id", 0):
            latest[k] = j
    expected = NODE_AND_GATE | ({"browser"} if legacy_browser else set(BROWSER_LANES.values()))
    conclusions = {k: latest.get(k, {}).get("conclusion") for k in sorted(expected)}
    passed = sum(v == "success" for v in conclusions.values())
    failed = sum(v in DONE and v != "success" for v in conclusions.values())
    return {"passed_jobs": passed, "failed_jobs": failed,
            "remaining_jobs": len(expected) - passed - failed, "jobs": conclusions}


def get_json(url):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "glory-ring-dev-report"}
    token = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as r:
        return json.load(r)


def report(run_id, sha, repo):
    root = f"https://api.github.com/repos/{repo}/actions/runs/{run_id}"
    run = get_json(root)
    if run.get("head_sha") != sha or run.get("path", "").split("@", 1)[0] != ".github/workflows/lion-ci.yml":
        raise SystemExit("Run is not the exact requested release head and gate workflow.")
    jobs = get_json(root + "/jobs?per_page=100&filter=latest")
    return {"commit": sha, "run": run_id, "attempt": run.get("run_attempt"),
            "url": run.get("html_url"), **counts(jobs["jobs"])}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("run", type=int)
    p.add_argument("sha")
    p.add_argument("--repo", default="ytcat/fit")
    p.add_argument("--watch", action="store_true", help="refresh every 30 seconds until no gating jobs remain")
    args = p.parse_args()
    if not re.fullmatch(r"[0-9a-f]{40}", args.sha) or not re.fullmatch(r"[\w.-]+/[\w.-]+", args.repo):
        p.error("an exact 40-character commit SHA and owner/repository are required")
    while True:
        snapshot = report(args.run, args.sha, args.repo)
        print(json.dumps(snapshot, ensure_ascii=False), flush=True)
        if not args.watch or not snapshot["remaining_jobs"]:
            return bool(snapshot["failed_jobs"]) if not snapshot["remaining_jobs"] else 0
        time.sleep(30)


if __name__ == "__main__":
    raise SystemExit(main())
