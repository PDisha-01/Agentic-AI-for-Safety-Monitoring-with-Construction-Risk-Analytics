import { useEffect, useState } from 'react'
import { Flame, RefreshCw } from 'lucide-react'
import { API_BASE } from '../api'

const COLOR_STYLES = {
  critical: {
    card: 'border-rose-500 bg-rose-50 text-rose-950',
    badge: 'bg-rose-600 text-white',
    bar: 'bg-rose-600',
  },
  high: {
    card: 'border-orange-500 bg-orange-50 text-orange-950',
    badge: 'bg-orange-600 text-white',
    bar: 'bg-orange-500',
  },
  medium: {
    card: 'border-amber-500 bg-amber-50 text-amber-950',
    badge: 'bg-amber-500 text-slate-950',
    bar: 'bg-amber-500',
  },
  low: {
    card: 'border-emerald-500 bg-emerald-50 text-emerald-950',
    badge: 'bg-emerald-600 text-white',
    bar: 'bg-emerald-600',
  },
}

export default function RiskHeatMapPanel() {
  const [zoneSummary, setZoneSummary] = useState([])
  const [events, setEvents] = useState([])
  const [selectedZoneFilter, setSelectedZoneFilter] = useState('ALL')
  const [loading, setLoading] = useState(false)

  async function fetchHeatmap() {
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/risk/heatmap`)
      if (res.ok) {
        const data = await res.json()
        setZoneSummary(data.zone_summary || [])
        setEvents(data.events || [])
      }
    } catch {
      // keep existing state if backend offline
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHeatmap()
  }, [])

  const filteredEvents =
    selectedZoneFilter === 'ALL'
      ? events
      : events.filter((e) => e.zone === selectedZoneFilter)

  return (
    <section className="rounded-3xl border-2 border-slate-300 border-t-4 border-t-rose-500 bg-white p-6 shadow-md space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-slate-200 pb-4">
        <div>
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Flame size={20} className="text-rose-600" /> Construction Site Risk Heat Map (Grouped by Zone)
          </h3>
          <p className="text-xs text-slate-600">
            Aggregates safety incidents and PPE violations by zone, calculates each zone&apos;s Risk Indicator, and highlights severity in distinct colors.
          </p>
        </div>

        <button
          onClick={fetchHeatmap}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-800 transition"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh Heat Map
        </button>
      </div>

      {/* Color-Coded Zone Heat Map Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {zoneSummary.map((z) => {
          const style = COLOR_STYLES[z.color_tier] || COLOR_STYLES.low
          return (
            <button
              key={z.zone}
              type="button"
              onClick={() => setSelectedZoneFilter(selectedZoneFilter === z.zone ? 'ALL' : z.zone)}
              className={`rounded-2xl border-2 p-4 text-left transition shadow-sm hover:shadow-md space-y-3 ${style.card} ${
                selectedZoneFilter === z.zone ? 'ring-2 ring-slate-900' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${style.badge}`}>
                  {z.risk_level}
                </span>
                <span className="font-mono text-lg font-black">{z.risk_indicator}/100</span>
              </div>

              <h4 className="text-sm font-black leading-snug">{z.zone}</h4>

              <div className="h-2.5 w-full rounded-full bg-white/80 overflow-hidden border border-slate-300">
                <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${z.risk_indicator}%` }} />
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold pt-1">
                <div className="rounded-lg bg-white/80 px-2 py-1">
                  Incidents: <span className="font-black">{z.incident_count}</span>
                </div>
                <div className="rounded-lg bg-white/80 px-2 py-1">
                  PPE Violations: <span className="font-black">{z.ppe_violation_count}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                {z.critical_count > 0 && <span className="rounded bg-rose-600 text-white px-1.5 py-0.5">Critical: {z.critical_count}</span>}
                {z.high_count > 0 && <span className="rounded bg-orange-600 text-white px-1.5 py-0.5">High: {z.high_count}</span>}
                {z.medium_count > 0 && <span className="rounded bg-amber-500 text-slate-950 px-1.5 py-0.5">Med: {z.medium_count}</span>}
                {z.low_count > 0 && <span className="rounded bg-emerald-600 text-white px-1.5 py-0.5">Low: {z.low_count}</span>}
              </div>
            </button>
          )
        })}
      </div>

      {/* Incident & PPE Violation Records Grouped Feed */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
            Site Analytics Event Feed ({filteredEvents.length} records{selectedZoneFilter !== 'ALL' ? ` in ${selectedZoneFilter}` : ''})
          </h4>
          {selectedZoneFilter !== 'ALL' && (
            <button
              onClick={() => setSelectedZoneFilter('ALL')}
              className="text-xs font-bold text-amber-700 hover:underline"
            >
              Show All Zones
            </button>
          )}
        </div>

        <div className="overflow-x-auto rounded-2xl border-2 border-slate-200 max-h-72 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 font-black uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Incident_ID</th>
                <th className="py-2.5 px-3">Event Type</th>
                <th className="py-2.5 px-3">Project ID</th>
                <th className="py-2.5 px-3">Zone</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredEvents.slice(0, 20).map((ev, idx) => (
                <tr key={`${ev.incident_id}-${idx}`} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-mono font-bold text-amber-800">{ev.incident_id}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-800">{ev.event_type}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-600">{ev.project_id}</td>
                  <td className="py-2.5 px-3 font-bold text-slate-900">{ev.zone}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-600">{ev.date}</td>
                  <td className="py-2.5 px-3">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${
                      ev.severity === 'Critical'
                        ? 'bg-rose-600 text-white'
                        : ev.severity === 'High'
                        ? 'bg-orange-500 text-white'
                        : ev.severity === 'Medium'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-emerald-600 text-white'
                    }`}>
                      {ev.severity}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
