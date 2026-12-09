import { useEffect, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Bot,
  Camera,
  CheckCircle2,
  FileText,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react'
import { API_BASE } from '../api'

export default function AdminDashboard({ token, currentUser, onNavigateTab }) {
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [actionMsg, setActionMsg] = useState('')
  const [activeLedger, setActiveLedger] = useState('alerts')

  // Create new user form
  const [showNewUserForm, setShowNewUserForm] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [newPassword, setNewPassword] = useState('Worker@123')
  const [newName, setNewName] = useState('')
  const [newRole, setNewRole] = useState('Worker')
  const [newSector, setNewSector] = useState('Zone B - Perimeter Scaffolding')
  const [newShift, setNewShift] = useState('Morning Shift (07:00 AM - 03:30 PM)')

  function authHeaders(extra = {}) {
    return {
      Authorization: `Bearer ${token}`,
      ...extra,
    }
  }

  async function loadAdminOverview() {
    if (!token) return
    setLoading(true)
    setErrorMsg('')
    try {
      const res = await fetch(`${API_BASE}/admin/overview`, {
        headers: authHeaders(),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || `HTTP ${res.status}`)
      }
      const data = await res.json()
      setOverview(data)
    } catch (err) {
      setErrorMsg(`Admin overview load failed: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAdminOverview()
  }, [token])

  async function handleCreateUser(e) {
    e.preventDefault()
    setActionMsg('')
    setErrorMsg('')
    try {
      const res = await fetch(`${API_BASE}/admin/users`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          email: newEmail,
          password: newPassword,
          full_name: newName,
          role: newRole,
          designation: newRole,
          assigned_sector: newSector,
          shift: newShift,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`)
      setActionMsg(data.message || 'User created.')
      setNewEmail('')
      setNewName('')
      setShowNewUserForm(false)
      loadAdminOverview()
    } catch (err) {
      setErrorMsg(err.message)
    }
  }

  async function handleUpdateUserRole(userId, role) {
    setActionMsg('')
    setErrorMsg('')
    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}`, {
        method: 'PATCH',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ role }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`)
      setActionMsg(`Updated user #${userId} role to ${role}.`)
      loadAdminOverview()
    } catch (err) {
      setErrorMsg(err.message)
    }
  }

  async function handleUpdateUserSector(userId, assigned_sector) {
    setActionMsg('')
    setErrorMsg('')
    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}`, {
        method: 'PATCH',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ assigned_sector }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`)
      setActionMsg(`Updated user #${userId} sector.`)
      loadAdminOverview()
    } catch (err) {
      setErrorMsg(err.message)
    }
  }

  async function handleDeleteUser(userId, email) {
    setActionMsg('')
    setErrorMsg('')
    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`)
      setActionMsg(`Removed account ${email}.`)
      loadAdminOverview()
    } catch (err) {
      setErrorMsg(err.message)
    }
  }

  async function handleWorkerReportStatus(reportId, statusValue) {
    setActionMsg('')
    setErrorMsg('')
    try {
      const res = await fetch(`${API_BASE}/admin/worker-reports/${reportId}`, {
        method: 'PATCH',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status: statusValue }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`)
      setActionMsg(data.message || `Report #${reportId} updated.`)
      loadAdminOverview()
    } catch (err) {
      setErrorMsg(err.message)
    }
  }

  const kpis = overview?.kpis || {}
  const users = overview?.users || []
  const workerReports = overview?.worker_reports || []
  const zones = overview?.zone_heatmap || []

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Admin Header Banner */}
      <div className="rounded-3xl border-2 border-slate-900 border-t-4 border-t-amber-500 bg-slate-900 text-white p-6 sm:p-8 shadow-lg space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-amber-500 px-3 py-0.5 text-xs font-black text-slate-950 uppercase tracking-wider">
                ADMIN COMMAND CENTER
              </span>
              <span className="rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 px-3 py-0.5 text-xs font-bold">
                Full Project Access · JWT Verified
              </span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight">
              Whole-Project Administration &amp; Site Governance
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              Signed in as <b className="text-amber-400">{currentUser?.full_name}</b> ({currentUser?.role}). Manage all site personnel, review worker reports, and oversee every safety, compliance, insurance, and reporting module.
            </p>
          </div>

          <button
            onClick={loadAdminOverview}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2.5 text-xs font-black transition shadow disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh Project Data
          </button>
        </div>

        {/* Quick Module Access Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-700">
          <span className="text-xs font-bold text-slate-400 mr-1">Jump to Module:</span>
          {[
            { id: 'overview', label: 'Operations', icon: Activity },
            { id: 'hazard_inspection', label: 'Vision & PPE', icon: Camera },
            { id: 'site_agents', label: 'Safety Agent', icon: Bot },
            { id: 'compliance', label: 'Compliance Agent', icon: ShieldCheck },
            { id: 'insurance', label: 'Insurance Agent', icon: FileText },
            { id: 'reporting', label: 'Risk & Reports', icon: Layers },
            { id: 'risk_scoring', label: 'Risk Matrix & Heat Map', icon: AlertTriangle },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onNavigateTab && onNavigateTab(id)}
              className="flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 px-3 py-1.5 text-xs font-bold text-slate-100 transition"
            >
              <Icon size={13} className="text-amber-400" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border-2 border-rose-300 bg-rose-50 p-3 text-xs font-bold text-rose-800">
          {errorMsg}
        </div>
      )}
      {actionMsg && (
        <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
          {actionMsg}
        </div>
      )}

      {/* Whole-Project KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-500">Total Users</span>
          <div className="mt-1 text-2xl font-black text-slate-900">{kpis.total_users ?? users.length}</div>
          <span className="text-[11px] font-semibold text-slate-600">
            {kpis.admin_count ?? 1} Admin · {kpis.worker_count ?? 0} Workers
          </span>
        </div>

        <div className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-500">Active Alerts</span>
          <div className="mt-1 text-2xl font-black text-rose-600">{kpis.active_alerts ?? 0}</div>
          <span className="text-[11px] font-bold text-rose-700">{kpis.critical_alerts ?? 0} Critical</span>
        </div>

        <div className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-500">PPE Violations</span>
          <div className="mt-1 text-2xl font-black text-amber-700">{kpis.total_violations ?? 0}</div>
          <span className="text-[11px] font-semibold text-slate-600">Logged in Ledger</span>
        </div>

        <div className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-500">Claims Exposure</span>
          <div className="mt-1 text-xl font-black text-indigo-700">
            ${Math.round(kpis.total_financial_exposure ?? 0).toLocaleString()}
          </div>
          <span className="text-[11px] font-semibold text-slate-600">{kpis.total_claims ?? 0} FNOL Claims</span>
        </div>

        <div className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-500">Worker Reports</span>
          <div className="mt-1 text-2xl font-black text-sky-700">{kpis.worker_reports_total ?? workerReports.length}</div>
          <span className="text-[11px] font-bold text-amber-700">{kpis.worker_reports_pending ?? 0} Pending Review</span>
        </div>

        <div className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-500">Avg Compliance</span>
          <div className="mt-1 text-2xl font-black text-emerald-700">{kpis.average_compliance_rate ?? 92.4}%</div>
          <span className="text-[11px] font-semibold text-slate-600">{kpis.generated_reports ?? 0} Reports Saved</span>
        </div>
      </div>

      {/* Zone Health Overview */}
      {zones.length > 0 && (
        <section className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-4">
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <Siren size={18} className="text-rose-600" /> Project-Wide Zone Risk Status
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {zones.map((z) => (
              <div key={z.zone} className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                    z.color_tier === 'critical'
                      ? 'bg-rose-600 text-white'
                      : z.color_tier === 'high'
                      ? 'bg-orange-500 text-white'
                      : z.color_tier === 'medium'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-emerald-600 text-white'
                  }`}>
                    {z.risk_level}
                  </span>
                  <span className="font-mono text-base font-black text-slate-900">{z.risk_indicator}/100</span>
                </div>
                <p className="text-xs font-black text-slate-900">{z.zone}</p>
                <p className="text-[11px] text-slate-600">
                  Incidents: <b>{z.incident_count}</b> · PPE Violations: <b>{z.ppe_violation_count}</b>
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* User & Role Management (Admin Only) */}
      <section className="rounded-3xl border-2 border-slate-300 border-t-4 border-t-amber-500 bg-white p-6 shadow-md space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Users size={19} className="text-amber-600" /> Personnel &amp; Access Management ({users.length})
            </h2>
            <p className="text-xs text-slate-600">
              Create worker or admin accounts, assign sectors, and manage JWT access roles across the project.
            </p>
          </div>
          <button
            onClick={() => setShowNewUserForm((s) => !s)}
            className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2 text-xs font-black border-2 border-amber-600 shadow"
          >
            <Plus size={14} /> {showNewUserForm ? 'Close Form' : 'Add Worker / Admin'}
          </button>
        </div>

        {showNewUserForm && (
          <form onSubmit={handleCreateUser} className="grid gap-3 sm:grid-cols-3 rounded-2xl border-2 border-amber-300 bg-amber-50/40 p-4 text-xs">
            <input
              type="text"
              required
              placeholder="Full Name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold"
            />
            <input
              type="email"
              required
              placeholder="Email Address"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold"
            >
              <option value="Worker">Worker (Self-Access Only)</option>
              <option value="Admin">Admin (Full Project Access)</option>
            </select>
            <select
              value={newSector}
              onChange={(e) => setNewSector(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold"
            >
              <option value="Zone B - Perimeter Scaffolding">Zone B - Perimeter Scaffolding</option>
              <option value="Zone A - Tower Crane Sector">Zone A - Tower Crane Sector</option>
              <option value="Zone C - Ground Trench & Excavation">Zone C - Ground Trench &amp; Excavation</option>
              <option value="Zone D - Concrete Slab Cast Floor 6">Zone D - Concrete Slab Cast Floor 6</option>
            </select>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black px-4 py-2"
            >
              Create Account
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 font-black uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="p-3">User</th>
                <th className="p-3">Email</th>
                <th className="p-3">Access Role</th>
                <th className="p-3">Assigned Sector</th>
                <th className="p-3">Shift</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="p-3 font-bold text-slate-900">
                    {u.full_name}
                    <span className="block text-[10px] font-medium text-slate-500">{u.designation}</span>
                  </td>
                  <td className="p-3 font-mono text-slate-700">{u.email}</td>
                  <td className="p-3">
                    <select
                      value={u.is_admin ? 'Admin' : 'Worker'}
                      disabled={u.id === currentUser?.id}
                      onChange={(e) => handleUpdateUserRole(u.id, e.target.value)}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-black ${
                        u.is_admin ? 'border-amber-500 bg-amber-100 text-amber-950' : 'border-slate-300 bg-slate-50 text-slate-800'
                      }`}
                    >
                      <option value="Worker">Worker</option>
                      <option value="Admin">Admin</option>
                    </select>
                  </td>
                  <td className="p-3">
                    <select
                      value={u.assigned_sector}
                      onChange={(e) => handleUpdateUserSector(u.id, e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800"
                    >
                      <option value="Zone B - Perimeter Scaffolding">Zone B - Perimeter Scaffolding</option>
                      <option value="Zone B — Perimeter Scaffolding (Level 7)">Zone B — Perimeter Scaffolding (Level 7)</option>
                      <option value="Zone A - Tower Crane Sector">Zone A - Tower Crane Sector</option>
                      <option value="Zone C - Ground Trench & Excavation">Zone C - Ground Trench &amp; Excavation</option>
                      <option value="Zone D - Concrete Slab Cast Floor 6">Zone D - Concrete Slab Cast Floor 6</option>
                    </select>
                  </td>
                  <td className="p-3 text-slate-600">{u.shift}</td>
                  <td className="p-3">
                    {u.id !== currentUser?.id ? (
                      <button
                        onClick={() => handleDeleteUser(u.id, u.email)}
                        className="rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 px-2.5 py-1 text-[11px] font-bold flex items-center gap-1"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                        <UserCheck size={12} /> You
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* All Worker Reports Review Queue (Admin Only) */}
      <section className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-lg font-black text-slate-900">Worker Field Reports Review Queue ({workerReports.length})</h2>
            <p className="text-xs text-slate-600">Inspect and approve/flag daily safety logs submitted by field workers.</p>
          </div>
        </div>

        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 font-black uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="p-3">Worker</th>
                <th className="p-3">Sector &amp; Type</th>
                <th className="p-3">Severity</th>
                <th className="p-3">Notes</th>
                <th className="p-3">Status</th>
                <th className="p-3">Admin Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {workerReports.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-4 text-center text-slate-500">
                    No worker field reports submitted yet.
                  </td>
                </tr>
              ) : (
                workerReports.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="p-3 font-bold text-slate-900">
                      {r.worker_name}
                      <span className="block font-mono text-[10px] text-slate-500">{r.worker_email}</span>
                    </td>
                    <td className="p-3">
                      <span className="font-bold text-slate-800 block">{r.report_type}</span>
                      <span className="text-[11px] text-slate-600">{r.sector}</span>
                    </td>
                    <td className="p-3">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                        r.severity === 'CRITICAL' ? 'bg-rose-600 text-white' : r.severity === 'HIGH' ? 'bg-amber-500 text-slate-950' : 'bg-slate-200 text-slate-800'
                      }`}>
                        {r.severity}
                      </span>
                    </td>
                    <td className="p-3 max-w-xs text-slate-700">{r.notes}</td>
                    <td className="p-3 font-mono font-bold text-emerald-800">{r.status}</td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          onClick={() => handleWorkerReportStatus(r.id, 'APPROVED')}
                          className="rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 text-[10px] font-black"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleWorkerReportStatus(r.id, 'ACTION_REQUIRED')}
                          className="rounded-lg bg-rose-600 hover:bg-rose-500 text-white px-2.5 py-1 text-[10px] font-black"
                        >
                          Flag Action
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Project-Wide Records Explorer */}
      <section className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h2 className="text-lg font-black text-slate-900">Project-Wide Audit &amp; Operations Feed</h2>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'alerts', label: `Alerts (${overview?.recent_alerts?.length || 0})` },
              { id: 'violations', label: `Violations (${overview?.recent_violations?.length || 0})` },
              { id: 'claims', label: `Claims (${overview?.recent_claims?.length || 0})` },
              { id: 'reports', label: `Reports (${overview?.recent_reports?.length || 0})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveLedger(tab.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-black border-2 ${
                  activeLedger === tab.id ? 'bg-amber-500 text-slate-950 border-amber-600' : 'bg-slate-50 text-slate-700 border-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-72 overflow-y-auto text-xs">
          {activeLedger === 'alerts' && (
            <table className="w-full text-left">
              <thead className="bg-slate-100 font-bold">
                <tr><th className="p-2.5">Alert ID</th><th className="p-2.5">Zone</th><th className="p-2.5">Severity</th><th className="p-2.5">Details</th><th className="p-2.5">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(overview?.recent_alerts || []).map((a) => (
                  <tr key={a.alert_id}><td className="p-2.5 font-mono font-bold text-amber-800">{a.alert_id}</td><td className="p-2.5">{a.zone_name}</td><td className="p-2.5 font-bold">{a.severity}</td><td className="p-2.5">{a.violation_details}</td><td className="p-2.5 font-bold">{a.status}</td></tr>
                ))}
              </tbody>
            </table>
          )}

          {activeLedger === 'violations' && (
            <table className="w-full text-left">
              <thead className="bg-slate-100 font-bold">
                <tr><th className="p-2.5">Violation ID</th><th className="p-2.5">Zone</th><th className="p-2.5">Worker</th><th className="p-2.5">Missing PPE</th><th className="p-2.5">Result</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(overview?.recent_violations || []).map((v) => (
                  <tr key={v.violation_id}><td className="p-2.5 font-mono font-bold text-amber-800">{v.violation_id}</td><td className="p-2.5">{v.zone_name}</td><td className="p-2.5">{v.worker_id}</td><td className="p-2.5">{(v.missing_ppe || []).join(', ')}</td><td className="p-2.5 font-bold text-rose-700">{v.compliance_result}</td></tr>
                ))}
              </tbody>
            </table>
          )}

          {activeLedger === 'claims' && (
            <table className="w-full text-left">
              <thead className="bg-slate-100 font-bold">
                <tr><th className="p-2.5">Claim ID</th><th className="p-2.5">Zone</th><th className="p-2.5">LSS</th><th className="p-2.5">Total Exposure</th><th className="p-2.5">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(overview?.recent_claims || []).map((c) => (
                  <tr key={c.claim_id}><td className="p-2.5 font-mono font-bold text-indigo-800">{c.claim_id}</td><td className="p-2.5">{c.zone_name}</td><td className="p-2.5 font-bold">{c.loss_severity_score}</td><td className="p-2.5 font-bold">${c.total_estimated_financial_exposure?.toLocaleString()}</td><td className="p-2.5">{c.claim_status}</td></tr>
                ))}
              </tbody>
            </table>
          )}

          {activeLedger === 'reports' && (
            <table className="w-full text-left">
              <thead className="bg-slate-100 font-bold">
                <tr><th className="p-2.5">Report ID</th><th className="p-2.5">Type</th><th className="p-2.5">Zone</th><th className="p-2.5">Score</th><th className="p-2.5">Escalation</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(overview?.recent_reports || []).map((r) => (
                  <tr key={r.report_id}><td className="p-2.5 font-mono font-bold text-amber-800">{r.report_id}</td><td className="p-2.5 uppercase">{r.report_type}</td><td className="p-2.5">{r.zone_name}</td><td className="p-2.5 font-bold">{r.aggregate_risk_score}/100</td><td className="p-2.5">{r.escalation_status}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  )
}
