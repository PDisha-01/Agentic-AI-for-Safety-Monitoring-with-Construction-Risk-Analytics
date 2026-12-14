import { useEffect, useState } from 'react'
import {
  Bot,
  CheckCircle2,
  Play,
  RefreshCw,
  ShieldAlert,
  Siren,
} from 'lucide-react'

import { API_BASE } from '../api'

export default function SafetyAgentRunnerPanel({ onNewEvent, onAlertsUpdated }) {
  const [zoneName, setZoneName] = useState('Zone B - Perimeter Scaffolding')
  const [loading, setLoading] = useState(false)
  const [activeScenario, setActiveScenario] = useState('')
  const [agentResult, setAgentResult] = useState(null)
  const [liveAlerts, setLiveAlerts] = useState([])
  const [errorMsg, setErrorMsg] = useState('')

  async function fetchLiveAlerts() {
    try {
      const res = await fetch(`${API_BASE}/safety/alerts?limit=10`)
      if (res.ok) {
        const data = await res.json()
        setLiveAlerts(data.alerts || [])
        if (onAlertsUpdated) onAlertsUpdated(data.alerts || [])
      }
    } catch {
      // backend optional
    }
  }

  useEffect(() => {
    fetchLiveAlerts()
  }, [])

  async function runSafetyScenario(scenario) {
    setLoading(true)
    setActiveScenario(scenario)
    setErrorMsg('')
    try {
      const res = await fetch(`${API_BASE}/agents/safety/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zone_name: zoneName, scenario }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setAgentResult(data.agent_output)
      if (data.recent_alerts) {
        setLiveAlerts(data.recent_alerts)
        if (onAlertsUpdated) onAlertsUpdated(data.recent_alerts)
      }
      if (onNewEvent && data.agent_output?.ppe_violation_events?.length > 0) {
        const evt = data.agent_output.ppe_violation_events[0]
        onNewEvent({
          ...evt,
          risk_level: (data.agent_output.risk_level || 'CRITICAL').toUpperCase(),
          status: 'STORED_IN_DATABASE',
        })
      }
    } catch (err) {
      setErrorMsg(`Safety Agent API unreachable (${err.message}).`)
    } finally {
      setLoading(false)
    }
  }

  async function handleAlertAction(alertId, newStatus) {
    try {
      const res = await fetch(`${API_BASE}/safety/alerts/${encodeURIComponent(alertId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      })
      if (res.ok) {
        fetchLiveAlerts()
      }
    } catch {
      // ignore offline
    }
  }

  return (
    <section className="rounded-3xl border-2 border-slate-300 border-t-4 border-t-amber-500 bg-white p-6 sm:p-8 shadow-md space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-amber-500 px-3 py-0.5 text-[11px] font-black text-slate-950 uppercase border border-amber-600">
              AGENT 1 · SAFETY &amp; SITE RISK AGENT (LANGGRAPH)
            </span>
            <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[11px] font-bold border border-emerald-300">
              Standalone Execution
            </span>
          </div>
          <h3 className="mt-2 text-lg font-black text-slate-900">
            Live Safety Agent Runner (YOLO11n PPE + Zone Behavior + Sensor Recovery)
          </h3>
          <p className="text-xs text-slate-600">
            Execute the LangGraph Safety Agent independently on any construction sector to detect missing PPE, issue alerts, and inspect its node-by-node trace.
          </p>
        </div>

        <div className="w-full sm:w-auto sm:min-w-[240px]">
          <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Target Sector</label>
          <select
            value={zoneName}
            onChange={(e) => setZoneName(e.target.value)}
            className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900"
          >
            <option value="Zone B - Perimeter Scaffolding">Zone B - Perimeter Scaffolding (1.8x)</option>
            <option value="Zone A - Tower Crane Sector">Zone A - Tower Crane Sector (1.5x)</option>
            <option value="Zone C - Ground Trench & Excavation">Zone C - Ground Trench &amp; Excavation (1.6x)</option>
            <option value="Zone D - Concrete Slab Cast Floor 6">Zone D - Concrete Slab Cast Floor 6 (1.3x)</option>
          </select>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          onClick={() => runSafetyScenario('unsafe')}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 border-2 border-amber-600 shadow transition disabled:opacity-50"
        >
          {loading && activeScenario === 'unsafe' ? <RefreshCw size={13} className="animate-spin" /> : <Play size={13} />}
          Run Live CV PPE Detection
        </button>

        <button
          onClick={() => runSafetyScenario('normal_safe')}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-black text-white border-2 border-emerald-700 shadow transition disabled:opacity-50"
        >
          <CheckCircle2 size={13} />
          Test Normal Safe Shift
        </button>

        <button
          onClick={() => runSafetyScenario('recurring_pattern')}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-black text-amber-400 border-2 border-slate-700 shadow transition disabled:opacity-50"
        >
          <Bot size={13} />
          Test Recurring Pattern
        </button>

        <button
          onClick={() => runSafetyScenario('error_recovery')}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-black text-white border-2 border-rose-700 shadow transition disabled:opacity-50"
        >
          <ShieldAlert size={13} />
          Test Sensor Outage &amp; Recovery
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-bold text-rose-800">
          {errorMsg}
        </div>
      )}

      {agentResult && (
        <div className="grid gap-4 lg:grid-cols-2 rounded-2xl border-2 border-amber-300 bg-amber-50/30 p-4">
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-black text-slate-900 uppercase">Safety Agent Output</span>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                agentResult.error_flag ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
              }`}>
                {agentResult.status}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                <span className="text-[10px] text-slate-500 font-bold block">Compliance</span>
                <span className="text-base font-black text-slate-900">{agentResult.compliance_rate}%</span>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                <span className="text-[10px] text-slate-500 font-bold block">Risk Score</span>
                <span className="text-base font-black text-rose-700">{agentResult.risk_score}/100</span>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                <span className="text-[10px] text-slate-500 font-bold block">Alerts Issued</span>
                <span className="text-base font-black text-amber-700">{agentResult.generated_alerts?.length || 0}</span>
              </div>
            </div>

            {agentResult.recovery_plan?.length > 0 && (
              <div className="rounded-xl bg-rose-50 border border-rose-300 p-3 space-y-1">
                <p className="font-black text-rose-800">Fail-Safe Sensor Recovery Protocol:</p>
                {agentResult.recovery_plan.map((step, i) => (
                  <p key={i} className="text-rose-900">{step}</p>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-black uppercase text-slate-700 block">LangGraph Execution Trace:</span>
            <div className="rounded-xl bg-slate-900 text-emerald-300 p-3 font-mono text-[11px] space-y-1 max-h-44 overflow-y-auto">
              {(agentResult.agent_trace || []).map((t, idx) => (
                <div key={idx}>[{idx + 1}] {t}</div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live SQLite Alerts Queue */}
      {liveAlerts.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Siren size={14} className="text-rose-600" /> Live Database Safety Alerts ({liveAlerts.length})
            </h4>
            <button onClick={fetchLiveAlerts} className="text-[11px] font-bold text-amber-700 hover:underline">
              Refresh Queue
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {liveAlerts.slice(0, 4).map((al) => (
              <div key={al.alert_id} className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-amber-800">{al.alert_id}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      al.status === 'RESOLVED' ? 'bg-emerald-100 text-emerald-800' : al.status === 'ACKNOWLEDGED' ? 'bg-amber-100 text-amber-900' : 'bg-rose-600 text-white'
                    }`}>
                      {al.status}
                    </span>
                  </div>
                  <p className="font-bold text-slate-900 mt-1">{al.violation_details}</p>
                  <p className="text-[11px] text-slate-600">{al.zone_name}</p>
                </div>
                {al.status !== 'RESOLVED' && (
                  <div className="flex items-center gap-2 pt-1">
                    {al.status === 'ACTIVE' && (
                      <button
                        onClick={() => handleAlertAction(al.alert_id, 'ACKNOWLEDGED')}
                        className="rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 px-2.5 py-1 text-[10px] font-black"
                      >
                        Acknowledge
                      </button>
                    )}
                    <button
                      onClick={() => handleAlertAction(al.alert_id, 'RESOLVED')}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 text-[10px] font-black"
                    >
                      Resolve
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
