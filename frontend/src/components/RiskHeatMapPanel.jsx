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

const FALLBACK_ZONES = [
  {
    zone: 'Zone A - Tower Crane Sector',
    risk_indicator: 48,
    risk_level: 'Medium',
    color_tier: 'medium',
    incident_count: 2,
    ppe_violation_count: 5,
  },
  {
    zone: 'Zone B - Perimeter Scaffolding',
    risk_indicator: 86,
    risk_level: 'Critical',
    color_tier: 'critical',
    incident_count: 3,
    ppe_violation_count: 12,
  },
  {
    zone: 'Zone C - Ground Trench & Excavation',
    risk_indicator: 62,
    risk_level: 'High',
    color_tier: 'high',
    incident_count: 2,
    ppe_violation_count: 4,
  },
  {
    zone: 'Zone D - Concrete Slab Cast Floor 6',
    risk_indicator: 28,
    risk_level: 'Low',
    color_tier: 'low',
    incident_count: 1,
    ppe_violation_count: 2,
  },
]

export default function RiskHeatMapPanel() {
  const [zoneSummary, setZoneSummary] = useState(FALLBACK_ZONES)
  const [events, setEvents] = useState([])
  const [selectedZoneFilter, setSelectedZoneFilter] = useState('ALL')
  const [loading, setLoading] = useState(false)

  async function fetchHeatmap() {
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/risk/heatmap`)
      if (res.ok) {
        const data = await res.json()
        if (data.zone_summary?.length > 0) {
          setZoneSummary(data.zone_summary)
        }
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
    <section className="rounded-3xl border-2 border-slate-300 border-t-4 border-t-amber-500 bg-white p-6 shadow-sm space-y-5">
      {/* Simple Header + Color Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-slate-200 pb-4">
        <div>
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Flame size={20} className="text-rose-600" /> Zone Risk Heat Map
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Click any zone to view its recent safety alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold">
            <span className="rounded-full bg-rose-600 text-white px-2.5 py-0.5">Critical</span>
            <span className="rounded-full bg-orange-600 text-white px-2.5 py-0.5">High</span>
            <span className="rounded-full bg-amber-500 text-slate-950 px-2.5 py-0.5">Medium</span>
            <span className="rounded-full bg-emerald-600 text-white px-2.5 py-0.5">Low</span>
          </div>
          <button
            onClick={fetchHeatmap}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800 transition"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Distinct Color-Coded 4-Zone Heat Map Grid */}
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
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-black uppercase ${style.badge}`}>
                  {z.risk_level}
                </span>
                <span className="font-mono text-xl font-black">{z.risk_indicator}/100</span>
              </div>

              <h4 className="text-sm font-black leading-snug">{z.zone}</h4>

              <div className="h-2.5 w-full rounded-full bg-white/80 overflow-hidden border border-slate-300">
                <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${z.risk_indicator}%` }} />
              </div>

              <div className="flex items-center justify-between text-xs font-bold pt-1">
                <span>Incidents: {z.incident_count}</span>
                <span>PPE Gaps: {z.ppe_violation_count}</span>
              </div>
            </button>
          )
        })}
      </div>

      {/* Compact Recent Zone Events List (Clean & Simple) */}
      {filteredEvents.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
              Recent Zone Events ({Math.min(5, filteredEvents.length)} of {filteredEvents.length})
            </h4>
            {selectedZoneFilter !== 'ALL' && (
              <button
                onClick={() => setSelectedZoneFilter('ALL')}
                className="text-xs font-bold text-amber-800 hover:underline"
              >
                Show All Zones
              </button>
            )}
          </div>

          <div className="space-y-2">
            {filteredEvents.slice(0, 5).map((ev, idx) => (
              <div
                key={`${ev.incident_id}-${idx}`}
                className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono font-bold text-amber-800">{ev.incident_id}</span>
                  <span className="font-bold text-slate-900">{ev.zone}</span>
                  <span className="text-slate-600 hidden sm:inline">· {ev.details}</span>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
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
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
