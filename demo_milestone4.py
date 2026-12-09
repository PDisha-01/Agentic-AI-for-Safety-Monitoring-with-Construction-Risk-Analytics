"""
HazardHawk AI / BuildSure - Milestone 4 Official Mentor Demo Runner
=================================================================
Demonstrates the complete end-to-end Milestone 4 platform:
1. Standard End-to-End Scenario:
   Raw Site Input -> Site+Safety Agent -> Compliance Agent -> Insurance Agent
   -> Risk Aggregation Engine -> Reporting Agent (Daily / Executive / Audit)
2. Error Case & Recovery Path:
   Sensor Blackout + SHA-256 Evidence Tamper + Reporting Fault -> Automated Recovery
3. Exports & Decision Lineage Summary
"""

from datetime import datetime, timezone
from pathlib import Path
import sys

PROJECT_ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(PROJECT_ROOT))

from backend.risk_service import (
    initialize_database,
    save_agent_decision_logs,
    save_generated_reports,
)
from src.milestone4_orchestrator import run_milestone4_pipeline


def print_banner(title: str):
    print("\n" + "=" * 78)
    print(f"  {title}")
    print("=" * 78)


def main():
    initialize_database()

    print_banner("HAZARDHAWK AI / BUILDSURE — MILESTONE 4 END-TO-END DEMO")
    print(f"Execution Timestamp : {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}")
    print("Pipeline            : Site Inputs -> Site+Safety -> Compliance -> Insurance -> Reporting")

    # -------------------------------------------------------------------------
    # DEMO 1: END-TO-END INCIDENT FLOW (INPUT -> PROCESSING -> OUTPUT)
    # -------------------------------------------------------------------------
    print_banner("SCENARIO 1: END-TO-END SITE SCENARIO (INPUT -> PROCESSING -> OUTPUT)")
    res1 = run_milestone4_pipeline(scenario="standard_e2e")
    inp = res1["input"]
    proc = res1["processing"]
    out = res1["output"]
    agg = out["aggregated_risk"]

    print("[INPUT]")
    print(f"  Run ID        : {inp['run_id']}")
    print(f"  Incident ID   : {inp['incident_id']}")
    print(f"  Zone          : {inp['zone_name']}")
    print(f"  Worker        : {inp['worker_id']}")
    print(f"  Source        : {inp['detection_source']}")

    print("\n[PROCESSING — SPECIALIST AGENTS]")
    print(f"  1A. Site Risk Agent  : Score {proc['site_risk_agent']['risk_score']}/100 ({proc['site_risk_agent']['risk_level']})")
    print(f"  1B. Safety Agent     : Compliance {proc['safety_agent']['compliance_rate']}% | Alerts={len(proc['safety_agent']['generated_alerts'])}")
    print(f"  2.  Compliance Agent : Verdict={proc['compliance_agent']['evaluation']['compliance_result']} | Violations={proc['compliance_agent']['evaluation']['violations_count']}")
    print(f"  3.  Insurance Agent  : LSS={proc['insurance_agent']['exposure_report']['loss_severity_score']}/100 | Exposure=${proc['insurance_agent']['exposure_report']['financial_breakdown']['total_estimated_financial_exposure']:,.2f}")
    print(f"  4.  Reporting Agent  : {proc['reporting_agent']['status']} | Reports={list(out['reports'].keys())}")

    print("\n[OUTPUT]")
    print(f"  Composite Risk Score : {agg['composite_risk_score']}/100 ({agg['risk_tier']})")
    print(f"  Explanation          : {agg['explanation']}")
    print(f"  Escalation Directive : {agg['escalation']['escalation_level']} (SLA {agg['escalation']['response_sla_minutes']} mins)")
    print(f"  Claim ID             : {out['claim_summary']['claim_id']}")
    print(f"  Decision Logs Count  : {len(out['decision_logs'])}")

    save_generated_reports(proc["reporting_agent"])
    save_agent_decision_logs(out["decision_logs"])

    # -------------------------------------------------------------------------
    # DEMO 2: ERROR CASE & AUTOMATED RECOVERY PATH
    # -------------------------------------------------------------------------
    print_banner("SCENARIO 2: ERROR CASE & AUTOMATED FAIL-SAFE RECOVERY PATH")
    res2 = run_milestone4_pipeline(scenario="error_recovery")
    err_sum = res2["output"]["error_recovery_summary"]
    agg2 = res2["output"]["aggregated_risk"]

    print(f"  Anomalies Detected   : {', '.join(err_sum['anomalies_detected'])}")
    print(f"  Safety Recovery Plan : {len(err_sum['safety_recovery_plan'])} steps executed")
    print(f"  Compliance Recovery  : {err_sum['compliance_recovery']['status']}")
    print(f"  Reporting Recovery   : {len(err_sum['reporting_recovery_steps'])} steps executed")
    print(f"  Degraded Confidence  : {agg2['confidence_pct']}% (±{agg2['uncertainty_margin']} pts)")
    print(f"  Human Signoff Req?   : {agg2['escalation']['requires_human_signoff']}")

    save_generated_reports(res2["processing"]["reporting_agent"])
    save_agent_decision_logs(res2["output"]["decision_logs"])

    print_banner("MILESTONE 4 DEMO COMPLETED SUCCESSFULLY")


if __name__ == "__main__":
    main()
