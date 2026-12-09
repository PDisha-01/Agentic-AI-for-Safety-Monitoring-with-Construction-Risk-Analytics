# Milestone 4 Report — Reporting Intelligence, Multi-Agent Orchestration & Deployment
**BuildSure AI / HazardHawk Platform — Final Submission Dossier**

---

## 1. Executive Summary
Milestone 4 completes the end-to-end construction risk intelligence platform by connecting all specialist AI agents cleanly—both independently and through a unified orchestration pipeline—culminating in the **Risk Aggregation Engine**, the **Reporting Agent**, automated **Daily / Executive / Audit** deliverables, escalation workflows, decision lineage logging, and responsible-use governance.

---

## 2. System Architecture & Data-Contract Flow

```mermaid
flowchart LR
    IN["Site Inputs\n(CCTV, Site Photos, Logs, Inspections)"] --> SA["Site Risk + Safety Agent\n(LangGraph + YOLO11n PPE)"]
    SA -->|PPEViolationEvent & SafetyAlert| CA["Compliance Agent\n(LangGraph + OSHA 1926 + SHA-256)"]
    CA -->|Violations & Audit Trail| IA["Insurance Agent\n(LangGraph + Actuarial + FNOL)"]
    SA -->|Safety Risk Vector| RAE["Risk Aggregation Engine\n(0.35 Safety + 0.35 Comp + 0.30 Ins)"]
    CA -->|Compliance Risk Vector| RAE
    IA -->|Exposure Risk Vector| RAE
    RAE --> RA["Reporting Agent\n(LangGraph)"]
    RA --> OUT["Daily / Executive / Audit Reports\nExports (.md/.json/.csv/PDF) & Escalations"]
```

### Clean Agent Separation
Every specialist agent is implemented as a standalone LangGraph `StateGraph` module with its own input/output contract, error-recovery branch, API endpoint, and dedicated UI workspace:

| Agent | Module | Standalone API | UI Workspace | Core Responsibility |
| :--- | :--- | :--- | :--- | :--- |
| **Site Risk & Safety Agent** | `src/site_risk_agent.py`, `src/safety_agent.py` | `POST /agents/safety/run`, `POST /agents/run`, `POST /safety/inspect` | **Safety Agent** | YOLO11n PPE checks (helmet, vest, boots, gloves, harness), zone multipliers, `PPEViolationEvent`, `SafetyAlert` lifecycle, sensor recovery |
| **Compliance Agent** | `src/compliance_agent.py` | `POST /agents/compliance/run`, `POST /compliance/inspect-image`, `GET /compliance/violations/{id}` | **Compliance Agent** | OSHA 1926 & ISO 45001 checklist, photo PPE audit, unique `VIO-...` IDs, time-at-risk compounding, SHA-256 tamper detection & 5-step recovery |
| **Insurance Agent** | `src/insurance_agent.py` | `POST /agents/insurance/run`, `GET /insurance/exposure`, `GET /claims` | **Insurance Agent** | Loss Severity Score (LSS), Workers' Comp / CGL / OSHA / Legal / Stoppage reserves, $50k SIR policy layering, EMR projection, FNOL dossier |
| **Reporting Agent & Risk Aggregation** | `src/reporting_agent.py`, `src/risk_aggregation_engine.py`, `src/milestone4_orchestrator.py` | `POST /agents/reporting/run`, `POST /orchestrate/milestone4`, `GET /reports/{id}/export`, `POST /reports/{id}/escalate` | **Reporting & Risk Command** | Explained composite risk score, Daily / Executive / Audit reports, `.md/.json/.csv`/Print export, escalation SLAs, decision lineage logs |

---

## 3. Explained Risk Aggregation Model
Risk scores are treated strictly as **explained estimates** with explicit attribution and uncertainty bounds:

$$\text{CompositeRisk} = 0.35 \times \text{SiteSafety} + 0.35 \times \text{Compliance} + 0.30 \times \text{Insurance}$$

- **Nominal Confidence:** `94% (±4.5 pts)`
- **Degraded / Recovered Upstream Confidence:** `68–80% (±11.0 pts)` with mandatory human sign-off flag (`requires_human_signoff = True`)
- **Escalation Tiers:**
  - `CRITICAL (>= 75)`: `EXECUTIVE_STOP_WORK` (15-min SLA — Safety Director, VP Operations, Insurance Desk)
  - `HIGH (55–74.9)`: `SUPERVISOR_INTERVENTION` (60-min SLA — Zone Safety Officer, Project Manager)
  - `MODERATE (35–54.9)`: `PREVENTIVE_REVIEW` (240-min SLA — Shift Supervisor)
  - `LOW (< 35)`: `ROUTINE_MONITORING` (1440-min SLA — Automated Shift Ledger)

---

## 4. Error Cases & Recovery Paths
1. **Safety Sensor Blackout / Occlusion (`SENSOR_ANOMALY`)**: `SafetyAgent` routes to `handle_sensor_error`, issues a degraded manual-patrol alert, sets `safety_index = 45`, and returns a 4-step recovery plan.
2. **Evidence Hash Tamper (`TAMPER_DETECTED`)**: `ComplianceAgent` detects SHA-256 mismatch and routes to `recover_corrupted_audit`, quarantining suspect logs, replaying secondary stream, authenticating via RFID gate logs, and issuing `AUDIT_RECOVERY_COMPLETE`.
3. **Underwriting Feed Timeout**: `InsuranceAgent` routes to `recover_underwriting_fallback`, applying cached policy assumptions and issuing a `FALLBACK_UNDERWRITING_DRAFT`.
4. **Reporting Telemetry Fault**: `ReportingAgent` routes to `recover_reporting_pipeline`, widening uncertainty margins and appending a mandatory human-verification notice to all exported reports.

---

## 5. Engineering & Responsible-Use Guardrails
### Technical Quality
- End-to-end data lineage persisted in `agent_decision_logs` and `audit_evidence_records`.
- Every risk score exposes its mathematical formula, vector weights, and confidence margin.
- Error cases and degraded states are explicitly surfaced rather than silently hidden.

### Human Oversight
- Never replace qualified human safety inspections with automated alarms.
- Never equate prototype alerts or scores with guaranteed accident prevention.
- Always verify automated OSHA/ISO flags against applicable local building regulations.
- Protect worker imagery and personal profile data via JWT authentication (`backend/auth.py`).

---

## 6. Known-Limitations Register
| ID | Area | Limitation | Mitigation |
| :--- | :--- | :--- | :--- |
| `LIM-01` | Computer Vision Occlusion & Lighting | YOLO11n PPE accuracy degrades under severe backlighting, rain, fog, or scaffolding occlusion. | Detections `< 0.60` confidence route to `NEEDS_REVIEW` and human steward inspection. |
| `LIM-02` | Lanyard Anchor Verification | 2D frames cannot verify whether a fall-arrest snap-hook is anchored to a certified load-bearing point. | Physical pre-shift harness & anchor inspection by a competent person remains mandatory. |
| `LIM-03` | Actuarial Reserve Estimation | Loss Severity Score and EMR projections are parameterized planning estimates, not binding carrier quotes. | FNOL dossiers require licensed risk manager and underwriter review. |
| `LIM-04` | Jurisdictional Code Variance | Built-in rules cover OSHA 29 CFR 1926 & ISO 45001:2018 baselines; municipal codes vary. | Safety officers cross-check flags against local municipal codes. |

---

## 7. How to Run Milestone 4 Demo
```powershell
.\.venv\Scripts\python.exe demo_milestone4.py
```
And full automated test suite:
```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```
