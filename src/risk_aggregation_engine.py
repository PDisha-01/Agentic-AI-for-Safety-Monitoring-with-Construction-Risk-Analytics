"""
HazardHawk AI / BuildSure - Milestone 4 Risk Aggregation Engine
===============================================================
Aggregates risk signals across all specialist agents:
  1. Site & Safety Agent (CV PPE compliance, zone hazard multiplier, active alerts)
  2. Compliance Agent (OSHA 1926 / ISO 45001 violations, time-at-risk, audit integrity)
  3. Insurance Agent (Loss Severity Score, total financial exposure, EMR delta)

Produces an explained composite Enterprise Risk Score (0-100) with explicit
factor attribution, confidence bounds, escalation directives, and human-oversight
guardrails (treating scores strictly as explained estimates).
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


WEIGHTS = {
    "site_safety": 0.35,
    "compliance": 0.35,
    "insurance": 0.30,
}


def compute_site_safety_vector(
    safety_output: Optional[Dict[str, Any]] = None,
    site_risk_output: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Derive normalized 0-100 Site & Safety risk score with explanation."""
    safety_output = safety_output or {}
    site_risk_output = site_risk_output or {}

    base_risk = safety_output.get("risk_score")
    if base_risk is None:
        base_risk = site_risk_output.get("risk_score", 25)

    compliance_rate = float(safety_output.get("compliance_rate", 100.0))
    alerts = safety_output.get("generated_alerts", [])
    critical_alerts = sum(1 for a in alerts if a.get("severity") == "CRITICAL")
    error_degraded = bool(safety_output.get("error_flag", False))

    # Adjust upward if critical alerts or degraded sensors exist
    score = float(base_risk)
    if critical_alerts > 0:
        score = max(score, 78.0)
    if error_degraded:
        score = max(score, 65.0)

    score = round(min(100.0, max(0.0, score)), 1)

    return {
        "vector": "site_safety",
        "label": "Site & Safety Agent Vector",
        "score": score,
        "weight": WEIGHTS["site_safety"],
        "weighted_contribution": round(score * WEIGHTS["site_safety"], 2),
        "drivers": [
            f"PPE compliance rate: {compliance_rate:.1f}%",
            f"Active generated alerts: {len(alerts)} ({critical_alerts} critical)",
            f"Sensor status: {'DEGRADED / RECOVERED' if error_degraded else 'NOMINAL'}",
        ],
    }


def compute_compliance_vector(compliance_eval: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Derive normalized 0-100 Compliance risk score with explanation."""
    compliance_eval = compliance_eval or {}
    violations = compliance_eval.get("violations", [])
    comp_rate = float(compliance_eval.get("compliance_rate", 100.0))
    escalation_factor = float(compliance_eval.get("risk_escalation_factor", 1.0))
    overall_status = compliance_eval.get("overall_status", "FULLY_COMPLIANT")

    critical_vios = sum(1 for v in violations if v.get("severity") == "CRITICAL")
    high_vios = sum(1 for v in violations if v.get("severity") == "HIGH")

    if not violations and overall_status == "FULLY_COMPLIANT":
        score = 12.0
    else:
        raw = ((100.0 - comp_rate) * 0.55) + (critical_vios * 18.0) + (high_vios * 10.0)
        raw *= min(1.5, escalation_factor)
        if "RECOVERY" in overall_status:
            raw = max(raw, 62.0)
        score = round(min(100.0, max(15.0, raw)), 1)

    return {
        "vector": "compliance",
        "label": "Compliance Agent Vector",
        "score": score,
        "weight": WEIGHTS["compliance"],
        "weighted_contribution": round(score * WEIGHTS["compliance"], 2),
        "drivers": [
            f"Checklist compliance rate: {comp_rate:.1f}%",
            f"Statutory violations: {len(violations)} ({critical_vios} critical, {high_vios} high)",
            f"Time-at-risk multiplier: {escalation_factor}x | Status: {overall_status}",
        ],
    }


def compute_insurance_vector(exposure_report: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Derive normalized 0-100 Insurance & Financial Exposure risk score with explanation."""
    exposure_report = exposure_report or {}
    lss = float(exposure_report.get("loss_severity_score", 15.0))
    total_exp = float(
        exposure_report.get("financial_breakdown", {}).get(
            "total_estimated_financial_exposure", 0.0
        )
    )
    projected_emr = float(
        exposure_report.get("emr_impact_projection", {}).get("projected_emr", 1.0)
    )
    score = round(min(100.0, max(0.0, lss)), 1)

    return {
        "vector": "insurance",
        "label": "Insurance Agent Vector",
        "score": score,
        "weight": WEIGHTS["insurance"],
        "weighted_contribution": round(score * WEIGHTS["insurance"], 2),
        "drivers": [
            f"Actuarial Loss Severity Score (LSS): {lss:.1f}/100",
            f"Total estimated financial exposure: ${total_exp:,.2f}",
            f"Projected EMR rating: {projected_emr:.2f}",
        ],
    }


def aggregate_enterprise_risk(
    zone_name: str,
    safety_output: Optional[Dict[str, Any]] = None,
    site_risk_output: Optional[Dict[str, Any]] = None,
    compliance_eval: Optional[Dict[str, Any]] = None,
    exposure_report: Optional[Dict[str, Any]] = None,
    upstream_errors: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    Combine specialist agent outputs into an explained Enterprise Risk Estimate
    with escalation directives and confidence disclosure.
    """
    upstream_errors = upstream_errors or []

    v_safety = compute_site_safety_vector(safety_output, site_risk_output)
    v_comp = compute_compliance_vector(compliance_eval)
    v_ins = compute_insurance_vector(exposure_report)

    composite = round(
        v_safety["weighted_contribution"]
        + v_comp["weighted_contribution"]
        + v_ins["weighted_contribution"],
        1,
    )

    if composite >= 75.0:
        risk_tier = "CRITICAL"
        escalation_level = "EXECUTIVE_STOP_WORK"
        escalation_targets = [
            "Site Safety Director",
            "Project Executive / VP Operations",
            "Commercial Insurance Broker & Carrier Claims Desk",
        ]
        sla_minutes = 15
    elif composite >= 55.0:
        risk_tier = "HIGH"
        escalation_level = "SUPERVISOR_INTERVENTION"
        escalation_targets = [
            "Zone Safety Officer",
            "Construction Project Manager",
        ]
        sla_minutes = 60
    elif composite >= 35.0:
        risk_tier = "MODERATE"
        escalation_level = "PREVENTIVE_REVIEW"
        escalation_targets = ["Shift Supervisor"]
        sla_minutes = 240
    else:
        risk_tier = "LOW"
        escalation_level = "ROUTINE_MONITORING"
        escalation_targets = ["Automated Shift Ledger"]
        sla_minutes = 1440

    # Confidence drops slightly if upstream sensors or audit records needed fallback recovery
    confidence_pct = 94.0 if not upstream_errors else max(68.0, 90.0 - len(upstream_errors) * 10.0)
    margin = 4.5 if not upstream_errors else 11.0

    explanation = (
        f"Composite Risk Estimate = {composite}/100 ({risk_tier}) computed as "
        f"0.35×SiteSafety({v_safety['score']}) + 0.35×Compliance({v_comp['score']}) + "
        f"0.30×Insurance({v_ins['score']}). Confidence: {confidence_pct:.0f}% (±{margin:.1f} pts)."
    )

    return {
        "zone_name": zone_name,
        "composite_risk_score": composite,
        "risk_tier": risk_tier,
        "confidence_pct": confidence_pct,
        "uncertainty_margin": margin,
        "estimation_disclaimer": (
            "Explained Estimate Only: Risk scores synthesize automated CV detections, "
            "statutory rule checks, and actuarial models. They support—and never replace—"
            "qualified human safety inspections."
        ),
        "formula": "0.35 * SiteSafety + 0.35 * Compliance + 0.30 * Insurance",
        "explanation": explanation,
        "vectors": [v_safety, v_comp, v_ins],
        "escalation": {
            "escalation_level": escalation_level,
            "requires_human_signoff": composite >= 55.0 or bool(upstream_errors),
            "targets": escalation_targets,
            "response_sla_minutes": sla_minutes,
            "upstream_anomalies_detected": upstream_errors,
        },
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
    }
