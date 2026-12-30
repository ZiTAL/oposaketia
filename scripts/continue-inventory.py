#!/usr/bin/env python3
"""Continue one verified inventory source with OpenCode."""

import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import traceback
import urllib.error
import urllib.request

import yaml


REPO = Path(__file__).resolve().parent.parent
STATE = Path.home() / ".local" / "state" / "oposaketia"
PENDING_DEPLOY = STATE / "pending-deploy"
PENDING_CYCLE = STATE / "pending-cycle.json"
DEFAULT_OPENCODE_MODEL = "opencode-go/deepseek-v4.1-flash"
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
audit where appropriate. Do not modify untracked helper scripts in the main checkout.

Commit the completed increment as zital
<2283548+ZiTAL@users.noreply.github.com>. Make exactly ONE commit. Do not push;
the scheduler checks the result and pushes it. Do not modify the main checkout,
deploy containers, ask questions, or start another inventory increment. If a
complete verified increment is impossible, leave this worktree clean and exit.
"""


def run(*args, cwd=REPO, timeout=120):
    return subprocess.run(args, cwd=cwd, check=True, timeout=timeout, text=True,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout.strip()


def opencode_available():
    """Fail closed unless the OpenCode CLI answers."""
    try:
        return bool(run("opencode", "--version", timeout=20))
    except (OSError, subprocess.SubprocessError):
        return False


def services_for_changes(paths):
    """Select only containers whose running code can change in this increment."""
    runtime = [path for path in paths
               if not path.startswith(("docs/", "tests/"))
               and path != "scripts/continue-inventory.py"]
    if not runtime:
        return ()
    app_prefixes = ("src/", "public/", "docker/")
    app_files = {"package.json", "package-lock.json", "next.config.ts",
                 "scripts/prepare-swagger.mjs"}
    if any(path.startswith(app_prefixes) or path in app_files for path in runtime):
        return ("app", "scraper", "web")
    return ("scraper",)


def services_for_commit(commit):
    """Resolve deployment services from the commit awaiting deployment."""
    paths = run("git", "diff", "--name-only", f"{commit}^", commit).splitlines()
    return services_for_changes(paths)


def inventory_entries():
    entries = []
    for filename in ("institutions.json", "municipalities.json"):
        entries.extend(json.loads((REPO / "docs" / "inventory" / filename).read_text()))
    return entries


def pending_entry_fingerprint(entry):
    payload = {
        "id": entry.get("id"),
        "name": entry.get("name"),
        "province": entry.get("province"),
        "territory": entry.get("territory"),
        "type": entry.get("type"),
        "status": entry.get("status"),
        "review": entry.get("employmentPageReview") or entry.get("employmentReview") or {},
    }
    return hashlib.sha256(
        json.dumps(payload, sort_keys=True, ensure_ascii=False).encode()
    ).hexdigest()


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


def reconcile_pending_cycle(entries, cycle, now):
    """Track one review attempt per pending entity until evidence changes."""
    if cycle is None:
        cycle = {"cycle": 1, "startedAt": now, "pendingIds": [],
                 "completed": {}, "complete": False}
    if (not isinstance(cycle, dict) or not isinstance(cycle.get("cycle"), int)
            or not isinstance(cycle.get("pendingIds"), list)
            or not isinstance(cycle.get("completed"), dict)
            or not isinstance(cycle.get("complete", False), bool)):
        raise ValueError("Invalid pending coverage cycle state")

    was_complete = cycle.get("complete", False)
    pending = [entry for entry in entries if entry.get("status") == "pending"]
    pending_ids = list(dict.fromkeys(cycle["pendingIds"]))
    known_ids = set(pending_ids)
    for entry in pending:
        if entry["id"] not in known_ids:
            pending_ids.append(entry["id"])
            known_ids.add(entry["id"])

    completed = cycle["completed"]
    pending_by_id = {entry["id"]: entry for entry in pending}
    for candidate_id in list(completed):
        entry = pending_by_id.get(candidate_id)
        if entry and completed[candidate_id].get("fingerprint") != pending_entry_fingerprint(entry):
            del completed[candidate_id]

    cycle["pendingIds"] = pending_ids
    done, total = pending_cycle_progress(entries, cycle)
    if was_complete and done < total:
        cycle["cycle"] += 1
        cycle["startedAt"] = now
        cycle["complete"] = False
    return cycle


def pending_cycle_progress(entries, cycle):
    """Return completed and total counts for the current pending population."""
    pending_by_id = {
        entry["id"]: entry for entry in entries if entry.get("status") == "pending"
    }
    completed = 0
    for candidate_id in cycle["pendingIds"]:
        entry = pending_by_id.get(candidate_id)
        if entry is None:
            completed += 1
            continue
        record = cycle["completed"].get(candidate_id, {})
        if record.get("fingerprint") == pending_entry_fingerprint(entry):
            completed += 1
    return completed, len(cycle["pendingIds"])


def select_inventory_candidate(entries, cycle):
    """Select the next unreviewed entity in the active pending coverage cycle."""
    pending_by_id = {
        entry["id"]: entry for entry in entries if entry.get("status") == "pending"
    }
    eligible = []
    for candidate_id in cycle["pendingIds"]:
        entry = pending_by_id.get(candidate_id)
        if entry is None:
            continue
        record = cycle["completed"].get(candidate_id, {})
        if record.get("fingerprint") == pending_entry_fingerprint(entry):
            continue
        phase = ("coverage-followup" if
                 (entry.get("employmentPageReview") or entry.get("employmentReview"))
                 else "first-review")
        eligible.append((entry, phase))
    return min(eligible, key=candidate_priority) if eligible else None


def next_inventory_candidate():
    entries = inventory_entries()
    cycle = load_pending_cycle(entries)
    done, total = pending_cycle_progress(entries, cycle)
    selection = select_inventory_candidate(entries, cycle)
    if selection:
        print(f"Pending coverage cycle {cycle['cycle']}: {done}/{total} reviewed; "
              f"next {selection[0]['id']}", flush=True)
    else:
        cycle["complete"] = True
        write_pending_cycle(cycle)
        print(f"Pending coverage cycle {cycle['cycle']} complete: "
              f"{done}/{total} reviewed", flush=True)
    return selection


def write_pending_cycle(cycle):
    STATE.mkdir(parents=True, exist_ok=True)
    temporary = PENDING_CYCLE.with_suffix(".tmp")
    temporary.write_text(json.dumps(cycle, indent=2, ensure_ascii=False) + "\n")
    temporary.replace(PENDING_CYCLE)


def parse_published_port(port_mapping):
    """Extract the first host port from podman's port command output."""
    for line in port_mapping.splitlines():
        endpoint = line.rsplit("->", 1)[-1].strip()
        port = endpoint.rsplit(":", 1)[-1].strip()
        if port.isdecimal():
            return port
    return None


def ensure_web_running():
    """Start the web service if it is stopped and report actionable failures."""
    inspect = subprocess.run(
        ["podman", "inspect", "--format",
         "{{.State.Status}} exit={{.State.ExitCode}} "
         "finished={{.State.FinishedAt}} error={{.State.Error}}",
         "oposaketia_web_1"],
        cwd=REPO, capture_output=True, text=True,
    )
    state = inspect.stdout.strip() if inspect.returncode == 0 else "missing"
    status = state.split(maxsplit=1)[0] if state else "unknown"
    detail = inspect.stderr.strip()
    print(f"[deploy] web container state: {state}"
          + (f" (inspect: {detail})" if detail else ""), flush=True)
    if inspect.returncode != 0:
        raise RuntimeError(f"Could not inspect web container: {detail or status}")
    if status == "running":
        return status

    start_command = ["podman", "start", "oposaketia_web_1"]
    start_label = "podman start web"
    print(f"[deploy] web is {status}; running {start_label}", flush=True)
    started = subprocess.run(
        start_command,
        cwd=REPO, capture_output=True, text=True, timeout=5 * 60,
    )
    print(f"[deploy] {start_label} exit={started.returncode}", flush=True)
    if started.stdout.strip():
        print(f"[deploy] {start_label} stdout: {started.stdout.strip()}", flush=True)
    if started.stderr.strip():
        print(f"[deploy] {start_label} stderr: {started.stderr.strip()}", flush=True)
    if started.returncode != 0:
        raise RuntimeError(
            f"Could not start web service ({start_label} exit {started.returncode})"
        )

    inspect = subprocess.run(
        ["podman", "inspect", "--format",
         "{{.State.Status}} exit={{.State.ExitCode}} "
         "finished={{.State.FinishedAt}} error={{.State.Error}}",
         "oposaketia_web_1"],
        cwd=REPO, capture_output=True, text=True,
    )
    state = inspect.stdout.strip() if inspect.returncode == 0 else "missing"
    status = state.split(maxsplit=1)[0] if state else "unknown"
    detail = inspect.stderr.strip()
    print(f"[deploy] web container state after start: {state}"
          + (f" (inspect: {detail})" if detail else ""), flush=True)
    if status != "running":
        raise RuntimeError(f"Web service did not start; container state: {status}")
    return status


def load_pending_cycle(entries=None):
    entries = inventory_entries() if entries is None else entries
    previous = json.loads(PENDING_CYCLE.read_text()) if PENDING_CYCLE.exists() else None
    cycle = reconcile_pending_cycle(entries, previous, time.time())
    write_pending_cycle(cycle)
    return cycle


def record_pending_cycle(candidate_id):
    entries = inventory_entries()
    cycle = load_pending_cycle(entries)
    entry = next((entry for entry in entries if entry["id"] == candidate_id), None)
    if entry is None:
        raise ValueError(f"Pending cycle entry disappeared: {candidate_id}")
    cycle["completed"][candidate_id] = {
        "fingerprint": pending_entry_fingerprint(entry),
        "checkedAt": time.time(),
    }
    write_pending_cycle(cycle)
    done, total = pending_cycle_progress(entries, cycle)
    print(f"Pending coverage cycle {cycle['cycle']}: completed {candidate_id}; "
          f"{done}/{total} reviewed", flush=True)


def deploy_containers(services=("app", "scraper", "web")):
    """Build changed application images, recreate services, and verify the web."""
    print(f"[deploy] requested services: {', '.join(services)}", flush=True)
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

    targets = []
    if "app" in services:
        targets.append(("runner", "oposaketia_app"))
    if "scraper" in services:
        targets.append(("importer", "oposaketia-importer:local"))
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
        # A scraper-only update must not leave the public endpoint down while
        # waiting for the scraper's current run to finish.
        ensure_web_running()
        # A collection can take several minutes. Keep the public web online
        # while waiting for the scraper to finish its current cycle.
        if "scraper" in services:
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

    web_status = ensure_web_running()
    port_result = subprocess.run(
        ["podman", "port", "oposaketia_web_1", "8080/tcp"],
        cwd=REPO, capture_output=True, text=True,
    )
    port_mapping = port_result.stdout.strip()
    print(f"[deploy] podman port exit={port_result.returncode}; "
          f"stdout={port_mapping!r}; stderr={port_result.stderr.strip()!r}",
          flush=True)
    if port_result.returncode != 0:
        raise RuntimeError(
            f"Could not read web port mapping (podman exit {port_result.returncode})"
        )
    port = parse_published_port(port_mapping)
    if port is None:
        bindings = run("podman", "inspect", "--format",
                       "{{json .NetworkSettings.Ports}}", "oposaketia_web_1")
        raise ValueError(
            f"Could not parse web host port; state={web_status}, "
            f"mapping={port_mapping!r}, bindings={bindings!r}"
        )
    health_url = f"http://127.0.0.1:{port}/health"
    direct_http = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    deadline = time.monotonic() + 120
    attempts = 0
    last_health_error = "no response yet"
    print(f"[deploy] checking web health at {health_url}", flush=True)
    while time.monotonic() < deadline:
        attempts += 1
        try:
            with direct_http.open(health_url, timeout=5) as response:
                body = json.load(response)
                if (response.status == 200 and isinstance(body, dict)
                        and body.get("status") == "ok"):
                    break
                body_status = body.get("status") if isinstance(body, dict) else None
                last_health_error = f"HTTP {response.status}, body status={body_status!r}"
        except (OSError, ValueError, urllib.error.HTTPError) as error:
            last_health_error = f"{type(error).__name__}: {error}"
        if attempts == 1 or attempts % 6 == 0:
            print(f"[deploy] web health pending after {attempts} checks: "
                  f"{last_health_error}", flush=True)
        time.sleep(5)
    else:
        raise TimeoutError(
            f"Web did not become healthy at {health_url} after {attempts} checks; "
            f"last error: {last_health_error}"
        )
    if run("podman", "inspect", "oposaketia_scraper_1",
           "--format", "{{.State.Status}}") != "running":
        raise RuntimeError("Scraper container is not running")
    print(f"[deploy] healthy at {health_url}; scraper is running", flush=True)


def continue_inventory(deploy_local=False):
    if run("git", "branch", "--show-current") != "main":
        print("Skipped: main checkout is not on main")
        return False
    changed = run("git", "status", "--porcelain=v1").splitlines()
    allowed_untracked = {"?? codex.sh", "?? opencode.sh"}
    if any(line not in allowed_untracked for line in changed):
        print("Skipped: main checkout has other local changes")
        return False

    run("git", "fetch", "origin", "main")
    start = run("git", "rev-parse", "HEAD")
    if start != run("git", "rev-parse", "origin/main"):
        print("Skipped: main and origin/main differ")
        return False
    if PENDING_DEPLOY.exists():
        pending_commit = PENDING_DEPLOY.read_text().strip()
        if not deploy_local:
            print(f"Clearing pending local deployment {pending_commit[:12]}: "
                  "local deploy disabled; server is managed separately", flush=True)
            PENDING_DEPLOY.unlink()
            return True
        print(f"Retrying deployment of {pending_commit[:12]}", flush=True)
        services = services_for_commit(pending_commit)
        print(f"Pending deployment services: {', '.join(services) or 'none'}",
              flush=True)
        if services:
            deploy_containers(services)
        PENDING_DEPLOY.unlink()
        return True
    selection = next_inventory_candidate()
    if selection is None:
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
        model = os.environ.get("OPENCODE_INVENTORY_MODEL") or DEFAULT_OPENCODE_MODEL
        command = ["opencode", "run", "--standalone", "--auto", "--archived",
                   "--model", model, "--title", f"inventory-{candidate['id']}",
                   PROMPT + target]
        print(f"OpenCode reviewing {candidate['id']} with {model}", flush=True)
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
            print(f"OpenCode stopped with exit code {completed.returncode}; no push")
            return False
        if run("git", "status", "--porcelain=v1", cwd=worktree):
            print("Worktree is not clean; no push")
            return False
        commit_count = run("git", "rev-list", "--count", f"{start}..HEAD", cwd=worktree)
        if commit_count == "0":
            record_pending_cycle(candidate["id"])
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
        if services and deploy_local:
            PENDING_DEPLOY.write_text(run("git", "rev-parse", "HEAD", cwd=worktree) + "\n")
        run("git", "fetch", "origin", "main")
        run("git", "merge", "--ff-only", "origin/main")
        record_pending_cycle(candidate["id"])
        print(f"Pushed {run('git', 'rev-parse', '--short', 'HEAD')}")
        if services and deploy_local:
            deploy_containers(services)
            PENDING_DEPLOY.unlink()
        elif services:
            print("Skipping local container deployment; the server is managed separately",
                  flush=True)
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
                       help="Check OpenCode availability without changing the repository")
    modes.add_argument("--deploy-only", action="store_true",
                       help="Deploy the current checkout without starting OpenCode")
    modes.add_argument("--loop", action="store_true",
                       help="Keep processing increments without local deployment")
    parser.add_argument("--deploy-local", action="store_true",
                        help="Also deploy changes to this machine's containers")
    args = parser.parse_args()
    network_config = Path.home() / ".config" / "oposaketia" / "inventory-env.json"
    if network_config.exists():
        saved = json.loads(network_config.read_text())
        for name in ("HTTPS_PROXY", "HTTP_PROXY", "NO_PROXY", "NODE_EXTRA_CA_CERTS",
                     "OPENCODE_INVENTORY_MODEL"):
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
            available = opencode_available()
            print("OpenCode is ready" if available else "Skipped: OpenCode CLI is unavailable",
                  flush=True)
            if not available or args.check_only:
                return
            completed = continue_inventory(deploy_local=args.deploy_local)
            if not args.loop or not completed:
                return


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError,
            subprocess.TimeoutExpired) as error:
        print(f"Inventory run stopped [{type(error).__name__}]: {error}",
              file=sys.stderr)
        traceback.print_exc()
        sys.exit(1)
