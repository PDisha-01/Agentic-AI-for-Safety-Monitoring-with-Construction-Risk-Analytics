import os
from pathlib import Path
import sys
import unittest
import uuid

from fastapi.testclient import TestClient

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

os.environ["YOLO_CONFIG_DIR"] = str(PROJECT_ROOT / ".ultralytics")
os.environ["MPLCONFIGDIR"] = str(PROJECT_ROOT / ".matplotlib_cache")

from backend.main import app
from backend.risk_service import initialize_database


class TestAdminAndWorkerJWTRBAC(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        initialize_database()
        cls.client = TestClient(app)

    def test_01_unauthenticated_access_blocked(self):
        """Unauthenticated requests to profile, worker reports, and admin endpoints return 401."""
        self.assertEqual(self.client.get("/auth/me").status_code, 401)
        self.assertEqual(self.client.get("/worker-reports").status_code, 401)
        self.assertEqual(self.client.get("/admin/overview").status_code, 401)
        self.assertEqual(self.client.get("/admin/users").status_code, 401)

    def test_02_worker_register_and_self_only_scope(self):
        """Public registration forces Worker role; worker only accesses own data and gets 403 on /admin/*."""
        uid = uuid.uuid4().hex[:6]
        worker_email = f"worker_{uid}@hazardhawk.ai"
        r_reg = self.client.post(
            "/auth/register",
            json={
                "email": worker_email,
                "password": "Password123",
                "full_name": f"Test Worker {uid}",
                "role": "Admin",  # Attempt privilege escalation; backend must enforce Worker
            },
        )
        self.assertEqual(r_reg.status_code, 201)
        reg_data = r_reg.json()
        self.assertFalse(reg_data["user"]["is_admin"])
        self.assertEqual(reg_data["user"]["role"], "Worker")

        worker_headers = {"Authorization": f"Bearer {reg_data['access_token']}"}

        # Worker can read & update own profile
        self.assertEqual(self.client.get("/auth/me", headers=worker_headers).status_code, 200)
        r_upd = self.client.put(
            "/users/profile",
            headers=worker_headers,
            json={"mobile_no": "+91 90000 11111"},
        )
        self.assertEqual(r_upd.status_code, 200)
        self.assertEqual(r_upd.json()["user"]["mobile_no"], "+91 90000 11111")

        # Worker submits report & only sees their own reports
        r_rep = self.client.post(
            "/worker-reports",
            headers=worker_headers,
            json={
                "worker_name": "Spoofed Name",
                "worker_email": "other@hazardhawk.ai",
                "sector": "Zone B - Perimeter Scaffolding",
                "report_type": "Daily Safety Status",
                "notes": "Self shift inspection completed",
            },
        )
        self.assertEqual(r_rep.status_code, 201)
        self.assertEqual(r_rep.json()["report"]["worker_email"], worker_email)

        r_list = self.client.get(
            "/worker-reports?worker_email=worker.rajeev@hazardhawk.ai",
            headers=worker_headers,
        )
        self.assertEqual(r_list.status_code, 200)
        for rep in r_list.json()["reports"]:
            self.assertEqual(rep["worker_email"], worker_email)

        # Worker is strictly forbidden from Admin endpoints (403)
        self.assertEqual(self.client.get("/admin/overview", headers=worker_headers).status_code, 403)
        self.assertEqual(self.client.get("/admin/users", headers=worker_headers).status_code, 403)
        self.assertEqual(self.client.get("/admin/worker-reports", headers=worker_headers).status_code, 403)

    def test_03_admin_login_and_whole_project_management(self):
        """Admin JWT accesses whole-project overview, manages users, and approves worker reports."""
        r_login = self.client.post(
            "/auth/login",
            json={"email": "admin@hazardhawk.ai", "password": "Admin@123"},
        )
        self.assertEqual(r_login.status_code, 200)
        login_data = r_login.json()
        self.assertTrue(login_data["user"]["is_admin"])
        admin_headers = {"Authorization": f"Bearer {login_data['access_token']}"}

        # Admin overview
        r_ov = self.client.get("/admin/overview", headers=admin_headers)
        self.assertEqual(r_ov.status_code, 200)
        ov = r_ov.json()
        self.assertIn("kpis", ov)
        self.assertIn("users", ov)
        self.assertIn("zone_heatmap", ov)
        self.assertIn("worker_reports", ov)

        # Admin creates, updates, and deletes a user
        uid = uuid.uuid4().hex[:6]
        r_create = self.client.post(
            "/admin/users",
            headers=admin_headers,
            json={
                "email": f"managed_{uid}@hazardhawk.ai",
                "password": "Worker@123",
                "full_name": f"Managed Worker {uid}",
                "role": "Worker",
            },
        )
        self.assertEqual(r_create.status_code, 201)
        created_id = r_create.json()["user"]["id"]

        r_patch = self.client.patch(
            f"/admin/users/{created_id}",
            headers=admin_headers,
            json={"assigned_sector": "Zone A - Tower Crane Sector"},
        )
        self.assertEqual(r_patch.status_code, 200)
        self.assertEqual(r_patch.json()["user"]["assigned_sector"], "Zone A - Tower Crane Sector")

        r_del = self.client.delete(f"/admin/users/{created_id}", headers=admin_headers)
        self.assertEqual(r_del.status_code, 200)
        self.assertTrue(r_del.json()["deleted"])

        # Admin approves a worker report if any exist
        reports = ov["worker_reports"]
        if reports:
            rep_id = reports[0]["id"]
            r_rev = self.client.patch(
                f"/admin/worker-reports/{rep_id}",
                headers=admin_headers,
                json={"status": "APPROVED"},
            )
            self.assertEqual(r_rev.status_code, 200)
            self.assertEqual(r_rev.json()["report"]["status"], "APPROVED")


if __name__ == "__main__":
    unittest.main()
