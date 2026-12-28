"""Selection checks for the unattended inventory scheduler."""

import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest import mock


SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "continue-inventory.py"
SPEC = importlib.util.spec_from_file_location("continue_inventory", SCRIPT)
inventory = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(inventory)


def entry(identifier, review=None, status="pending", province=None, entity_type=None):
    result = {"id": identifier, "status": status, "name": identifier}
    if province is not None:
        result["province"] = province
    if entity_type is not None:
        result["type"] = entity_type
    if review is not None:
        result["employmentPageReview"] = review
    return result


def cycle(rows, completed=None):
    return {
        "cycle": 1,
        "startedAt": 1_000,
        "pendingIds": [row["id"] for row in rows if row["status"] == "pending"],
        "completed": completed or {},
        "complete": False,
    }


def completed_record(row):
    return {"fingerprint": inventory.pending_entry_fingerprint(row), "checkedAt": 1_000}


class CandidateSelectionTests(unittest.TestCase):
    def test_selects_every_pending_entry_even_if_it_has_a_previous_review(self):
        rows = [entry("covered", {"officialCallUrl": "https://example.test/call"}),
                entry("new", {"officialEmploymentSourceUrl": "https://example.test/jobs"})]
        state = cycle(rows)
        self.assertIn(inventory.select_inventory_candidate(rows, state),
                      [(row, "coverage-followup") for row in rows])

    def test_municipalities_follow_requested_province_order(self):
        provinces = ["Zuberoa", "Baja Navarra", "Lapurdi", "Navarra",
                     "Araba / Álava", "Gipuzkoa", "Bizkaia"]
        rows = [entry("municipality-" + str(index),
                      {"officialCallUrl": "https://example.test/call"},
                      province=province, entity_type="municipality")
                for index, province in enumerate(provinces)]
        state = cycle(rows)
        ranked = sorted([(row, "coverage-followup") for row in rows],
                        key=inventory.candidate_priority)
        self.assertEqual([row["province"] for row, _ in ranked], list(reversed(provinces)))
        self.assertEqual(inventory.select_inventory_candidate(rows, state), (rows[-1], "coverage-followup"))

    def test_bizkaia_municipality_precedes_other_institutions_and_provinces(self):
        rows = [entry("institution-one", {"officialCallUrl": "https://example.test/call"}),
                entry("municipality-gipuzkoa", {"officialCallUrl": "https://example.test/call"},
                      province="Gipuzkoa"),
                entry("municipality-bizkaia", {"officialEmploymentSourceUrl": "https://example.test/jobs"},
                      province="Bizkaia")]
        self.assertEqual(inventory.select_inventory_candidate(rows, cycle(rows)),
                         (rows[2], "coverage-followup"))

    def test_completed_entry_is_skipped_until_its_evidence_changes(self):
        row = entry("reviewed", {"officialCallUrl": "https://example.test/call"})
        state = cycle([row], {"reviewed": completed_record(row)})
        self.assertIsNone(inventory.select_inventory_candidate([row], state))
        changed = entry("reviewed", {"officialCallUrl": "https://example.test/new-call"})
        state = inventory.reconcile_pending_cycle([changed], state, 2_000)
        self.assertNotIn("reviewed", state["completed"])
        self.assertEqual(inventory.select_inventory_candidate([changed], state),
                         (changed, "coverage-followup"))

    def test_new_pending_entities_are_added_to_the_active_cycle(self):
        original = entry("original", {"officialCallUrl": "https://example.test/call"})
        state = cycle([original], {"original": completed_record(original)})
        new = entry("new", {"officialEmploymentSourceUrl": "https://example.test/jobs"})
        state = inventory.reconcile_pending_cycle([original, new], state, 2_000)
        self.assertEqual(state["pendingIds"], ["original", "new"])
        self.assertEqual(state["cycle"], 1)
        self.assertEqual(inventory.select_inventory_candidate([original, new], state),
                         (new, "coverage-followup"))

    def test_completed_cycle_restarts_for_new_or_changed_pending_evidence(self):
        row = entry("reviewed", {"officialCallUrl": "https://example.test/call"})
        state = cycle([row], {"reviewed": completed_record(row)})
        state["complete"] = True
        new = entry("new", {"officialEmploymentSourceUrl": "https://example.test/jobs"})
        state = inventory.reconcile_pending_cycle([row, new], state, 2_000)
        self.assertEqual(state["cycle"], 2)
        self.assertFalse(state["complete"])
        self.assertEqual(inventory.select_inventory_candidate([row, new], state),
                         (new, "coverage-followup"))

    def test_non_pending_entries_count_as_resolved_and_are_not_selected(self):
        row = entry("connected", {"officialCallUrl": "https://example.test/call"},
                    status="connected-partial")
        state = {"cycle": 1, "startedAt": 1_000,
                 "pendingIds": ["connected"], "completed": {}}
        self.assertIsNone(inventory.select_inventory_candidate([row], state))
        self.assertEqual(inventory.pending_cycle_progress([row], state), (1, 1))

    def test_progress_distinguishes_review_attempts_from_remaining_pending(self):
        first = entry("first", {"officialCallUrl": "https://example.test/call"})
        second = entry("second", {"officialEmploymentSourceUrl": "https://example.test/jobs"})
        state = cycle([first, second], {"first": completed_record(first)})
        self.assertEqual(inventory.pending_cycle_progress([first, second], state), (1, 2))
        self.assertEqual(inventory.select_inventory_candidate([first, second], state),
                         (second, "coverage-followup"))

    def test_non_pending_entries_are_never_added_to_the_cycle(self):
        rows = [entry("connected", {"officialCallUrl": "https://example.test/call"},
                      "connected-partial")]
        state = inventory.reconcile_pending_cycle(rows, None, 1_000)
        self.assertEqual(state["pendingIds"], [])
        self.assertIsNone(inventory.select_inventory_candidate(rows, state))

    def test_scheduler_and_test_changes_do_not_rebuild_application_containers(self):
        self.assertEqual(inventory.services_for_changes(
            ["scripts/continue-inventory.py", "tests/test_continue_inventory.py",
             "docs/inventory/automation.md"]), ())
        self.assertEqual(inventory.services_for_changes(["scripts/scrapers/example.ts"]),
                         ("scraper",))
        self.assertEqual(inventory.services_for_changes(["src/lib/example.ts"]),
                         ("app", "scraper", "web"))

    def test_published_port_parser_handles_podman_output(self):
        self.assertEqual(inventory.parse_published_port("0.0.0.0:8080"), "8080")
        self.assertEqual(
            inventory.parse_published_port(
                "8080/tcp -> 0.0.0.0:8080\n8080/tcp -> [::]:8080"
            ),
            "8080",
        )
        self.assertIsNone(inventory.parse_published_port(""))

    def test_pending_deploy_uses_the_pending_commit_not_current_head(self):
        with mock.patch.object(
            inventory, "run", return_value="scripts/scrapers/example.ts\n"
        ) as git_run:
            self.assertEqual(inventory.services_for_commit("570bf6b"),
                             ("scraper",))
        git_run.assert_called_once_with(
            "git", "diff", "--name-only", "570bf6b^", "570bf6b"
        )

    def test_default_scheduler_clears_old_local_deploy_without_deploying(self):
        with tempfile.TemporaryDirectory() as directory:
            pending_deploy = Path(directory) / "pending-deploy"
            pending_deploy.write_text("570bf6b\n")

            def git_run(*args, **kwargs):
                if args == ("git", "branch", "--show-current"):
                    return "main"
                if args == ("git", "status", "--porcelain=v1"):
                    return ""
                if args == ("git", "rev-parse", "HEAD"):
                    return "head"
                if args == ("git", "rev-parse", "origin/main"):
                    return "head"
                if args == ("git", "fetch", "origin", "main"):
                    return ""
                self.fail(f"Unexpected git command: {args}")

            with (mock.patch.object(inventory, "PENDING_DEPLOY", pending_deploy),
                  mock.patch.object(inventory, "run", side_effect=git_run),
                  mock.patch.object(inventory, "deploy_containers") as deploy):
                self.assertTrue(inventory.continue_inventory())
            self.assertFalse(pending_deploy.exists())
            deploy.assert_not_called()


if __name__ == "__main__":
    unittest.main()
