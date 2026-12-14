import { useMemo, useRef, useState } from 'react'
import {
  Bell,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Droplet,
  FileText,
  History,
  LogOut,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Send,
  User as UserIcon,
  Users,
  Wrench,
} from 'lucide-react'

function CircularRing({ percent, label, sublabel, color = '#10b981' }) {
  const safePercent = Math.max(0, Math.min(100, Math.round(percent)))
  const radius = 38
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (safePercent / 100) * circumference

  return (
    <div className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm flex items-center gap-4">
      <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="9"
          />
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500"
          />
        </svg>
        <span className="absolute text-lg font-black text-slate-900">{safePercent}%</span>
      </div>
      <div>
        <p className="text-xs font-black uppercase tracking-wider text-slate-500">{label}</p>
        <p className="text-sm font-bold text-slate-900 mt-0.5">{sublabel}</p>
      </div>
    </div>
  )
}

export default function WorkerPortalDashboard({
  user,
  submittedReports = [],
  profileReportType,
  setProfileReportType,
  profileReportSeverity,
  setProfileReportSeverity,
  profileReportNotes,
  setProfileReportNotes,
  isSubmittingProfileReport,
  workerReportSuccessMsg,
  handleSubmitProfileReport,
  editingProfile,
  setEditingProfile,
  editDesignation,
  setEditDesignation,
  editMobile,
  setEditMobile,
  editBloodGroup,
  setEditBloodGroup,
  editShift,
  setEditShift,
  handleSaveOwnProfile,
  profileSaveMsg,
  onSwitchAccount,
  onLogout,
}) {
  const entryNotesRef = useRef(null)
  const assignedSector = user?.assigned_sector || 'Zone B — Perimeter Scaffolding (Level 7)'

  // Personal Daily To-Do List (Scoped to User Role & Shift)
  const [tasks, setTasks] = useState([
    { id: 1, title: 'Wear Hard Hat & High-Visibility Vest', time: '07:00 AM', done: true },
    { id: 2, title: 'Attend Morning Toolbox Briefing', time: '07:15 AM', done: true },
    { id: 3, title: 'Inspect Safety Harness & Anchor Clips', time: '07:30 AM', done: false },
    { id: 4, title: `Check Safety Signs in ${assignedSector.split('—')[0].trim()}`, time: '10:15 AM', done: false },
    { id: 5, title: 'Submit End-of-Shift Safety Entry', time: '03:15 PM', done: false },
  ])
  const [newTaskText, setNewTaskText] = useState('')

  // Assigned Alerts (Scoped Strictly to This User's Assigned Sector)
  const [assignedAlerts, setAssignedAlerts] = useState([
    {
      id: 'AL-101',
      title: 'Harness Clip Verification Reminder',
      sector: assignedSector,
      level: 'HIGH',
      time: '15 mins ago',
      acknowledged: false,
    },
    {
      id: 'AL-102',
      title: 'Mid-Shift Gear Check Scheduled',
      sector: assignedSector,
      level: 'NORMAL',
      time: '1 hr ago',
      acknowledged: true,
    },
  ])

  // Personal Recent Activity Feed
  const [activityLog, setActivityLog] = useState([
    { id: 'act-1', text: 'Completed: Morning Toolbox Briefing', time: '07:15 AM', kind: 'task' },
    { id: 'act-2', text: 'Signed in for shift', time: '07:00 AM', kind: 'auth' },
  ])

  const completedTasks = tasks.filter((t) => t.done).length
  const taskPercent = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0
  const pendingAlertsCount = assignedAlerts.filter((a) => !a.acknowledged).length
  const personalProgressPercent = useMemo(() => {
    const alertScore = assignedAlerts.length > 0
      ? ((assignedAlerts.length - pendingAlertsCount) / assignedAlerts.length) * 100
      : 100
    return Math.round(taskPercent * 0.7 + alertScore * 0.3)
  }, [taskPercent, assignedAlerts.length, pendingAlertsCount])

  function toggleTask(taskId) {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t
        const nextDone = !t.done
        setActivityLog((logs) => [
          {
            id: `act-${Date.now()}`,
            text: `${nextDone ? 'Completed' : 'Reopened'}: ${t.title}`,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            kind: 'task',
          },
          ...logs,
        ].slice(0, 8))
        return { ...t, done: nextDone }
      })
    )
  }

  function handleAddTask(e) {
    e.preventDefault()
    const clean = newTaskText.trim()
    if (!clean) return
    setTasks((prev) => [
      ...prev,
      { id: Date.now(), title: clean, time: 'Today', done: false },
    ])
    setNewTaskText('')
  }

  function handleCompleteNextTask() {
    const next = tasks.find((t) => !t.done)
    if (next) toggleTask(next.id)
  }

  function acknowledgeAlert(alertId) {
    setAssignedAlerts((prev) =>
      prev.map((a) => {
        if (a.id !== alertId || a.acknowledged) return a
        setActivityLog((logs) => [
          {
            id: `act-${Date.now()}`,
            text: `Acknowledged Alert: ${a.title}`,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            kind: 'alert',
          },
          ...logs,
        ].slice(0, 8))
        return { ...a, acknowledged: true }
      })
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* HEADER + QUICK-ACTION SHORTCUTS */}
      <div className="rounded-3xl border-2 border-slate-300 border-t-4 border-t-amber-500 bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-amber-500 border-2 border-amber-600 flex items-center justify-center text-slate-950 font-black text-2xl shadow-sm">
              {user?.full_name?.charAt(0) || 'W'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  {user?.full_name || 'Rajeev Sharma'}
                </h2>
                <span className="rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 text-xs font-bold">
                  {user?.designation || user?.role || 'Field Worker'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 font-medium mt-0.5">
                {assignedSector} · {user?.shift || 'Morning Shift (07:00 AM - 03:30 PM)'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSwitchAccount}
              className="flex items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition"
            >
              <Users size={14} /> Switch Account
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1.5 rounded-xl border-2 border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 transition"
            >
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </div>

        {/* Quick-Action Shortcuts Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200">
          <span className="text-xs font-black uppercase text-slate-500 mr-1">Quick Actions:</span>
          <button
            type="button"
            onClick={handleCompleteNextTask}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 text-xs font-black transition shadow-sm"
          >
            ✓ Complete Next Task
          </button>
          <button
            type="button"
            onClick={() => entryNotesRef.current?.focus()}
            className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 border border-amber-600 px-3.5 py-1.5 text-xs font-black transition shadow-sm"
          >
            + Submit Safety Entry
          </button>
          <button
            type="button"
            onClick={() => {
              setEditMobile(user?.mobile_no || '+91 98765 43210')
              setEditBloodGroup(user?.blood_group || 'O+')
              setEditShift(user?.shift || 'Morning Shift (07:00 AM - 03:30 PM)')
              setEditDesignation(user?.designation || user?.role || '')
              setEditingProfile((v) => !v)
            }}
            className="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 px-3.5 py-1.5 text-xs font-bold transition"
          >
            ✎ {editingProfile ? 'Close Profile Edit' : 'Edit Profile'}
          </button>
        </div>
      </div>

      {/* ROW 1: CIRCULAR PROGRESS GRAPHS & SIMPLE NUMBERS */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CircularRing
          percent={taskPercent}
          label="Daily Tasks"
          sublabel={`${completedTasks} of ${tasks.length} Completed`}
          color="#f59e0b"
        />

        <CircularRing
          percent={personalProgressPercent}
          label="Personal Progress"
          sublabel="Shift Readiness Score"
          color="#10b981"
        />

        <div className="rounded-2xl border-2 border-slate-300 bg-white p-5 shadow-sm flex flex-col justify-center">
          <p className="text-xs font-black uppercase tracking-wider text-slate-500">Assigned Alerts</p>
          <p className={`text-3xl font-black mt-1 ${pendingAlertsCount > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
            {pendingAlertsCount}
          </p>
          <p className="text-xs font-bold text-slate-600 mt-1">
            {pendingAlertsCount > 0 ? 'Waiting acknowledgment' : 'All alerts acknowledged'}
          </p>
        </div>

        <div className="rounded-2xl border-2 border-slate-300 bg-white p-5 shadow-sm flex flex-col justify-center">
          <p className="text-xs font-black uppercase tracking-wider text-slate-500">My Submitted Entries</p>
          <p className="text-3xl font-black text-amber-700 mt-1">{submittedReports.length}</p>
          <p className="text-xs font-bold text-slate-600 mt-1">Logged for your shift</p>
        </div>
      </div>

      {/* COLLAPSIBLE EDIT PROFILE FORM (ONLY PERMITTED FIELDS) */}
      {profileSaveMsg && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
          {profileSaveMsg}
        </div>
      )}

      {editingProfile && (
        <form onSubmit={handleSaveOwnProfile} className="rounded-2xl border-2 border-amber-400 bg-amber-50/40 p-5 grid gap-3 sm:grid-cols-4 text-xs">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Designation</label>
            <input
              type="text"
              value={editDesignation}
              onChange={(e) => setEditDesignation(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Mobile Number</label>
            <input
              type="text"
              value={editMobile}
              onChange={(e) => setEditMobile(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Blood Group</label>
            <select
              value={editBloodGroup}
              onChange={(e) => setEditBloodGroup(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold"
            >
              {['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'].map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Shift</label>
            <select
              value={editShift}
              onChange={(e) => setEditShift(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold"
            >
              <option value="Morning Shift (07:00 AM - 03:30 PM)">Morning Shift (07:00 AM - 03:30 PM)</option>
              <option value="Afternoon Shift (03:30 PM - 11:30 PM)">Afternoon Shift (03:30 PM - 11:30 PM)</option>
              <option value="Night Shift (11:30 PM - 07:00 AM)">Night Shift (11:30 PM - 07:00 AM)</option>
            </select>
          </div>
          <div className="sm:col-span-4 flex justify-end">
            <button type="submit" className="rounded-xl bg-amber-500 hover:bg-amber-400 border-2 border-amber-600 px-5 py-2 font-black text-slate-950">
              Save Profile Changes
            </button>
          </div>
        </form>
      )}

      {/* ROW 2: CORE TASK-FOCUSED WORKSPACE */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* LEFT COLUMN: PERSONAL TO-DO LIST & ASSIGNED ALERTS */}
        <div className="space-y-6">
          {/* Personal To-Do List */}
          <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <CheckCircle2 size={18} className="text-amber-600" /> My Daily To-Do List
              </h3>
              <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-xs font-black text-amber-900">
                {completedTasks}/{tasks.length} Done
              </span>
            </div>

            <div className="space-y-2">
              {tasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => toggleTask(task.id)}
                  className={`w-full text-left rounded-xl border-2 p-3 flex items-center justify-between gap-3 transition ${
                    task.done
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-slate-200 bg-slate-50 hover:border-amber-400'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`h-5 w-5 rounded-md flex items-center justify-center border-2 text-xs font-black ${
                      task.done
                        ? 'bg-emerald-600 border-emerald-700 text-white'
                        : 'bg-white border-slate-400 text-transparent'
                    }`}>
                      ✓
                    </span>
                    <span className={`text-sm font-bold ${task.done ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                      {task.title}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-500 shrink-0">{task.time}</span>
                </button>
              ))}
            </div>

            <form onSubmit={handleAddTask} className="flex gap-2 pt-1">
              <input
                type="text"
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                placeholder="Add personal daily task..."
                className="flex-1 rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-black flex items-center gap-1"
              >
                <Plus size={14} /> Add
              </button>
            </form>
          </div>

          {/* Assigned Alerts (Scoped Only to This Worker's Zone) */}
          <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <Bell size={18} className="text-rose-600" /> My Assigned Alerts
              </h3>
              <span className="text-xs font-bold text-slate-500">Zone Scoped</span>
            </div>

            <div className="space-y-2.5">
              {assignedAlerts.map((al) => (
                <div
                  key={al.id}
                  className={`rounded-xl border-2 p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                    al.acknowledged
                      ? 'border-slate-200 bg-slate-50'
                      : 'border-rose-300 bg-rose-50/70'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black text-amber-800">{al.id}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                        al.level === 'HIGH' ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-800'
                      }`}>
                        {al.level}
                      </span>
                      <span className="text-xs text-slate-500">{al.time}</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900 mt-1">{al.title}</p>
                    <p className="text-xs text-slate-600">{al.sector}</p>
                  </div>

                  {!al.acknowledged ? (
                    <button
                      type="button"
                      onClick={() => acknowledgeAlert(al.id)}
                      className="rounded-xl bg-amber-500 hover:bg-amber-400 border border-amber-600 px-3 py-1.5 text-xs font-black text-slate-950"
                    >
                      Acknowledge
                    </button>
                  ) : (
                    <span className="rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      Acknowledged
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: SUBMIT ENTRY & RECENT ACTIVITY */}
        <div className="space-y-6">
          {/* Submit Entry */}
          <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-sm space-y-4">
            <h3 className="font-black text-base text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-3">
              <FileText size={18} className="text-amber-600" /> Submit Safety Entry
            </h3>

            <form onSubmit={handleSubmitProfileReport} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Entry Type</label>
                  <select
                    value={profileReportType}
                    onChange={(e) => setProfileReportType(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 p-2.5 font-semibold text-slate-900"
                  >
                    <option value="Daily Shift Safety Clearance">Daily Safety Check</option>
                    <option value="Hazard Observation">Hazard Report</option>
                    <option value="Defective Equipment Replacement">Equipment Issue</option>
                    <option value="Near-Miss Alert">Near-Miss Entry</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Priority</label>
                  <select
                    value={profileReportSeverity}
                    onChange={(e) => setProfileReportSeverity(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 p-2.5 font-semibold text-slate-900"
                  >
                    <option value="LOW">Low (Routine)</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High (Priority)</option>
                    <option value="CRITICAL">Critical (Stop-Work)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Notes ({assignedSector})</label>
                <textarea
                  ref={entryNotesRef}
                  rows={3}
                  required
                  placeholder="Write your shift update, gear status, or hazard note..."
                  value={profileReportNotes}
                  onChange={(e) => setProfileReportNotes(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmittingProfileReport}
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 border-2 border-amber-600 py-2.5 text-sm font-black text-slate-950 transition flex items-center justify-center gap-2"
              >
                {isSubmittingProfileReport ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" /> Submitting...
                  </>
                ) : (
                  <>
                    <Send size={14} /> Submit Entry
                  </>
                )}
              </button>

              {workerReportSuccessMsg && (
                <div className="rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-800 p-2.5 text-center font-bold">
                  {workerReportSuccessMsg}
                </div>
              )}
            </form>
          </div>

          {/* Recent Activity & My Entries */}
          <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-sm space-y-4">
            <h3 className="font-black text-base text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-3">
              <History size={18} className="text-amber-600" /> Recent Activity &amp; My Entries
            </h3>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {submittedReports.map((rep) => (
                <div key={rep.id} className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{rep.report_type}</span>
                    <span className="rounded-full bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                      {rep.status}
                    </span>
                  </div>
                  <p className="text-slate-700">{rep.notes}</p>
                  <p className="text-[11px] text-slate-500">{rep.created_at}</p>
                </div>
              ))}

              {activityLog.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs flex items-center justify-between">
                  <span className="font-semibold text-slate-800">{item.text}</span>
                  <span className="font-mono text-[11px] text-slate-500">{item.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ROW 3: COMPACT PERSONAL PROFILE DETAILS */}
      <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
            <UserIcon size={18} className="text-amber-600" /> Personal Details
          </h3>
          <button
            type="button"
            onClick={() => {
              setEditMobile(user?.mobile_no || '+91 98765 43210')
              setEditBloodGroup(user?.blood_group || 'O+')
              setEditShift(user?.shift || 'Morning Shift (07:00 AM - 03:30 PM)')
              setEditDesignation(user?.designation || user?.role || '')
              setEditingProfile((v) => !v)
            }}
            className="text-xs font-bold text-amber-800 hover:underline flex items-center gap-1"
          >
            <Wrench size={13} /> Edit Profile
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="text-slate-500 font-bold flex items-center gap-1"><Calendar size={12} /> DOB &amp; Age</span>
            <p className="text-sm font-black text-slate-900 mt-1">{user?.dob || '1994-08-15'} ({user?.age || 30} yrs)</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="text-slate-500 font-bold flex items-center gap-1"><Droplet size={12} className="text-rose-600" /> Blood Group</span>
            <p className="text-sm font-black text-rose-700 mt-1">{user?.blood_group || 'O+'}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="text-slate-500 font-bold flex items-center gap-1"><Phone size={12} /> Mobile</span>
            <p className="text-sm font-black text-slate-900 mt-1">{user?.mobile_no || '+91 98765 43210'}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="text-slate-500 font-bold flex items-center gap-1"><MapPin size={12} /> Assigned Zone</span>
            <p className="text-sm font-black text-amber-800 mt-1 truncate">{assignedSector}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
