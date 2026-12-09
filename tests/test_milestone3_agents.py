import os
from pathlib import Path
import sys
import unittest

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

os.environ["YOLO_CONFIG_DIR"] = str(PROJECT_ROOT / ".ultralytics")
os.environ["MPLCONFIGDIR"] = str(PROJECT_ROOT / ".matplotlib_cache")

from backend.risk_service import (
    get_compliance_violation_by_id,
    initialize_database,
    save_compliance_violations,
)
from src.compliance_agent import run_compliance_agent
from src.insurance_agent import run_insurance_agent


class TestMilestone3SeparatedAgents(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        initialize_database()

    def test_01_standalone_compliance_agent_and_ppe_checks(self):
        """Compliance Agent runs independently, detects missing PPE, and generates SHA-256 audit trail."""
        res = run_compliance_agent(
            zone_name="Zone B - Perimeter Scaffolding",
            missing_ppe=["helmet", "harness"],
            worker_id="Worker #3",
            time_at_risk_minutes=60,
        )
        self.assertEqual(res["status"], "completed")
        self.assertFalse(res["error_flag"])
        eval_data = res["evaluation"]
        self.assertEqual(eval_data["compliance_result"], "VIOLATION")
        self.assertGreaterEqual(eval_data["violations_count"], 2)
        self.assertGreater(len(eval_data["audit_trail"]), 0)
        self.assertGreater(len(res["agent_trace"]), 0)

        # Verify PPE violation storage and unique ID retrieval
        saved = save_compliance_violations(
            violations_list=eval_data["violations"],
            incident_id=res["incident_id"],
            zone_name="Zone B - Perimeter Scaffolding",
            worker_id="Worker #3",
            time_at_risk_minutes=60,
            risk_escalation_factor=eval_data["risk_escalation_factor"],
        )
        self.assertGreaterEqual(len(saved), 1)
        unique_id = saved[0]["violation_id"]
        fetched = get_compliance_violation_by_id(unique_id)
        self.assertIsNotNone(fetched)
        self.assertEqual(fetched["violation_id"], unique_id)

    def test_02_compliance_agent_tamper_and_recovery(self):
        """Compliance Agent detects SHA-256 tamper and executes 5-step recovery."""
        res = run_compliance_agent(
            zone_name="Zone B - Perimeter Scaffolding",
            missing_ppe=["helmet"],
            tamper_simulation=True,
        )
        self.assertEqual(res["status"], "recovered")
        self.assertTrue(res["error_flag"])
        self.assertIsNotNone(res["recovery_report"])
        self.assertEqual(res["recovery_report"]["status"], "AUDIT_RECOVERY_COMPLETE")
        self.assertEqual(res["evaluation"]["overall_status"], "AUDIT_RECOVERY_COMPLETE")

    def test_03_standalone_insurance_agent(self):
        """Insurance Agent calculates LSS, reserves, SIR layering, EMR, and FNOL dossier independently."""
        res = run_insurance_agent(
            zone_name="Zone B - Perimeter Scaffolding",
            violations=[
                {"title": "Missing Helmet", "standard": "OSHA 29 CFR 1926.100(a)", "iso_clause": "ISO 45001:2018 Cl. 8.1.2", "severity": "CRITICAL", "infraction_details": "Missing helmet", "statutory_penalty_estimate": 16131.0, "evidence_hash": "a" * 64},
                {"title": "Missing Harness", "standard": "OSHA 29 CFR 1926.501(b)(1)", "iso_clause": "ISO 45001:2018 Cl. 6.1.2", "severity": "CRITICAL", "infraction_details": "Missing harness", "statutory_penalty_estimate": 16131.0, "evidence_hash": "b" * 64},
            ],
            is_fall_hazard=True,
            is_repeat_violation=True,
            exposure_duration_hours=2.5,
        )
        self.assertEqual(res["status"], "completed")
        exp = res["exposure_report"]
        self.assertGreater(exp["loss_severity_score"], 60.0)
        self.assertGreater(exp["financial_breakdown"]["total_estimated_financial_exposure"], 50000.0)
        self.assertIn("CLAIM_READY", res["claim_summary"]["claim_status"])
        self.assertIn("FIRST NOTICE OF LOSS", res["claim_summary"]["claim_dossier_markdown"])

    def test_04_insurance_agent_underwriting_error_fallback(self):
        """Insurance Agent handles underwriting feed timeout via fallback baseline."""
        res = run_insurance_agent(
            zone_name="Zone A - Tower Crane Sector",
            simulate_underwriting_error=True,
        )
        self.assertEqual(res["status"], "fallback_recovered")
        self.assertTrue(res["error_flag"])
        self.assertEqual(res["claim_summary"]["claim_status"], "FALLBACK_UNDERWRITING_DRAFT")


if __name__ == "__main__":
    unittest.main()
