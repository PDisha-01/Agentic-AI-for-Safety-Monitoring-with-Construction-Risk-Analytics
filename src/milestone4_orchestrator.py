"""
HazardHawk AI / BuildSure - Milestone 4 End-to-End Orchestrator
=================================================================
Connects every specialist agent cleanly end-to-end per BuildSure Architecture:

  Site Inputs (CCTV • logs • inspections)
          ↓
  [1] Site Risk Agent + Safety Agent (LangGraph)
          ↓
  [2] Compliance Agent (LangGraph + SHA-256 Audit Trail)
          ↓
  [3] Insurance Agent (LangGraph + Actuarial & FNOL Engine)
          ↓
  [4] Risk Aggregation Engine + Reporting Agent (LangGraph)
          ↓
  Dashboards • Escalations • Daily / Executive / Audit Reports • Decision Logs
"""

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
import uuid

from src.compliance_agent import run_compliance_agent
from src.insurance_agent import run_insurance_agent
from src.reporting_agent import run_reporting_agent
from src.safety_agent import run_safety_agent
from src.site_risk_agent import run_site_risk_agent

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def run_milestone4_pipeline(
    scenario: str = "standard_e2e",
    zone_name: str = "Zone B - Perimeter Scaffolding",
    worker_id: str = "Worker #3 (Rajeev Sharma)",
    image_path: Optional[str] = None,
    time_at_risk_minutes: int = 45,
    project_name: str = "Metro Tower Phase III - Site Alpha-4",
) -> Dict[str, Any]:
    """
    Execute the complete Milestone 4 end-to-end multi-agent pipeline:
    - scenario="standard_e2e": Raw site scenario -> Safety alerts -> Compliance -> Insurance -> Executive/Daily/Audit reports
    - scenario="compliant_normal": Compliant shift -> zero alerts -> low enterprise risk -> routine daily brief
    - scenario="error_recovery": Sensor blackout + evidence tamper simulation -> automated recovery paths -> annotated audit report
    """
    run_id = f"RUN-{datetime.now(timezone.utc).strftime('%y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    incident_id = f"INC-{datetime.now(timezone.utc).strftime('%y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    default_img = str(PROJECT_ROOT / "test_images" / "construction_site_test.png")
    active_image = image_path or default_img

    is_normal = scenario in ("compliant_normal", "normal", "safe")
    is_error = scenario in ("error_recovery", "error", "tamper")

    # ---------------------------------------------------------------------
    # STAGE 0: RAW SITE INPUTS
    # ---------------------------------------------------------------------
    input_payload = {
        "run_id": run_id,
        "incident_id": incident_id,
        "project_name": project_name,
        "zone_name": zone_name,
        "worker_id": worker_id,
        "scenario": scenario,
        "time_at_risk_minutes": time_at_risk_minutes,
        "detection_source": f"CCTV AI Feed + RFID Gate Logs ({zone_name})",
        "image_path": active_image,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

    upstream_errors: List[str] = []
    decision_logs: List[Dict[str, Any]] = []

    # ---------------------------------------------------------------------
    # STAGE 1A: SITE RISK AGENT (LangGraph)
    # ---------------------------------------------------------------------
    if is_normal:
        site_risk_out = run_site_risk_agent(1, 1, 2, 5)
    else:
        site_risk_out = run_site_risk_agent(4, 4, 4, 2)

    decision_logs.append({
        "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
        "run_id": run_id,
        "agent_name": "SiteRiskAgent",
        "stage": "1A. Site Risk Assessment",
        "status": site_risk_out.get("status", "completed"),
        "input_summary": f"Zone={zone_name}, Scenario={scenario}",
        "decision_summary": f"SiteRisk={site_risk_out.get('risk_score')}/100 ({site_risk_out.get('risk_level')})",
        "confidence": 0.94,
        "evidence_hash": "",
        "error_recovered": False,
    })

    # ---------------------------------------------------------------------
    # STAGE 1B: SAFETY AGENT (LangGraph + YOLO11n PPE Detection)
    # ---------------------------------------------------------------------
    safety_scenario = "normal_safe" if is_normal else ("error_recovery" if is_error else None)
    safety_out = run_safety_agent(
        image_path=active_image,
        zone_name=zone_name,
        scenario_override=safety_scenario,
    )
    if safety_out.get("error_flag"):
        upstream_errors.append("SAFETY_SENSOR_DEGRADED_RECOVERED")

    decision_logs.append({
        "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
        "run_id": run_id,
        "agent_name": "SafetyAgent",
        "stage": "1B. Safety & PPE Detection",
        "status": safety_out.get("status", "completed"),
        "input_summary": f"Image={Path(active_image).name}, Zone={zone_name}",
        "decision_summary": (
            f"Compliance={safety_out.get('compliance_rate', 0)}% | "
            f"Alerts={len(safety_out.get('generated_alerts', []))} | "
            f"SafetyRisk={safety_out.get('risk_score', 0)}"
        ),
        "confidence": 0.72 if safety_out.get("error_flag") else 0.96,
        "evidence_hash": "",
        "error_recovered": bool(safety_out.get("error_flag", False)),
    })

    # Extract missing PPE from Safety Agent detections (or zone defaults for incident/error flow)
    detected_missing: List[str] = []
    for evt in safety_out.get("ppe_violation_events", []):
        for item in evt.get("missing_ppe", []):
            if item not in detected_missing:
                detected_missing.append(item)

    if is_normal:
        missing_for_compliance: List[str] = []
    elif detected_missing:
        missing_for_compliance = detected_missing
    elif is_error:
        missing_for_compliance = ["helmet", "harness"]
    else:
        missing_for_compliance = ["helmet", "boots"]

    # ---------------------------------------------------------------------
    # STAGE 2: COMPLIANCE AGENT (LangGraph + SHA-256 Audit Trail)
    # ---------------------------------------------------------------------
    compliance_out = run_compliance_agent(
        zone_name=zone_name,
        missing_ppe=missing_for_compliance,
        worker_id=worker_id,
        time_at_risk_minutes=time_at_risk_minutes if not is_normal else 15,
        incident_id=incident_id,
        tamper_simulation=is_error,
    )
    comp_eval = compliance_out["evaluation"]
    if compliance_out.get("error_flag"):
        upstream_errors.append("COMPLIANCE_TAMPER_RECOVERED")

    first_hash = (comp_eval.get("audit_trail") or [{}])[0].get("evidence_hash", "")
    decision_logs.append({
        "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
        "run_id": run_id,
        "agent_name": "ComplianceAgent",
        "stage": "2. Regulatory Compliance & SHA-256 Audit",
        "status": compliance_out.get("status", "completed"),
        "input_summary": f"MissingPPE={missing_for_compliance}, TimeAtRisk={time_at_risk_minutes}m",
        "decision_summary": (
            f"Verdict={comp_eval.get('compliance_result')} | "
            f"Violations={comp_eval.get('violations_count')} | "
            f"Penalty=${comp_eval.get('total_statutory_penalty_estimate', 0):,.0f}"
        ),
        "confidence": 0.95,
        "evidence_hash": first_hash,
        "error_recovered": bool(compliance_out.get("error_flag", False)),
    })

    # ---------------------------------------------------------------------
    # STAGE 3: INSURANCE AGENT (LangGraph + Actuarial & FNOL)
    # ---------------------------------------------------------------------
    insurance_out = run_insurance_agent(
        zone_name=zone_name,
        violations=comp_eval.get("violations", []),
        compliance_eval=comp_eval,
        worker_id=worker_id,
        worker_headcount=max(1, safety_out.get("total_workers", 1)),
        is_fall_hazard="Scaffolding" in zone_name or "harness" in missing_for_compliance,
        is_repeat_violation=is_error,
        exposure_duration_hours=round(time_at_risk_minutes / 60.0, 2),
        incident_id=incident_id,
        simulate_underwriting_error=False,
    )
    exposure = insurance_out["exposure_report"]
    claim = insurance_out["claim_summary"]

    decision_logs.append({
        "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
        "run_id": run_id,
        "agent_name": "InsuranceAgent",
        "stage": "3. Actuarial Exposure & FNOL Claim",
        "status": insurance_out.get("status", "completed"),
        "input_summary": f"Violations={len(comp_eval.get('violations', []))}, Zone={zone_name}",
        "decision_summary": (
            f"LSS={exposure.get('loss_severity_score')}/100 | "
            f"TotalExposure=${exposure.get('financial_breakdown', {}).get('total_estimated_financial_exposure', 0):,.2f} | "
            f"Claim={claim.get('claim_id')}"
        ),
        "confidence": 0.91,
        "evidence_hash": first_hash,
        "error_recovered": bool(insurance_out.get("error_flag", False)),
    })

    # ---------------------------------------------------------------------
    # STAGE 4: RISK AGGREGATION ENGINE + REPORTING AGENT (LangGraph)
    # ---------------------------------------------------------------------
    reporting_out = run_reporting_agent(
        zone_name=zone_name,
        project_name=project_name,
        safety_output=safety_out,
        site_risk_output=site_risk_out,
        compliance_eval=comp_eval,
        exposure_report=exposure,
        claim_summary=claim,
        input_summary=input_payload,
        upstream_errors=upstream_errors,
        run_id=run_id,
        incident_id=incident_id,
        simulate_reporting_error=is_error,
    )

    agg = reporting_out["aggregated_risk"]
    decision_logs.append({
        "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
        "run_id": run_id,
        "agent_name": "ReportingAgent",
        "stage": "4. Risk Aggregation & Executive Reporting",
        "status": reporting_out.get("status", "completed"),
        "input_summary": f"Vectors=3, UpstreamErrors={len(upstream_errors)}",
        "decision_summary": (
            f"CompositeScore={agg.get('composite_risk_score')}/100 ({agg.get('risk_tier')}) | "
            f"Escalation={agg.get('escalation', {}).get('escalation_level')}"
        ),
        "confidence": round(agg.get("confidence_pct", 94.0) / 100.0, 2),
        "evidence_hash": first_hash,
        "error_recovered": bool(reporting_out.get("error_flag", False)),
    })

    return {
        "run_id": run_id,
        "incident_id": incident_id,
        "scenario": scenario,
        "input": input_payload,
        "processing": {
            "site_risk_agent": site_risk_out,
            "safety_agent": safety_out,
            "compliance_agent": compliance_out,
            "insurance_agent": insurance_out,
            "reporting_agent": reporting_out,
        },
        "output": {
            "composite_risk_score": agg.get("composite_risk_score"),
            "risk_tier": agg.get("risk_tier"),
            "escalation": agg.get("escalation"),
            "aggregated_risk": agg,
            "alerts_generated": safety_out.get("generated_alerts", []),
            "violations_logged": comp_eval.get("violations", []),
            "claim_summary": claim,
            "reports": reporting_out.get("reports", {}),
            "lineage": reporting_out.get("lineage", []),
            "decision_logs": decision_logs,
            "error_recovery_summary": {
                "anomalies_detected": upstream_errors,
                "safety_recovery_plan": safety_out.get("recovery_plan", []),
                "compliance_recovery": compliance_out.get("recovery_report"),
                "reporting_recovery_steps": reporting_out.get("recovery_steps", []),
            },
            "guardrails": reporting_out.get("guardrails", {}),
            "known_limitations": reporting_out.get("known_limitations", []),
        },
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
