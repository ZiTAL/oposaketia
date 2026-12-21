#!/usr/bin/env python3
"""Continue one verified inventory source when the Codex account can work."""

import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import select
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

import yaml


REPO = Path(__file__).resolve().parent.parent
STATE = Path.home() / ".local" / "state" / "oposaketia"
PENDING_DEPLOY = STATE / "pending-deploy"
NO_CHANGE_CANDIDATES = STATE / "no-change-candidates.json"
SECOND_PASS_CANDIDATES = STATE / "second-pass-candidates.json"
SECOND_PASS_RECHECK_SECONDS = 30 * 24 * 3600
MUNICIPALITY_PROVINCE_ORDER = (
    "Bizkaia", "Gipuzkoa", "Araba / Álava", "Navarra", "Lapurdi",
    "Baja Navarra", "Zuberoa",
)
PROMPT = """Continue the Oposaketia official public-employment source inventory.

This is an unattended, bounded run. Work on exactly the ONE institution or
municipality identified at the end of this prompt. Find its official
employment source. Add a recurring scraper only when it starts from an official
listing, feed, or search and can discover future calls without changing code.
Verify real public calls and their official documents from that listing, and
record the evidence and limits in the inventory. Never add a scraper pinned to
one notice, one PDF, one job title, one year, or a fixed set of current calls.
Register each new reusable scraper in scripts/recurring-sources.ts so the
scheduled worker runs it; a scraper without this registration is unfinished.
If the official listing is inaccessible or no reusable listing exists, record
a useful review in the inventory instead of adding a one-call scraper.
Never invent a call, requirement, deadline, or syllabus. If the official source
is inaccessible, record a useful verified review in its inventory entry instead.
Follow existing
scraper patterns and repository instructions. Run focused tests and the inventory
audit where appropriate. Do not modify the untracked codex.sh in the main checkout.

Commit the completed increment as zital
<2283548+ZiTAL@users.noreply.github.com>. Make exactly ONE commit. Do not push;
the scheduler checks the result and pushes it. Do not modify the main checkout,
deploy containers, ask questions, or start another inventory increment. If a
complete verified increment is impossible, leave this worktree clean and exit.
"""


def run(*args, cwd=REPO, timeout=120):
    return subprocess.run(args, cwd=cwd, check=True, timeout=timeout, text=True,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout.strip()


def codex_available():
    """Fail closed when the usage answer is absent or uncertain."""
    process = subprocess.Popen(["codex", "app-server", "--stdio"],
                               stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                               stderr=subprocess.DEVNULL, text=True, bufsize=1)

    def request(request_id, method, params):
        process.stdin.write(json.dumps({"id": request_id, "method": method,
                                        "params": params}) + "\n")
        process.stdin.flush()
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            ready, _, _ = select.select([process.stdout], [], [],
                                        max(0, deadline - time.monotonic()))
            if not ready:
                break
            line = process.stdout.readline()
            if not line:
                break
            message = json.loads(line)
            if message.get("id") == request_id:
                return message
        raise TimeoutError(f"No response to {method}")

    try:
        init = request(1, "initialize", {"clientInfo": {
            "name": "oposaketia_inventory_cron", "title": "Oposaketia inventory cron",
            "version": "1.0.0"}})
        if "result" not in init:
            return False
        process.stdin.write(json.dumps({"method": "initialized"}) + "\n")
        process.stdin.flush()
        usage = request(2, "account/rateLimits/read",
                        {"excludeResetCreditDetails": True})
        return usage.get("result", {}).get("ordinaryUsageAllowed") is True
    except (OSError, ValueError, TimeoutError, BrokenPipeError):
        return False
    finally:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def services_for_changes(paths):
    """Select only containers whose running code can change in this increment."""
    runtime = [path for path in paths if not path.startswith("docs/")]
    if not runtime:
        return ()
    app_prefixes = ("src/", "public/", "docker/")
    app_files = {"package.json", "package-lock.json", "next.config.ts",
                 "scripts/prepare-swagger.mjs"}
    if any(path.startswith(app_prefixes) or path in app_files for path in runtime):
        return ("app", "scraper", "web")
    return ("scraper",)


def inventory_entries():
    entries = []
    for filename in ("institutions.json", "municipalities.json"):
        entries.extend(json.loads((REPO / "docs" / "inventory" / filename).read_text()))
    return entries


def review_fingerprint(entry):
    review = entry.get("employmentPageReview") or entry.get("employmentReview") or {}
    payload = json.dumps(review, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(payload.encode()).hexdigest()


def review_priority(entry):
    review = entry.get("employmentPageReview") or entry.get("employmentReview") or {}
    keys = set(review)
    score = 0
    if keys & {"officialCallUrl", "callUrl", "basesUrl", "officialBasesUrl"}:
        score += 4
    if keys & {"officialEmploymentSourceUrl", "employmentPageUrl",
               "territorialEmploymentSourceUrl", "territorialEmploymentPortalUrl"}:
        score += 2
    status = str(review.get("status", "")).lower()
    if "blocked" in status or "robots" in status:
        score -= 4
    return score


def candidate_priority(selection):
    entry, phase = selection
    municipality = entry.get("type") == "municipality" or entry["id"].startswith("municipality-")
    province = entry.get("province")
    province_index = (MUNICIPALITY_PROVINCE_ORDER.index(province)
                      if province in MUNICIPALITY_PROVINCE_ORDER
                      else len(MUNICIPALITY_PROVINCE_ORDER))
    return (0 if municipality else 1, province_index,
            0 if phase == "first-review" else 1, -review_priority(entry))


def select_inventory_candidate(entries, skipped, revisited, now):
    """Prioritize municipalities by province, then other pending institutions."""
    pending = [entry for entry in entries if entry.get("status") == "pending"]
    eligible = []
    for entry in pending:
        if entry.get("employmentPageReview") or entry.get("employmentReview"):
            continue
        last_skip = skipped.get(entry["id"])
        if last_skip is None or now - last_skip >= 24 * 3600:
            eligible.append((entry, "first-review"))
    for entry in pending:
        if not (entry.get("employmentPageReview") or entry.get("employmentReview")):
            continue
        previous = revisited.get(entry["id"], {})
        if (previous.get("fingerprint") == review_fingerprint(entry)
                and now - previous.get("checkedAt", 0) < SECOND_PASS_RECHECK_SECONDS):
            continue
        eligible.append((entry, "coverage-followup"))
    return min(eligible, key=candidate_priority) if eligible else None


def next_inventory_candidate():
    skipped = json.loads(NO_CHANGE_CANDIDATES.read_text()) if NO_CHANGE_CANDIDATES.exists() else {}
    revisited = json.loads(SECOND_PASS_CANDIDATES.read_text()) if SECOND_PASS_CANDIDATES.exists() else {}
    return select_inventory_candidate(inventory_entries(), skipped, revisited, time.time())


def defer_candidate(candidate_id):
    skipped = json.loads(NO_CHANGE_CANDIDATES.read_text()) if NO_CHANGE_CANDIDATES.exists() else {}
    skipped[candidate_id] = time.time()
    NO_CHANGE_CANDIDATES.write_text(json.dumps(skipped, indent=2) + "\n")


def record_second_pass(candidate_id):
    entry = next(entry for entry in inventory_entries() if entry["id"] == candidate_id)
    revisited = json.loads(SECOND_PASS_CANDIDATES.read_text()) if SECOND_PASS_CANDIDATES.exists() else {}
    revisited[candidate_id] = {"fingerprint": review_fingerprint(entry),
                              "checkedAt": time.time()}
    temporary = SECOND_PASS_CANDIDATES.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(revisited, indent=2) + "\n")
    temporary.replace(SECOND_PASS_CANDIDATES)


def deploy_containers(services=("app", "scraper", "web")):
    """Build changed application images, recreate services, and verify the web."""
    environment_file = REPO / "docker" / ".env"
    if not environment_file.is_file():
        raise FileNotFoundError(f"Missing deployment configuration: {environment_file}")
    compose = ["podman-compose", "--env-file", str(environment_file),
               "-f", str(REPO / "docker" / "docker-compose.yml")]
    certificate = os.environ.get("NODE_EXTRA_CA_CERTS")
    if certificate:
        if not Path(certificate).is_file():
            raise FileNotFoundError(f"Missing build certificate: {certificate}")
        compose.extend(["-f", str(REPO / "docker" / "docker-compose.proxy.yml")])

    targets = [("importer", "oposaketia-importer:local")]
    if "app" in services:
        targets.insert(0, ("runner", "oposaketia_app"))
    for target, tag in targets:
        command = ["podman", "build", "--network", "host"]
        if certificate:
            command.extend(["--secret", f"id=npm_ca,src={certificate}"])
        command.extend(["-f", "docker/Dockerfile", "--target", target,
                        "-t", tag, "."])
        print(f"Building {target} image", flush=True)
        subprocess.run(command, cwd=REPO, check=True, timeout=30 * 60)

    # podman-compose 1.3.0 includes dependencies in --force-recreate even with
    # --no-deps. Remove the db dependency from a private deployment-only copy.
    resolved = yaml.safe_load(run(*compose, "config"))
    resolved["services"] = {name: resolved["services"][name]
                            for name in (*services, "db")}
    for name in services:
        resolved["services"][name].pop("build", None)
        dependencies = resolved["services"][name].get("depends_on", {})
        dependencies.pop("db", None)
        if not dependencies:
            resolved["services"][name].pop("depends_on", None)
    if "web" in services:
        web_volumes = resolved["services"]["web"].get("volumes", [])
        resolved["services"]["web"]["volumes"] = [
            str((REPO / "docker" / mount[2:].split(":", 1)[0]).resolve())
            + ":" + mount.split(":", 1)[1] if mount.startswith("./") else mount
            for mount in web_volumes
        ]
    with tempfile.NamedTemporaryFile(mode="w", prefix="deploy-", suffix=".yml",
                                     dir=STATE, delete=False) as temporary:
        os.fchmod(temporary.fileno(), 0o600)
        yaml.safe_dump(resolved, temporary, sort_keys=False)
        deployment_config = Path(temporary.name)
    try:
        database_before = run("podman", "inspect", "oposaketia_db_1",
                              "--format", "{{.Id}} {{.State.StartedAt}}")
        # A collection can take several minutes. Keep the public web online
        # while waiting for the scraper to finish its current cycle.
        print("Waiting for the current scraper run before deployment", flush=True)
        subprocess.run(["podman", "stop", "-t", "600", "oposaketia_scraper_1"],
                       cwd=REPO, check=True, timeout=11 * 60)
        print(f"Recreating {', '.join(services)} containers", flush=True)
        subprocess.run(["podman-compose", "--env-file", str(environment_file),
                        "-f", str(deployment_config), "up", "-d", "--no-build",
                        "--no-deps", "--force-recreate", "-t", "30",
                        *services],
                       cwd=REPO, check=True, timeout=5 * 60)
    finally:
        deployment_config.unlink(missing_ok=True)
    database_after = run("podman", "inspect", "oposaketia_db_1",
                         "--format", "{{.Id}} {{.State.StartedAt}}")
    if database_after != database_before:
        raise RuntimeError("Database container changed during deployment")

    port_mapping = run("podman", "port", "oposaketia_web_1", "8080/tcp")
    port = port_mapping.rsplit(":", 1)[-1]
    if not port.isdigit():
        raise ValueError(f"Unexpected web port mapping: {port_mapping}")
    health_url = f"http://127.0.0.1:{port}/health"
    direct_http = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    deadline = time.monotonic() + 120
    while time.monotonic() < deadline:
        try:
            with direct_http.open(health_url, timeout=5) as response:
                if response.status == 200 and json.load(response).get("status") == "ok":
                    break
        except (OSError, ValueError, urllib.error.HTTPError):
            pass
        time.sleep(5)
    else:
        raise TimeoutError(f"Web did not become healthy: {health_url}")
    if run("podman", "inspect", "oposaketia_scraper_1",
           "--format", "{{.State.Status}}") != "running":
        raise RuntimeError("Scraper container is not running")
    print(f"Deployment healthy at {health_url}", flush=True)


def continue_inventory():
    if run("git", "branch", "--show-current") != "main":
        print("Skipped: main checkout is not on main")
        return False
    changed = run("git", "status", "--porcelain=v1").splitlines()
    if any(line != "?? codex.sh" for line in changed):
        print("Skipped: main checkout has other local changes")
        return False

    run("git", "fetch", "origin", "main")
    start = run("git", "rev-parse", "HEAD")
    if start != run("git", "rev-parse", "origin/main"):
        print("Skipped: main and origin/main differ")
        return False
    if PENDING_DEPLOY.exists():
        print(f"Retrying deployment of {PENDING_DEPLOY.read_text().strip()}",
              flush=True)
        paths = run("git", "diff", "--name-only", "HEAD^", "HEAD").splitlines()
        services = services_for_changes(paths)
        if services:
            deploy_containers(services)
        PENDING_DEPLOY.unlink()
        return True
    selection = next_inventory_candidate()
    if selection is None:
        print("No inventory candidate is due for review")
        return False
    candidate, phase = selection

    worktree = Path(tempfile.mkdtemp(prefix="oposaketia-inventory-"))
    added = False
    try:
        run("git", "worktree", "add", "--detach", str(worktree), start)
        added = True
        dependencies = REPO / "node_modules"
        if dependencies.is_dir():
            linked_dependencies = worktree / "node_modules"
            linked_dependencies.mkdir()
            for item in dependencies.iterdir():
                (linked_dependencies / item.name).symlink_to(item,
                                                              target_is_directory=item.is_dir())

        target = (f"\nReview phase: {phase}.\n"
                  f"Target inventory entry: {candidate['id']} — {candidate['name']} "
                  f"({candidate.get('province', candidate.get('territory', ''))}).\n"
                  "Review this entry only. On a coverage follow-up, first read "
                  "its existing employment review. Look for a new or previously "
                  "missed reusable official listing and add a discovery scraper "
                  "with focused tests only when it can find future calls. "
                  "A single verified call is inventory evidence, not a reason "
                  "to add a recurring scraper. Update the inventory only for "
                  "material new evidence. If "
                  "nothing material has changed, make no edits or commit. On a "
                  "first review, record the official source and access limits in "
                  "employmentPageReview or employmentReview if no call is "
                  "verifiable.\n")
        command = ["codex", "exec", "-C", str(worktree), "--ephemeral",
                   "--sandbox", "danger-full-access", "-c", "approval_policy=never",
                   PROMPT + target]
        print(f"Codex has capacity; reviewing {candidate['id']}", flush=True)
        environment = os.environ.copy()
        environment.update({
            "GIT_AUTHOR_NAME": "zital",
            "GIT_AUTHOR_EMAIL": "2283548+ZiTAL@users.noreply.github.com",
            "GIT_COMMITTER_NAME": "zital",
            "GIT_COMMITTER_EMAIL": "2283548+ZiTAL@users.noreply.github.com",
        })
        completed = subprocess.run(command, cwd=worktree, timeout=45 * 60,
                                   env=environment, text=True,
                                   stdout=sys.stdout, stderr=sys.stderr)
        if completed.returncode != 0:
            print(f"Codex stopped with exit code {completed.returncode}; no push")
            return False
        if run("git", "status", "--porcelain=v1", cwd=worktree):
            print("Worktree is not clean; no push")
            return False
        commit_count = run("git", "rev-list", "--count", f"{start}..HEAD", cwd=worktree)
        if commit_count == "0":
            if phase == "coverage-followup":
                record_second_pass(candidate["id"])
            else:
                defer_candidate(candidate["id"])
            print(f"No increment for {candidate['id']}; trying another candidate")
            return True
        if commit_count != "1":
            print("Expected exactly one completed commit; no push")
            return False
        author = run("git", "show", "-s", "--format=%an <%ae>", cwd=worktree)
        if author != "zital <2283548+ZiTAL@users.noreply.github.com>":
            print(f"Unexpected commit author: {author}; no push")
            return False

        changed_paths = run("git", "diff", "--name-only", start, "HEAD",
                            cwd=worktree).splitlines()
        services = services_for_changes(changed_paths)
        run("git", "push", "origin", "HEAD:refs/heads/main", cwd=worktree)
        if services:
            PENDING_DEPLOY.write_text(run("git", "rev-parse", "HEAD", cwd=worktree) + "\n")
        run("git", "fetch", "origin", "main")
        run("git", "merge", "--ff-only", "origin/main")
        if phase == "coverage-followup":
            record_second_pass(candidate["id"])
        print(f"Pushed {run('git', 'rev-parse', '--short', 'HEAD')}")
        if services:
            deploy_containers(services)
            PENDING_DEPLOY.unlink()
        else:
            print("Documentation-only increment; no container rebuild needed")
        return True
    finally:
        if added:
            subprocess.run(["git", "worktree", "remove", "--force", str(worktree)],
                           cwd=REPO, check=False)
        shutil.rmtree(worktree, ignore_errors=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--check-only", action="store_true",
                       help="Read Codex usage without changing the repository")
    modes.add_argument("--deploy-only", action="store_true",
                       help="Deploy the current checkout without starting Codex")
    modes.add_argument("--loop", action="store_true",
                       help="Keep processing increments while Codex has capacity")
    args = parser.parse_args()
    network_config = Path.home() / ".config" / "oposaketia" / "inventory-env.json"
    if network_config.exists():
        saved = json.loads(network_config.read_text())
        for name in ("HTTPS_PROXY", "HTTP_PROXY", "NO_PROXY", "NODE_EXTRA_CA_CERTS"):
            if isinstance(saved.get(name), str):
                os.environ[name] = saved[name]
    STATE.mkdir(parents=True, exist_ok=True)
    with (STATE / "inventory.lock").open("w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print("Skipped: another inventory run is active")
            return
        if args.deploy_only:
            deploy_containers()
            PENDING_DEPLOY.unlink(missing_ok=True)
            return
        while True:
            available = codex_available()
            print("Codex can work" if available else "Skipped: Codex has no confirmed capacity",
                  flush=True)
            if not available or args.check_only:
                return
            completed = continue_inventory()
            if not args.loop or not completed:
                return


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError,
            subprocess.TimeoutExpired) as error:
        print(f"Inventory run stopped: {error}", file=sys.stderr)
        sys.exit(1)
