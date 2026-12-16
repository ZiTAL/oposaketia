"""Selection checks for the unattended inventory scheduler."""

import importlib.util
from pathlib import Path
import unittest


SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "continue-inventory.py"
SPEC = importlib.util.spec_from_file_location("continue_inventory", SCRIPT)
inventory = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(inventory)


def entry(identifier, review=None, status="pending", province=None, entity_type=None):
    result = {"id": identifier, "status": status}
    if province is not None:
        result["province"] = province
    if entity_type is not None:
        result["type"] = entity_type
    if review is not None:
        result["employmentPageReview"] = review
    return result


class CandidateSelectionTests(unittest.TestCase):
    def test_unreviewed_entry_precedes_followups(self):
        rows = [entry("followup", {"officialCallUrl": "https://example.test/call"}),
                entry("first")]
        self.assertEqual(inventory.select_inventory_candidate(rows, {}, {}, 1_000),
                         (rows[1], "first-review"))

    def test_followup_prefers_call_evidence_and_skips_blocked_source(self):
        rows = [entry("blocked", {"status": "official-site-robots-disallowed"}),
                entry("source", {"officialEmploymentSourceUrl": "https://example.test/jobs"}),
                entry("call", {"officialCallUrl": "https://example.test/call"})]
        self.assertEqual(inventory.select_inventory_candidate(rows, {}, {}, 1_000),
                         (rows[2], "coverage-followup"))

    def test_recently_deferred_first_review_does_not_block_followup(self):
        rows = [entry("first"), entry("followup", {"basesUrl": "https://example.test/bases"})]
        self.assertEqual(inventory.select_inventory_candidate(
            rows, {"first": 1_000}, {}, 1_001),
            (rows[1], "coverage-followup"))

    def test_municipalities_follow_requested_province_order(self):
        provinces = ["Zuberoa", "Baja Navarra", "Lapurdi", "Navarra",
                     "Araba / Álava", "Gipuzkoa", "Bizkaia"]
        rows = [entry("municipality-" + str(index), {"officialCallUrl": "https://example.test/call"},
                      province=province, entity_type="municipality")
                for index, province in enumerate(provinces)]
        ranked = sorted([(row, "coverage-followup") for row in rows],
                        key=inventory.candidate_priority)
        self.assertEqual([row["province"] for row, _ in ranked], list(reversed(provinces)))

    def test_bizkaia_municipality_precedes_other_institutions_and_provinces(self):
        rows = [entry("institution-one", {"officialCallUrl": "https://example.test/call"}),
                entry("municipality-gipuzkoa", {"officialCallUrl": "https://example.test/call"},
                      province="Gipuzkoa"),
                entry("municipality-bizkaia", {"officialEmploymentSourceUrl": "https://example.test/jobs"},
                      province="Bizkaia")]
        self.assertEqual(inventory.select_inventory_candidate(rows, {}, {}, 1_000),
                         (rows[2], "coverage-followup"))

    def test_processed_review_waits_until_due_or_evidence_changes(self):
        row = entry("reviewed", {"officialCallUrl": "https://example.test/call"})
        previous = {"reviewed": {"fingerprint": inventory.review_fingerprint(row),
                                 "checkedAt": 1_000}}
        self.assertIsNone(inventory.select_inventory_candidate([row], {}, previous, 1_001))
        self.assertEqual(inventory.select_inventory_candidate(
            [row], {}, previous, 1_000 + inventory.SECOND_PASS_RECHECK_SECONDS),
            (row, "coverage-followup"))
        changed = entry("reviewed", {"officialCallUrl": "https://example.test/new-call"})
        self.assertEqual(inventory.select_inventory_candidate([changed], {}, previous, 1_001),
                         (changed, "coverage-followup"))

    def test_non_pending_entry_is_not_selected(self):
        rows = [entry("connected", {"officialCallUrl": "https://example.test/call"},
                      "connected-partial")]
        self.assertIsNone(inventory.select_inventory_candidate(rows, {}, {}, 1_000))


if __name__ == "__main__":
    unittest.main()
