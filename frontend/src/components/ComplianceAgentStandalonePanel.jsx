import { useState } from 'react'
import {
  CheckCircle2,
  Lock,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'

const API_BASE = 'http://127.0.0.1:8000'
const PPE_OPTIONS = ['helmet', 'vest', 'boots', 'harness', 'gloves']

export default function ComplianceAgentStandalonePanel({
  checklist = [],
  auditTrail = [],
  onComplianceUpdated,
}) {
  const [zoneName, setZoneName] = useState('Zone B - Perimeter Scaffolding')
  const [workerId, setWorkerId] = useState('Worker #3 (Rajeev Sharma)')
  const [missingPpe, setMissingPpe] = useState(['helmet', 'harness'])
  const [timeAtRisk, setTimeAtRisk] = useState(45)
  const [tamperSim, setTamperSim] = useState(false)
  const [loading, setLoading] = useState(false)
  const [agentOutput, setAgentOutput] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')

  function togglePpe(item) {
    setMissingPpe((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    )
  }

  async function handleRunComplianceAgent(forceTamper = null) {
    const useTamper = forceTamper !== null ? forceTamper : tamperSim
    setLoading(true)
    setErrorMsg('')
    try {
      const res = await fetch(`${API_BASE}/agents/compliance/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          zone_name: zoneName,
          worker_id: workerId,
          missing_ppe: missingPpe,
          time_at_risk_minutes: Number(timeAtRisk),
          tamper_simulation: useTamper,
        }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setAgentOutput(data.agent_output)
      if (onComplianceUpdated) {
        onComplianceUpdated({
          auditTrail: data.recent_audit_trail,
          violations: data.recent_violations,
          savedViolations: data.saved_violations,
        })
      }
    } catch (err) {
      setErrorMsg(`Compliance Agent API unreachable (${err.message}).`)
    } finally {
      setLoading(false)
    }
  }

  const evalData = agentOutput?.evaluation

  return (
    <div className="space-y-8">
      {/* Standalone Compliance Agent Runner */}
      <section className="rounded-3xl border-2 border-slate-300 border-t-4 border-t-sky-600 bg-white p-6 sm:p-8 shadow-md space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-slate-200 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-sky-600 px-3 py-0.5 text-[11px] font-black text-white uppercase">
                AGENT 2 · COMPLIANCE AGENT (LANGGRAPH)
              </span>
              <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[11px] font-bold border border-emerald-300">
                OSHA 1926 &amp; ISO 45001 + SHA-256
              </span>
            </div>
            <h2 className="mt-2 text-xl font-black text-slate-900">
              Standalone Statutory Checklist Evaluator &amp; Tamper Recovery
            </h2>
            <p className="text-xs text-slate-600">
              Run the Compliance Agent independently on any PPE gap combination, inspect statutory fines, verify SHA-256 evidence hashes, or test the 5-step tamper recovery path.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3 text-xs">
          <div>
            <label className="font-black uppercase text-slate-600 block mb-1">Zone</label>
            <select
              value={zoneName}
              onChange={(e) => setZoneName(e.target.value)}
              className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-900"
            >
              <option value="Zone B - Perimeter Scaffolding">Zone B - Perimeter Scaffolding</option>
              <option value="Zone A - Tower Crane Sector">Zone A - Tower Crane Sector</option>
              <option value="Zone C - Ground Trench & Excavation">Zone C - Ground Trench &amp; Excavation</option>
              <option value="Zone D - Concrete Slab Cast Floor 6">Zone D - Concrete Slab Cast Floor 6</option>
            </select>
          </div>

          <div>
            <label className="font-black uppercase text-slate-600 block mb-1">Worker ID</label>
            <input
              type="text"
              value={workerId}
              onChange={(e) => setWorkerId(e.target.value)}
              className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-900"
            />
          </div>

          <div>
            <label className="font-black uppercase text-slate-600 block mb-1">
              Time at Risk: {timeAtRisk} minutes
            </label>
            <input
              type="range"
              min="5"
              max="180"
              step="5"
              value={timeAtRisk}
              onChange={(e) => setTimeAtRisk(Number(e.target.value))}
              className="w-full accent-sky-600 mt-2"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-black text-slate-700">Missing PPE Items:</span>
            {PPE_OPTIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => togglePpe(item)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold border-2 transition ${
                  missingPpe.includes(item)
                    ? 'bg-rose-600 text-white border-rose-700'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {item.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer mr-2">
              <input
                type="checkbox"
                checked={tamperSim}
                onChange={(e) => setTamperSim(e.target.checked)}
                className="accent-rose-600"
              />
              Simulate Hash Tamper
            </label>

            <button
              onClick={() => handleRunComplianceAgent(null)}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-black text-white border-2 border-sky-700 shadow disabled:opacity-50"
            >
              {loading ? <RefreshCw size={13} className="animate-spin" /> : <Play size={13} />}
              Run Compliance Agent
            </button>

            <button
              onClick={() => handleRunComplianceAgent(true)}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-black text-white border-2 border-rose-700 shadow disabled:opacity-50"
            >
              <ShieldAlert size={13} />
              Test Tamper &amp; Recovery
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-bold text-rose-800">
            {errorMsg}
          </div>
        )}

        {evalData && (
          <div className="grid gap-4 lg:grid-cols-2 rounded-2xl border-2 border-sky-300 bg-sky-50/40 p-4 text-xs">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-black text-slate-900">Evaluation Verdict: {evalData.compliance_result}</span>
                <span className="rounded-full bg-slate-900 text-amber-400 px-2.5 py-0.5 text-[10px] font-mono font-bold">
                  {evalData.overall_status}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                  <span className="text-[10px] text-slate-500 font-bold block">Checks Audited</span>
                  <span className="text-base font-black text-slate-900">{evalData.checks_evaluated}</span>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                  <span className="text-[10px] text-slate-500 font-bold block">Violations</span>
                  <span className="text-base font-black text-rose-700">{evalData.violations_count}</span>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                  <span className="text-[10px] text-slate-500 font-bold block">Penalty Est.</span>
                  <span className="text-base font-black text-amber-700">${evalData.total_statutory_penalty_estimate?.toLocaleString()}</span>
                </div>
              </div>

              {agentOutput.recovery_report && (
                <div className="rounded-xl border border-emerald-400 bg-emerald-50 p-3 space-y-1">
                  <p className="font-black text-emerald-900 flex items-center gap-1">
                    <CheckCircle2 size={13} /> {agentOutput.recovery_report.status}
                  </p>
                  {agentOutput.recovery_report.recovery_protocol_steps.map((s, i) => (
                    <p key={i} className="text-[11px] text-emerald-900">• {s}</p>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-black uppercase text-slate-700 block">LangGraph Execution Trace:</span>
              <div className="rounded-xl bg-slate-900 text-sky-300 p-3 font-mono text-[11px] space-y-1 max-h-44 overflow-y-auto">
                {(agentOutput.agent_trace || []).map((t, idx) => (
                  <div key={idx}>[{idx + 1}] {t}</div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* OSHA 1926 & ISO 45001 Checklist Matrix + SHA-256 Audit Trail */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-4">
          <h3 className="text-base font-black text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-3">
            <ShieldCheck size={18} className="text-sky-600" /> OSHA 1926 &amp; ISO 45001 Policy Checklist ({checklist.length})
          </h3>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 text-xs">
            {checklist.map((item) => (
              <div key={item.check_id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-sky-800">{item.check_id}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                    item.severity_tier === 'CRITICAL' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {item.severity_tier} · ${item.statutory_base_penalty?.toLocaleString()}
                  </span>
                </div>
                <p className="font-bold text-slate-900">{item.title}</p>
                <p className="text-[11px] text-slate-600">{item.standard} | {item.iso_clause}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-4">
          <h3 className="text-base font-black text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-3">
            <Lock size={18} className="text-emerald-600" /> Check-to-Evidence Cryptographic Audit Trail ({auditTrail.length})
          </h3>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 text-xs">
            {auditTrail.slice(0, 10).map((entry, idx) => (
              <div key={`${entry.check_id}-${idx}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-slate-900">{entry.check_id}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                    entry.verification_status?.includes('TAMPER') ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {entry.verification_status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-700">{entry.zone_name} · {entry.worker_id}</p>
                <p className="font-mono text-[10px] text-slate-500 break-all">SHA-256: {entry.evidence_hash}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
