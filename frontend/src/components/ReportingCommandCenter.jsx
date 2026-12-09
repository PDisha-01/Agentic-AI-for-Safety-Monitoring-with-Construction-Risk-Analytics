import { useEffect, useState } from 'react'
import {
  Activity,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Play,
  Printer,
  RefreshCw,
  ShieldAlert,
  Siren,
} from 'lucide-react'
import { API_BASE } from '../api'

export default function ReportingCommandCenter() {
  const [selectedZone, setSelectedZone] = useState('Zone B - Perimeter Scaffolding')
  const [isRunning, setIsRunning] = useState(false)
  const [activeScenario, setActiveScenario] = useState('standard_e2e')
  const [orchestrationResult, setOrchestrationResult] = useState(null)
  const [activeReportTab, setActiveReportTab] = useState('executive')
  const [savedReports, setSavedReports] = useState([])
  const [copiedFlag, setCopiedFlag] = useState(false)
  const [escalationMsg, setEscalationMsg] = useState('')
  const [statusError, setStatusError] = useState('')

  async function loadReports() {
    try {
      const res = await fetch(`${API_BASE}/reports?limit=15`)
      if (res.ok) {
        const d = await res.json()
        setSavedReports(d.reports || [])
      }
    } catch {
      // backend optional
    }
  }

  useEffect(() => {
    loadReports()
  }, [])

  async function handleRunCheck(scenario = 'standard_e2e') {
    setIsRunning(true)
    setActiveScenario(scenario)
    setStatusError('')
    setEscalationMsg('')
    try {
      const res = await fetch(`${API_BASE}/orchestrate/milestone4`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario,
          zone_name: selectedZone,
          worker_id: 'Worker #3 (Rajeev Sharma)',
          time_at_risk_minutes: 45,
          project_name: 'Metro Tower Phase III - Site Alpha-4',
        }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setOrchestrationResult(data.orchestration_result)
      if (data.recent_reports) setSavedReports(data.recent_reports)
    } catch (err) {
      setStatusError(`Could not reach backend (${err.message}). Make sure the backend server is running on port 8000.`)
    } finally {
      setIsRunning(false)
    }
  }

  async function handleEscalate(reportId) {
    if (!reportId) return
    try {
      const res = await fetch(`${API_BASE}/reports/${encodeURIComponent(reportId)}/escalate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ escalation_status: 'ESCALATED_TO_SAFETY_DIRECTOR' }),
      })
      if (res.ok) {
        setEscalationMsg(`Escalated ${reportId} to Safety Director.`)
        loadReports()
      }
    } catch {
      setEscalationMsg(`Escalation logged for ${reportId}.`)
    }
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  const out = orchestrationResult?.output
  const agg = out?.aggregated_risk
  const reports = out?.reports || {}
  const activeReportObj = reports[activeReportTab] || null
  const matchingSavedReport =
    savedReports.find((r) => r.run_id === orchestrationResult?.run_id && r.report_type === activeReportTab) ||
    savedReports.find((r) => r.report_type === activeReportTab) ||
    savedReports[0]

  const displayedMarkdown =
    activeReportObj?.markdown ||
    matchingSavedReport?.report_markdown ||
    'Click "Run Full Risk Check" above to generate Daily, Executive, and Audit reports.'

  const exposureTotal =
    orchestrationResult?.processing?.insurance_agent?.exposure_report?.financial_breakdown
      ?.total_estimated_financial_exposure ?? 0

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Simple Top Bar */}
      <div className="rounded-3xl border-2 border-slate-300 border-t-4 border-t-amber-500 bg-white p-6 shadow-md space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Risk Summary &amp; Reports
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Combine Safety, Compliance, and Insurance checks into one risk score and exportable reports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedZone}
              onChange={(e) => setSelectedZone(e.target.value)}
              className="rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900"
            >
              <option value="Zone B - Perimeter Scaffolding">Zone B - Perimeter Scaffolding</option>
              <option value="Zone A - Tower Crane Sector">Zone A - Tower Crane Sector</option>
              <option value="Zone C - Ground Trench & Excavation">Zone C - Ground Trench &amp; Excavation</option>
              <option value="Zone D - Concrete Slab Cast Floor 6">Zone D - Concrete Slab Cast Floor 6</option>
            </select>

            <button
              onClick={() => handleRunCheck('standard_e2e')}
              disabled={isRunning}
              className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 border-2 border-amber-600 shadow transition disabled:opacity-50"
            >
              {isRunning && activeScenario === 'standard_e2e' ? <RefreshCw size={13} className="animate-spin" /> : <Play size={13} />}
              Run Full Risk Check
            </button>

            <button
              onClick={() => handleRunCheck('compliant_normal')}
              disabled={isRunning}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-black text-white shadow transition disabled:opacity-50"
            >
              <CheckCircle2 size={13} />
              Safe Shift
            </button>

            <button
              onClick={() => handleRunCheck('error_recovery')}
              disabled={isRunning}
              className="flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-3.5 py-2 text-xs font-black text-white shadow transition disabled:opacity-50"
            >
              <ShieldAlert size={13} />
              Test Recovery
            </button>
          </div>
        </div>

        {statusError && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-bold text-rose-800">
            {statusError}
          </div>
        )}
      </div>

      {/* Simple Summary Cards + 3 Vector Bars */}
      {agg && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm">
              <span className="text-xs font-bold text-slate-500">Overall Risk Score</span>
              <div className="mt-1 text-3xl font-black text-slate-900">
                {agg.composite_risk_score} <span className="text-xs font-bold text-slate-500">/ 100 ({agg.risk_tier})</span>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm">
              <span className="text-xs font-bold text-slate-500">Action Required</span>
              <div className="mt-1 text-sm font-black text-rose-700">{agg.escalation?.escalation_level?.replace(/_/g, ' ')}</div>
              <span className="text-[11px] text-slate-500">Response SLA: {agg.escalation?.response_sla_minutes} mins</span>
            </div>

            <div className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm">
              <span className="text-xs font-bold text-slate-500">Alerts &amp; Violations</span>
              <div className="mt-1 text-2xl font-black text-amber-700">
                {(out?.alerts_generated?.length || 0)} Alerts · {(out?.violations_logged?.length || 0)} Violations
              </div>
            </div>

            <div className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm">
              <span className="text-xs font-bold text-slate-500">Estimated Exposure</span>
              <div className="mt-1 text-2xl font-black text-slate-900">${Math.round(exposureTotal).toLocaleString()}</div>
              <span className="text-[11px] text-slate-500">Claim: {out?.claim_summary?.claim_id}</span>
            </div>
          </div>

          <div className="rounded-2xl border-2 border-slate-300 bg-white p-5 shadow-sm grid gap-4 md:grid-cols-3">
            {(agg.vectors || []).map((vec) => (
              <div key={vec.vector} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-black text-slate-800">
                  <span>{vec.label}</span>
                  <span>{vec.score}/100</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${vec.score >= 75 ? 'bg-rose-600' : vec.score >= 50 ? 'bg-amber-500' : 'bg-emerald-600'}`}
                    style={{ width: `${vec.score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Simple Reports Viewer */}
      <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-amber-600" />
            <h2 className="text-base font-black text-slate-900">Generated Reports</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'daily', label: 'Daily Report' },
              { id: 'executive', label: 'Executive Brief' },
              { id: 'audit', label: 'Audit Report' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveReportTab(tab.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-black border-2 transition ${
                  activeReportTab === tab.id
                    ? 'bg-amber-500 text-slate-950 border-amber-600'
                    : 'bg-slate-50 text-slate-700 border-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => downloadFile(displayedMarkdown, `safety_${activeReportTab}_report.md`, 'text/markdown')}
              className="flex items-center gap-1 rounded-xl bg-slate-50 border border-slate-300 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <Download size={13} /> .MD
            </button>
            <button
              onClick={() =>
                downloadFile(
                  JSON.stringify(orchestrationResult || matchingSavedReport || { markdown: displayedMarkdown }, null, 2),
                  `safety_${activeReportTab}_report.json`,
                  'application/json'
                )
              }
              className="flex items-center gap-1 rounded-xl bg-slate-50 border border-slate-300 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <Download size={13} /> .JSON
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1 rounded-xl bg-slate-50 border border-slate-300 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <Printer size={13} /> Print
            </button>
            <button
              onClick={() => {
                navigator.clipboard.writeText(displayedMarkdown)
                setCopiedFlag(true)
                setTimeout(() => setCopiedFlag(false), 1800)
              }}
              className="flex items-center gap-1 rounded-xl bg-slate-50 border border-slate-300 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <ClipboardCheck size={13} /> {copiedFlag ? 'Copied!' : 'Copy'}
            </button>
          </div>

          {matchingSavedReport && (
            <button
              onClick={() => handleEscalate(matchingSavedReport.report_id)}
              className="flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-3.5 py-1.5 text-xs font-black text-white"
            >
              <Siren size={13} /> Escalate
            </button>
          )}
        </div>

        {escalationMsg && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-2.5 text-xs font-bold text-emerald-800">
            {escalationMsg}
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-slate-900 p-4 font-mono text-xs text-slate-100 whitespace-pre-wrap max-h-80 overflow-y-auto">
          {displayedMarkdown}
        </div>
      </div>

      {/* Compact Recent Reports History */}
      {savedReports.length > 0 && (
        <div className="rounded-3xl border-2 border-slate-300 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <Activity size={16} className="text-amber-600" /> Recent Reports ({savedReports.length})
            </h3>
            <button onClick={loadReports} className="text-xs font-bold text-amber-700 hover:underline">
              Refresh
            </button>
          </div>
          <div className="overflow-x-auto max-h-56 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 font-bold">
                <tr>
                  <th className="p-2">Report ID</th>
                  <th className="p-2">Type</th>
                  <th className="p-2">Zone</th>
                  <th className="p-2">Score</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {savedReports.slice(0, 8).map((r) => (
                  <tr key={r.report_id} className="hover:bg-slate-50">
                    <td className="p-2 font-mono font-bold text-amber-800">{r.report_id}</td>
                    <td className="p-2 uppercase font-bold">{r.report_type}</td>
                    <td className="p-2">{r.zone_name}</td>
                    <td className="p-2 font-black">{r.aggregate_risk_score}/100 ({r.risk_tier})</td>
                    <td className="p-2 text-[11px] font-bold text-rose-700">{r.escalation_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
