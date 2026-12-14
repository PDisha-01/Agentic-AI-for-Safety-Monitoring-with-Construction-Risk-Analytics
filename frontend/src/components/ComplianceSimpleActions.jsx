import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react'

const GEAR_CHOICES = [
  'Hard Hat',
  'Safety Vest',
  'Safety Harness',
  'Safety Boots',
  'Gloves',
]

const SITE_LEGAL_RULES = [
  {
    id: 'RULE-1',
    title: 'Rule 1 · Hard Hat Protection',
    category: 'Site & Legal Safety Rule',
    summary: 'Every worker must wear a hard hat in active construction zones.',
    matchKeywords: ['helmet', 'hard hat'],
  },
  {
    id: 'RULE-2',
    title: 'Rule 2 · High-Visibility Safety Vest',
    category: 'Site Safety Rule',
    summary: 'Reflective vest is mandatory near cranes, trucks, and moving machinery.',
    matchKeywords: ['vest', 'high-vis'],
  },
  {
    id: 'RULE-3',
    title: 'Rule 3 · Elevated Work Harness',
    category: 'Legal Fall Safety Rule',
    summary: 'Safety harness and lanyard tie-off are required above 6 feet on scaffolding.',
    matchKeywords: ['harness', 'lanyard'],
  },
  {
    id: 'RULE-4',
    title: 'Rule 4 · Trench Shoring & Protective Boots',
    category: 'Legal Excavation Rule',
    summary: 'Steel-toe boots and trench wall support are required in all digging areas.',
    matchKeywords: ['boots', 'shoring'],
  },
  {
    id: 'RULE-5',
    title: 'Rule 5 · Hand, Eye & Rebar Protection',
    category: 'Site Safety Rule',
    summary: 'Safety gloves, glasses, and protective rebar caps are required during concrete work.',
    matchKeywords: ['gloves', 'eyewear', 'glasses', 'rebar'],
  },
]

export default function ComplianceSimpleActions({
  m3InspectResult,
  m3InspectZone,
  onLogViolation,
}) {
  // 1. Log Violation State
  const [workerName, setWorkerName] = useState('Worker #3 (Rajeev Sharma)')
  const [zoneName, setZoneName] = useState(m3InspectZone || 'Zone B - Perimeter Scaffolding')
  const [missingGear, setMissingGear] = useState(['Hard Hat', 'Safety Harness'])
  const [violationNote, setViolationNote] = useState('Observed working near edge without safety harness and hard hat.')
  const [logSuccess, setLogSuccess] = useState('')

  // 2. Formal Notice / Warning State
  const [noticeType, setNoticeType] = useState('Formal Safety Warning')
  const [noticeMessage, setNoticeMessage] = useState('Please wear all required safety gear and report to the site supervisor before continuing work.')
  const [issuedNotices, setIssuedNotices] = useState([
    {
      notice_id: 'NOT-2026-104',
      worker: 'Worker #3 (Rajeev Sharma)',
      zone: 'Zone B - Perimeter Scaffolding',
      type: 'Formal Safety Warning',
      message: 'Missing hard hat and harness tie-off during scaffolding shift.',
      issued_at: '10:30 AM',
      status: 'Issued to Worker',
    },
    {
      notice_id: 'NOT-2026-102',
      worker: 'Worker #4 (Amit Verma)',
      zone: 'Zone C - Ground Trench & Excavation',
      type: 'Written Safety Notice',
      message: 'Trench shoring support check required before re-entering excavation.',
      issued_at: '09:15 AM',
      status: 'Issued to Worker',
    },
  ])

  function toggleGear(item) {
    setMissingGear((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    )
  }

  function handleLogViolationAndNotice(alsoIssueNotice) {
    const zoneTag = zoneName.includes('Zone A')
      ? 'CRAN'
      : zoneName.includes('Zone C')
      ? 'TREN'
      : zoneName.includes('Zone D')
      ? 'CONC'
      : 'SCAF'
    const randNum = Math.floor(1000 + Math.random() * 9000)
    const newRecord = {
      violation_id: `VIO-2026-${zoneTag}-${randNum}`,
      incident_id: `INC-2026-${zoneTag}-${randNum}`,
      zone_name: zoneName,
      worker_id: workerName.trim() || 'Worker #1',
      missing_ppe: missingGear.length > 0 ? missingGear : ['Safety Check'],
      mandatory_ppe: ['Hard Hat', 'Safety Vest', 'Safety Boots'],
      equipped_ppe: [],
      compliance_result: missingGear.length > 0 ? 'VIOLATION' : 'PASS',
      time_at_risk_minutes: 30,
      risk_escalation_factor: 1.2,
      remedial_directive: violationNote.trim() || 'Ensure all mandatory safety gear is worn.',
      photo_name: m3InspectResult?.photo_name || 'supervisor_log_entry',
      photo_size: 'Logged Entry',
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
    }

    if (onLogViolation) {
      onLogViolation(newRecord)
    }

    if (alsoIssueNotice) {
      const newNotice = {
        notice_id: `NOT-2026-${Math.floor(200 + Math.random() * 799)}`,
        worker: workerName.trim() || 'Worker #1',
        zone: zoneName,
        type: noticeType,
        message: `${noticeMessage} (Missing: ${missingGear.join(', ') || 'Safety gear'})`,
        issued_at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: 'Issued to Worker',
      }
      setIssuedNotices((prev) => [newNotice, ...prev])
      setLogSuccess(`Violation logged (${newRecord.violation_id}) and formal notice issued (${newNotice.notice_id}).`)
    } else {
      setLogSuccess(`Violation logged into ledger (${newRecord.violation_id}).`)
    }
    setTimeout(() => setLogSuccess(''), 4500)
  }

  function handleIssueNoticeOnly(e) {
    e.preventDefault()
    const newNotice = {
      notice_id: `NOT-2026-${Math.floor(200 + Math.random() * 799)}`,
      worker: workerName.trim() || 'Worker #1',
      zone: zoneName,
      type: noticeType,
      message: noticeMessage.trim() || 'Safety compliance reminder issued.',
      issued_at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'Issued to Worker',
    }
    setIssuedNotices((prev) => [newNotice, ...prev])
    setLogSuccess(`Formal notice ${newNotice.notice_id} issued to ${newNotice.worker}.`)
    setTimeout(() => setLogSuccess(''), 4000)
  }

  // Combine audited photo missing items + selected missing gear for live rule checking
  const activeMissingLower = [
    ...(m3InspectResult?.missing_mandatory_items || []),
    ...missingGear,
  ].map((s) => s.toLowerCase())

  return (
    <section className="space-y-6">
      {/* Main Header */}
      <div className="rounded-3xl border-2 border-slate-300 border-t-4 border-t-amber-500 bg-white p-6 sm:p-8 shadow-md space-y-6">
        <div className="border-b-2 border-slate-200 pb-4">
          <h2 className="text-2xl font-black text-slate-900">
            Simple Compliance Actions
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Record missing safety gear, send a formal warning or notice to the worker, and verify rules in plain language.
          </p>
        </div>

        {logSuccess && (
          <div className="rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-4 text-sm font-bold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            <span>{logSuccess}</span>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* CARD 1 */}
          <div className="rounded-2xl border-2 border-slate-300 bg-slate-50 p-5 space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="space-y-3 text-sm">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">Worker Name</label>
                  <input
                    type="text"
                    value={workerName}
                    onChange={(e) => setWorkerName(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">Work Zone</label>
                  <select
                    value={zoneName}
                    onChange={(e) => setZoneName(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:border-amber-500"
                  >
                    <option value="Zone B - Perimeter Scaffolding">Zone B - Perimeter Scaffolding</option>
                    <option value="Zone A - Tower Crane Sector">Zone A - Tower Crane Sector</option>
                    <option value="Zone C - Ground Trench & Excavation">Zone C - Ground Trench &amp; Excavation</option>
                    <option value="Zone D - Floor 6 Concrete Pour Slab">Zone D - Floor 6 Concrete Pour Slab</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">Missing Safety Gear</label>
                  <div className="flex flex-wrap gap-1.5">
                    {GEAR_CHOICES.map((gear) => {
                      const active = missingGear.includes(gear)
                      return (
                        <button
                          key={gear}
                          type="button"
                          onClick={() => toggleGear(gear)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold border transition ${
                            active
                              ? 'bg-rose-600 text-white border-rose-700'
                              : 'bg-white text-slate-700 border-slate-300 hover:border-amber-500'
                          }`}
                        >
                          {gear}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">Violation Notes</label>
                  <textarea
                    rows={2}
                    value={violationNote}
                    onChange={(e) => setViolationNote(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => handleLogViolationAndNotice(false)}
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 border-2 border-amber-600 py-2.5 text-sm font-black text-slate-950 transition shadow-sm"
              >
                Log Violation Only
              </button>
              <button
                type="button"
                onClick={() => handleLogViolationAndNotice(true)}
                className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 py-2.5 text-sm font-black text-amber-400 transition shadow-sm"
              >
                Log Violation &amp; Issue Warning
              </button>
            </div>
          </div>

          {/* CARD 2 */}
          <div className="rounded-2xl border-2 border-slate-300 bg-slate-50 p-5 space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <form onSubmit={handleIssueNoticeOnly} className="space-y-3 text-sm">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">Notice Type</label>
                  <select
                    value={noticeType}
                    onChange={(e) => setNoticeType(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:border-amber-500"
                  >
                    <option value="Formal Safety Warning">Formal Safety Warning</option>
                    <option value="Written Safety Notice">Written Safety Notice</option>
                    <option value="Work Hold Notice">Work Hold Notice</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">Notice Message</label>
                  <textarea
                    rows={2}
                    value={noticeMessage}
                    onChange={(e) => setNoticeMessage(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-rose-600 hover:bg-rose-500 border-2 border-rose-700 py-2.5 text-sm font-black text-white transition shadow-sm"
                >
                  Issue Formal Notice
                </button>
              </form>

              <div className="space-y-2 pt-2 border-t border-slate-200">
                <p className="text-xs font-black uppercase text-slate-700">
                  Issued Notices &amp; Warnings ({issuedNotices.length})
                </p>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {issuedNotices.map((n) => (
                    <div key={n.notice_id} className="rounded-xl border border-slate-300 bg-white p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-black text-rose-700">{n.notice_id}</span>
                        <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                          {n.type}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-900">{n.worker} · {n.zone}</p>
                      <p className="text-xs text-slate-700 leading-snug">{n.message}</p>
                      <div className="flex justify-between text-[11px] text-slate-500 pt-1">
                        <span>{n.status}</span>
                        <span>{n.issued_at}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* CARD 3 */}
          <div className="rounded-2xl border-2 border-slate-300 bg-slate-50 p-5 space-y-4">
            <div className="space-y-2.5">
              {SITE_LEGAL_RULES.map((rule) => {
                const violated = rule.matchKeywords.some((kw) =>
                  activeMissingLower.some((missing) => missing.includes(kw))
                )
                return (
                  <div
                    key={rule.id}
                    className={`rounded-xl border-2 p-3.5 space-y-1 ${
                      violated
                        ? 'border-rose-300 bg-rose-50'
                        : 'border-emerald-300 bg-emerald-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-slate-900">{rule.title}</span>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-black ${
                        violated
                          ? 'bg-rose-600 text-white'
                          : 'bg-emerald-600 text-white'
                      }`}>
                        {violated ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
                        {violated ? 'RULE BROKEN' : 'PASS'}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-600">{rule.category}</p>
                    <p className="text-xs text-slate-800 leading-relaxed">{rule.summary}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
