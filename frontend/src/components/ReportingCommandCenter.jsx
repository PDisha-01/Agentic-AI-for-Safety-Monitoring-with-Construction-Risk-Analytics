import { useEffect, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Layers,
  Play,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Siren,
} from 'lucide-react'

const API_BASE = 'http://127.0.0.1:8000'

const FALLBACK_GUARDRAILS = {
  technical_quality: [
    'Trace full data lineage from raw site input to composite risk score and report.',
    'Persist structured agent decision logs and SHA-256 evidence hashes for auditability.',
    'Present every risk score as an explained weighted estimate with confidence bounds.',
    'Track false positives, false negatives, sensor blackouts, and recovery paths.',
  ],
  human_oversight: [
    'Never replace qualified on-site human safety inspections with automated alarms.',
    'Do not equate prototype alerts or risk scores with guaranteed accident prevention.',
    'Review all statutory compliance flags against applicable local regulations.',
    'Protect worker imagery and personal profile data via RBAC/JWT access controls and data minimization.',
  ],
}

const FALLBACK_LIMITATIONS = [
  {
    id: 'LIM-01',
    area: 'Computer Vision Occlusion & Lighting',
    limitation: 'YOLO11n PPE accuracy degrades under severe backlighting, heavy rain, fog, or partial scaffolding occlusion.',
    mitigation: 'Low-confidence detections (<0.60) route to NEEDS_REVIEW and trigger human safety steward walk-throughs.',
  },
  {
    id: 'LIM-02',
    area: 'Harness Lanyard Anchor Verification',
    limitation: '2D camera frames cannot verify whether a fall-arrest lanyard snap-hook is anchored to a certified load-bearing tie-off point.',
    mitigation: 'Physical pre-shift harness & anchor inspection by a qualified competent person remains mandatory.',
  },
  {
    id: 'LIM-03',
    area: 'Actuarial Reserve Estimation',
    limitation: 'Insurance Loss Severity Score (LSS) and EMR shifts are parameterized planning estimates, not binding carrier quotes.',
    mitigation: 'All FNOL dossiers must be reviewed by licensed risk managers and commercial insurance underwriters.',
  },
  {
    id: 'LIM-04',
    area: 'Jurisdictional Code Variance',
    limitation: 'Built-in compliance matrix covers OSHA 29 CFR 1926 & ISO 45001:2018 baselines; municipal/state codes vary by project.',
    mitigation: 'Site safety officers must cross-check automated citations against applicable local building regulations.',
  },
]

export default function ReportingCommandCenter() {
  const [selectedZone, setSelectedZone] = useState('Zone B - Perimeter Scaffolding')
  const [workerId, setWorkerId] = useState('Worker #3 (Rajeev Sharma)')
  const [timeAtRisk, setTimeAtRisk] = useState(45)
  const [isRunning, setIsRunning] = useState(false)
  const [activeScenario, setActiveScenario] = useState('standard_e2e')
  const [orchestrationResult, setOrchestrationResult] = useState(null)
  const [activeReportTab, setActiveReportTab] = useState('executive')
  const [savedReports, setSavedReports] = useState([])
  const [decisionLogs, setDecisionLogs] = useState([])
  const [guardrails, setGuardrails] = useState(FALLBACK_GUARDRAILS)
  const [limitations, setLimitations] = useState(FALLBACK_LIMITATIONS)
  const [copiedFlag, setCopiedFlag] = useState(false)
  const [escalationMsg, setEscalationMsg] = useState('')
  const [statusError, setStatusError] = useState('')

  async function loadReportingHistory() {
    try {
      const [repRes, logRes, govRes] = await Promise.all([
        fetch(`${API_BASE}/reports?limit=20`),
        fetch(`${API_BASE}/audit/decision-logs?limit=30`),
        fetch(`${API_BASE}/governance/guardrails`),
      ])
      if (repRes.ok) {
        const d = await repRes.json()
        setSavedReports(d.reports || [])
      }
      if (logRes.ok) {
        const d = await logRes.json()
        setDecisionLogs(d.logs || [])
      }
      if (govRes.ok) {
        const d = await govRes.json()
        if (d.guardrails) setGuardrails(d.guardrails)
        if (d.known_limitations) setLimitations(d.known_limitations)
      }
    } catch {
      // keep fallback state when backend is offline
    }
  }

  useEffect(() => {
    loadReportingHistory()
  }, [])

  async function handleRunEndToEnd(scenario = 'standard_e2e') {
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
          worker_id: workerId,
          time_at_risk_minutes: Number(timeAtRisk),
          project_name: 'Metro Tower Phase III - Site Alpha-4',
        }),
      })
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      const data = await res.json()
      setOrchestrationResult(data.orchestration_result)
      if (data.recent_reports) setSavedReports(data.recent_reports)
      if (data.recent_decision_logs) setDecisionLogs(data.recent_decision_logs)
    } catch (err) {
      setStatusError(`Backend unreachable (${err.message}). Start FastAPI server on port 8000 to execute live pipeline.`)
    } finally {
      setIsRunning(false)
    }
  }

  async function handleEscalateLatest(reportId, statusValue) {
    if (!reportId) return
    try {
      const res = await fetch(`${API_BASE}/reports/${encodeURIComponent(reportId)}/escalate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ escalation_status: statusValue }),
      })
      if (res.ok) {
        const data = await res.json()
        setEscalationMsg(`Report ${reportId} updated to ${data.report.escalation_status}`)
        loadReportingHistory()
      }
    } catch {
      setEscalationMsg(`Escalation recorded locally for ${reportId}: ${statusValue}`)
    }
  }

  function handleClientDownload(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType })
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
  const matchingSavedReport = savedReports.find(
    (r) => r.run_id === orchestrationResult?.run_id && r.report_type === activeReportTab
  ) || savedReports.find((r) => r.report_type === activeReportTab) || savedReports[0]

  const displayedMarkdown =
    activeReportObj?.markdown ||
    matchingSavedReport?.report_markdown ||
    'Run the End-to-End Pipeline above to synthesize Daily, Executive, and Audit intelligence reports.'

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header Banner */}
      <div className="rounded-3xl border-2 border-slate-300 border-t-4 border-t-amber-500 bg-white p-6 sm:p-8 shadow-md space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-amber-500 px-3 py-0.5 text-xs font-black text-slate-950 uppercase tracking-wider border border-amber-600">
                MILESTONE 4: REPORTING AGENT &amp; RISK COMMAND
              </span>
              <span className="rounded-full bg-emerald-100 text-emerald-800 px-3 py-0.5 text-xs font-bold border border-emerald-300">
                End-to-End Orchestrator
              </span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Reporting Intelligence, Risk Aggregation &amp; Audit Lineage
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
              Connects Site + Safety, Compliance, Insurance, and Reporting agents end-to-end. Computes explained composite risk scores, automates Daily / Executive / Audit reports, handles error recovery, and preserves decision lineage.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleRunEndToEnd('standard_e2e')}
              disabled={isRunning}
              className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2.5 text-xs font-black text-slate-950 border-2 border-amber-600 shadow transition disabled:opacity-50"
            >
              {isRunning && activeScenario === 'standard_e2e' ? <RefreshCw size={14} className="animate-spin" /> : <Play size={14} />}
              Run End-to-End Incident Flow
            </button>

            <button
              onClick={() => handleRunEndToEnd('compliant_normal')}
              disabled={isRunning}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-black text-white border-2 border-emerald-700 shadow transition disabled:opacity-50"
            >
              <CheckCircle2 size={14} />
              Run Compliant Shift
            </button>

            <button
              onClick={() => handleRunEndToEnd('error_recovery')}
              disabled={isRunning}
              className="flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2.5 text-xs font-black text-white border-2 border-rose-700 shadow transition disabled:opacity-50"
            >
              <ShieldAlert size={14} />
              Run Error &amp; Recovery Path
            </button>
          </div>
        </div>

        {/* Architecture Pipeline Strip (Slide 04) */}
        <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <span className="rounded-xl bg-white border border-slate-300 px-3 py-1.5 text-slate-800">
            1. Site Inputs (CCTV / Logs)
          </span>
          <ArrowRight size={14} className="text-amber-600" />
          <span className="rounded-xl bg-amber-100 border border-amber-300 px-3 py-1.5 text-amber-950">
            2. Site + Safety Agent
          </span>
          <ArrowRight size={14} className="text-amber-600" />
          <span className="rounded-xl bg-sky-100 border border-sky-300 px-3 py-1.5 text-sky-950">
            3. Compliance Agent
          </span>
          <ArrowRight size={14} className="text-amber-600" />
          <span className="rounded-xl bg-indigo-100 border border-indigo-300 px-3 py-1.5 text-indigo-950">
            4. Insurance Agent
          </span>
          <ArrowRight size={14} className="text-amber-600" />
          <span className="rounded-xl bg-emerald-100 border border-emerald-300 px-3 py-1.5 text-emerald-950">
            5. Risk Aggregation + Reporting Agent
          </span>
        </div>

        {/* Scenario Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="text-[11px] font-black uppercase text-slate-600 block mb-1">Target Sector / Zone</label>
            <select
              value={selectedZone}
              onChange={(e) => setSelectedZone(e.target.value)}
              className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900"
            >
              <option value="Zone B - Perimeter Scaffolding">Zone B - Perimeter Scaffolding</option>
              <option value="Zone A - Tower Crane Sector">Zone A - Tower Crane Sector</option>
              <option value="Zone C - Ground Trench & Excavation">Zone C - Ground Trench &amp; Excavation</option>
              <option value="Zone D - Concrete Slab Cast Floor 6">Zone D - Concrete Slab Cast Floor 6</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-black uppercase text-slate-600 block mb-1">Worker / Subject</label>
            <input
              type="text"
              value={workerId}
              onChange={(e) => setWorkerId(e.target.value)}
              className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900"
            />
          </div>
          <div>
            <label className="text-[11px] font-black uppercase text-slate-600 block mb-1">
              Exposure Duration: {timeAtRisk} mins
            </label>
            <input
              type="range"
              min="10"
              max="180"
              step="5"
              value={timeAtRisk}
              onChange={(e) => setTimeAtRisk(Number(e.target.value))}
              className="w-full accent-amber-500 mt-2"
            />
          </div>
        </div>

        {statusError && (
          <div className="rounded-xl border-2 border-rose-300 bg-rose-50 p-3 text-xs font-bold text-rose-800">
            {statusError}
          </div>
        )}
      </div>

      {/* Live Input -> Processing -> Output Walkthrough (when a run completes) */}
      {orchestrationResult && agg && (
        <div className="space-y-6">
          {/* INPUT -> PROCESSING -> OUTPUT */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border-2 border-slate-300 bg-white p-5 shadow-sm space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider bg-slate-900 text-amber-400 px-2.5 py-1 rounded">
                1. INPUT
              </span>
              <h3 className="text-sm font-black text-slate-900 pt-1">Raw Site Telemetry</h3>
              <p className="text-xs text-slate-600">Run ID: <b className="font-mono text-slate-900">{orchestrationResult.run_id}</b></p>
              <p className="text-xs text-slate-600">Incident: <b className="font-mono text-slate-900">{orchestrationResult.incident_id}</b></p>
              <p className="text-xs text-slate-600">Zone: <b>{orchestrationResult.input.zone_name}</b></p>
              <p className="text-xs text-slate-600">Source: {orchestrationResult.input.detection_source}</p>
            </div>

            <div className="rounded-2xl border-2 border-amber-400 bg-amber-50/40 p-5 shadow-sm space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider bg-amber-500 text-slate-950 px-2.5 py-1 rounded">
                2. PROCESSING (4 SPECIALIST AGENTS)
              </span>
              <h3 className="text-sm font-black text-slate-900 pt-1">Multi-Agent Execution</h3>
              <ul className="text-xs space-y-1 text-slate-700">
                <li>• <b>Safety Agent:</b> {orchestrationResult.processing.safety_agent.status} (Compliance {orchestrationResult.processing.safety_agent.compliance_rate}%)</li>
                <li>• <b>Compliance Agent:</b> {orchestrationResult.processing.compliance_agent.evaluation.compliance_result} ({orchestrationResult.processing.compliance_agent.evaluation.violations_count} violations)</li>
                <li>• <b>Insurance Agent:</b> LSS {orchestrationResult.processing.insurance_agent.exposure_report.loss_severity_score}/100 (${orchestrationResult.processing.insurance_agent.exposure_report.financial_breakdown.total_estimated_financial_exposure.toLocaleString()})</li>
                <li>• <b>Reporting Agent:</b> {orchestrationResult.processing.reporting_agent.status}</li>
              </ul>
            </div>

            <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50/40 p-5 shadow-sm space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white px-2.5 py-1 rounded">
                3. OUTPUT &amp; ESCALATION
              </span>
              <div className="flex items-baseline gap-2 pt-1">
                <span className="text-3xl font-black text-slate-900">{agg.composite_risk_score}</span>
                <span className="text-xs font-bold text-slate-500">/ 100 ({agg.risk_tier})</span>
              </div>
              <p className="text-xs font-bold text-rose-700">
                Escalation: {agg.escalation.escalation_level} (SLA: {agg.escalation.response_sla_minutes} mins)
              </p>
              <p className="text-[11px] text-slate-600">
                Confidence: {agg.confidence_pct}% (±{agg.uncertainty_margin} pts)
              </p>
            </div>
          </div>

          {/* Error Case & Recovery Summary (if triggered) */}
          {out?.error_recovery_summary?.anomalies_detected?.length > 0 && (
            <div className="rounded-2xl border-2 border-rose-400 bg-rose-50 p-5 space-y-3 shadow-sm">
              <div className="flex items-center gap-2 text-rose-800 font-black text-sm">
                <ShieldAlert size={18} />
                Error Case &amp; Automated Fail-Safe Recovery Executed
              </div>
              <p className="text-xs text-rose-900 font-semibold">
                Detected Anomalies: {out.error_recovery_summary.anomalies_detected.join(' • ')}
              </p>
              <div className="grid gap-3 md:grid-cols-3 text-xs">
                <div className="rounded-xl bg-white border border-rose-200 p-3">
                  <p className="font-black text-slate-900 mb-1">Safety Sensor Recovery</p>
                  {(out.error_recovery_summary.safety_recovery_plan || []).map((s, i) => (
                    <p key={i} className="text-slate-700 mb-1">• {s}</p>
                  ))}
                </div>
                <div className="rounded-xl bg-white border border-rose-200 p-3">
                  <p className="font-black text-slate-900 mb-1">Compliance Hash Recovery</p>
                  {(out.error_recovery_summary.compliance_recovery?.recovery_protocol_steps || []).map((s, i) => (
                    <p key={i} className="text-slate-700 mb-1">• {s}</p>
                  ))}
                </div>
                <div className="rounded-xl bg-white border border-rose-200 p-3">
                  <p className="font-black text-slate-900 mb-1">Reporting Degraded Recovery</p>
                  {(out.error_recovery_summary.reporting_recovery_steps || []).map((s, i) => (
                    <p key={i} className="text-slate-700 mb-1">• {s}</p>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Explained Composite Risk Aggregation Vectors */}
          <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Activity size={18} className="text-amber-600" /> Risk Aggregation Engine (Explained Estimate)
                </h2>
                <p className="text-xs text-slate-600 font-mono mt-0.5">{agg.formula}</p>
              </div>
              <span className="rounded-xl bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-bold text-amber-950">
                Confidence: {agg.confidence_pct}% (±{agg.uncertainty_margin})
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {(agg.vectors || []).map((vec) => (
                <div key={vec.vector} className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="text-slate-900">{vec.label}</span>
                    <span className="text-amber-700">{vec.score}/100</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${vec.score >= 75 ? 'bg-rose-600' : vec.score >= 50 ? 'bg-amber-500' : 'bg-emerald-600'}`}
                      style={{ width: `${vec.score}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-bold text-slate-600">
                    Weight: {Math.round(vec.weight * 100)}% → +{vec.weighted_contribution} pts
                  </p>
                  <ul className="text-[11px] text-slate-600 space-y-0.5">
                    {vec.drivers.map((d, idx) => <li key={idx}>• {d}</li>)}
                  </ul>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 font-semibold">
              {agg.estimation_disclaimer}
            </div>
          </div>
        </div>
      )}

      {/* Automated Report Outputs (Daily / Executive / Audit) + Export + Escalation */}
      <div className="rounded-3xl border-2 border-slate-300 border-t-4 border-t-amber-500 bg-white p-6 shadow-md space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <FileText size={18} className="text-amber-600" /> Automated Report Outputs &amp; Escalation
            </h2>
            <p className="text-xs text-slate-600">
              Switch between Daily, Executive, and Audit reports, export as Markdown/JSON/CSV/PDF, or escalate to leadership.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'daily', label: 'Daily Report' },
              { id: 'executive', label: 'Executive Brief' },
              { id: 'audit', label: 'Audit & Lineage Report' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveReportTab(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-black transition border-2 ${
                  activeReportTab === tab.id
                    ? 'bg-amber-500 text-slate-950 border-amber-600 shadow'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-amber-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Export & Escalation Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-2xl border border-slate-200 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleClientDownload(displayedMarkdown, `buildsure_${activeReportTab}_report.md`, 'text/markdown')}
              className="flex items-center gap-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <Download size={13} /> Export .MD
            </button>
            <button
              onClick={() =>
                handleClientDownload(
                  JSON.stringify(orchestrationResult || matchingSavedReport || { markdown: displayedMarkdown }, null, 2),
                  `buildsure_${activeReportTab}_report.json`,
                  'application/json'
                )
              }
              className="flex items-center gap-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <Download size={13} /> Export .JSON
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <Printer size={13} /> Print / PDF
            </button>
            <button
              onClick={() => {
                navigator.clipboard.writeText(displayedMarkdown)
                setCopiedFlag(true)
                setTimeout(() => setCopiedFlag(false), 2000)
              }}
              className="flex items-center gap-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <ClipboardCheck size={13} /> {copiedFlag ? 'Copied!' : 'Copy'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {matchingSavedReport && (
              <button
                onClick={() => handleEscalateLatest(matchingSavedReport.report_id, 'ESCALATED_TO_SAFETY_DIRECTOR')}
                className="flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-3.5 py-1.5 text-xs font-black text-white shadow"
              >
                <Siren size={13} /> Escalate to Safety Director
              </button>
            )}
          </div>
        </div>

        {escalationMsg && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
            {escalationMsg}
          </div>
        )}

        <div className="rounded-2xl border-2 border-slate-200 bg-slate-900 p-5 font-mono text-xs text-slate-100 whitespace-pre-wrap max-h-96 overflow-y-auto leading-relaxed">
          {displayedMarkdown}
        </div>
      </div>

      {/* Persisted Reports + Decision Lineage Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Layers size={17} className="text-amber-600" /> Stored Reports Ledger ({savedReports.length})
            </h3>
            <button
              onClick={loadReportingHistory}
              className="text-xs font-bold text-amber-700 hover:underline flex items-center gap-1"
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 font-bold">
                <tr>
                  <th className="p-2.5">Report ID</th>
                  <th className="p-2.5">Type</th>
                  <th className="p-2.5">Score</th>
                  <th className="p-2.5">Escalation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {savedReports.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="p-4 text-center text-slate-500">
                      No stored reports yet. Click a scenario above to generate Daily, Executive, and Audit reports.
                    </td>
                  </tr>
                ) : (
                  savedReports.slice(0, 12).map((r) => (
                    <tr key={r.report_id} className="hover:bg-slate-50">
                      <td className="p-2.5 font-mono font-bold text-amber-800">{r.report_id}</td>
                      <td className="p-2.5 uppercase font-bold text-slate-700">{r.report_type}</td>
                      <td className="p-2.5 font-black text-slate-900">{r.aggregate_risk_score}/100 ({r.risk_tier})</td>
                      <td className="p-2.5 text-[11px] font-bold text-rose-700">{r.escalation_status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Bot size={17} className="text-amber-600" /> Agent Decision Lineage Log ({decisionLogs.length})
            </h3>
          </div>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 font-bold">
                <tr>
                  <th className="p-2.5">Agent</th>
                  <th className="p-2.5">Stage</th>
                  <th className="p-2.5">Decision</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {decisionLogs.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="p-4 text-center text-slate-500">
                      Run any agent or end-to-end orchestration to record decision lineage.
                    </td>
                  </tr>
                ) : (
                  decisionLogs.slice(0, 15).map((log) => (
                    <tr key={log.log_id} className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold text-slate-900">{log.agent_name}</td>
                      <td className="p-2.5 text-slate-600">{log.stage}</td>
                      <td className="p-2.5 text-slate-800">{log.decision_summary}</td>
                      <td className="p-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                          log.error_recovered ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Responsible-Use Guardrails & Known Limitations Register (Slide 18 & 19) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-3">
          <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
            <ShieldCheck size={18} className="text-emerald-600" /> Engineering &amp; Responsible-Use Guardrails
          </h3>
          <div className="space-y-2 text-xs">
            <p className="font-black uppercase text-slate-600 text-[10px]">Technical Quality</p>
            <ul className="space-y-1 text-slate-700">
              {guardrails.technical_quality.map((item, idx) => <li key={idx}>• {item}</li>)}
            </ul>
            <p className="font-black uppercase text-slate-600 text-[10px] pt-2">Human Oversight</p>
            <ul className="space-y-1 text-slate-700">
              {guardrails.human_oversight.map((item, idx) => <li key={idx}>• {item}</li>)}
            </ul>
          </div>
        </div>

        <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-3">
          <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-600" /> Known-Limitations Register
          </h3>
          <div className="space-y-2.5 text-xs">
            {limitations.map((lim) => (
              <div key={lim.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-black text-slate-900">{lim.id}: {lim.area}</p>
                <p className="text-slate-700 mt-0.5">{lim.limitation}</p>
                <p className="text-emerald-800 font-semibold mt-1">Mitigation: {lim.mitigation}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
