from datetime import datetime, timezone
import json
from pathlib import Path
import tempfile
from typing import Optional
import uuid

from fastapi import Depends, FastAPI, File, Form, HTTPException, Response, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field

from backend.auth import (
    create_access_token,
    get_current_user,
    require_admin_user,
    require_current_user,
)
from backend.risk_service import (
    admin_delete_user,
    admin_update_user,
    admin_update_worker_report_status,
    assess_and_save,
    authenticate_user,
    compute_zone_risk_heatmap,
    create_worker_report,
    get_admin_project_overview,
    get_agent_decision_logs,
    get_all_users,
    get_assessments,
    get_audit_evidence_trail,
    get_compliance_records,
    get_compliance_violation_by_id,
    get_compliance_violations,
    get_generated_report_by_id,
    get_generated_reports,
    get_incident_violations,
    get_insurance_claim_by_id,
    get_insurance_claims,
    get_safety_alerts,
    get_worker_reports,
    get_zone_safety_analytics,
    initialize_database,
    register_user,
    save_agent_decision_logs,
    save_audit_evidence_trail,
    save_compliance_record,
    save_compliance_violations,
    save_cv_assessment,
    save_generated_reports,
    save_insurance_claim,
    save_safety_alert,
    update_alert_status,
    update_report_escalation_status,
    update_user_profile,
)
from detection.cv_visualizer import process_video
from detection.risk_assessment import analyze_site_image
from src.compliance_agent import REGULATORY_CHECKLIST, ComplianceAgent, run_compliance_agent
from src.insurance_agent import DEFAULT_POLICY_ASSUMPTIONS, InsuranceAgent, run_insurance_agent
from src.milestone3_orchestrator import run_milestone3_pipeline
from src.milestone4_orchestrator import run_milestone4_pipeline
from src.reporting_agent import (
    KNOWN_LIMITATIONS_REGISTER,
    RESPONSIBLE_USE_GUARDRAILS,
    export_report_content,
    run_reporting_agent,
)
from src.safety_agent import ZONE_PROFILES, run_safety_agent
from src.site_risk_agent import site_risk_agent

app = FastAPI(
    title="Construction Safety Risk Analytics API",
    description="Agentic AI, Computer Vision, Compliance, Insurance & Reporting Intelligence (HazardHawk AI / BuildSure)",
    version="4.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def setup_risk_database():
    initialize_database()


@app.get("/health")
def liveness_health_check():
    return {"status": "ok", "service": "hazardhawk-api"}


@app.get("/")
def health_check():
    return {
        "status": "online",
        "service": "Construction Safety Risk Analytics API",
        "milestone": "Milestone 2 -> Milestone 4 - End-to-End Agentic Risk Intelligence & Reporting",
        "auth": "JWT Authentication Enabled",
        "yolo_model": "YOLO11n-Construction-PPE (boots, gloves, helmet, human, vest)",
        "agents": [
            "SiteRiskAgent (LangGraph)",
            "SafetyAgent (LangGraph + YOLO11n)",
            "ComplianceAgent (LangGraph + OSHA/ISO + SHA-256)",
            "InsuranceAgent (LangGraph + Actuarial + FNOL)",
            "ReportingAgent (LangGraph + Risk Aggregation)",
        ],
        "features": [
            "jwt_authentication",
            "automated_ppe_compliance",
            "opencv_bounding_box_and_hud_rendering",
            "video_stream_safety_analytics",
            "langgraph_risk_agent_integration",
            "compliance_and_insurance_agents",
            "reporting_and_risk_aggregation_engine",
            "sqlite_persistence",
        ],
    }


# ==========================================
# Authentication Models & Endpoints (JWT)
# ==========================================

class RegisterRequest(BaseModel):
    email: str = Field(..., example="safety@hazardhawk.ai")
    password: str = Field(..., min_length=6, example="Admin@123")
    full_name: str = Field(..., min_length=2, example="Disha Mallick")
    role: str = Field(default="Worker", example="Worker")
    dob: Optional[str] = Field(default="1994-08-15", example="1994-08-15")
    age: Optional[int] = Field(default=30, example=30)
    blood_group: Optional[str] = Field(default="O+", example="O+")
    mobile_no: Optional[str] = Field(default="+91 98765 43210", example="+91 98765 43210")
    designation: Optional[str] = Field(default="Steel Rigger & Scaffolder", example="Steel Rigger & Scaffolder")
    shift: Optional[str] = Field(default="Morning Shift (07:00 AM - 03:30 PM)", example="Morning Shift (07:00 AM - 03:30 PM)")
    timetable: Optional[str] = Field(default="07:00 AM Toolbox briefing | 07:30 AM Scaffolding check | 12:30 PM Lunch | 15:00 PM Shift report", example="07:00 AM Toolbox briefing")
    assigned_sector: Optional[str] = Field(default="Zone B — Perimeter Scaffolding (Level 7)", example="Zone B — Perimeter Scaffolding (Level 7)")


class LoginRequest(BaseModel):
    email: str = Field(..., example="admin@hazardhawk.ai")
    password: str = Field(..., example="Admin@123")


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    dob: Optional[str] = None
    age: Optional[int] = None
    blood_group: Optional[str] = None
    mobile_no: Optional[str] = None
    designation: Optional[str] = None
    shift: Optional[str] = None
    timetable: Optional[str] = None
    assigned_sector: Optional[str] = None


class WorkerReportRequest(BaseModel):
    worker_name: str
    worker_email: str
    sector: str
    report_type: str = "Daily Safety Status"
    notes: str
    designation: Optional[str] = "Field Worker"
    shift: Optional[str] = "Morning Shift"
    severity: Optional[str] = "LOW"


@app.post("/auth/register", status_code=status.HTTP_201_CREATED)
def register(request: RegisterRequest):
    try:
        # Public self-registration always creates a standard Worker account (never Admin)
        user = register_user(
            email=request.email,
            password=request.password,
            full_name=request.full_name,
            role="Worker",
            dob=request.dob or "1994-08-15",
            age=request.age or 30,
            blood_group=request.blood_group or "O+",
            mobile_no=request.mobile_no or "+91 98765 43210",
            designation=request.designation or "Field Worker",
            shift=request.shift or "Morning Shift (07:00 AM - 03:30 PM)",
            timetable=request.timetable or "07:00 AM Toolbox briefing | 07:30 AM Scaffolding check | 12:30 PM Lunch | 15:00 PM Shift report",
            assigned_sector=request.assigned_sector or "Zone B — Perimeter Scaffolding (Level 7)",
        )
        token = create_access_token(data={"sub": user["email"], "role": user["role"], "is_admin": False})
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": user,
            "message": "Account created successfully.",
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/auth/login")
def login(request: LoginRequest):
    try:
        user = authenticate_user(
            email=request.email,
            password=request.password,
        )
        token = create_access_token(
            data={"sub": user["email"], "role": user["role"], "is_admin": user["is_admin"]}
        )
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": user,
            "message": "Login successful.",
        }
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


@app.get("/auth/me")
def get_profile(current_user: dict = Depends(require_current_user)):
    return {"user": current_user}


@app.put("/users/profile")
def update_profile(request: ProfileUpdateRequest, current_user: dict = Depends(require_current_user)):
    try:
        updated = update_user_profile(
            email=current_user["email"],
            profile_data=request.model_dump(exclude_unset=True),
        )
        return {"user": updated, "message": "Profile updated successfully."}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/worker-reports", status_code=status.HTTP_201_CREATED)
def submit_worker_report(request: WorkerReportRequest, current_user: dict = Depends(require_current_user)):
    try:
        # Workers always submit under their own authenticated identity
        report = create_worker_report(
            worker_name=current_user["full_name"],
            worker_email=current_user["email"],
            sector=request.sector,
            report_type=request.report_type,
            notes=request.notes,
            designation=current_user.get("designation") or request.designation or "Field Worker",
            shift=current_user.get("shift") or request.shift or "Morning Shift",
            severity=request.severity or "LOW",
        )
        return {"report": report, "message": "Safety report submitted successfully to supervisor."}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/worker-reports")
def list_worker_reports(
    limit: int = 50,
    worker_email: Optional[str] = None,
    current_user: dict = Depends(require_current_user),
):
    # Workers can only view their own reports; Admin can view all or filter
    scoped_email = worker_email if current_user.get("is_admin") else current_user["email"]
    reports = get_worker_reports(limit=limit, worker_email=scoped_email)
    return {"reports": reports, "count": len(reports)}


# ==========================================
# Admin-Only Whole-Project Endpoints (JWT + Admin Role Required)
# ==========================================

class AdminCreateUserRequest(BaseModel):
    email: str
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2)
    role: str = Field(default="Worker")
    designation: Optional[str] = "Field Worker"
    shift: Optional[str] = "Morning Shift (07:00 AM - 03:30 PM)"
    assigned_sector: Optional[str] = "Zone B — Perimeter Scaffolding"
    mobile_no: Optional[str] = "+91 98765 43210"


class AdminUpdateUserRequest(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = None
    designation: Optional[str] = None
    shift: Optional[str] = None
    assigned_sector: Optional[str] = None
    timetable: Optional[str] = None
    mobile_no: Optional[str] = None


class AdminWorkerReportStatusRequest(BaseModel):
    status: str = Field(..., description="SUBMITTED, REVIEWED, ACTION_REQUIRED, APPROVED, or CLOSED")


@app.get("/admin/overview")
def admin_project_overview(admin_user: dict = Depends(require_admin_user)):
    """Whole-project command overview accessible exclusively to Admin JWT accounts."""
    return get_admin_project_overview()


@app.get("/admin/users")
def admin_list_users(admin_user: dict = Depends(require_admin_user)):
    """List all project workers and administrators (Admin-only)."""
    users = get_all_users()
    return {"users": users, "count": len(users)}


@app.post("/admin/users", status_code=status.HTTP_201_CREATED)
def admin_create_user(request: AdminCreateUserRequest, admin_user: dict = Depends(require_admin_user)):
    """Create a new Worker or Admin account (Admin-only)."""
    try:
        created = register_user(
            email=request.email,
            password=request.password,
            full_name=request.full_name,
            role=request.role,
            designation=request.designation or request.role,
            shift=request.shift or "Morning Shift (07:00 AM - 03:30 PM)",
            assigned_sector=request.assigned_sector or "Zone B — Perimeter Scaffolding",
            mobile_no=request.mobile_no or "+91 98765 43210",
        )
        return {"user": created, "message": f"Created {created['role']} account for {created['email']}."}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.patch("/admin/users/{user_id}")
def admin_patch_user(
    user_id: int,
    request: AdminUpdateUserRequest,
    admin_user: dict = Depends(require_admin_user),
):
    """Update a worker's role, sector, shift, or designation (Admin-only)."""
    try:
        updated = admin_update_user(user_id=user_id, updates=request.model_dump(exclude_unset=True))
        return {"user": updated, "message": "User updated successfully."}
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.delete("/admin/users/{user_id}")
def admin_remove_user(user_id: int, admin_user: dict = Depends(require_admin_user)):
    """Delete a user account (Admin-only)."""
    try:
        return admin_delete_user(user_id=user_id, acting_user_id=admin_user["id"])
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/admin/worker-reports")
def admin_list_all_worker_reports(limit: int = 100, admin_user: dict = Depends(require_admin_user)):
    """Retrieve all field worker safety reports across the whole site (Admin-only)."""
    reports = get_worker_reports(limit=limit)
    return {"reports": reports, "count": len(reports)}


@app.patch("/admin/worker-reports/{report_id}")
def admin_review_worker_report(
    report_id: int,
    request: AdminWorkerReportStatusRequest,
    admin_user: dict = Depends(require_admin_user),
):
    """Approve, flag, or close a worker-submitted safety report (Admin-only)."""
    try:
        updated = admin_update_worker_report_status(report_id=report_id, new_status=request.status)
        return {"report": updated, "message": f"Report #{report_id} marked as {updated['status']}."}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


# ==========================================
# Computer Vision & Hazard Detection API
# ==========================================

@app.post("/analyze")
async def analyze_image(
    file: UploadFile = File(...),
    hazard_severity: Optional[int] = Form(None),
    likelihood: Optional[int] = Form(None),
    worker_exposure: Optional[int] = Form(None),
    safety_compliance: Optional[int] = Form(None),
    save_to_database: bool = Form(True),
):
    """
    Automated Computer Vision & Hazard Detection Endpoint:
    Upload a site image to automatically detect PPE compliance, worker violations,
    draw OpenCV visual annotations, and compute risk score.
    """
    suffix = Path(file.filename or "").suffix.lower()
    allowed_mimes = {"image/jpeg", "image/png", "image/webp", "image/jpg", "image/bmp"}
    allowed_exts = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}

    if (file.content_type not in allowed_mimes) and (suffix not in allowed_exts):
        raise HTTPException(
            status_code=400,
            detail="Upload a JPEG, PNG, WebP, or BMP image."
        )

    if suffix not in allowed_exts:
        suffix = {
            "image/jpeg": ".jpg",
            "image/jpg": ".jpg",
            "image/png": ".png",
            "image/webp": ".webp",
            "image/bmp": ".bmp",
        }.get(file.content_type, ".jpg")

    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            suffix=suffix, delete=False
        ) as temp_file:
            temp_path = Path(temp_file.name)
            contents = await file.read()
            temp_file.write(contents)

        result = analyze_site_image(
            image_path=str(temp_path),
            hazard_severity=hazard_severity,
            likelihood=likelihood,
            worker_exposure=worker_exposure,
            safety_compliance=safety_compliance,
        )

        if save_to_database:
            saved_record = save_cv_assessment(result)
            result["saved_assessment_id"] = saved_record["id"]

        return result

    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Image analysis error: {exc}") from exc

    finally:
        await file.close()
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)


@app.post("/analyze-video")
async def analyze_video(
    file: UploadFile = File(...),
    frame_stride: int = Form(2),
    max_frames: int = Form(100),
):
    """
    OpenCV Video Stream Processing Endpoint:
    Processes video frames, detects temporal hazards, and returns site safety statistics.
    """
    allowed_types = {"video/mp4", "video/avi", "video/quicktime", "video/x-msvideo"}
    suffix = Path(file.filename or "").suffix.lower()

    if file.content_type not in allowed_types and suffix not in {".mp4", ".avi", ".mov"}:
        raise HTTPException(
            status_code=400,
            detail="Upload an MP4, AVI, or MOV video file."
        )

    if suffix not in {".mp4", ".avi", ".mov"}:
        suffix = ".mp4"

    temp_path = None
    output_video_path = None

    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temp_file:
            temp_path = Path(temp_file.name)
            contents = await file.read()
            temp_file.write(contents)

        output_video_path = temp_path.parent / f"processed_{temp_path.name}"

        video_stats = process_video(
            video_path=str(temp_path),
            output_path=str(output_video_path),
            frame_stride=frame_stride,
            max_frames=max_frames,
        )

        return {
            "status": "success",
            "filename": file.filename,
            "video_analytics": video_stats,
        }

    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Video analysis error: {exc}") from exc

    finally:
        await file.close()
        if temp_path and temp_path.is_file():
            temp_path.unlink(missing_ok=True)
        if output_video_path and output_video_path.is_file():
            output_video_path.unlink(missing_ok=True)


@app.get("/model-metrics")
def get_model_evaluation_metrics():
    """Return validated computer vision performance benchmarks for the construction PPE model."""
    metrics_path = Path(__file__).resolve().parent.parent / "reports" / "model_evaluation_metrics.json"
    if metrics_path.is_file():
        with open(metrics_path, "r", encoding="utf-8") as f:
            return json.load(f)

    return {
        "model_name": "YOLO11n-Construction-PPE",
        "dataset_split": "test",
        "overall_metrics": {
            "precision": 0.963,
            "recall": 0.963,
            "mAP50": 0.9751,
            "mAP50_95": 0.8161,
        },
    }


# ==========================================
# Dedicated Site Risk Agent & LangGraph API
# ==========================================

class AgentRunRequest(BaseModel):
    zone_name: str = Field(default="Zone A - Tower Crane Sector")
    hazard_severity: int = Field(ge=1, le=5, default=4)
    likelihood: int = Field(ge=1, le=5, default=3)
    worker_exposure: int = Field(ge=1, le=5, default=4)
    safety_compliance: int = Field(ge=1, le=5, default=2)


@app.post("/agents/run")
def dispatch_site_risk_agent(request: AgentRunRequest):
    """
    Executes the LangGraph StateGraph Site Risk Agent workflow for a designated zone.
    Returns the step-by-step node execution traces and generated report.
    """
    try:
        # Step 1: LangGraph Execution
        workflow_state = {
            "hazard_severity": request.hazard_severity,
            "likelihood": request.likelihood,
            "worker_exposure": request.worker_exposure,
            "safety_compliance": request.safety_compliance,
        }

        # Run compiled LangGraph graph
        result = site_risk_agent.invoke(workflow_state)
        report = result["agent_report"]

        # Step 2: Persist to database
        saved = assess_and_save(
            hazard_severity=request.hazard_severity,
            likelihood=request.likelihood,
            worker_exposure=request.worker_exposure,
            safety_compliance=request.safety_compliance,
            mode="langgraph_agent",
        )

        trace = [
            {
                "step": 1,
                "node": "assess_risk",
                "status": "completed",
                "details": f"Evaluated 4 risk vectors for {request.zone_name}. Derived score {report['risk_score']}.",
            },
            {
                "step": 2,
                "node": "prepare_report",
                "status": "completed",
                "details": f"Synthesized safety recommendation for {report['risk_level']} risk level.",
            },
            {
                "step": 3,
                "node": "persist_database",
                "status": "completed",
                "details": f"Saved assessment record #{saved['id']} into SQLite.",
            },
        ]

        return {
            "zone": request.zone_name,
            "dispatched_agent": "Site Risk Agent (LangGraph)",
            "execution_trace": trace,
            "report": report,
            "database_id": saved["id"],
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Agent dispatch failed: {exc}") from exc


class RiskAssessmentRequest(BaseModel):
    hazard_severity: int = Field(ge=1, le=5)
    likelihood: int = Field(ge=1, le=5)
    worker_exposure: int = Field(ge=1, le=5)
    safety_compliance: int = Field(ge=1, le=5)


@app.post("/assess")
def assess_site(request: RiskAssessmentRequest):
    try:
        return assess_and_save(
            hazard_severity=request.hazard_severity,
            likelihood=request.likelihood,
            worker_exposure=request.worker_exposure,
            safety_compliance=request.safety_compliance,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/assessments")
def list_assessments(limit: int = 20):
    if not 1 <= limit <= 100:
        raise HTTPException(
            status_code=422,
            detail="limit must be between 1 and 100.",
        )
    return {"assessments": get_assessments(limit)}


# =========================================================================
# Milestone 2 Safety Intelligence & Safety Agent Endpoints
# =========================================================================

class UpdateAlertStatusRequest(BaseModel):
    status: str = Field(description="ACTIVE, ACKNOWLEDGED, RESOLVED, STOP_WORK, or IN_PROGRESS")


class SafetyDemoRequest(BaseModel):
    case: str = Field(default="unsafe", description="normal, unsafe, or error_recovery")
    zone_name: str = Field(default="Zone B - Perimeter Scaffolding")


@app.get("/safety/alerts")
def list_safety_alerts(status: Optional[str] = None, limit: int = 50):
    """Retrieve safety alerts with optional status filter (ACTIVE, ACKNOWLEDGED, RESOLVED, ALL)."""
    return {"alerts": get_safety_alerts(status_filter=status, limit=limit)}


@app.patch("/safety/alerts/{alert_id}")
def update_alert(alert_id: str, request: UpdateAlertStatusRequest):
    """Update safety alert status (e.g. ACKNOWLEDGE or RESOLVE)."""
    try:
        return update_alert_status(alert_id=alert_id, new_status=request.status)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/safety/zone-analytics")
def get_zone_analytics():
    """Retrieve zone-level worker safety analytics across accident-prone construction sectors."""
    return {"zones": get_zone_safety_analytics()}


@app.post("/safety/demo")
def run_mentor_demo_scenario(request: SafetyDemoRequest):
    """
    Executes one of the 3 official Milestone 2 review demonstration cases:
    - 'normal': Normal safe conditions (compliant PPE, 100% compliance, zero alerts)
    - 'unsafe': Unsafe violation condition (missing hard hat/vest -> triggers alert -> updates zone analytics)
    - 'error_recovery': Corrupted telemetry error condition & agentic recovery protocol
    """
    scenario_map = {
        "normal": "normal_safe",
        "unsafe": None,
        "recurring_pattern": "recurring_pattern",
        "pattern": "recurring_pattern",
        "error_recovery": "error_recovery",
        "error": "error_recovery",
    }
    scenario_key = scenario_map.get(request.case.lower(), None)

    # Run LangGraph Safety Agent
    agent_output = run_safety_agent(
        image_path=str(Path(__file__).resolve().parent.parent / "test_images" / "construction_site_test.png"),
        zone_name=request.zone_name,
        scenario_override=scenario_key,
    )

    # Persist newly generated alerts to database
    for alert in agent_output.get("generated_alerts", []):
        try:
            save_safety_alert(alert)
        except Exception:
            pass

    # Fetch updated zone analytics and alert count
    zones = get_zone_safety_analytics()
    all_alerts = get_safety_alerts(limit=20)

    return {
        "demo_case": request.case,
        "zone_name": request.zone_name,
        "agent_output": agent_output,
        "updated_zones": zones,
        "recent_alerts": all_alerts,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/safety/inspect")
async def inspect_safety_feed(
    file: Optional[UploadFile] = File(None),
    zone_name: str = Form("Zone B - Perimeter Scaffolding"),
):
    """
    Safety Agent live camera inspection:
    Runs YOLO11n PPE detection, evaluates site safety compliance, issues alerts, and returns zone analytics.
    """
    temp_path = None
    try:
        if file and file.filename:
            suffix = Path(file.filename or "").suffix.lower()
            with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temp_file:
                temp_path = Path(temp_file.name)
                contents = await file.read()
                temp_file.write(contents)
            image_to_use = str(temp_path)
        else:
            image_to_use = str(Path(__file__).resolve().parent.parent / "test_images" / "construction_site_test.png")

        agent_output = run_safety_agent(
            image_path=image_to_use,
            zone_name=zone_name,
        )

        for alert in agent_output.get("generated_alerts", []):
            try:
                save_safety_alert(alert)
            except Exception:
                pass

        return {
            "status": "success",
            "zone_name": zone_name,
            "agent_output": agent_output,
            "updated_zones": get_zone_safety_analytics(),
        }

    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Safety inspection failed: {exc}") from exc

    finally:
        if file:
            await file.close()
        if temp_path and temp_path.is_file():
            temp_path.unlink(missing_ok=True)


# =========================================================================
# Milestone 3 Compliance, Audit Trail & Insurance Exposure Endpoints
# =========================================================================

class Milestone3DemoRequest(BaseModel):
    scenario: str = Field(default="standard_flagged", description="standard_flagged, error_recovery, or sample_case")
    zone_name: str = Field(default="Zone B - Perimeter Scaffolding")
    missing_ppe: Optional[list[str]] = Field(default=None)
    worker_id: str = Field(default="Worker #3 (Rajeev Sharma)")
    incident_notes: Optional[str] = None


class ComplianceEvaluateRequest(BaseModel):
    incident_id: Optional[str] = None
    zone_name: str = "Zone B - Perimeter Scaffolding"
    missing_ppe: list[str] = ["helmet", "boots"]
    worker_id: str = "Worker #3"


@app.get("/compliance/checklist")
def get_compliance_checklist(zone: Optional[str] = None):
    """Retrieve the statutory safety checklist (OSHA 1926 & ISO 45001)."""
    agent = ComplianceAgent()
    checklist = agent.get_checklist(zone_filter=zone)
    recent = get_compliance_records(limit=10)
    return {
        "checklist": checklist,
        "count": len(checklist),
        "recent_evaluations": recent,
    }


@app.get("/compliance/audit-trail")
def get_audit_trail(incident_id: Optional[str] = None, limit: int = 50):
    """Retrieve check-to-evidence audit trail with cryptographic SHA-256 fingerprints."""
    trail = get_audit_evidence_trail(incident_id=incident_id, limit=limit)
    return {
        "audit_trail": trail,
        "count": len(trail),
    }


@app.post("/compliance/evaluate")
def evaluate_compliance(request: ComplianceEvaluateRequest):
    """Evaluate an incident against statutory checklist and persist audit records."""
    inc_id = request.incident_id or f"INC-{datetime.now(timezone.utc).strftime('%H%M%S')}"
    agent = ComplianceAgent()
    eval_result = agent.evaluate_incident(
        incident_id=inc_id,
        zone_name=request.zone_name,
        missing_ppe=request.missing_ppe,
        worker_id=request.worker_id,
    )

    save_compliance_record(eval_result)
    save_audit_evidence_trail(eval_result["audit_trail"], incident_id=inc_id)

    return {
        "status": "success",
        "evaluation": eval_result,
    }


@app.get("/compliance/violations")
def list_compliance_violations(limit: int = 50, zone_name: Optional[str] = None):
    """Retrieve stored PPE violations (Mentor Q1: PPE violations stored)."""
    violations = get_compliance_violations(limit=limit, zone_name=zone_name)
    return {"violations": violations, "count": len(violations)}


@app.get("/compliance/violations/{violation_id}")
def get_violation_by_unique_id(violation_id: str):
    """
    Retrieve single violation using its Unique ID (Mentor Q3 & Q4:
    Each violation has unique ID? Can that violation be retrieved using that unique ID?).
    """
    violation = get_compliance_violation_by_id(violation_id)
    if not violation:
        raise HTTPException(
            status_code=404,
            detail=f"Violation with unique ID '{violation_id}' not found in compliance ledger.",
        )
    return {"violation": violation}


@app.get("/compliance/incidents/{incident_id}")
def get_violations_for_incident(incident_id: str):
    """Retrieve all violations associated with a specific incident ID."""
    violations = get_incident_violations(incident_id)
    return {"incident_id": incident_id, "violations": violations, "count": len(violations)}


@app.post("/compliance/inspect-image")
async def inspect_site_image_compliance(
    file: Optional[UploadFile] = File(None),
    zone_name: str = Form("Zone B - Perimeter Scaffolding"),
    time_at_risk_minutes: int = Form(45),
    worker_id: str = Form("Worker #1"),
):
    """
    Site Photo Upload & Comprehensive Compliance Inspection:
    1. Uploads site photo and detects workers & PPE via YOLO11n.
    2. Identifies what mandatory PPE is missing for the given construction zone.
    3. Calculates time of risk in that zone with risk escalation compounding factor.
    4. Evaluates compliance result (PASS / VIOLATION / NEEDS REVIEW).
    5. Stores violations with unique IDs.
    6. Computes insurance severity and financial exposure reserves.
    """
    temp_path = None
    try:
        if file and file.filename:
            suffix = Path(file.filename or "").suffix.lower()
            if suffix not in {".jpg", ".jpeg", ".png", ".webp"}:
                suffix = ".jpg"
            with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temp_file:
                temp_path = Path(temp_file.name)
                contents = await file.read()
                temp_file.write(contents)
            image_to_use = str(temp_path)
        else:
            image_to_use = str(Path(__file__).resolve().parent.parent / "test_images" / "construction_site_test.png")

        # 1. Run YOLO11n computer vision analysis
        cv_analysis = analyze_site_image(
            image_path=image_to_use,
            save_annotated_copy=False,
        )

        workers = cv_analysis.get("workers", [])
        detected_objects = cv_analysis.get("detected_objects", [])
        total_workers = cv_analysis.get("total_workers", len(workers))
        compliant_workers = cv_analysis.get("compliant_workers", 0)
        ppe_compliance_rate = cv_analysis.get("ppe_compliance_rate", 100.0)

        # 2. Extract actual equipped and missing PPE from YOLO11n detections
        equipped_set = set()
        for det in detected_objects:
            lbl = (det.get("label") or "").lower()
            if lbl and lbl != "human":
                equipped_set.add(lbl)

        all_missing_ppe = []
        for w in workers:
            if not w.get("has_helmet"):
                all_missing_ppe.append("helmet")
            if not w.get("has_vest"):
                all_missing_ppe.append("vest")
            if not w.get("has_boots"):
                all_missing_ppe.append("boots")
            if "Concrete" in zone_name and not w.get("has_gloves"):
                all_missing_ppe.append("gloves")

        unique_missing = sorted(list(set(all_missing_ppe)))
        equipped_items = sorted(list(equipped_set))
        incident_id = f"INC-{datetime.now(timezone.utc).strftime('%y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

        # Handle zero-worker image cleanly instead of inventing fake violations
        if total_workers == 0:
            return {
                "status": "success",
                "incident_id": incident_id,
                "zone_name": zone_name,
                "worker_id": "No Worker Detected",
                "compliance_result": "NEEDS_REVIEW",
                "mandatory_ppe_for_zone": ComplianceAgent().get_zone_mandatory_ppe(zone_name),
                "missing_mandatory_items": [],
                "equipped_items": equipped_items,
                "total_workers": 0,
                "compliant_workers": 0,
                "ppe_compliance_rate": 100.0,
                "time_at_risk_minutes": time_at_risk_minutes,
                "risk_escalation_factor": round(1.0 + min(1.0, (time_at_risk_minutes / 60.0) * 0.35), 2),
                "time_of_risk_assessment": f"No active workers detected in frame for {zone_name}.",
                "violations_count": 0,
                "stored_violations": [],
                "annotated_image": cv_analysis.get("annotated_image"),
                "risk_score": cv_analysis.get("risk_assessment", {}).get("risk_score", 20),
                "risk_level": cv_analysis.get("risk_assessment", {}).get("risk_level", "Low"),
                "remedial_directive": "No workers detected in this upload. Verify camera framing or upload an active work-zone photo.",
                "workers": workers,
                "detected_objects": detected_objects,
            }

        detected_worker_label = (
            f"{total_workers} Workers Detected ({compliant_workers} compliant)"
            if total_workers > 1
            else worker_id
        )

        # 3. Compliance Agent Evaluation (using actual CV detections & Time of Risk)
        comp_agent = ComplianceAgent()
        comp_result = comp_agent.evaluate_incident(
            incident_id=incident_id,
            zone_name=zone_name,
            missing_ppe=unique_missing,
            worker_id=detected_worker_label,
            time_at_risk_minutes=time_at_risk_minutes,
            raw_detections=detected_objects,
        )

        # 4. Save compliance records and individual violations with unique IDs
        save_compliance_record(comp_result)
        save_audit_evidence_trail(comp_result["audit_trail"], incident_id=incident_id)
        saved_violations = save_compliance_violations(
            violations_list=comp_result["violations"],
            incident_id=incident_id,
            zone_name=zone_name,
            worker_id=detected_worker_label,
            time_at_risk_minutes=time_at_risk_minutes,
            risk_escalation_factor=comp_result["risk_escalation_factor"],
        )

        if unique_missing:
            try:
                save_safety_alert({
                    "alert_id": f"ALT-{uuid.uuid4().hex[:6].upper()}",
                    "zone_name": zone_name,
                    "severity": "CRITICAL" if "helmet" in unique_missing else "HIGH",
                    "event_type": "MISSING_PPE",
                    "worker_id": detected_worker_label,
                    "violation_details": f"Uploaded inspection: Missing {', '.join(unique_missing).upper()} in {zone_name}.",
                    "actionable_directive": f"Issue mandatory {', '.join(unique_missing).upper()} before continuing work.",
                    "status": "ACTIVE",
                })
            except Exception:
                pass

        # 5. Insurance Agent Actuarial Exposure Calculation
        ins_agent = InsuranceAgent()
        exposure = ins_agent.calculate_exposure(
            incident_id=incident_id,
            zone_name=zone_name,
            violations=comp_result["violations"],
            worker_headcount=max(1, total_workers),
            is_fall_hazard="Scaffolding" in zone_name and bool(unique_missing),
            exposure_duration_hours=round(time_at_risk_minutes / 60.0, 1),
        )

        claim_summary = ins_agent.generate_claim_ready_summary(
            incident_id=incident_id,
            compliance_eval=comp_result,
            exposure_report=exposure,
            incident_notes=f"Site photo audit in {zone_name}. {total_workers} workers detected; missing: {', '.join(unique_missing) or 'None'}.",
        )

        if saved_violations:
            claim_payload = {
                **claim_summary,
                "loss_severity_score": exposure["loss_severity_score"],
                "severity_tier": exposure["severity_tier"],
                "workers_comp_reserve": exposure["financial_breakdown"]["workers_comp_reserve"],
                "cgl_third_party_reserve": exposure["financial_breakdown"]["cgl_third_party_reserve"],
                "statutory_osha_penalties": exposure["financial_breakdown"]["statutory_osha_penalties"],
                "legal_defense_reserve": exposure["financial_breakdown"]["legal_defense_reserve"],
                "contractor_deductible": exposure["policy_layering"]["contractor_retained_loss"],
                "net_insurer_exposure": exposure["policy_layering"]["net_insurer_exposure"],
                "projected_emr": exposure["emr_impact_projection"]["projected_emr"],
            }
            save_insurance_claim(claim_payload, incident_id=incident_id, zone_name=zone_name)

        remedial_directive = (
            saved_violations[0]["remedial_directive"]
            if saved_violations
            else f"COMPLIANT: All {total_workers} detected worker(s) verified with required PPE in {zone_name}."
        )

        return {
            "status": "success",
            "incident_id": incident_id,
            "zone_name": zone_name,
            "worker_id": detected_worker_label,
            "compliance_result": comp_result["compliance_result"],
            "mandatory_ppe_for_zone": comp_result["mandatory_ppe_for_zone"],
            "missing_mandatory_items": unique_missing,
            "equipped_items": equipped_items,
            "total_workers": total_workers,
            "compliant_workers": compliant_workers,
            "ppe_compliance_rate": ppe_compliance_rate,
            "time_at_risk_minutes": time_at_risk_minutes,
            "risk_escalation_factor": comp_result["risk_escalation_factor"],
            "time_of_risk_assessment": comp_result["time_of_risk_assessment"],
            "violations_count": len(saved_violations),
            "stored_violations": saved_violations,
            "annotated_image": cv_analysis.get("annotated_image"),
            "risk_score": cv_analysis.get("risk_assessment", {}).get("risk_score", 20),
            "risk_level": cv_analysis.get("risk_assessment", {}).get("risk_level", "Low"),
            "remedial_directive": remedial_directive,
            "workers": workers,
            "detected_objects": detected_objects,
            "insurance_exposure": {
                "loss_severity_score": exposure["loss_severity_score"],
                "total_estimated_financial_exposure": exposure["financial_breakdown"]["total_estimated_financial_exposure"],
                "net_insurer_exposure": exposure["policy_layering"]["net_insurer_exposure"],
                "projected_emr": exposure["emr_impact_projection"]["projected_emr"],
            },
            "claim_summary": claim_summary,
        }

    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Compliance image inspection failed: {exc}") from exc

    finally:
        if file:
            await file.close()
        if temp_path and temp_path.is_file():
            temp_path.unlink(missing_ok=True)



@app.get("/insurance/exposure")
def get_insurance_exposure(zone_name: str = "Zone B - Perimeter Scaffolding"):
    """Retrieve insurance policy assumptions and actuarial exposure baseline."""
    agent = InsuranceAgent()
    compliance_agent = ComplianceAgent()
    # Baseline exposure projection
    sample_violations = [
        {
            "severity": "CRITICAL",
            "statutory_penalty_estimate": 16131.0,
        },
        {
            "severity": "HIGH",
            "statutory_penalty_estimate": 11840.0,
        },
    ]
    exposure = agent.calculate_exposure(
        incident_id="BASELINE-EXPOSURE",
        zone_name=zone_name,
        violations=sample_violations,
    )
    return {
        "policy_assumptions": DEFAULT_POLICY_ASSUMPTIONS,
        "baseline_exposure_model": exposure,
    }


@app.get("/claims")
def list_insurance_claims(limit: int = 20):
    """Retrieve saved insurance claims and FNOL dossiers."""
    claims = get_insurance_claims(limit=limit)
    return {
        "claims": claims,
        "count": len(claims),
    }


@app.get("/claims/{claim_id}")
def get_claim(claim_id: str):
    """Retrieve single claim dossier by ID."""
    claim = get_insurance_claim_by_id(claim_id)
    if not claim:
        raise HTTPException(status_code=404, detail=f"Claim {claim_id} not found.")
    return {"claim": claim}


@app.post("/demo/milestone3")
def run_milestone3_demo_endpoint(request: Milestone3DemoRequest):
    """
    Official Milestone 3 Demonstration Runner API:
    - 'standard_flagged': Flagged Incident -> Checklist Violation -> Claim Summary (Input -> Processing -> Output)
    - 'error_recovery': Cryptographic Evidence Tampering -> Anomaly Flag -> Secondary Fail-Safe Recovery
    - 'sample_case': Complete Construction Insurance Case with Underwriting Assumptions & EMR Impact
    """
    result = run_milestone3_pipeline(
        scenario=request.scenario,
        zone_name=request.zone_name,
        missing_ppe=request.missing_ppe,
        worker_id=request.worker_id,
        incident_notes=request.incident_notes,
    )

    # Persist the generated records to the SQLite database
    try:
        inc_id = result["input"]["incident_id"]
        comp = result["processing"]["compliance_evaluation"]
        save_compliance_record(comp)
        save_audit_evidence_trail(comp["audit_trail"], incident_id=inc_id)

        claim_summary = result["output"]["claim_summary"]
        exposure = result["processing"]["insurance_exposure"]
        claim_payload = {
            **claim_summary,
            "loss_severity_score": exposure["loss_severity_score"],
            "severity_tier": exposure["severity_tier"],
            "workers_comp_reserve": exposure["financial_breakdown"]["workers_comp_reserve"],
            "cgl_third_party_reserve": exposure["financial_breakdown"]["cgl_third_party_reserve"],
            "statutory_osha_penalties": exposure["financial_breakdown"]["statutory_osha_penalties"],
            "legal_defense_reserve": exposure["financial_breakdown"]["legal_defense_reserve"],
            "contractor_deductible": exposure["policy_layering"]["contractor_retained_loss"],
            "net_insurer_exposure": exposure["policy_layering"]["net_insurer_exposure"],
            "projected_emr": exposure["emr_impact_projection"]["projected_emr"],
        }
        save_insurance_claim(claim_payload, incident_id=inc_id, zone_name=result["input"]["zone_name"])
    except Exception as exc:
        print(f"Warning: Failed to persist demo records to DB: {exc}")

    return {
        "status": "success",
        "demo_result": result,
        "recent_claims": get_insurance_claims(limit=5),
        "recent_audit_trail": get_audit_evidence_trail(limit=10),
    }


# =========================================================================
# Standalone Separated Agent Endpoints (Safety, Compliance, Insurance)
# =========================================================================

@app.get("/alerts")
def list_alerts_alias(status: Optional[str] = None, limit: int = 50):
    """Compatibility alias for /safety/alerts."""
    return {"alerts": get_safety_alerts(status_filter=status, limit=limit)}


class StandaloneSafetyRequest(BaseModel):
    zone_name: str = "Zone B - Perimeter Scaffolding"
    scenario: str = Field(default="unsafe", description="normal_safe, unsafe, recurring_pattern, or error_recovery")


@app.post("/agents/safety/run")
def run_standalone_safety_agent(request: StandaloneSafetyRequest):
    """Execute the Safety Agent (LangGraph + YOLO11n PPE Checks) independently."""
    scenario_map = {
        "normal": "normal_safe",
        "normal_safe": "normal_safe",
        "unsafe": None,
        "recurring_pattern": "recurring_pattern",
        "error_recovery": "error_recovery",
    }
    scenario_key = scenario_map.get(request.scenario.lower(), None)
    default_img = str(Path(__file__).resolve().parent.parent / "test_images" / "construction_site_test.png")

    output = run_safety_agent(
        image_path=default_img,
        zone_name=request.zone_name,
        scenario_override=scenario_key,
    )

    for alert in output.get("generated_alerts", []):
        try:
            save_safety_alert(alert)
        except Exception:
            pass

    save_agent_decision_logs([{
        "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
        "run_id": f"SAFETY-{uuid.uuid4().hex[:6].upper()}",
        "agent_name": "SafetyAgent",
        "stage": "Standalone Safety & PPE Inspection",
        "status": output.get("status", "completed"),
        "input_summary": f"Zone={request.zone_name}, Scenario={request.scenario}",
        "decision_summary": f"Compliance={output.get('compliance_rate')}% | Risk={output.get('risk_score')} | Alerts={len(output.get('generated_alerts', []))}",
        "confidence": 0.72 if output.get("error_flag") else 0.96,
        "evidence_hash": "",
        "error_recovered": bool(output.get("error_flag", False)),
    }])

    return {
        "status": "success",
        "agent_output": output,
        "updated_zones": get_zone_safety_analytics(),
        "recent_alerts": get_safety_alerts(limit=20),
    }


class StandaloneComplianceRequest(BaseModel):
    incident_id: Optional[str] = None
    zone_name: str = "Zone B - Perimeter Scaffolding"
    missing_ppe: list[str] = ["helmet", "boots"]
    worker_id: str = "Worker #3 (Rajeev Sharma)"
    time_at_risk_minutes: int = Field(default=45, ge=1, le=480)
    tamper_simulation: bool = False


@app.post("/agents/compliance/run")
def run_standalone_compliance_agent(request: StandaloneComplianceRequest):
    """Execute the Compliance Agent (LangGraph + OSHA 1926 + SHA-256) independently."""
    output = run_compliance_agent(
        zone_name=request.zone_name,
        missing_ppe=request.missing_ppe,
        worker_id=request.worker_id,
        time_at_risk_minutes=request.time_at_risk_minutes,
        incident_id=request.incident_id,
        tamper_simulation=request.tamper_simulation,
    )
    eval_data = output["evaluation"]
    inc_id = output["incident_id"]

    save_compliance_record(eval_data)
    save_audit_evidence_trail(eval_data["audit_trail"], incident_id=inc_id)
    saved_violations = save_compliance_violations(
        violations_list=eval_data.get("violations", []),
        incident_id=inc_id,
        zone_name=request.zone_name,
        worker_id=request.worker_id,
        time_at_risk_minutes=request.time_at_risk_minutes,
        risk_escalation_factor=eval_data.get("risk_escalation_factor", 1.25),
    )

    first_hash = (eval_data.get("audit_trail") or [{}])[0].get("evidence_hash", "")
    save_agent_decision_logs([{
        "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
        "run_id": f"COMP-{uuid.uuid4().hex[:6].upper()}",
        "agent_name": "ComplianceAgent",
        "stage": "Standalone Regulatory Audit",
        "status": output.get("status", "completed"),
        "input_summary": f"Zone={request.zone_name}, Missing={request.missing_ppe}, Tamper={request.tamper_simulation}",
        "decision_summary": f"Verdict={eval_data.get('compliance_result')} | Violations={len(saved_violations)}",
        "confidence": 0.95,
        "evidence_hash": first_hash,
        "error_recovered": bool(output.get("error_flag", False)),
    }])

    return {
        "status": "success",
        "agent_output": output,
        "saved_violations": saved_violations,
        "recent_audit_trail": get_audit_evidence_trail(limit=15),
        "recent_violations": get_compliance_violations(limit=25),
    }


class StandaloneInsuranceRequest(BaseModel):
    incident_id: Optional[str] = None
    zone_name: str = "Zone B - Perimeter Scaffolding"
    worker_id: str = "Worker #3 (Rajeev Sharma)"
    missing_ppe: list[str] = ["helmet", "harness"]
    worker_headcount: int = Field(default=1, ge=1, le=50)
    is_fall_hazard: bool = True
    is_repeat_violation: bool = False
    exposure_duration_hours: float = Field(default=1.5, ge=0.1, le=24.0)
    incident_notes: Optional[str] = None
    simulate_underwriting_error: bool = False
    persist_claim: bool = True


@app.post("/agents/insurance/run")
def run_standalone_insurance_agent(request: StandaloneInsuranceRequest):
    """Execute the Insurance Agent (LangGraph + Actuarial + FNOL) independently."""
    # Map missing PPE into structured violation entries for actuarial modeling
    severity_lookup = {
        "helmet": ("CRITICAL", "OSHA 29 CFR 1926.100(a)", 16131.0),
        "harness": ("CRITICAL", "OSHA 29 CFR 1926.501(b)(1)", 16131.0),
        "vest": ("HIGH", "OSHA 29 CFR 1926.95(a)", 11840.0),
        "boots": ("MEDIUM", "OSHA 29 CFR 1926.96", 5800.0),
        "gloves": ("MEDIUM", "OSHA 29 CFR 1926.102(a)(1)", 7250.0),
    }
    violations = []
    for item in request.missing_ppe:
        sev, std, fine = severity_lookup.get(item.lower(), ("HIGH", "OSHA 29 CFR 1926.20", 11840.0))
        violations.append({
            "title": f"Missing {item.title()}",
            "standard": std,
            "iso_clause": "ISO 45001:2018 Cl. 8.1.2",
            "severity": sev,
            "infraction_details": f"Missing mandatory {item.upper()} in {request.zone_name}.",
            "statutory_penalty_estimate": fine,
            "evidence_hash": "standalone-underwriting-hash",
        })

    output = run_insurance_agent(
        zone_name=request.zone_name,
        violations=violations,
        worker_id=request.worker_id,
        worker_headcount=request.worker_headcount,
        is_fall_hazard=request.is_fall_hazard,
        is_repeat_violation=request.is_repeat_violation,
        exposure_duration_hours=request.exposure_duration_hours,
        incident_id=request.incident_id,
        incident_notes=request.incident_notes,
        simulate_underwriting_error=request.simulate_underwriting_error,
    )

    exposure = output["exposure_report"]
    claim_summary = output["claim_summary"]

    if request.persist_claim:
        claim_payload = {
            **claim_summary,
            "loss_severity_score": exposure["loss_severity_score"],
            "severity_tier": exposure["severity_tier"],
            "workers_comp_reserve": exposure["financial_breakdown"]["workers_comp_reserve"],
            "cgl_third_party_reserve": exposure["financial_breakdown"]["cgl_third_party_reserve"],
            "statutory_osha_penalties": exposure["financial_breakdown"]["statutory_osha_penalties"],
            "legal_defense_reserve": exposure["financial_breakdown"]["legal_defense_reserve"],
            "contractor_deductible": exposure["policy_layering"]["contractor_retained_loss"],
            "net_insurer_exposure": exposure["policy_layering"]["net_insurer_exposure"],
            "projected_emr": exposure["emr_impact_projection"]["projected_emr"],
        }
        try:
            save_insurance_claim(claim_payload, incident_id=output["incident_id"], zone_name=request.zone_name)
        except Exception:
            pass

    save_agent_decision_logs([{
        "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
        "run_id": f"INS-{uuid.uuid4().hex[:6].upper()}",
        "agent_name": "InsuranceAgent",
        "stage": "Standalone Underwriting & FNOL",
        "status": output.get("status", "completed"),
        "input_summary": f"Zone={request.zone_name}, Missing={request.missing_ppe}, Repeat={request.is_repeat_violation}",
        "decision_summary": f"LSS={exposure['loss_severity_score']}/100 | Exposure=${exposure['financial_breakdown']['total_estimated_financial_exposure']:,.2f}",
        "confidence": 0.91,
        "evidence_hash": "",
        "error_recovered": bool(output.get("error_flag", False)),
    }])

    return {
        "status": "success",
        "agent_output": output,
        "recent_claims": get_insurance_claims(limit=15),
    }


# =========================================================================
# Milestone 4: Reporting Agent, Risk Aggregation & End-to-End Orchestration
# =========================================================================

class Milestone4OrchestrateRequest(BaseModel):
    scenario: str = Field(default="standard_e2e", description="standard_e2e, compliant_normal, or error_recovery")
    zone_name: str = Field(default="Zone B - Perimeter Scaffolding")
    worker_id: str = Field(default="Worker #3 (Rajeev Sharma)")
    time_at_risk_minutes: int = Field(default=45, ge=5, le=480)
    project_name: str = Field(default="Metro Tower Phase III - Site Alpha-4")


class ReportingOnlyRequest(BaseModel):
    zone_name: str = "Zone B - Perimeter Scaffolding"
    project_name: str = "Metro Tower Phase III - Site Alpha-4"
    safety_risk_score: int = Field(default=68, ge=0, le=100)
    compliance_rate: float = Field(default=80.0, ge=0.0, le=100.0)
    loss_severity_score: float = Field(default=74.0, ge=0.0, le=100.0)
    simulate_reporting_error: bool = False


class EscalationUpdateRequest(BaseModel):
    escalation_status: str = Field(default="ESCALATED_TO_DIRECTOR")


@app.post("/agents/reporting/run")
def run_standalone_reporting_agent(request: ReportingOnlyRequest):
    """Execute the Reporting Agent & Risk Aggregation Engine independently."""
    reporting_out = run_reporting_agent(
        zone_name=request.zone_name,
        project_name=request.project_name,
        safety_output={
            "risk_score": request.safety_risk_score,
            "compliance_rate": request.compliance_rate,
            "total_workers": 4,
            "compliant_workers": 3 if request.compliance_rate < 100 else 4,
            "generated_alerts": [],
        },
        compliance_eval={
            "compliance_rate": request.compliance_rate,
            "compliance_result": "VIOLATION" if request.compliance_rate < 100 else "PASS",
            "overall_status": "NON_COMPLIANT" if request.compliance_rate < 100 else "FULLY_COMPLIANT",
            "checks_evaluated": 4,
            "risk_escalation_factor": 1.25,
            "violations": [],
            "audit_trail": [],
        },
        exposure_report={
            "loss_severity_score": request.loss_severity_score,
            "severity_tier": "HIGH EXPOSURE" if request.loss_severity_score >= 60 else "LOW INCIDENT",
            "zone_multiplier": 1.8,
            "financial_breakdown": {
                "workers_comp_reserve": 85000.0,
                "cgl_third_party_reserve": 35000.0,
                "statutory_osha_penalties": 16131.0,
                "legal_defense_reserve": 40000.0,
                "stoppage_and_delay_losses": 25000.0,
                "total_estimated_financial_exposure": 201131.0,
            },
            "policy_layering": {
                "contractor_retained_loss": 50000.0,
                "net_insurer_exposure": 151131.0,
            },
            "emr_impact_projection": {
                "baseline_emr": 1.00,
                "projected_emr": 1.16,
                "emr_delta": "+0.16",
                "three_year_cumulative_premium_hike": 136800.0,
            },
        },
        simulate_reporting_error=request.simulate_reporting_error,
    )
    saved_reports = save_generated_reports(reporting_out)
    return {
        "status": "success",
        "reporting_output": reporting_out,
        "saved_reports": saved_reports,
    }


@app.post("/orchestrate/milestone4")
def orchestrate_milestone4_end_to_end(request: Milestone4OrchestrateRequest):
    """
    Execute the complete Milestone 4 End-to-End Multi-Agent Pipeline:
    Site Inputs -> Site + Safety Agent -> Compliance Agent -> Insurance Agent -> Risk Aggregation + Reporting Agent.
    """
    result = run_milestone4_pipeline(
        scenario=request.scenario,
        zone_name=request.zone_name,
        worker_id=request.worker_id,
        time_at_risk_minutes=request.time_at_risk_minutes,
        project_name=request.project_name,
    )

    # Persist all artifacts cleanly
    try:
        inc_id = result["incident_id"]
        safety_out = result["processing"]["safety_agent"]
        for alert in safety_out.get("generated_alerts", []):
            try:
                save_safety_alert(alert)
            except Exception:
                pass

        comp_eval = result["processing"]["compliance_agent"]["evaluation"]
        save_compliance_record(comp_eval)
        save_audit_evidence_trail(comp_eval.get("audit_trail", []), incident_id=inc_id)
        if comp_eval.get("violations"):
            save_compliance_violations(
                violations_list=comp_eval["violations"],
                incident_id=inc_id,
                zone_name=request.zone_name,
                worker_id=request.worker_id,
                time_at_risk_minutes=request.time_at_risk_minutes,
                risk_escalation_factor=comp_eval.get("risk_escalation_factor", 1.25),
            )

        ins_out = result["processing"]["insurance_agent"]
        exp = ins_out["exposure_report"]
        claim = ins_out["claim_summary"]
        claim_payload = {
            **claim,
            "loss_severity_score": exp["loss_severity_score"],
            "severity_tier": exp["severity_tier"],
            "workers_comp_reserve": exp["financial_breakdown"]["workers_comp_reserve"],
            "cgl_third_party_reserve": exp["financial_breakdown"]["cgl_third_party_reserve"],
            "statutory_osha_penalties": exp["financial_breakdown"]["statutory_osha_penalties"],
            "legal_defense_reserve": exp["financial_breakdown"]["legal_defense_reserve"],
            "contractor_deductible": exp["policy_layering"]["contractor_retained_loss"],
            "net_insurer_exposure": exp["policy_layering"]["net_insurer_exposure"],
            "projected_emr": exp["emr_impact_projection"]["projected_emr"],
        }
        save_insurance_claim(claim_payload, incident_id=inc_id, zone_name=request.zone_name)

        rep_out = result["processing"]["reporting_agent"]
        saved_reports = save_generated_reports(rep_out)
        save_agent_decision_logs(result["output"]["decision_logs"])
    except Exception as exc:
        print(f"Warning: Milestone 4 persistence error: {exc}")
        saved_reports = []

    return {
        "status": "success",
        "orchestration_result": result,
        "saved_reports": saved_reports,
        "recent_reports": get_generated_reports(limit=15),
        "recent_decision_logs": get_agent_decision_logs(limit=25),
    }


@app.get("/reports")
def list_generated_reports(report_type: Optional[str] = None, limit: int = 30):
    """Retrieve generated Daily, Executive, and Audit reports."""
    reports = get_generated_reports(report_type=report_type, limit=limit)
    return {"reports": reports, "count": len(reports)}


@app.get("/reports/{report_id}")
def get_single_report(report_id: str):
    """Retrieve a single report by ID."""
    report = get_generated_report_by_id(report_id)
    if not report:
        raise HTTPException(status_code=404, detail=f"Report '{report_id}' not found.")
    return {"report": report}


@app.get("/reports/{report_id}/export")
def export_single_report(report_id: str, format: str = "md"):
    """Export a report as Markdown (.md), JSON (.json), or CSV (.csv)."""
    report = get_generated_report_by_id(report_id)
    if not report:
        raise HTTPException(status_code=404, detail=f"Report '{report_id}' not found.")
    content, media_type, ext = export_report_content(report, fmt=format)
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{report_id}.{ext}"',
        },
    )


@app.post("/reports/{report_id}/escalate")
def escalate_report(report_id: str, request: EscalationUpdateRequest):
    """Trigger or update escalation status for a generated report."""
    try:
        updated = update_report_escalation_status(report_id=report_id, new_status=request.escalation_status)
        return {"status": "success", "report": updated}
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/audit/decision-logs")
def list_agent_decision_logs(run_id: Optional[str] = None, limit: int = 50):
    """Retrieve multi-agent decision lineage logs."""
    logs = get_agent_decision_logs(run_id=run_id, limit=limit)
    return {"logs": logs, "count": len(logs)}


@app.get("/governance/guardrails")
def get_governance_and_limitations():
    """Retrieve engineering responsible-use guardrails and known-limitations register."""
    return {
        "guardrails": RESPONSIBLE_USE_GUARDRAILS,
        "known_limitations": KNOWN_LIMITATIONS_REGISTER,
    }


@app.get("/risk/heatmap")
def get_construction_risk_heatmap(project_id: str = "PROJ-ALPHA-4"):
    """
    Construction Site Risk Heat Map:
    Collects safety incidents and PPE violations, groups them by Zone,
    and returns Risk Indicator scores and severity color tiers per zone.
    """
    return compute_zone_risk_heatmap(project_id=project_id)


