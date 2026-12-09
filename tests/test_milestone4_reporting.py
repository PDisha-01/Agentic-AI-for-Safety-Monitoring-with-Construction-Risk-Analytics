import os
from pathlib import Path
import sys
import unittest

from fastapi.testclient import TestClient

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

os.environ["YOLO_CONFIG_DIR"] = str(PROJECT_ROOT / ".ultralytics")
os.environ["MPLCONFIGDIR"] = str(PROJECT_ROOT / ".matplotlib_cache")

from backend.main import app
from backend.risk_service import initialize_database
from src.milestone4_orchestrator import run_milestone4_pipeline
from src.reporting_agent import export_report_content, run_reporting_agent
from src.risk_aggregation_engine import aggregate_enterprise_risk


class TestMilestone4ReportingAndOrchestration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        initialize_database()
        cls.client = TestClient(app)

    def test_01_risk_aggregation_explained_estimate(self):
        """Risk Aggregation Engine produces explained weighted score and escalation metadata."""
        agg = aggregate_enterprise_risk(
            zone_name="Zone B - Perimeter Scaffolding",
            safety_output={"risk_score": 80, "compliance_rate": 50.0, "generated_alerts": [{"severity": "CRITICAL"}]},
            compliance_eval={"compliance_rate": 50.0, "risk_escalation_factor": 1.3, "overall_status": "NON_COMPLIANT", "violations": [{"severity": "CRITICAL"}]},
            exposure_report={"loss_severity_score": 78.5, "financial_breakdown": {"total_estimated_financial_exposure": 250000.0}, "emr_impact_projection": {"projected_emr": 1.2}},
        )
        self.assertGreaterEqual(agg["composite_risk_score"], 60.0)
        self.assertIn(agg["risk_tier"], {"HIGH", "CRITICAL"})
        self.assertEqual(len(agg["vectors"]), 3)
        self.assertIn("Explained Estimate Only", agg["estimation_disclaimer"])

    def test_02_reporting_agent_generates_three_reports(self):
        """Reporting Agent generates Daily, Executive, and Audit reports with export formats."""
        rep = run_reporting_agent(zone_name="Zone A - Tower Crane Sector")
        self.assertEqual(rep["status"], "completed")
        self.assertIn("daily", rep["reports"])
        self.assertIn("executive", rep["reports"])
        self.assertIn("audit", rep["reports"])

        sample_record = {
            "report_id": rep["reports"]["executive"]["report_id"],
            "run_id": rep["run_id"],
            "incident_id": rep["incident_id"],
            "report_type": "executive",
            "project_name": rep["project_name"],
            "zone_name": rep["zone_name"],
            "aggregate_risk_score": rep["aggregated_risk"]["composite_risk_score"],
            "risk_tier": rep["aggregated_risk"]["risk_tier"],
            "escalation_level": rep["aggregated_risk"]["escalation"]["escalation_level"],
            "report_markdown": rep["reports"]["executive"]["markdown"],
            "created_at": rep["timestamp"],
        }
        md_text, md_mime, md_ext = export_report_content(sample_record, "md")
        json_text, json_mime, json_ext = export_report_content(sample_record, "json")
        csv_text, csv_mime, csv_ext = export_report_content(sample_record, "csv")

        self.assertEqual(md_ext, "md")
        self.assertEqual(json_ext, "json")
        self.assertEqual(csv_ext, "csv")
        self.assertIn("EXECUTIVE", md_text)
        self.assertIn("report_id", json_text)
        self.assertIn("report_id", csv_text)

    def test_03_end_to_end_orchestrator_standard_and_compliant(self):
        """Milestone 4 orchestrator connects all agents cleanly for both incident and normal scenarios."""
        e2e = run_milestone4_pipeline(scenario="standard_e2e")
        self.assertIn("safety_agent", e2e["processing"])
        self.assertIn("compliance_agent", e2e["processing"])
        self.assertIn("insurance_agent", e2e["processing"])
        self.assertIn("reporting_agent", e2e["processing"])
        self.assertEqual(len(e2e["output"]["decision_logs"]), 5)
        self.assertEqual(len(e2e["output"]["reports"]), 3)

        norm = run_milestone4_pipeline(scenario="compliant_normal")
        self.assertLess(
            norm["output"]["composite_risk_score"],
            e2e["output"]["composite_risk_score"],
        )

    def test_04_end_to_end_error_case_and_recovery(self):
        """Milestone 4 orchestrator executes multi-agent error recovery cleanly."""
        err = run_milestone4_pipeline(scenario="error_recovery")
        anomalies = err["output"]["error_recovery_summary"]["anomalies_detected"]
        self.assertGreaterEqual(len(anomalies), 2)
        self.assertTrue(err["output"]["aggregated_risk"]["escalation"]["requires_human_signoff"])
        self.assertGreater(len(err["output"]["error_recovery_summary"]["reporting_recovery_steps"]), 0)

    def test_05_fastapi_separated_agent_and_milestone4_endpoints(self):
        """Verify standalone agent endpoints and Milestone 4 reporting/export/escalation endpoints."""
        r_safety = self.client.post("/agents/safety/run", json={"zone_name": "Zone B - Perimeter Scaffolding", "scenario": "normal_safe"})
        self.assertEqual(r_safety.status_code, 200)
        self.assertEqual(r_safety.json()["agent_output"]["status"], "completed")

        r_comp = self.client.post("/agents/compliance/run", json={"zone_name": "Zone B - Perimeter Scaffolding", "missing_ppe": ["helmet"], "worker_id": "Worker #7"})
        self.assertEqual(r_comp.status_code, 200)
        self.assertGreaterEqual(len(r_comp.json()["saved_violations"]), 1)

        r_ins = self.client.post("/agents/insurance/run", json={"zone_name": "Zone B - Perimeter Scaffolding", "missing_ppe": ["helmet", "harness"]})
        self.assertEqual(r_ins.status_code, 200)
        self.assertIn("claim_id", r_ins.json()["agent_output"]["claim_summary"])

        r_m4 = self.client.post("/orchestrate/milestone4", json={"scenario": "standard_e2e"})
        self.assertEqual(r_m4.status_code, 200)
        saved_reports = r_m4.json()["saved_reports"]
        self.assertEqual(len(saved_reports), 3)

        first_rpt_id = saved_reports[0]["report_id"]
        r_exp = self.client.get(f"/reports/{first_rpt_id}/export?format=csv")
        self.assertEqual(r_exp.status_code, 200)
        self.assertIn("text/csv", r_exp.headers["content-type"])

        r_esc = self.client.post(f"/reports/{first_rpt_id}/escalate", json={"escalation_status": "ESCALATED_TO_DIRECTOR"})
        self.assertEqual(r_esc.status_code, 200)
        self.assertEqual(r_esc.json()["report"]["escalation_status"], "ESCALATED_TO_DIRECTOR")

        r_gov = self.client.get("/governance/guardrails")
        self.assertEqual(r_gov.status_code, 200)
        self.assertGreaterEqual(len(r_gov.json()["known_limitations"]), 4)

    def test_06_risk_heatmap_and_dynamic_image_upload(self):
        """Verify /risk/heatmap aggregation by zone and dynamic /compliance/inspect-image upload."""
        sample_img = PROJECT_ROOT / "test_images" / "construction_site_test.png"
        with open(sample_img, "rb") as f:
            r_up = self.client.post(
                "/compliance/inspect-image",
                files={"file": ("construction_site_test.png", f, "image/png")},
                data={"zone_name": "Zone B - Perimeter Scaffolding", "time_at_risk_minutes": "45"},
            )
        self.assertEqual(r_up.status_code, 200)
        up_data = r_up.json()
        self.assertIn("equipped_items", up_data)
        self.assertIn("total_workers", up_data)
        self.assertGreaterEqual(up_data["total_workers"], 1)

        r_hm = self.client.get("/risk/heatmap")
        self.assertEqual(r_hm.status_code, 200)
        hm_data = r_hm.json()
        self.assertGreaterEqual(len(hm_data["zone_summary"]), 4)
        self.assertIn("risk_indicator", hm_data["zone_summary"][0])
        self.assertIn("color_tier", hm_data["zone_summary"][0])
        self.assertGreaterEqual(len(hm_data["events"]), 1)


if __name__ == "__main__":
    unittest.main()
