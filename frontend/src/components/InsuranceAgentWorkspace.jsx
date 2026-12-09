import { useState } from 'react'
import {
  Award,
  CheckCircle2,
  FileText,
  Play,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react'

const API_BASE = 'http://127.0.0.1:8000'
const PPE_FLAGS = ['helmet', 'harness', 'vest', 'boots', 'gloves']

export default function InsuranceAgentWorkspace({
  claims = [],
  selectedClaim,
  onSelectClaim,
  onClaimsUpdated,
}) {
  const [zoneName, setZoneName] = useState('Zone B - Perimeter Scaffolding')
  const [workerId, setWorkerId] = useState('Worker #3 (Rajeev Sharma)')
  const [missingPpe, setMissingPpe] = useState(['helmet', 'harness'])
  const [headcount, setHeadcount] = useState(1)
  const [exposureHours, setExposureHours] = useState(1.5)
  const [isFallHazard, setIsFallHazard] = useState(true)
  const [isRepeatViolation, setIsRepeatViolation] = useState(false)
  const [simulateError, setSimulateError] = useState(false)

  const [loading, setLoading] = useState(false)
  const [agentOutput, setAgentOutput] = useState(null)
  const [copied, setCopied] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  function togglePpe(item) {
    setMissingPpe((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    )
  }

  async function handleRunInsuranceAgent(overrides = null) {
    setLoading(true)
    setErrorMsg('')
    const payload = overrides || {
      zone_name: zoneName,
      worker_id: workerId,
      missing_ppe: missingPpe,
      worker_headcount: Number(headcount),
      exposure_duration_hours: Number(exposureHours),
      is_fall_hazard: isFallHazard,
      is_repeat_violation: isRepeatViolation,
      simulate_underwriting_error: simulateError,
      persist_claim: true,
    }

    try {
      const res = await fetch(`${API_BASE}/agents/insurance/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setAgentOutput(data.agent_output)
      if (data.recent_claims && onClaimsUpdated) {
        onClaimsUpdated(data.recent_claims)
      }
      if (data.agent_output?.claim_summary && onSelectClaim) {
        onSelectClaim(data.agent_output.claim_summary)
      }
    } catch (err) {
      setErrorMsg(`Insurance Agent API unreachable (${err.message}).`)
    } finally {
      setLoading(false)
    }
  }

  // Derive active display metrics dynamically from latest Insurance Agent run or selected/first claim
  const activeClaim = selectedClaim || claims[0] || {}
  const expReport = agentOutput?.exposure_report
  const fin = expReport?.financial_breakdown || {}
  const layering = expReport?.policy_layering || {}
  const emr = expReport?.emr_impact_projection || {}

  const lss = expReport?.loss_severity_score ?? activeClaim.loss_severity_score ?? 78.5
  const severityTier = expReport?.severity_tier ?? activeClaim.severity_tier ?? 'HIGH EXPOSURE'
  const totalExposure = fin.total_estimated_financial_exposure ?? activeClaim.total_estimated_financial_exposure ?? 342500
  const deductible = layering.contractor_retained_loss ?? activeClaim.contractor_retained_loss ?? 50000
  const netInsurer = layering.net_insurer_exposure ?? activeClaim.net_insurer_exposure ?? 292500
  const projectedEmr = emr.projected_emr ?? activeClaim.projected_emr ?? 1.27
  const baselineEmr = emr.baseline_emr ?? 1.0

  const workersComp = fin.workers_comp_reserve ?? activeClaim.workers_comp_reserve ?? 140400
  const cglReserve = fin.cgl_third_party_reserve ?? activeClaim.cgl_third_party_reserve ?? 76440
  const legalReserve = fin.legal_defense_reserve ?? activeClaim.legal_defense_reserve ?? 70325
  const oshaPenalties = fin.statutory_osha_penalties ?? activeClaim.statutory_osha_penalties ?? 44102
  const stoppageLosses = fin.stoppage_and_delay_losses ?? Math.max(0, totalExposure - (workersComp + cglReserve + legalReserve + oshaPenalties))
  const threeYrHike = emr.three_year_cumulative_premium_hike ?? Math.round((projectedEmr - baselineEmr) * 285000 * 3)

  const pct = (val) => (totalExposure > 0 ? Math.min(100, Math.round((val / totalExposure) * 1000) / 10) : 0)

  const dossierMarkdown =
    agentOutput?.claim_summary?.claim_dossier_markdown ||
    activeClaim.claim_dossier_markdown ||
    ''

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header Banner + Dynamic KPIs */}
      <div className="rounded-3xl border-2 border-slate-300 border-t-4 border-t-indigo-600 bg-white p-6 sm:p-8 shadow-md space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-indigo-600 px-3 py-0.5 text-xs font-black text-white uppercase tracking-wider">
                AGENT 3 · INSURANCE AGENT (LANGGRAPH)
              </span>
              <span className="rounded-full bg-slate-100 text-slate-800 px-3 py-0.5 text-xs font-bold border border-slate-300">
                Actuarial Underwriting &amp; FNOL Claims
              </span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Actuarial Severity, Exposure Modeling &amp; Claim Documentation
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
              Standalone LangGraph Insurance Agent computing Loss Severity Scores, commercial policy SIR deductibles, EMR premium projections, and First Notice of Loss (FNOL) dossiers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() =>
                handleRunInsuranceAgent({
                  zone_name: 'Zone B - Perimeter Scaffolding',
                  worker_id: 'Worker #3 (Rajeev Sharma)',
                  missing_ppe: ['helmet', 'harness'],
                  worker_headcount: 1,
                  exposure_duration_hours: 1.5,
                  is_fall_hazard: true,
                  is_repeat_violation: false,
                  simulate_underwriting_error: false,
                  persist_claim: true,
                })
              }
              disabled={loading}
              className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-2 text-xs font-black text-slate-950 transition border-2 border-amber-600 shadow disabled:opacity-50"
            >
              <Play size={13} /> Preset 1: Scaffolding Fall Risk
            </button>

            <button
              onClick={() =>
                handleRunInsuranceAgent({
                  zone_name: 'Zone B - Perimeter Scaffolding',
                  worker_id: 'Worker #3 (Rajeev Sharma)',
                  missing_ppe: ['helmet', 'boots', 'harness'],
                  worker_headcount: 2,
                  exposure_duration_hours: 3.5,
                  is_fall_hazard: true,
                  is_repeat_violation: true,
                  simulate_underwriting_error: false,
                  persist_claim: true,
                })
              }
              disabled={loading}
              className="flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-black text-amber-400 transition border-2 border-slate-700 shadow disabled:opacity-50"
            >
              <Award size={13} /> Preset 2: Metro Tower Repeat Loss
            </button>

            <button
              onClick={() =>
                handleRunInsuranceAgent({
                  zone_name: zoneName,
                  worker_id: workerId,
                  missing_ppe: missingPpe,
                  worker_headcount: Number(headcount),
                  exposure_duration_hours: Number(exposureHours),
                  is_fall_hazard: isFallHazard,
                  is_repeat_violation: isRepeatViolation,
                  simulate_underwriting_error: true,
                  persist_claim: true,
                })
              }
              disabled={loading}
              className="flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-3.5 py-2 text-xs font-black text-white transition border-2 border-rose-700 shadow disabled:opacity-50"
            >
              <ShieldAlert size={13} /> Preset 3: Rate Feed Fallback
            </button>
          </div>
        </div>

        {/* Dynamic KPI Row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 border-t-2 border-slate-200 pt-6">
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4">
            <div className="text-slate-600 text-xs font-bold">Loss Severity Score</div>
            <div className="mt-2 text-2xl font-black text-rose-700">{Number(lss).toFixed(1)} / 100</div>
            <div className="text-[11px] font-bold text-rose-600 uppercase">{severityTier}</div>
          </div>

          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4">
            <div className="text-slate-600 text-xs font-bold">Total Estimated Exposure</div>
            <div className="mt-2 text-2xl font-black text-slate-900">${Math.round(totalExposure).toLocaleString()}</div>
            <div className="text-[11px] font-semibold text-slate-500">Gross Probable Loss</div>
          </div>

          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4">
            <div className="text-slate-600 text-xs font-bold">Contractor Retention (SIR)</div>
            <div className="mt-2 text-2xl font-black text-amber-700">${Math.round(deductible).toLocaleString()}</div>
            <div className="text-[11px] font-semibold text-slate-500">Per-Occurrence Deductible</div>
          </div>

          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4">
            <div className="text-slate-600 text-xs font-bold">Net Insurer Indemnity</div>
            <div className="mt-2 text-2xl font-black text-emerald-700">${Math.round(netInsurer).toLocaleString()}</div>
            <div className="text-[11px] font-semibold text-slate-500">Primary Commercial Layer</div>
          </div>

          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4">
            <div className="text-slate-600 text-xs font-bold">Projected EMR Rating</div>
            <div className="mt-2 text-2xl font-black text-indigo-700">{baselineEmr.toFixed(2)} ➔ {Number(projectedEmr).toFixed(2)}</div>
            <div className="text-[11px] font-bold text-rose-600">+{Math.round((projectedEmr - baselineEmr) * 100)}% Premium Factor</div>
          </div>
        </div>
      </div>

      {/* Standalone Insurance Agent Calculator & Trace */}
      <section className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h2 className="text-base font-black text-slate-900">Custom Underwriting &amp; Actuarial Runner</h2>
          <button
            onClick={() => handleRunInsuranceAgent(null)}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-black text-white shadow disabled:opacity-50"
          >
            {loading ? <RefreshCw size={13} className="animate-spin" /> : <Play size={13} />}
            Run Insurance Agent
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-4 text-xs">
          <div>
            <label className="font-bold text-slate-600 block mb-1">Zone</label>
            <select
              value={zoneName}
              onChange={(e) => setZoneName(e.target.value)}
              className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-2 font-bold"
            >
              <option value="Zone B - Perimeter Scaffolding">Zone B - Perimeter Scaffolding (1.8x)</option>
              <option value="Zone A - Tower Crane Sector">Zone A - Tower Crane Sector (1.5x)</option>
              <option value="Zone C - Ground Trench & Excavation">Zone C - Ground Trench &amp; Excavation (1.6x)</option>
              <option value="Zone D - Concrete Slab Cast Floor 6">Zone D - Concrete Slab Cast Floor 6 (1.3x)</option>
            </select>
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Workers Exposed</label>
            <input
              type="number"
              min="1"
              max="25"
              value={headcount}
              onChange={(e) => setHeadcount(Number(e.target.value))}
              className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-2 font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Exposure Hours</label>
            <input
              type="number"
              min="0.5"
              max="24"
              step="0.5"
              value={exposureHours}
              onChange={(e) => setExposureHours(Number(e.target.value))}
              className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-2 font-bold"
            />
          </div>
          <div className="flex flex-col justify-center gap-1.5 pt-2">
            <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={isFallHazard} onChange={(e) => setIsFallHazard(e.target.checked)} className="accent-indigo-600" />
              Elevation / Fall Hazard
            </label>
            <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={isRepeatViolation} onChange={(e) => setIsRepeatViolation(e.target.checked)} className="accent-rose-600" />
              Repeat Violation (2x OSHA)
            </label>
            <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={simulateError} onChange={(e) => setSimulateError(e.target.checked)} className="accent-amber-600" />
              Simulate Rate Feed Error
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-700">Violations Modeled:</span>
          {PPE_FLAGS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => togglePpe(item)}
              className={`rounded-xl px-3 py-1 font-bold border-2 ${
                missingPpe.includes(item) ? 'bg-indigo-600 text-white border-indigo-700' : 'bg-slate-50 text-slate-700 border-slate-300'
              }`}
            >
              {item.toUpperCase()}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-bold text-rose-800">{errorMsg}</div>
        )}

        {agentOutput && (
          <div className="rounded-xl bg-slate-900 text-indigo-300 p-3.5 font-mono text-[11px] space-y-1">
            <div className="text-amber-400 font-bold">
              LangGraph Insurance Agent Trace ({agentOutput.status}) — Claim {agentOutput.claim_summary?.claim_id}:
            </div>
            {(agentOutput.agent_trace || []).map((t, i) => (
              <div key={i}>[{i + 1}] {t}</div>
            ))}
          </div>
        )}
      </section>

      {/* Actuarial Reserves Breakdown + Commercial Policy Structure */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-4">
          <div className="flex items-center justify-between border-b-2 border-slate-200 pb-3">
            <h3 className="text-base font-black text-slate-900">Actuarial Financial Loss Reserves Allocation</h3>
            <span className="text-xs font-bold text-slate-500">Gross Total: ${Math.round(totalExposure).toLocaleString()}</span>
          </div>

          <div className="space-y-3 text-xs">
            {[
              { label: "Workers' Comp Medical & Indemnity Reserve", val: workersComp, bar: 'bg-rose-500' },
              { label: 'Commercial General Liability (CGL Third-Party)', val: cglReserve, bar: 'bg-amber-500' },
              { label: 'Legal Defense & Claims Investigation Reserve', val: legalReserve, bar: 'bg-indigo-500' },
              { label: 'Statutory OSHA Regulatory Penalties', val: oshaPenalties, bar: 'bg-purple-500' },
              { label: 'Jobsite Delay & Stoppage Cost Estimate', val: stoppageLosses, bar: 'bg-slate-500' },
            ].map((row) => (
              <div key={row.label}>
                <div className="flex justify-between font-bold text-slate-700 mb-1">
                  <span>{row.label} ({pct(row.val)}%)</span>
                  <span className="font-mono text-slate-900">${Number(row.val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full ${row.bar} rounded-full`} style={{ width: `${pct(row.val)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-4">
          <div className="flex items-center justify-between border-b-2 border-slate-200 pb-3">
            <h3 className="text-base font-black text-slate-900">Commercial Policy Structure &amp; Assumptions</h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 border border-slate-300">
              POL-CGL-2026-984210
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] font-bold text-slate-500">Named Insured</span>
              <p className="mt-0.5 font-bold text-slate-900">Apex Structural Constructors LLC</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] font-bold text-slate-500">Underwriting Carrier</span>
              <p className="mt-0.5 font-bold text-slate-900">Travelers / Zurich Syndicate</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] font-bold text-slate-500">CGL Occurrence Limit</span>
              <p className="mt-0.5 font-bold text-slate-900">$5,000,000.00</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] font-bold text-slate-500">Contractor Deductible (SIR)</span>
              <p className="mt-0.5 font-bold text-amber-700">$50,000.00 / Occur</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] font-bold text-slate-500">Statutory Workers' Comp</span>
              <p className="mt-0.5 font-bold text-slate-900">$1,000,000.00 Limit</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] font-bold text-slate-500">3-Yr Projected Premium Hike</span>
              <p className="mt-0.5 font-bold text-rose-700">+${Math.round(threeYrHike).toLocaleString()} Total</p>
            </div>
          </div>
        </div>
      </div>

      {/* FNOL Dossier Viewer & Claims History */}
      <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-md space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-black text-slate-900">Certified First Notice of Loss (FNOL) Incident Dossier</h2>
            <p className="text-xs text-slate-500">Automated, claim-ready documentation package submitted to underwriter &amp; claims adjuster</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                navigator.clipboard.writeText(dossierMarkdown)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
              className="flex items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-slate-50 hover:bg-slate-100 px-3.5 py-1.5 text-xs font-bold text-slate-800 transition shadow-sm"
            >
              {copied ? <CheckCircle2 size={13} className="text-emerald-600" /> : <FileText size={13} />}
              {copied ? 'Copied to Clipboard!' : 'Copy Claim Dossier'}
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-xl border-2 border-amber-600 bg-amber-500 hover:bg-amber-400 px-3.5 py-1.5 text-xs font-black text-slate-950 transition shadow"
            >
              Print / Export FNOL Packet
            </button>
          </div>
        </div>

        <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-6 font-mono text-xs leading-relaxed text-slate-800 overflow-x-auto whitespace-pre-wrap max-h-96 overflow-y-auto">
          {dossierMarkdown}
        </div>

        <div className="pt-4 border-t-2 border-slate-200">
          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Historical Insurance Claims Stored in Database ({claims.length})
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100 text-slate-700 font-bold text-[11px]">
                  <th className="py-2 px-3">Claim ID</th>
                  <th className="py-2 px-3">Incident Ref</th>
                  <th className="py-2 px-3">Monitored Zone</th>
                  <th className="py-2 px-3">Severity Score</th>
                  <th className="py-2 px-3">Total Exposure</th>
                  <th className="py-2 px-3">Net Insurer</th>
                  <th className="py-2 px-3">Projected EMR</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {claims.map((c) => (
                  <tr
                    key={c.claim_id}
                    onClick={() => onSelectClaim && onSelectClaim(c)}
                    className="hover:bg-amber-50 cursor-pointer transition"
                  >
                    <td className="py-2.5 px-3 font-mono font-bold text-amber-700">{c.claim_id}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">{c.incident_id}</td>
                    <td className="py-2.5 px-3 text-slate-800">{c.zone_name}</td>
                    <td className="py-2.5 px-3 font-bold text-rose-700">{c.loss_severity_score} / 100</td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">${c.total_estimated_financial_exposure?.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-emerald-700 font-bold">${c.net_insurer_exposure?.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-indigo-700 font-bold">{c.projected_emr}</td>
                    <td className="py-2.5 px-3">
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 border border-emerald-300">
                        {c.claim_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
