import { useEffect, useState, useRef } from "react"
import { useNavigate } from "react-router-dom"
import api from "../services/api"

/** Shows change since last analytics poll (tasks, focus, streak). */
function formatLiveDelta(delta) {
  if (delta === null || delta === undefined) return "● Live"
  if (delta === 0) return "0"
  const sign = delta > 0 ? "+" : ""
  return `${sign}${delta}`
}

// ==========================================
//   PREMIUM DESIGN SYSTEM GRAPHIC WIDGETS
// ==========================================

// Beautiful Sparkline Component for Quick Mini-Graphs
const Sparkline = ({ color, data = [5, 10, 8, 15, 12, 20, 18] }) => {
  const width = 120
  const height = 28
  const max = Math.max(...data, 1)
  const min = Math.min(...data, 0)
  const points = data.map((val, index) => {
    const x = (index / (data.length - 1)) * width
    const y = height - ((val - min) / (max - min)) * (height - 8) - 4
    return `${x},${y}`
  }).join(" ")

  const gradId = `grad-${color.replace('#', '').replace('(', '').replace(')', '').replace(',', '')}`

  return (
    <svg width={width} height={height} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.4" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path
        d={`M 0,${height} L ${points} L ${width},${height} Z`}
        fill={`url(#${gradId})`}
      />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  )
}

// Gorgeous Responsive SVG Bar Chart for weekly activity (completed tasks)
const HistogramChart = ({ data = [], yLabel = "Tasks" }) => {
  const width = 500
  const height = 200
  const paddingX = 45
  const paddingY = 25
  const chartWidth = width - paddingX - 20
  const chartHeight = height - paddingY * 2
  
  const maxVal = Math.max(5, ...data.map(d => d.value))
  
  const getY = (val) => chartHeight - (val / maxVal) * chartHeight + paddingY

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", minHeight: "220px" }}>
      <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} style={{ overflow: "visible" }}>
        {/* Y Axis Label */}
        <text
          x={15}
          y={height / 2}
          fill="var(--text-muted)"
          fontSize="9"
          textAnchor="middle"
          transform={`rotate(-90, 15, ${height / 2})`}
          letterSpacing="0.05em"
        >
          {yLabel}
        </text>

        {/* Grid lines & Y Axis values */}
        {[0, Math.round(maxVal/4), Math.round(maxVal/2), Math.round(3*maxVal/4), Math.round(maxVal)].map((val, idx) => {
          const y = getY(val)
          return (
            <g key={idx}>
              <line
                x1={paddingX}
                y1={y}
                x2={width - 20}
                y2={y}
                stroke="rgba(255,255,255,0.04)"
                strokeDasharray="4 4"
              />
              <text x={paddingX - 10} y={y + 3} fill="var(--text-muted)" fontSize="9" textAnchor="end">
                {val}
              </text>
            </g>
          )
        })}

        {/* Bars */}
        {data.map((item, idx) => {
          const colWidth = chartWidth / data.length
          const barWidth = Math.min(32, colWidth * 0.7)
          const x = paddingX + colWidth * idx + (colWidth - barWidth) / 2
          const barHeight = (item.value / maxVal) * chartHeight
          const y = getY(item.value)

          return (
            <g key={idx}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(0, barHeight)}
                rx="4"
                fill="rgba(114, 92, 208, 0.85)"
                style={{ transition: "all 0.3s ease", cursor: "pointer" }}
              />
              <text
                x={x + barWidth / 2}
                y={height - paddingY + 15}
                fill="var(--text-muted)"
                fontSize="8"
                textAnchor="middle"
              >
                {item.label}
              </text>
              {item.value > 0 && (
                <text
                  x={x + barWidth / 2}
                  y={y - 6}
                  fill="#fff"
                  fontSize="8"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {item.value}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

// Interactive Donut Chart for Priority Breakdown (center = real task count)
const DonutChart = ({ high = 0, med = 0, low = 0 }) => {
  const sum = high + med + low
  const denom = sum > 0 ? sum : 1
  const r = 36
  const c = 2 * Math.PI * r // 226.19

  const pctHigh = (high / denom) * 100
  const pctMed = (med / denom) * 100
  const pctLow = (low / denom) * 100

  const strokeHigh = (pctHigh / 100) * c
  const strokeMed = (pctMed / 100) * c
  const strokeLow = (pctLow / 100) * c

  const offsetHigh = 0
  const offsetMed = strokeHigh
  const offsetLow = strokeHigh + strokeMed

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "relative", width: "115px", height: "115px" }}>
        <svg width="100%" height="100%" viewBox="0 0 100 100" style={{ transform: "rotate(-90deg)" }}>
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.02)" strokeWidth="9" />
          {high > 0 && (
            <circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke="var(--accent-purple)"
              strokeWidth="9"
              strokeDasharray={`${strokeHigh} ${c}`}
              strokeDashoffset={-offsetHigh}
              strokeLinecap="round"
            />
          )}
          {med > 0 && (
            <circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke="var(--accent-cyan)"
              strokeWidth="9"
              strokeDasharray={`${strokeMed} ${c}`}
              strokeDashoffset={-offsetMed}
              strokeLinecap="round"
            />
          )}
          {low > 0 && (
            <circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke="var(--accent-blue)"
              strokeWidth="9"
              strokeDasharray={`${strokeLow} ${c}`}
              strokeDashoffset={-offsetLow}
              strokeLinecap="round"
            />
          )}
        </svg>
        <div style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          textAlign: "center"
        }}>
          <h2 style={{ fontSize: "1.2rem", margin: 0, fontWeight: "800", color: "#fff" }}>{sum}</h2>
          <span style={{ fontSize: "0.65rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Tasks</span>
        </div>
      </div>
    </div>
  )
}

// Milestone Circular Dial gauge — percent is 0–100 from real metrics (no fake +85)
const CircularDial = ({ percent = 0, label = "Milestone", valueText = "Value", color = "var(--accent-purple)" }) => {
  const r = 26
  const c = 2 * Math.PI * r // 163.36
  const pct = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)))
  const strokeDash = (pct / 100) * c

  return (
    <div style={{
      display: "flex", 
      alignItems: "center", 
      justifyContent: "space-between", 
      padding: "10px 14px", 
      background: "rgba(255,255,255,0.02)", 
      border: "1px solid var(--border-color)", 
      borderRadius: "var(--radius-md)",
      gap: "10px",
      flex: 1
    }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
        <span style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>{label}</span>
        <strong style={{ fontSize: "0.95rem", color: "#fff" }}>{valueText}</strong>
      </div>
      <div style={{ position: "relative", width: "48px", height: "48px", flexShrink: 0 }}>
        <svg width="100%" height="100%" viewBox="0 0 70 70" style={{ transform: "rotate(-90deg)" }}>
          <circle cx="35" cy="35" r={r} fill="none" stroke="rgba(255,255,255,0.02)" strokeWidth="4.5" />
          <circle
            cx="35"
            cy="35"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="4.5"
            strokeDasharray={`${strokeDash} ${c}`}
            strokeLinecap="round"
            strokeDashoffset="0"
          />
        </svg>
        <div style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          fontSize: "0.62rem",
          fontWeight: "bold",
          color: color,
          textAlign: "center",
          lineHeight: 1.1,
          maxWidth: "40px",
        }}>
          {pct}%
        </div>
      </div>
    </div>
  )
}

// Gorgeous Holographic Visa-Style FlowCard Mockup
const FlowCard = ({ name = "FlowState Member", level = "Elite Focus", points = 14500 }) => {
  return (
    <div style={{
      background: "linear-gradient(135deg, #161233 0%, #220b2e 50%, #030409 100%)",
      borderRadius: "var(--radius-md)",
      padding: "18px",
      position: "relative",
      overflow: "hidden",
      border: "1px solid rgba(255,255,255,0.08)",
      boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255,255,255,0.1)",
      display: "flex",
      flexDirection: "column",
      height: "155px",
      justifyContent: "space-between"
    }}>
      {/* Hologram details */}
      <div style={{
        position: "absolute",
        top: "-20px",
        right: "-20px",
        width: "120px",
        height: "120px",
        background: "radial-gradient(circle, rgba(168,85,247,0.15) 0%, transparent 70%)",
        borderRadius: "50%"
      }} />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", zIndex: 1 }}>
        <div>
          <span style={{ fontSize: "0.6rem", color: "var(--accent-purple)", textTransform: "uppercase", fontWeight: "bold", letterSpacing: "0.1em" }}>FlowOS Passport</span>
          <h4 style={{ color: "#fff", margin: "2px 0 0 0", fontSize: "0.95rem" }}>{level}</h4>
        </div>
        <div style={{
          width: "32px",
          height: "22px",
          background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
          borderRadius: "4px",
          opacity: 0.8
        }} />
      </div>

      <div style={{ zIndex: 1 }}>
        <span style={{ fontSize: "0.6rem", color: "var(--text-muted)", textTransform: "uppercase" }}>Card Identifier</span>
        <div style={{ fontSize: "0.95rem", color: "#f8fafc", fontFamily: "monospace", letterSpacing: "2px", margin: "2px 0 0 0" }}>
          •••• •••• •••• {points % 10000}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", zIndex: 1 }}>
        <div>
          <span style={{ fontSize: "0.55rem", color: "var(--text-muted)", textTransform: "uppercase" }}>Cardholder</span>
          <div style={{ color: "#fff", fontSize: "0.8rem", fontWeight: "600", marginTop: "2px" }}>{name}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <span style={{ fontSize: "0.55rem", color: "var(--text-muted)", textTransform: "uppercase" }}>Focus Yield</span>
          <div style={{ color: "var(--accent-cyan)", fontSize: "0.9rem", fontWeight: "700" }}>{points.toLocaleString()} XP</div>
        </div>
      </div>
    </div>
  )
}

function Dashboard() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem("activeTab") || "overview"
  })
  const [username, setUsername] = useState("")
  const [streak, setStreak] = useState(0)
  const [notifications, setNotifications] = useState([])
  const [showNotifications, setShowNotifications] = useState(false)

  // Data States
  const [tasks, setTasks] = useState([])
  const [notes, setNotes] = useState([])
  const [goals, setGoals] = useState([])
  const [events, setEvents] = useState([])
  const [pomoSessions, setPomoSessions] = useState([])
  const [analytics, setAnalytics] = useState({ completed_tasks: 0, focus_sessions: 0, current_streak: 0 })
  const [weeklyReport, setWeeklyReport] = useState({ completed_tasks: 0, current_streak: 0, focus_sessions: 0, productivity: "Average" })

  // Form & Editing States
  const [newTask, setNewTask] = useState({ task: "", priority: "Medium", due_date: "" })
  const [editingTask, setEditingTask] = useState(null)
  
  const [newNote, setNewNote] = useState({ title: "", content: "" })
  const [activeNote, setActiveNote] = useState(() => {
    const stored = localStorage.getItem("activeNote")
    if (stored) {
      try {
        return JSON.parse(stored)
      } catch (_) {}
    }
    return null
  })
  const [noteSummary, setNoteSummary] = useState("")
  const [noteSummaryLoading, setNoteSummaryLoading] = useState(false)

  const [newGoal, setNewGoal] = useState({ title: "", target_date: "", progress: 0 })
  const [newEvent, setNewEvent] = useState({ title: "", event_date: "" })

  // Pomodoro States
  const [pomoMinutes, setPomoMinutes] = useState(() => {
    const stored = localStorage.getItem("pomoMinutes")
    return stored ? Number(stored) : 25
  })
  const [pomoSeconds, setPomoSeconds] = useState(() => {
    const stored = localStorage.getItem("pomoSeconds")
    return stored ? Number(stored) : 0
  })
  const [pomoActive, setPomoActive] = useState(false)
  const [pomoMode, setPomoMode] = useState(() => {
    return localStorage.getItem("pomoMode") || "work"
  }) // "work" or "break"
  const [workInput, setWorkInput] = useState(() => {
    const stored = localStorage.getItem("workInput")
    return stored ? Number(stored) : 25
  })
  const [breakInput, setBreakInput] = useState(() => {
    const stored = localStorage.getItem("breakInput")
    return stored ? Number(stored) : 5
  })
  const pomoTimerRef = useRef(null)

  // AI Brain States
  const [aiQuestion, setAiQuestion] = useState("")
  const [aiChat, setAiChat] = useState(() => {
    const stored = localStorage.getItem("aiChat");
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (_) {}
    }
    return [];
  });
  const [aiPlan, setAiPlan] = useState(() => {
    return localStorage.getItem("aiPlan") || ""
  })
  const [aiHabits, setAiHabits] = useState(() => {
    return localStorage.getItem("aiHabits") || ""
  })
  const [aiSchedule, setAiSchedule] = useState(() => {
    return localStorage.getItem("aiSchedule") || ""
  })
  const [aiPrediction, setAiPrediction] = useState(() => {
    return localStorage.getItem("aiPrediction") || ""
  })
  const [aiLoading, setAiLoading] = useState({ ask: false, plan: false, habits: false, schedule: false, predict: false })

  const [goalFeedback, setGoalFeedback] = useState(() => {
    const stored = localStorage.getItem("goalFeedback")
    if (stored) {
      try {
        return JSON.parse(stored)
      } catch (_) {}
    }
    return {}
  })
  const [goalFeedbackLoading, setGoalFeedbackLoading] = useState({})

  useEffect(() => {
    localStorage.setItem("goalFeedback", JSON.stringify(goalFeedback))
  }, [goalFeedback])

  const handleFetchGoalFeedback = async (goalId) => {
    setGoalFeedbackLoading(prev => ({ ...prev, [goalId]: true }))
    try {
      const res = await api.post("/ai/update-goal-progress", { goal_id: goalId })
      setGoalFeedback(prev => ({ ...prev, [goalId]: res.data.feedback }))
      fetchGoals()
    } catch (err) {
      console.error("AI progress check failed:", err)
      setGoalFeedback(prev => ({ ...prev, [goalId]: "Goal progression failed. Try again when more tasks are completed." }))
    } finally {
      setGoalFeedbackLoading(prev => ({ ...prev, [goalId]: false }))
    }
  }

  useEffect(() => {
    localStorage.setItem("activeTab", activeTab)
  }, [activeTab])

  useEffect(() => {
    localStorage.setItem("aiChat", JSON.stringify(aiChat));
  }, [aiChat]);

  useEffect(() => {
    localStorage.setItem("aiPlan", aiPlan)
  }, [aiPlan])

  useEffect(() => {
    localStorage.setItem("aiHabits", aiHabits)
  }, [aiHabits])

  useEffect(() => {
    localStorage.setItem("aiSchedule", aiSchedule)
  }, [aiSchedule])

  useEffect(() => {
    localStorage.setItem("aiPrediction", aiPrediction)
  }, [aiPrediction])

  useEffect(() => {
    localStorage.setItem("activeNote", activeNote ? JSON.stringify(activeNote) : "")
  }, [activeNote])

  useEffect(() => {
    localStorage.setItem("pomoMinutes", String(pomoMinutes))
  }, [pomoMinutes])

  useEffect(() => {
    localStorage.setItem("pomoSeconds", String(pomoSeconds))
  }, [pomoSeconds])

  useEffect(() => {
    localStorage.setItem("pomoMode", pomoMode)
  }, [pomoMode])

  useEffect(() => {
    localStorage.setItem("workInput", String(workInput))
  }, [workInput])

  useEffect(() => {
    localStorage.setItem("breakInput", String(breakInput))
  }, [breakInput])

  const autosaveTimeoutRef = useRef(null)

  useEffect(() => {
    if (!activeNote || !activeNote.id) return
    
    if (autosaveTimeoutRef.current) {
      clearTimeout(autosaveTimeoutRef.current)
    }

    autosaveTimeoutRef.current = setTimeout(async () => {
      try {
        await api.put(`/note/${activeNote.id}`, {
          title: activeNote.title,
          content: activeNote.content,
        })
        const res = await api.get("/notes")
        setNotes(res.data || [])
      } catch (err) {
        console.error("Autosave failed:", err)
      }
    }, 1000)

    return () => {
      if (autosaveTimeoutRef.current) clearTimeout(autosaveTimeoutRef.current)
    }
  }, [activeNote?.title, activeNote?.content])

  // General Filter
  const [taskFilter, setTaskFilter] = useState("All") // "All", "Pending", "Completed", "Overdue", "Today"
  const [taskSort, setTaskSort] = useState(false)

  const [taskFormError, setTaskFormError] = useState("")
  const [taskCreating, setTaskCreating] = useState(false)
  const [analyticsLastSynced, setAnalyticsLastSynced] = useState(null)
  const [liveStatDeltas, setLiveStatDeltas] = useState({
    completed: null,
    focus: null,
    streak: null,
    weeklyCompleted: null,
    productivity: null,
  })
  const analyticsPrevSnapshotRef = useRef(null)

  useEffect(() => {
    const storedUser = localStorage.getItem("username")
    if (storedUser) setUsername(storedUser)

    // Initial Fetching
    fetchTasks()
    fetchNotes()
    fetchGoals()
    fetchEvents()
    fetchStreak()
    fetchNotifications()
    fetchAnalytics()
    fetchPomoSessions()
  }, [])

  // Live refresh: tasks + analytics everywhere on dashboard (not only Analytics tab)
  useEffect(() => {
    let cancelled = false

    const refreshLiveData = async () => {
      try {
        const [tasksRes, analyticsRes, weeklyRes, streakRes, pomoRes] = await Promise.all([
          api.get("/tasks"),
          api.get("/analytics"),
          api.get("/weekly-report"),
          api.get("/streak"),
          api.get("/pomodoro"),
        ])
        if (cancelled) return

        const tasksData = tasksRes.data || []
        const ad = analyticsRes.data || { completed_tasks: 0, focus_sessions: 0, current_streak: 0 }
        const wd = weeklyRes.data || {
          completed_tasks: 0,
          current_streak: 0,
          focus_sessions: 0,
          productivity: "Average",
        }
        const streakVal = streakRes.data?.current_streak ?? 0
        const pomoData = pomoRes.data || []

        const prev = analyticsPrevSnapshotRef.current
        if (prev) {
          setLiveStatDeltas({
            completed: ad.completed_tasks - prev.completed_tasks,
            focus: ad.focus_sessions - prev.focus_sessions,
            streak: streakVal - prev.streak,
            weeklyCompleted: wd.completed_tasks - prev.weekly_completed,
            productivity:
              wd.productivity !== prev.productivity
                ? `${prev.productivity} → ${wd.productivity}`
                : null,
          })
        } else {
          setLiveStatDeltas({
            completed: null,
            focus: null,
            streak: null,
            weeklyCompleted: null,
            productivity: null,
          })
        }

        analyticsPrevSnapshotRef.current = {
          completed_tasks: ad.completed_tasks,
          focus_sessions: ad.focus_sessions,
          streak: streakVal,
          weekly_completed: wd.completed_tasks,
          productivity: wd.productivity,
        }

        setTasks(tasksData)
        setAnalytics(ad)
        setWeeklyReport(wd)
        setStreak(streakVal)
        setPomoSessions(pomoData)
        setAnalyticsLastSynced(new Date())
      } catch (err) {
        console.error("Live refresh failed:", err)
      }
    }

    void refreshLiveData()
    const id = setInterval(() => void refreshLiveData(), 3500)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  // --- API GETS ---
  const fetchTasks = async () => {
    try {
      const res = await api.get("/tasks")
      setTasks(res.data || [])
    } catch (err) {
      console.error("Error fetching tasks:", err)
    }
  }

  const fetchNotes = async () => {
    try {
      const res = await api.get("/notes")
      setNotes(res.data || [])
    } catch (err) {
      console.error("Error fetching notes:", err)
    }
  }

  const fetchGoals = async () => {
    try {
      const res = await api.get("/goals")
      setGoals(res.data || [])
    } catch (err) {
      console.error("Error fetching goals:", err)
    }
  }

  const fetchEvents = async () => {
    try {
      const res = await api.get("/events")
      setEvents(res.data || [])
    } catch (err) {
      console.error("Error fetching events:", err)
    }
  }

  const fetchStreak = async () => {
    try {
      const res = await api.get("/streak")
      setStreak(res.data.current_streak || 0)
    } catch (err) {
      console.error("Error fetching streak:", err)
    }
  }

  const fetchNotifications = async () => {
    try {
      const res = await api.get("/notifications")
      setNotifications(res.data || [])
    } catch (err) {
      console.error("Error fetching notifications:", err)
    }
  }

  const fetchAnalytics = async () => {
    try {
      const res = await api.get("/analytics")
      setAnalytics(res.data || { completed_tasks: 0, focus_sessions: 0, current_streak: 0 })
    } catch (err) {
      console.error("Error fetching analytics:", err)
    }
  }

  const fetchWeeklyReport = async () => {
    try {
      const res = await api.get("/weekly-report")
      setWeeklyReport(res.data || { completed_tasks: 0, current_streak: 0, focus_sessions: 0, productivity: "Average" })
    } catch (err) {
      console.error("Error fetching weekly report:", err)
    }
  }

  const fetchPomoSessions = async () => {
    try {
      const res = await api.get("/pomodoro")
      setPomoSessions(res.data || [])
    } catch (err) {
      console.error("Error fetching pomodoro sessions:", err)
    }
  }

  // --- API CREATES / ACTIONS ---
  const handleCreateTask = async (e) => {
    e.preventDefault()
    const title = (newTask.task || "").trim()
    if (!title) {
      setTaskFormError("Please enter a task title.")
      return
    }
    setTaskFormError("")
    setTaskCreating(true)
    try {
      await api.post("/task", {
        task: title,
        priority: newTask.priority,
        status: "Pending",
        due_date: newTask.due_date || "",
      })
      setNewTask({ task: "", priority: "Medium", due_date: "" })
      setTaskFilter("All")
      await fetchTasks()
      fetchAnalytics()
      fetchWeeklyReport()
      try {
        await api.post("/notification", {
          message: `New task added: "${title}"`,
          status: "unread",
        })
        fetchNotifications()
      } catch (notifErr) {
        console.warn("Task saved but notification failed:", notifErr)
      }
    } catch (err) {
      const msg =
        err.userMessage ||
        err.response?.data?.error ||
        err.message ||
        "Could not create task. Check that the API server is running on port 8081."
      setTaskFormError(msg)
      console.error(err)
    } finally {
      setTaskCreating(false)
    }
  }

  const handleToggleTaskStatus = async (task) => {
    const updatedStatus = task.status === "Completed" ? "Pending" : "Completed"
    const todayStr = new Date().toISOString().split("T")[0]
    try {
      await api.put(`/task/${task.id}`, {
        task: task.task,
        priority: task.priority,
        status: updatedStatus,
        due_date: updatedStatus === "Completed" ? todayStr : task.due_date,
      })
      await fetchTasks()
      void fetchAnalytics()
      void fetchWeeklyReport()

      if (updatedStatus === "Completed") {
        try {
          const streakRes = await api.put("/streak/update")
          setStreak(streakRes.data.current_streak)
        } catch (e) {
          console.error(e)
        }
        try {
          await api.post("/notification", {
            message: `Completed task: "${task.task}"! Streak updated.`,
            status: "unread",
          })
          fetchNotifications()
        } catch (e) {
          console.warn("Notification failed:", e)
        }
      }
    } catch (err) {
      console.error(err)
    }
  }

  const handleUpdateTask = async (e) => {
    e.preventDefault()
    if (!editingTask.task) return
    try {
      await api.put(`/task/${editingTask.id}`, editingTask)
      setEditingTask(null)
      await fetchTasks()
      void fetchAnalytics()
      void fetchWeeklyReport()
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeleteTask = async (id) => {
    if (!window.confirm("Delete this task?")) return
    try {
      await api.delete(`/task/${id}`)
      await fetchTasks()
      void fetchAnalytics()
      void fetchWeeklyReport()
    } catch (err) {
      console.error(err)
    }
  }

  const handleCreateNote = async (e) => {
    e.preventDefault()
    if (!newNote.title || !newNote.content) return
    try {
      const res = await api.post("/note", newNote)
      setNewNote({ title: "", content: "" })
      fetchNotes()
      // Set created note as active note
      setActiveNote({ id: res.data.id, title: newNote.title, content: newNote.content })
      setNoteSummary("")
    } catch (err) {
      console.error(err)
    }
  }

  const handleSaveActiveNote = async () => {
    if (!activeNote) return
    try {
      await api.put(`/note/${activeNote.id}`, {
        title: activeNote.title,
        content: activeNote.content,
      })
      fetchNotes()
      alert("Note saved successfully!")
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeleteNote = async (id) => {
    if (!window.confirm("Delete this note?")) return
    try {
      await api.delete(`/note/${id}`)
      if (activeNote && activeNote.id === id) {
        setActiveNote(null)
        setNoteSummary("")
      }
      fetchNotes()
    } catch (err) {
      console.error(err)
    }
  }

  const handleCreateGoal = async (e) => {
    e.preventDefault()
    if (!newGoal.title) return
    try {
      await api.post("/goal", {
        title: newGoal.title,
        target_date: newGoal.target_date,
        progress: Number(newGoal.progress),
      })
      setNewGoal({ title: "", target_date: "", progress: 0 })
      fetchGoals()
    } catch (err) {
      console.error(err)
    }
  }

  const handleUpdateGoalProgress = async (goal, progressVal) => {
    try {
      await api.put(`/goal/${goal.id}`, {
        title: goal.title,
        target_date: goal.target_date,
        progress: Number(progressVal),
      })
      // Update local state to feel snappy
      setGoals(goals.map(g => g.id === goal.id ? { ...g, progress: Number(progressVal) } : g))
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeleteGoal = async (id) => {
    if (!window.confirm("Delete this goal?")) return
    try {
      await api.delete(`/goal/${id}`)
      fetchGoals()
    } catch (err) {
      console.error(err)
    }
  }

  const handleCreateEvent = async (e) => {
    e.preventDefault()
    if (!newEvent.title || !newEvent.event_date) return
    try {
      await api.post("/event", newEvent)
      setNewEvent({ title: "", event_date: "" })
      fetchEvents()
      await api.post("/notification", { message: `New calendar event: "${newEvent.title}" scheduled.`, status: "unread" })
      fetchNotifications()
    } catch (err) {
      console.error(err)
    }
  }

  // --- POMODORO TIMER TIMER ENGINE ---
  useEffect(() => {
    if (pomoActive) {
      pomoTimerRef.current = setInterval(() => {
        if (pomoSeconds > 0) {
          setPomoSeconds(pomoSeconds - 1)
        } else if (pomoSeconds === 0) {
          if (pomoMinutes === 0) {
            handlePomodoroComplete()
          } else {
            setPomoMinutes(pomoMinutes - 1)
            setPomoSeconds(59)
          }
        }
      }, 1000)
    } else {
      clearInterval(pomoTimerRef.current)
    }
    return () => clearInterval(pomoTimerRef.current)
  }, [pomoActive, pomoMinutes, pomoSeconds])

  const handleStartPomo = () => setPomoActive(true)
  const handlePausePomo = () => setPomoActive(false)
  const handleResetPomo = () => {
    setPomoActive(false)
    setPomoMinutes(pomoMode === "work" ? workInput : breakInput)
    setPomoSeconds(0)
  }

  const handlePomodoroComplete = async () => {
    setPomoActive(false)
    const currentMode = pomoMode
    const nextMode = currentMode === "work" ? "break" : "work"
    
    // Play alert sound/vibrate mock
    alert(`Pomodoro Session Complete! Time for a ${nextMode === "work" ? "Focus" : "Break"} block.`)

    if (currentMode === "work") {
      try {
        // Log focus block in DB
        await api.post("/pomodoro", {
          work_minutes: Number(workInput),
          break_minutes: Number(breakInput),
          status: "Completed",
        })
        fetchAnalytics()
        fetchPomoSessions()
        // Notification
        await api.post("/notification", { message: `Successfully completed a ${workInput} min Focus session!`, status: "unread" })
        fetchNotifications()
      } catch (err) {
        console.error(err)
      }
    }

    setPomoMode(nextMode)
    setPomoMinutes(nextMode === "work" ? workInput : breakInput)
    setPomoSeconds(0)
  }

  // --- AI BRAIN TRIGGER FUNCTIONS ---
  const handleAskAI = async (e) => {
    e.preventDefault()
    if (!aiQuestion) return
    const userQ = aiQuestion
    setAiQuestion("")
    setAiChat(prev => [...prev, { sender: "user", text: userQ }])
    setAiLoading(prev => ({ ...prev, ask: true }))

    try {
      const res = await api.post("/ai/ask", { question: userQ })
      setAiChat(prev => [...prev, { sender: "ai", text: res.data.answer }])
    } catch (err) {
      setAiChat(prev => [...prev, { sender: "ai", text: "AI Brain is currently processing a query bottleneck. Please try again." }])
    } finally {
      setAiLoading(prev => ({ ...prev, ask: false }))
    }
  }

  const handleGeneratePlan = async () => {
    setAiLoading(prev => ({ ...prev, plan: true }))
    try {
      const res = await api.post("/ai/plan")
      setAiPlan(res.data.plan)
    } catch (err) {
      setAiPlan("Failed to formulate plan. Please check your network connection.")
    } finally {
      setAiLoading(prev => ({ ...prev, plan: false }))
    }
  }

  const handleAnalyzeHabits = async () => {
    setAiLoading(prev => ({ ...prev, habits: true }))
    try {
      const res = await api.get("/ai/habits")
      setAiHabits(res.data.habits_analysis)
    } catch (err) {
      setAiHabits("Could not analyze study pattern.")
    } finally {
      setAiLoading(prev => ({ ...prev, habits: false }))
    }
  }

  const handleAISchedule = async () => {
    setAiLoading(prev => ({ ...prev, schedule: true }))
    try {
      const res = await api.post("/ai/schedule")
      setAiSchedule(res.data.schedule)
    } catch (err) {
      setAiSchedule("Could not arrange scheduling timeline.")
    } finally {
      setAiLoading(prev => ({ ...prev, schedule: false }))
    }
  }

  const handlePredictProductivity = async () => {
    setAiLoading(prev => ({ ...prev, predict: true }))
    try {
      const res = await api.get("/ai/predict-productivity")
      setAiPrediction(res.data.prediction)
    } catch (err) {
      setAiPrediction("Failed to estimate productivity parameters.")
    } finally {
      setAiLoading(prev => ({ ...prev, predict: false }))
    }
  }

  const handleSummarizeNote = async () => {
    if (!activeNote || !activeNote.content) return
    setNoteSummaryLoading(true)
    setNoteSummary("")
    try {
      const res = await api.post("/ai/summarize-notes", { note_content: activeNote.content })
      setNoteSummary(res.data.summary)
    } catch (err) {
      setNoteSummary("Note content is too complex or API configuration is missing.")
    } finally {
      setNoteSummaryLoading(false)
    }
  }

  // --- LOGOUT ---
  const handleLogout = () => {
    localStorage.clear()
    navigate("/")
  }

  // --- FILTERS ---
  const getFilteredTasks = () => {
    let list = [...tasks]
    const todayStr = new Date().toISOString().split("T")[0]

    if (taskFilter === "Pending") {
      list = list.filter(t => t.status === "Pending")
    } else if (taskFilter === "Completed") {
      list = list.filter(t => t.status === "Completed")
    } else if (taskFilter === "Today") {
      list = list.filter(t => t.due_date && t.due_date.split("T")[0] === todayStr)
    } else if (taskFilter === "Overdue") {
      list = list.filter(t => t.status !== "Completed" && t.due_date && t.due_date.split("T")[0] < todayStr)
    }

    if (taskSort) {
      const prioOrder = { High: 1, Medium: 2, Low: 3 }
      list.sort((a, b) => (prioOrder[a.priority] || 4) - (prioOrder[b.priority] || 4))
    }

    return list
  }

  return (
    <div style={styles.dashboardContainer}>
      
      {/* SIDEBAR NAVIGATION */}
      <aside style={styles.sidebar}>
        <div style={styles.sidebarBrand}>
          <div style={styles.logoIcon}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
            </svg>
          </div>
          <span style={styles.brandName}>FlowOS</span>
        </div>

        <nav style={styles.navMenu}>
          <button 
            type="button"
            style={{...styles.navItem, ...(activeTab === "overview" ? styles.navItemActive : {})}}
            onClick={() => setActiveTab("overview")}
          >
            <span>🏠</span> Overview
          </button>
          <button 
            type="button"
            style={{...styles.navItem, ...(activeTab === "tasks" ? styles.navItemActive : {})}}
            onClick={() => setActiveTab("tasks")}
          >
            <span>📋</span> Tasks
          </button>
          <button 
            type="button"
            style={{...styles.navItem, ...(activeTab === "pomodoro" ? styles.navItemActive : {})}}
            onClick={() => setActiveTab("pomodoro")}
          >
            <span>🍅</span> Focus Session
          </button>
          <button 
            type="button"
            style={{...styles.navItem, ...(activeTab === "notes" ? styles.navItemActive : {})}}
            onClick={() => setActiveTab("notes")}
          >
            <span>📝</span> Notes Space
          </button>
          <button 
            type="button"
            style={{...styles.navItem, ...(activeTab === "goals" ? styles.navItemActive : {})}}
            onClick={() => setActiveTab("goals")}
          >
            <span>🎯</span> Goals Tracker
          </button>
          <button 
            type="button"
            style={{...styles.navItem, ...(activeTab === "calendar" ? styles.navItemActive : {})}}
            onClick={() => setActiveTab("calendar")}
          >
            <span>📅</span> Calendar Event
          </button>
          <button 
            type="button"
            style={{...styles.navItem, ...(activeTab === "ai" ? styles.navItemActive : {})}}
            onClick={() => setActiveTab("ai")}
          >
            <span>🧠</span> AI Brain 🔥
          </button>
          <button 
            type="button"
            style={{...styles.navItem, ...(activeTab === "analytics" ? styles.navItemActive : {})}}
            onClick={() => setActiveTab("analytics")}
          >
            <span>📊</span> Analytics
          </button>
        </nav>

        <button type="button" style={styles.logoutBtn} onClick={handleLogout}>
          🚪 Log Out
        </button>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main style={styles.mainContent}>
        
        {/* HEADER */}
        <header style={styles.header}>
          <div>
            <h2 style={styles.welcomeText}>Hello, {username || "Developer"} 👋</h2>
            <p style={styles.dayText}>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
          </div>
          
          <div style={styles.headerActions}>
            {/* STREAK */}
            <div style={styles.streakIndicator} title="Work Streak">
              🔥 <span style={styles.streakCount}>{streak} Days</span>
            </div>

            {/* NOTIFICATION BELL */}
            <div style={styles.notificationWrapper}>
              <button type="button" style={styles.iconBtn} onClick={() => setShowNotifications(!showNotifications)}>
                🔔 {notifications.length > 0 && <span style={styles.badge}>{notifications.length}</span>}
              </button>
              {showNotifications && (
                <div style={styles.notificationDropdown} className="glass-card">
                  <h4 style={{marginBottom: "10px", paddingBottom: "5px", borderBottom: "1px solid rgba(255,255,255,0.1)"}}>Recent Activities</h4>
                  {notifications.length === 0 ? (
                    <p style={{fontSize: "0.85rem", color: "var(--text-muted)"}}>No new notifications</p>
                  ) : (
                    <div style={{maxHeight: "250px", overflowY: "auto"}}>
                      {notifications.map(n => (
                        <div key={n.id} style={styles.notifItem}>
                          <p style={{fontSize: "0.85rem", margin: 0, color: "#fff"}}>{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ACTIVE VIEW CONTAINER */}
        <section style={styles.activeView} className="animate-fade-in">
          
          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div style={styles.tabGrid}>
              
              {/* Stat Cards */}
              <div style={styles.statContainer}>
                <div className="glass-card" style={styles.statCard}>
                  <p style={styles.statLabel}>Active Tasks</p>
                  <h2 style={{color: "var(--accent-cyan)", fontSize: "2.2rem"}}>{tasks.filter(t => t.status !== "Completed").length}</h2>
                </div>
                <div className="glass-card" style={styles.statCard}>
                  <p style={styles.statLabel}>Focus Blocks Done</p>
                  <h2 style={{color: "var(--accent-purple)", fontSize: "2.2rem"}}>{analytics.focus_sessions}</h2>
                </div>
                <div className="glass-card" style={styles.statCard}>
                  <p style={styles.statLabel}>Streaks Record</p>
                  <h2 style={{color: "var(--accent-orange)", fontSize: "2.2rem"}}>{streak} 🔥</h2>
                </div>
              </div>

              {/* Progress Panel */}
              <div className="glass-card" style={{gridColumn: "span 3", display: "flex", flexDirection: "column", gap: "10px"}}>
                <h3>Today's Completion Progress</h3>
                {(() => {
                  const total = tasks.length
                  const completed = tasks.filter(t => t.status === "Completed").length
                  const pct = total > 0 ? Math.round((completed / total) * 100) : 0
                  return (
                    <div>
                      <div style={{display: "flex", justifyContent: "space-between", marginBottom: "8px", fontSize: "0.9rem"}}>
                        <span>{completed} of {total} Tasks Completed</span>
                        <span>{pct}%</span>
                      </div>
                      <div style={styles.progressBarBg}>
                        <div style={{...styles.progressBarFill, width: `${pct}%`}} />
                      </div>
                    </div>
                  )
                })()}
              </div>

              {/* Today's Tasks */}
              <div className="glass-card" style={{gridColumn: "span 2"}}>
                <h3 style={{marginBottom: "15px"}}>📅 Scheduled For Today</h3>
                {tasks.filter(t => t.due_date && t.due_date.split("T")[0] === new Date().toISOString().split("T")[0]).length === 0 ? (
                  <p style={{color: "var(--text-secondary)"}}>All set! No tasks due today.</p>
                ) : (
                  <div style={{display: "flex", flexDirection: "column", gap: "10px"}}>
                    {tasks.filter(t => t.due_date && t.due_date.split("T")[0] === new Date().toISOString().split("T")[0]).map(t => (
                      <div key={t.id} style={styles.miniTaskItem}>
                        <input 
                          type="checkbox" 
                          checked={t.status === "Completed"} 
                          onChange={() => handleToggleTaskStatus(t)}
                          style={{width: "auto"}}
                        />
                        <span style={t.status === "Completed" ? {textDecoration: "line-through", color: "var(--text-muted)"} : {color: "#fff"}}>{t.task}</span>
                        <span style={{...styles.prioTag, backgroundColor: t.priority === "High" ? "rgba(239, 68, 68, 0.15)" : "rgba(255,255,255,0.05)"}}>{t.priority}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick Add Task */}
              <div className="glass-card" style={{gridColumn: "span 1"}}>
                <h3 style={{marginBottom: "15px"}}>➕ Fast Add Task</h3>
                {taskFormError && (
                  <div style={{ ...styles.taskFormError, marginBottom: "12px" }}>{taskFormError}</div>
                )}
                <form onSubmit={handleCreateTask} style={{display: "flex", flexDirection: "column", gap: "10px"}}>
                  <input 
                    placeholder="What needs to be done?" 
                    value={newTask.task} 
                    onChange={(e) => {
                      setTaskFormError("")
                      setNewTask({ ...newTask, task: e.target.value })
                    }}
                    required
                  />
                  <select 
                    value={newTask.priority} 
                    onChange={(e) => {
                      setTaskFormError("")
                      setNewTask({ ...newTask, priority: e.target.value })
                    }}
                  >
                    <option value="High">High Priority</option>
                    <option value="Medium">Medium Priority</option>
                    <option value="Low">Low Priority</option>
                  </select>
                  <input 
                    type="date" 
                    value={newTask.due_date} 
                    onChange={(e) => {
                      setTaskFormError("")
                      setNewTask({ ...newTask, due_date: e.target.value })
                    }}
                  />
                  <button type="submit" className="btn-primary" style={{padding: "8px"}} disabled={taskCreating}>
                    {taskCreating ? "Saving…" : "Queue Task"}
                  </button>
                </form>
              </div>

            </div>
          )}

          {/* TAB 2: TASKS */}
          {activeTab === "tasks" && (
            <div style={styles.viewPanel}>
              
              {/* Toolbar */}
              <div style={styles.toolbar}>
                <div style={{display: "flex", gap: "10px"}}>
                  <button 
                    type="button"
                    style={{...styles.filterBtn, ...(taskFilter === "All" ? styles.filterBtnActive : {})}}
                    onClick={() => setTaskFilter("All")}
                  >All</button>
                  <button 
                    type="button"
                    style={{...styles.filterBtn, ...(taskFilter === "Pending" ? styles.filterBtnActive : {})}}
                    onClick={() => setTaskFilter("Pending")}
                  >Pending</button>
                  <button 
                    type="button"
                    style={{...styles.filterBtn, ...(taskFilter === "Completed" ? styles.filterBtnActive : {})}}
                    onClick={() => setTaskFilter("Completed")}
                  >Completed</button>
                  <button 
                    type="button"
                    style={{...styles.filterBtn, ...(taskFilter === "Today" ? styles.filterBtnActive : {})}}
                    onClick={() => setTaskFilter("Today")}
                  >Due Today</button>
                  <button 
                    type="button"
                    style={{...styles.filterBtn, ...(taskFilter === "Overdue" ? styles.filterBtnActive : {})}}
                    onClick={() => setTaskFilter("Overdue")}
                  >Overdue</button>
                </div>
                <button 
                  type="button"
                  style={{...styles.filterBtn, ...(taskSort ? styles.filterBtnActive : {})}}
                  onClick={() => setTaskSort(!taskSort)}
                >
                  ⚡ Sort by Priority
                </button>
              </div>

              {/* Task Workspace */}
              <div style={{display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px"}}>
                
                {/* Task List */}
                <div style={{display: "flex", flexDirection: "column", gap: "12px"}}>
                  {getFilteredTasks().length === 0 ? (
                    <div className="glass-card" style={{textAlign: "center", padding: "40px"}}>
                      <p>No tasks match this filter. Add new items to get started!</p>
                    </div>
                  ) : (
                    getFilteredTasks().map(t => (
                      <div key={t.id} className="glass-card" style={styles.taskCard}>
                        <div style={{display: "flex", alignItems: "center", gap: "14px", flex: 1}}>
                          <input 
                            type="checkbox" 
                            checked={t.status === "Completed"} 
                            onChange={() => handleToggleTaskStatus(t)}
                            style={{width: "20px", height: "20px", cursor: "pointer"}}
                          />
                          <div style={{display: "flex", flexDirection: "column"}}>
                            <span style={{
                              fontSize: "1.05rem", 
                              fontWeight: "500",
                              textDecoration: t.status === "Completed" ? "line-through" : "none",
                              color: t.status === "Completed" ? "var(--text-muted)" : "#fff"
                            }}>{t.task}</span>
                            <span style={{fontSize: "0.8rem", color: "var(--text-secondary)"}}>
                              Due: {t.due_date || "No due date"}
                            </span>
                          </div>
                        </div>

                        <div style={{display: "flex", alignItems: "center", gap: "12px"}}>
                          <span style={{
                            ...styles.prioTag, 
                            backgroundColor: t.priority === "High" ? "rgba(239, 68, 68, 0.15)" : t.priority === "Medium" ? "rgba(249, 115, 22, 0.15)" : "rgba(16, 185, 129, 0.15)",
                            color: t.priority === "High" ? "#fca5a5" : t.priority === "Medium" ? "#fdba74" : "#6ee7b7",
                          }}>{t.priority}</span>
                          <button style={styles.iconActionBtn} onClick={() => setEditingTask(t)}>✏️</button>
                          <button style={styles.iconActionBtn} onClick={() => handleDeleteTask(t.id)}>🗑️</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Edit or Add Forms */}
                <div style={{display: "flex", flexDirection: "column", gap: "20px"}}>
                  {editingTask ? (
                    <div className="glass-card">
                      <h3 style={{marginBottom: "15px", color: "var(--accent-purple)"}}>Edit Task</h3>
                      <form onSubmit={handleUpdateTask} style={{display: "flex", flexDirection: "column", gap: "14px"}}>
                        <input 
                          value={editingTask.task} 
                          onChange={(e) => setEditingTask({...editingTask, task: e.target.value})}
                          required
                        />
                        <select 
                          value={editingTask.priority} 
                          onChange={(e) => setEditingTask({...editingTask, priority: e.target.value})}
                        >
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                        <input 
                          type="date" 
                          value={editingTask.due_date} 
                          onChange={(e) => setEditingTask({...editingTask, due_date: e.target.value})}
                        />
                        <div style={{display: "flex", gap: "10px"}}>
                          <button type="submit" className="btn-primary" style={{flex: 1}}>Save</button>
                          <button type="button" className="btn-secondary" onClick={() => setEditingTask(null)}>Cancel</button>
                        </div>
                      </form>
                    </div>
                  ) : (
                    <div className="glass-card">
                      <h3 style={{marginBottom: "15px"}}>Create Task</h3>
                      {taskFormError && (
                        <div style={{ ...styles.taskFormError, marginBottom: "12px" }}>{taskFormError}</div>
                      )}
                      <form onSubmit={handleCreateTask} style={{display: "flex", flexDirection: "column", gap: "14px"}}>
                        <input 
                          placeholder="Task title..." 
                          value={newTask.task} 
                          onChange={(e) => {
                            setTaskFormError("")
                            setNewTask({ ...newTask, task: e.target.value })
                          }}
                          required
                        />
                        <select 
                          value={newTask.priority} 
                          onChange={(e) => {
                            setTaskFormError("")
                            setNewTask({ ...newTask, priority: e.target.value })
                          }}
                        >
                          <option value="High">High Priority</option>
                          <option value="Medium">Medium Priority</option>
                          <option value="Low">Low Priority</option>
                        </select>
                        <input 
                          type="date" 
                          value={newTask.due_date} 
                          onChange={(e) => {
                            setTaskFormError("")
                            setNewTask({ ...newTask, due_date: e.target.value })
                          }}
                        />
                        <button type="submit" className="btn-primary" disabled={taskCreating}>
                          {taskCreating ? "Adding…" : "Add Task"}
                        </button>
                      </form>
                    </div>
                  )}
                </div>

              </div>

            </div>
          )}

          {/* TAB 3: POMODORO */}
          {activeTab === "pomodoro" && (
            <div style={{...styles.viewPanel, alignItems: "center", justifyContent: "center", display: "flex", flexDirection: "column"}}>
              <div className="glass-card" style={styles.pomodoroCard}>
                <h2 style={{textAlign: "center", marginBottom: "20px"}}>🍅 Focus Workspace</h2>
                
                {/* Circular Visualization */}
                <div style={styles.timerDisplay}>
                  <div style={styles.timerRing}>
                    <h1 style={styles.timerNumbers}>
                      {String(pomoMinutes).padStart(2, "0")}:{String(pomoSeconds).padStart(2, "0")}
                    </h1>
                    <span style={{fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: "500", color: "var(--accent-teal)"}}>
                      {pomoMode === "work" ? "💻 Focus Block" : "☕ Break Block"}
                    </span>
                  </div>
                </div>

                {/* Control Action Buttons */}
                <div style={{display: "flex", justifyContent: "center", gap: "15px", marginTop: "24px"}}>
                  {!pomoActive ? (
                    <button className="btn-primary" onClick={handleStartPomo} style={{padding: "12px 30px", fontSize: "1.05rem"}}>
                      ▶️ Start Focus
                    </button>
                  ) : (
                    <button className="btn-secondary" onClick={handlePausePomo} style={{padding: "12px 30px", fontSize: "1.05rem"}}>
                      ⏸️ Pause
                    </button>
                  )}
                  <button className="btn-danger" onClick={handleResetPomo} style={{padding: "12px 20px"}}>
                    🔁 Reset
                  </button>
                </div>

                {/* Settings Block */}
                <div style={styles.pomoSettings}>
                  <div style={{flex: 1}}>
                    <label style={{fontSize: "0.8rem", color: "var(--text-secondary)"}}>Focus Duration (Min)</label>
                    <input 
                      type="number" 
                      value={workInput}
                      onChange={(e) => {
                        const val = Number(e.target.value)
                        setWorkInput(val)
                        if (!pomoActive && pomoMode === "work") setPomoMinutes(val)
                      }}
                      style={{marginTop: "5px"}}
                    />
                  </div>
                  <div style={{flex: 1}}>
                    <label style={{fontSize: "0.8rem", color: "var(--text-secondary)"}}>Break Duration (Min)</label>
                    <input 
                      type="number" 
                      value={breakInput}
                      onChange={(e) => {
                        const val = Number(e.target.value)
                        setBreakInput(val)
                        if (!pomoActive && pomoMode === "break") setPomoMinutes(val)
                      }}
                      style={{marginTop: "5px"}}
                    />
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* TAB 4: NOTES */}
          {activeTab === "notes" && (
            <div style={styles.viewPanel}>
              <div style={{display: "grid", gridTemplateColumns: "1fr 2fr", gap: "24px", height: "100%"}}>
                
                {/* Notes Left Sidebar */}
                <div style={{display: "flex", flexDirection: "column", gap: "15px"}}>
                  
                  {/* Create note card */}
                  <div className="glass-card" style={{padding: "18px"}}>
                    <h4 style={{marginBottom: "10px"}}>New Note</h4>
                    <form onSubmit={handleCreateNote} style={{display: "flex", flexDirection: "column", gap: "10px"}}>
                      <input 
                        placeholder="Title..." 
                        value={newNote.title} 
                        onChange={(e) => setNewNote({...newNote, title: e.target.value})}
                        required
                      />
                      <textarea 
                        placeholder="Note contents..." 
                        value={newNote.content} 
                        onChange={(e) => setNewNote({...newNote, content: e.target.value})}
                        style={{height: "100px", resize: "none"}}
                        required
                      />
                      <button type="submit" className="btn-primary" style={{padding: "8px"}}>Save Note</button>
                    </form>
                  </div>

                  {/* List existing notes */}
                  <div style={{display: "flex", flexDirection: "column", gap: "10px", maxHeight: "400px", overflowY: "auto"}}>
                    {notes.map(n => (
                      <div 
                        key={n.id} 
                        onClick={() => { setActiveNote(n); setNoteSummary("") }}
                        className="glass-card" 
                        style={{
                          ...styles.miniNoteCard, 
                          borderLeft: activeNote && activeNote.id === n.id ? "4px solid var(--accent-purple)" : "1px solid var(--border-color)"
                        }}
                      >
                        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center"}}>
                          <strong style={{color: "#fff"}}>{n.title}</strong>
                          <button style={{background: "none", border: "none", cursor: "pointer"}} onClick={(e) => { e.stopPropagation(); handleDeleteNote(n.id) }}>🗑️</button>
                        </div>
                        <p style={{fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis"}}>
                          {n.content}
                        </p>
                      </div>
                    ))}
                  </div>

                </div>

                {/* Notes Workspace / Editor */}
                <div className="glass-card" style={{display: "flex", flexDirection: "column", gap: "15px", minHeight: "500px"}}>
                  {activeNote ? (
                    <div style={{display: "flex", flexDirection: "column", gap: "15px", height: "100%"}}>
                      <div style={{display: "flex", justifyContent: "space-between", alignItems: "center"}}>
                        <input 
                          value={activeNote.title} 
                          onChange={(e) => setActiveNote({...activeNote, title: e.target.value})}
                          style={{fontSize: "1.4rem", fontWeight: "bold", border: "none", background: "none", padding: 0}}
                        />
                        <div style={{display: "flex", gap: "10px"}}>
                          <button className="btn-secondary" onClick={handleSaveActiveNote}>💾 Save changes</button>
                          <button className="btn-primary" onClick={handleSummarizeNote} disabled={noteSummaryLoading}>
                            🧠 {noteSummaryLoading ? "Summarizing..." : "AI Summarize"}
                          </button>
                        </div>
                      </div>
                      
                      <textarea 
                        value={activeNote.content} 
                        onChange={(e) => setActiveNote({...activeNote, content: e.target.value})}
                        style={{flex: 1, minHeight: "250px", width: "100%", background: "rgba(0,0,0,0.15)", border: "1px solid var(--border-color)", padding: "15px", borderRadius: "var(--radius-sm)", resize: "none"}}
                      />

                      {/* AI Summary Panel */}
                      {(noteSummary || noteSummaryLoading) && (
                        <div style={styles.summaryBox}>
                          <h4 style={{color: "var(--accent-cyan)", marginBottom: "8px"}}>🧠 AI Core Takeaways</h4>
                          {noteSummaryLoading ? (
                            <p style={{fontSize: "0.9rem", fontStyle: "italic"}}>Reading and extracting points from note...</p>
                          ) : (
                            <p style={{fontSize: "0.9rem", color: "#e2e8f0", whiteSpace: "pre-line"}}>{noteSummary}</p>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{display: "flex", alignItems: "center", justifyContent: "center", flex: 1, flexDirection: "column", color: "var(--text-secondary)"}}>
                      <span>📝 Select a note from the sidebar or make a new note.</span>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* TAB 5: GOALS */}
          {activeTab === "goals" && (
            <div style={styles.viewPanel}>
              <div style={{display: "grid", gridTemplateColumns: "1fr 2fr", gap: "24px"}}>
                
                {/* Goal creator */}
                <div className="glass-card">
                  <h3 style={{marginBottom: "15px"}}>Add Long-Term Goal</h3>
                  <form onSubmit={handleCreateGoal} style={{display: "flex", flexDirection: "column", gap: "12px"}}>
                    <input 
                      placeholder="Goal description..." 
                      value={newGoal.title} 
                      onChange={(e) => setNewGoal({...newGoal, title: e.target.value})}
                      required
                    />
                    <input 
                      type="date" 
                      value={newGoal.target_date} 
                      onChange={(e) => setNewGoal({...newGoal, target_date: e.target.value})}
                    />
                    <div style={{display: "flex", flexDirection: "column", gap: "5px"}}>
                      <label style={{fontSize: "0.8rem"}}>Starting Progress: {newGoal.progress}%</label>
                      <input 
                        type="range" 
                        min="0" 
                        max="100" 
                        value={newGoal.progress} 
                        onChange={(e) => setNewGoal({...newGoal, progress: Number(e.target.value)})}
                      />
                    </div>
                    <button type="submit" className="btn-primary">Initialize Goal</button>
                  </form>
                </div>

                {/* Goals List */}
                <div style={{display: "flex", flexDirection: "column", gap: "15px"}}>
                  {goals.length === 0 ? (
                    <div className="glass-card" style={{textAlign: "center", padding: "40px"}}>
                      <p>No goals defined yet. Set high-level milestones!</p>
                    </div>
                  ) : (
                    goals.map(g => (
                      <div key={g.id} className="glass-card" style={{display: "flex", flexDirection: "column", gap: "12px"}}>
                        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center"}}>
                          <div>
                            <h4 style={{color: "#fff"}}>{g.title}</h4>
                            <span style={{fontSize: "0.8rem", color: "var(--text-secondary)"}}>Target: {g.target_date || "No deadline"}</span>
                          </div>
                          <button style={styles.iconActionBtn} onClick={() => handleDeleteGoal(g.id)}>🗑️</button>
                        </div>

                        {/* Slider Progress Controls */}
                        <div style={{display: "flex", alignItems: "center", gap: "15px"}}>
                          <input 
                            type="range" 
                            min="0" 
                            max="100" 
                            value={g.progress}
                            disabled
                            style={{flex: 1, opacity: 0.6, cursor: "not-allowed"}}
                          />
                          <span style={{fontSize: "0.95rem", fontWeight: "bold", width: "40px"}}>{g.progress}%</span>
                        </div>

                        <div style={styles.progressBarBg}>
                          <div style={{...styles.progressBarFill, width: `${g.progress}%`, background: "var(--gradient-primary)"}} />
                        </div>

                        {/* View Progress Trigger */}
                        <div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "8px" }}>
                          <button 
                            type="button" 
                            className="btn-secondary" 
                            style={{ padding: "6px 12px", alignSelf: "flex-start", fontSize: "0.8rem" }}
                            disabled={goalFeedbackLoading[g.id]}
                            onClick={() => handleFetchGoalFeedback(g.id)}
                          >
                            🧠 {goalFeedbackLoading[g.id] ? "Analyzing Progress..." : "View Progress"}
                          </button>

                          {goalFeedback[g.id] && (
                            <div style={{
                              background: "rgba(0, 242, 255, 0.04)",
                              border: "1px solid rgba(0, 242, 255, 0.15)",
                              borderRadius: "var(--radius-sm)",
                              padding: "10px 12px",
                              fontSize: "0.82rem",
                              color: "#cbd5e1",
                              lineHeight: "1.4"
                            }}>
                              <strong style={{ color: "var(--accent-cyan)", display: "block", marginBottom: "4px" }}>🧠 AI Progress Audit</strong>
                              {goalFeedback[g.id]}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

              </div>
            </div>
          )}

          {/* TAB 6: CALENDAR */}
          {activeTab === "calendar" && (
            <div style={styles.viewPanel}>
              <div style={{display: "grid", gridTemplateColumns: "1fr 2fr", gap: "24px"}}>
                
                {/* Event creation card */}
                <div className="glass-card">
                  <h3 style={{marginBottom: "15px"}}>Schedule Calendar Event</h3>
                  <form onSubmit={handleCreateEvent} style={{display: "flex", flexDirection: "column", gap: "12px"}}>
                    <input 
                      placeholder="Event name / meeting details..." 
                      value={newEvent.title} 
                      onChange={(e) => setNewEvent({...newEvent, title: e.target.value})}
                      required
                    />
                    <input 
                      type="date" 
                      value={newEvent.event_date} 
                      onChange={(e) => setNewEvent({...newEvent, event_date: e.target.value})}
                      required
                    />
                    <button type="submit" className="btn-primary">Add Event</button>
                  </form>
                </div>

                {/* Calendar Lists */}
                <div className="glass-card">
                  <h3 style={{marginBottom: "15px"}}>📅 Agenda Schedule</h3>
                  {events.length === 0 ? (
                    <p style={{color: "var(--text-secondary)"}}>No upcoming events scheduled.</p>
                  ) : (
                    <div style={{display: "flex", flexDirection: "column", gap: "10px"}}>
                      {events.map(e => (
                        <div key={e.id} style={styles.eventItem}>
                          <div style={styles.eventDateBox}>
                            <span style={{fontSize: "0.75rem", color: "var(--accent-purple)", fontWeight: "bold"}}>DATE</span>
                            <span style={{fontSize: "0.95rem", fontWeight: "bold", color: "#fff"}}>{e.event_date}</span>
                          </div>
                          <div style={{flex: 1}}>
                            <h4 style={{color: "#fff"}}>{e.title}</h4>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* TAB 7: AI BRAIN */}
          {activeTab === "ai" && (
            <div style={styles.viewPanel}>
              
              {/* Top AI action panels */}
              <div style={styles.aiNav}>
                <button className="btn-secondary" onClick={handleGeneratePlan} disabled={aiLoading.plan}>
                  📅 {aiLoading.plan ? "Analyzing Tasks..." : "Generate Daily Plan"}
                </button>
                <button className="btn-secondary" onClick={handleAnalyzeHabits} disabled={aiLoading.habits}>
                  📈 {aiLoading.habits ? "Analyzing History..." : "Study Pattern Insights"}
                </button>
                <button className="btn-secondary" onClick={handleAISchedule} disabled={aiLoading.schedule}>
                  ⚡ {aiLoading.schedule ? "Scheduling..." : "Auto Smart Schedule"}
                </button>
                <button className="btn-secondary" onClick={handlePredictProductivity} disabled={aiLoading.predict}>
                  🔮 {aiLoading.predict ? "Computing Score..." : "Predict Next Week"}
                </button>
              </div>

              <div style={{display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "24px", marginTop: "20px"}}>
                
                {/* Left: Chatbot Interface */}
                <div className="glass-card" style={{display: "flex", flexDirection: "column", height: "450px"}}>
                  <h3 style={{marginBottom: "10px", display: "flex", alignItems: "center", gap: "8px"}}>
                    <span>🧠</span> FlowOS AI Assistant
                  </h3>
                  
                  {/* Chat logs */}
                  <div style={styles.chatLogs}>
                    {aiChat.length === 0 && (
                      <p style={{textAlign: "center", color: "var(--text-muted)", marginTop: "40px"}}>
                        Ask me anything about prioritizing tasks, optimizing focus hours, or resolving blockages.
                      </p>
                    )}
                    {aiChat.map((msg, index) => (
                      <div key={index} style={{
                        ...styles.chatBubble, 
                        alignSelf: msg.sender === "user" ? "flex-end" : "flex-start",
                        backgroundColor: msg.sender === "user" ? "var(--accent-purple)" : "rgba(255,255,255,0.06)",
                        borderRadius: msg.sender === "user" ? "14px 14px 2px 14px" : "14px 14px 14px 2px"
                      }}>
                        <p style={{fontSize: "0.85rem", margin: 0, color: "#fff"}}>{msg.text}</p>
                      </div>
                    ))}
                    {aiLoading.ask && (
                      <div style={{...styles.chatBubble, alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.03)"}}>
                        <p style={{fontSize: "0.85rem", margin: 0, fontStyle: "italic"}}>Thinking...</p>
                      </div>
                    )}
                  </div>

                  {/* Input Chat */}
                  <form onSubmit={handleAskAI} style={{display: "flex", gap: "10px", marginTop: "10px"}}>
                    <input 
                      placeholder="Ask the AI brain..." 
                      value={aiQuestion} 
                      onChange={(e) => setAiQuestion(e.target.value)}
                      required
                    />
                    <button type="submit" className="btn-primary" disabled={aiLoading.ask}>Send</button>
                  </form>
                </div>

                {/* Right: AI Plan / Analytics Screen Output */}
                <div className="glass-card" style={{height: "450px", overflowY: "auto"}}>
                  <h3 style={{color: "var(--accent-cyan)", marginBottom: "15px"}}>🧠 Computed AI Insight</h3>

                  {/* Render plan */}
                  {aiPlan && (
                    <div style={{marginBottom: "20px"}}>
                      <h4>📅 Optimal Daily Schedule</h4>
                      <p style={styles.aiOutputText}>{aiPlan}</p>
                    </div>
                  )}

                  {/* Render habit insights */}
                  {aiHabits && (
                    <div style={{marginBottom: "20px"}}>
                      <h4>📈 Study Habits Analysis</h4>
                      <p style={styles.aiOutputText}>{aiHabits}</p>
                    </div>
                  )}

                  {/* Render schedule */}
                  {aiSchedule && (
                    <div style={{marginBottom: "20px"}}>
                      <h4>⚡ Smart Scheduled Time-Slots</h4>
                      <p style={styles.aiOutputText}>{aiSchedule}</p>
                    </div>
                  )}

                  {/* Render prediction */}
                  {aiPrediction && (
                    <div style={{marginBottom: "20px"}}>
                      <h4>🔮 Next Week Productivity Forecast</h4>
                      <p style={styles.aiOutputText}>{aiPrediction}</p>
                    </div>
                  )}

                  {!aiPlan && !aiHabits && !aiSchedule && !aiPrediction && (
                    <div style={{display: "flex", alignItems: "center", justifyContent: "center", height: "80%", color: "var(--text-muted)", fontSize: "0.9rem", textAlign: "center"}}>
                      Click one of the buttons above to query custom study schedules, and active work streaks.
                    </div>
                  )}
                </div>
              </div>

            </div>
          )}

          {/* TAB 8: ANALYTICS */}
          {activeTab === "analytics" && (() => {
            // Calculate completed tasks per day for SVG Line Chart (deprecated / not used)
            const daysCompleted = [0, 0, 0, 0, 0, 0, 0]
            tasks.forEach(t => {
              if (t.status === "Completed" && t.due_date) {
                const date = new Date(t.due_date + "T12:00:00")
                if (!isNaN(date)) {
                  const dayIdx = date.getDay()
                  daysCompleted[dayIdx] += 1
                }
              }
            })
            const finalThisWeek = daysCompleted
            const finalLastWeek = [0, 0, 0, 0, 0, 0, 0]

            // Calculate completed tasks per day for the last 7 days
            const getLast7DaysCompletions = () => {
              const result = []
              const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
              for (let i = 6; i >= 0; i--) {
                const d = new Date()
                d.setDate(d.getDate() - i)
                
                const year = d.getFullYear()
                const month = String(d.getMonth() + 1).padStart(2, '0')
                const dateVal = String(d.getDate()).padStart(2, '0')
                const dateStr = `${year}-${month}-${dateVal}`
                
                const label = `${weekdayNames[d.getDay()]}, ${d.getMonth() + 1}/${d.getDate()}`
                
                const completedToday = tasks.filter(t => {
                  if (t.status !== "Completed") return false
                  if (t.due_date) {
                    return t.due_date.startsWith(dateStr)
                  }
                  return i === 0
                })
                
                result.push({ label, value: completedToday.length })
              }
              return result
            }
            const histogramData = getLast7DaysCompletions()

            // Priority counts — no demo fallback; donut center = real total
            let high = 0
            let med = 0
            let low = 0
            tasks.forEach(t => {
              if (t.priority === "High") high++
              else if (t.priority === "Medium") med++
              else if (t.priority === "Low") low++
            })
            const totalTasks = high + med + low

            const completedLocal = tasks.filter(t => t.status === "Completed").length
            const FOCUS_BLOCK_GOAL = 10
            const focusProgressPct = Math.min(
              100,
              Math.round((analytics.focus_sessions / FOCUS_BLOCK_GOAL) * 100)
            )
            const taskMasteryPct =
              totalTasks > 0 ? Math.round((completedLocal / totalTasks) * 100) : 0

            // XP from real counters only (no fixed +1500 bump)
            const focusPointsXP = Math.max(
              0,
              analytics.focus_sessions * 250 +
                analytics.completed_tasks * 100 +
                streak * 300
            )

            // Recent activity = latest tasks by id (completed + pending), live from list
            const sortedByRecency = [...tasks].sort((a, b) => (b.id || 0) - (a.id || 0))
            const activities = []
            sortedByRecency.slice(0, 15).forEach(t => {
              const done = t.status === "Completed"
              activities.push({
                id: `#TSK-${t.id}`,
                action: done ? `Completed: "${t.task}"` : `Queued: "${t.task}"`,
                date: t.due_date || "—",
                points: done ? "+100 XP" : "—",
                status: done ? "Complete" : "Pending",
                statusColor: done ? "var(--accent-green)" : "var(--accent-orange)",
              })
            })
            if (activities.length === 0) {
              activities.push({
                id: "—",
                action: "No tasks yet. Add tasks from the Tasks tab.",
                date: "—",
                points: "—",
                status: "Info",
                statusColor: "var(--text-muted)",
              })
            }
            const recentActivitiesList = activities

            const pctOf = (n) => (totalTasks > 0 ? Math.round((n / totalTasks) * 100) : 0)

            const rampTo = (v) => {
              const n = Math.max(0, Number(v) || 0)
              return Array.from({ length: 7 }, (_, i) => Math.round((n * i) / 6))
            }
            const completedSparkData = rampTo(analytics.completed_tasks)
            const sessionsSparkData = rampTo(analytics.focus_sessions)
            const streakSparkData = rampTo(streak)
            const gradeScore =
              weeklyReport.productivity === "Great"
                ? 8
                : weeklyReport.productivity === "Good"
                  ? 6
                  : 4
            const gradeSparkData = rampTo(gradeScore)

            return (
              <div style={styles.viewPanel} className="animate-fade-in">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                    padding: "12px 16px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid rgba(0, 242, 255, 0.22)",
                    background: "rgba(0, 242, 255, 0.06)",
                    fontSize: "0.82rem",
                    color: "var(--text-secondary)",
                    letterSpacing: "0.03em",
                  }}
                >
                  <span>
                    <strong style={{ color: "#ecfeff" }}>Live analytics</strong>
                    {" · "}syncs every ~3.5s + instant on task actions
                  </span>
                  <span style={{ color: "var(--accent-teal)", fontWeight: "500" }}>
                    Last sync:{" "}
                    {analyticsLastSynced
                      ? analyticsLastSynced.toLocaleTimeString(undefined, {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })
                      : "—"}
                  </span>
                </div>

                {/* 1. TOP ROW: FOUR PREMIUM STAT CARDS */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "20px", width: "100%" }}>
                  
                  {/* Completed Tasks */}
                  <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "16px 20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={styles.statLabel}>Completed Tasks</span>
                      <span style={{ fontSize: "0.75rem", color: "var(--accent-green)", fontWeight: "bold" }}>
                        {formatLiveDelta(liveStatDeltas.completed)}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: "4px" }}>
                      <h2 style={{ fontSize: "2rem", fontWeight: "800", color: "#fff", margin: 0 }}>{analytics.completed_tasks}</h2>
                      <Sparkline color="var(--accent-green)" data={completedSparkData} />
                    </div>
                  </div>

                  {/* Focus Sessions */}
                  <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "16px 20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={styles.statLabel}>Focus Blocks</span>
                      <span style={{ fontSize: "0.75rem", color: "var(--accent-purple)", fontWeight: "bold" }}>
                        {formatLiveDelta(liveStatDeltas.focus)}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: "4px" }}>
                      <h2 style={{ fontSize: "2rem", fontWeight: "800", color: "#fff", margin: 0 }}>{analytics.focus_sessions}</h2>
                      <Sparkline color="var(--accent-purple)" data={sessionsSparkData} />
                    </div>
                  </div>

                  {/* Habit Streak */}
                  <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "16px 20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={styles.statLabel}>Current Streak</span>
                      <span style={{ fontSize: "0.75rem", color: "var(--accent-orange)", fontWeight: "bold" }}>
                        {formatLiveDelta(liveStatDeltas.streak)}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: "4px" }}>
                      <h2 style={{ fontSize: "2rem", fontWeight: "800", color: "#fff", margin: 0 }}>{streak}d</h2>
                      <Sparkline color="var(--accent-orange)" data={streakSparkData} />
                    </div>
                  </div>

                  {/* Productivity Rating */}
                  <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "16px 20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={styles.statLabel}>Performance Grade</span>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          color: "var(--accent-cyan)",
                          fontWeight: "bold",
                          textAlign: "right",
                          maxWidth: "120px",
                          lineHeight: 1.25,
                        }}
                      >
                        {liveStatDeltas.productivity
                          ? liveStatDeltas.productivity
                          : formatLiveDelta(liveStatDeltas.weeklyCompleted)}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: "4px" }}>
                      <h2 style={{ fontSize: "1.4rem", fontWeight: "800", color: weeklyReport.productivity === "Great" ? "var(--accent-green)" : weeklyReport.productivity === "Good" ? "var(--accent-cyan)" : "var(--accent-orange)", margin: 0, textTransform: "uppercase" }}>{weeklyReport.productivity}</h2>
                      <Sparkline color="var(--accent-cyan)" data={gradeSparkData} />
                    </div>
                  </div>

                </div>

                {/* 2. MIDDLE ROW: WAVE PERFORMANCE LINE CHART & DONUT CHART */}
                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "20px", marginTop: "10px" }}>
                  
                  {/* Left: Curved Wave Chart replaced with Histogram */}
                  <div className="glass-card" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <h3 style={{ fontSize: "1.1rem", color: "#fff", margin: 0 }}>Histogram</h3>
                        <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Weekly completed tasks history</span>
                      </div>
                    </div>
                    
                    <div style={{ marginTop: "10px" }}>
                      <HistogramChart data={histogramData} yLabel="Tasks" />
                    </div>
                  </div>

                  {/* Right: Donut Chart Priority Breakdown */}
                  <div className="glass-card" style={{ padding: "20px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                    <div>
                      <h3 style={{ fontSize: "1.1rem", color: "#fff", margin: 0 }}>Priority Breakdown</h3>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Focus items weight scale</span>
                    </div>

                    <div style={{ margin: "15px 0" }}>
                      <DonutChart high={high} med={med} low={low} />
                    </div>

                    {/* Donut Legend */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.8rem" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--text-secondary)" }}>
                          <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--accent-purple)" }} /> High Priority
                        </span>
                        <strong style={{ color: "#fff" }}>{high} ({pctOf(high)}%)</strong>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--text-secondary)" }}>
                          <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--accent-cyan)" }} /> Medium Priority
                        </span>
                        <strong style={{ color: "#fff" }}>{med} ({pctOf(med)}%)</strong>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--text-secondary)" }}>
                          <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--accent-blue)" }} /> Low Priority
                        </span>
                        <strong style={{ color: "#fff" }}>{low} ({pctOf(low)}%)</strong>
                      </div>
                    </div>
                  </div>

                </div>

                {/* 3. BOTTOM ROW: RECENT ACTIVITIES TABLE & PERSONAL MILESTONES */}
                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "20px", marginTop: "10px" }}>
                  
                  {/* Left: Recent Activity Feed */}
                  <div className="glass-card" style={{ padding: "20px" }}>
                    <h3 style={{ fontSize: "1.1rem", color: "#fff", marginBottom: "15px" }}>Recent Activity Stream</h3>
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.85rem" }}>
                        <thead>
                          <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.06)", color: "var(--text-muted)" }}>
                            <th style={{ padding: "10px 8px", fontWeight: "500" }}>Activity ID</th>
                            <th style={{ padding: "10px 8px", fontWeight: "500" }}>Focus Action</th>
                            <th style={{ padding: "10px 8px", fontWeight: "500" }}>Timestamp</th>
                            <th style={{ padding: "10px 8px", fontWeight: "500" }}>Yield</th>
                            <th style={{ padding: "10px 8px", fontWeight: "500", textAlign: "right" }}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {recentActivitiesList.map((act, index) => (
                            <tr key={index} style={{ borderBottom: index !== recentActivitiesList.length - 1 ? "1px solid rgba(255,255,255,0.03)" : "none" }}>
                              <td style={{ padding: "12px 8px", color: "var(--text-secondary)", fontFamily: "monospace" }}>{act.id}</td>
                              <td style={{ padding: "12px 8px", color: "#fff", fontWeight: "500" }}>{act.action}</td>
                              <td style={{ padding: "12px 8px", color: "var(--text-secondary)" }}>{act.date}</td>
                              <td style={{ padding: "12px 8px", color: "var(--accent-cyan)", fontWeight: "600" }}>{act.points}</td>
                              <td style={{ padding: "12px 8px", textAlign: "right" }}>
                                <span
                                  style={{
                                    fontSize: "0.72rem",
                                    padding: "3px 8px",
                                    borderRadius: "12px",
                                    fontWeight: "600",
                                    ...(act.status === "Info"
                                      ? {
                                          background: "rgba(148, 163, 184, 0.12)",
                                          color: "#cbd5e1",
                                          border: "1px solid rgba(148, 163, 184, 0.28)",
                                        }
                                      : act.status === "Complete"
                                        ? {
                                            background: "rgba(34, 197, 94, 0.12)",
                                            color: "var(--accent-green)",
                                            border: "1px solid rgba(34, 197, 94, 0.35)",
                                          }
                                        : {
                                            background: "rgba(245, 158, 11, 0.12)",
                                            color: "var(--accent-orange)",
                                            border: "1px solid rgba(245, 158, 11, 0.35)",
                                          }),
                                  }}
                                >
                                  {act.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Right: FlowCard & Circular Dials */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                    
                    {/* Futuristic visa card */}
                    <FlowCard name={username || "FlowState Member"} level={weeklyReport.productivity === "Great" ? "Elite Focus Pro" : "Deep Focus Member"} points={focusPointsXP} />

                    {/* Circular Indicators */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <CircularDial
                        percent={focusProgressPct}
                        label="Focus Target Yield"
                        valueText={`${analytics.focus_sessions} / ${FOCUS_BLOCK_GOAL} blocks`}
                        color="var(--accent-purple)"
                      />
                      <CircularDial
                        percent={taskMasteryPct}
                        label="Task Mastery Yield"
                        valueText={`${completedLocal} / ${totalTasks} tasks`}
                        color="var(--accent-cyan)"
                      />
                    </div>

                  </div>

                </div>

              </div>
            )
          })()}

        </section>

      </main>

    </div>
  )
}

const styles = {
  dashboardContainer: {
    display: "flex",
    height: "100vh",
    width: "100vw",
    overflow: "hidden",
  },
  sidebar: {
    width: "228px",
    background: "var(--bg-sidebar)",
    backdropFilter: "blur(20px)",
    borderRight: "1px solid var(--border-color)",
    padding: "24px 14px",
    display: "flex",
    flexDirection: "column",
    gap: "32px",
    height: "100%",
  },
  sidebarBrand: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    paddingLeft: "10px",
  },
  logoIcon: {
    width: "32px",
    height: "32px",
    borderRadius: "var(--radius-md)",
    background: "var(--gradient-primary)",
    boxShadow: "0 0 18px rgba(0, 242, 255, 0.25)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: {
    fontSize: "1.25rem",
    fontWeight: "600",
    color: "#fff",
    letterSpacing: "0.04em",
  },
  navMenu: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    flex: 1,
  },
  navItem: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "12px 14px",
    borderRadius: "var(--radius-md)",
    color: "var(--text-secondary)",
    fontSize: "0.9rem",
    fontWeight: "400",
    letterSpacing: "0.03em",
    textAlign: "left",
    background: "transparent",
    border: "1px solid transparent",
    width: "100%",
  },
  navItemActive: {
    background: "rgba(239, 68, 68, 0.08)",
    color: "#fecaca",
    border: "1px solid rgba(239, 68, 68, 0.22)",
    borderLeft: "4px solid var(--accent-red)",
    paddingLeft: "11px",
    boxShadow: "inset 0 0 24px rgba(239, 68, 68, 0.06)",
  },
  logoutBtn: {
    background: "rgba(255, 255, 255, 0.04)",
    border: "1px solid var(--border-color)",
    padding: "10px",
    borderRadius: "var(--radius-md)",
    color: "#fff",
    fontSize: "0.9rem",
    width: "100%",
  },
  mainContent: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    height: "100%",
    overflow: "hidden",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "20px 32px",
    borderBottom: "1px solid var(--border-color)",
    background: "rgba(15, 17, 35, 0.35)",
    backdropFilter: "blur(14px)",
  },
  welcomeText: {
    fontSize: "1.35rem",
    fontWeight: "500",
    letterSpacing: "0.04em",
    margin: 0,
  },
  dayText: {
    fontSize: "0.86rem",
    fontWeight: "300",
    letterSpacing: "0.035em",
    color: "var(--text-secondary)",
  },
  headerActions: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
  },
  streakIndicator: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    border: "1px solid rgba(245, 158, 11, 0.35)",
    borderRadius: "22px",
    padding: "8px 16px",
    fontSize: "0.82rem",
    fontWeight: "500",
    letterSpacing: "0.04em",
    color: "#fcd34d",
  },
  streakCount: {
    marginLeft: "4px",
  },
  iconBtn: {
    background: "rgba(255,255,255,0.05)",
    border: "1px solid var(--border-color)",
    width: "40px",
    height: "40px",
    borderRadius: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#fff",
    position: "relative",
  },
  badge: {
    position: "absolute",
    top: "-3px",
    right: "-3px",
    backgroundColor: "var(--accent-red)",
    color: "#fff",
    fontSize: "0.7rem",
    fontWeight: "bold",
    borderRadius: "50%",
    width: "16px",
    height: "16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  notificationWrapper: {
    position: "relative",
  },
  notificationDropdown: {
    position: "absolute",
    right: 0,
    top: "45px",
    width: "280px",
    zIndex: 10,
    padding: "16px",
  },
  notifItem: {
    padding: "8px 0",
    borderBottom: "1px solid rgba(255,255,255,0.05)",
  },
  activeView: {
    flex: 1,
    padding: "32px",
    overflowY: "auto",
  },
  tabGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "24px",
  },
  statContainer: {
    gridColumn: "span 3",
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "20px",
  },
  statCard: {
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  statLabel: {
    fontSize: "0.85rem",
    color: "var(--text-secondary)",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  progressBarBg: {
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    height: "10px",
    borderRadius: "10px",
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    background: "var(--gradient-primary)",
    borderRadius: "10px",
    transition: "width 0.4s ease",
  },
  miniTaskItem: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "12px 14px",
    background: "rgba(255,255,255,0.03)",
    borderRadius: "var(--radius-md)",
    border: "1px solid var(--border-color)",
  },
  prioTag: {
    marginLeft: "auto",
    fontSize: "0.75rem",
    padding: "2px 8px",
    borderRadius: "10px",
    fontWeight: "600",
  },
  viewPanel: {
    display: "flex",
    flexDirection: "column",
    gap: "20px",
    height: "100%",
  },
  toolbar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: "rgba(255,255,255,0.04)",
    padding: "12px 18px",
    borderRadius: "var(--radius-lg)",
    border: "1px solid var(--border-color)",
  },
  filterBtn: {
    background: "transparent",
    border: "1px solid transparent",
    color: "var(--text-secondary)",
    fontSize: "0.84rem",
    fontWeight: "400",
    letterSpacing: "0.03em",
    padding: "8px 14px",
    borderRadius: "var(--radius-md)",
  },
  filterBtnActive: {
    background: "rgba(0, 242, 255, 0.08)",
    borderColor: "rgba(0, 242, 255, 0.28)",
    color: "#ecfeff",
  },
  taskCard: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "16px 20px",
  },
  taskFormError: {
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    border: "1px solid rgba(239, 68, 68, 0.28)",
    color: "#fecaca",
    padding: "10px 14px",
    borderRadius: "var(--radius-md)",
    fontSize: "0.85rem",
    lineHeight: 1.45,
  },
  iconActionBtn: {
    background: "none",
    fontSize: "1.1rem",
    padding: "6px",
    borderRadius: "var(--radius-md)",
  },
  iconActionBtnHover: {
    background: "rgba(255,255,255,0.05)",
  },
  pomodoroCard: {
    width: "100%",
    maxWidth: "460px",
    padding: "40px",
  },
  timerDisplay: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    margin: "30px 0",
  },
  timerRing: {
    width: "220px",
    height: "220px",
    borderRadius: "50%",
    border: "6px solid rgba(0, 242, 255, 0.14)",
    borderTopColor: "var(--accent-teal)",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    boxShadow: "0 0 36px rgba(0, 242, 255, 0.18)",
  },
  timerNumbers: {
    fontSize: "3.2rem",
    fontWeight: "600",
    color: "#fff",
    fontFamily: "monospace",
    lineHeight: "1",
    marginBottom: "5px",
  },
  pomoSettings: {
    display: "flex",
    gap: "16px",
    marginTop: "30px",
    borderTop: "1px solid rgba(255,255,255,0.08)",
    paddingTop: "20px",
  },
  miniNoteCard: {
    padding: "14px",
    cursor: "pointer",
    textAlign: "left",
  },
  summaryBox: {
    background: "rgba(0, 242, 255, 0.06)",
    border: "1px solid rgba(0, 242, 255, 0.18)",
    borderRadius: "var(--radius-md)",
    padding: "15px",
    marginTop: "auto",
  },
  eventItem: {
    display: "flex",
    gap: "15px",
    alignItems: "center",
    padding: "12px",
    background: "rgba(255,255,255,0.02)",
    border: "1px solid var(--border-color)",
    borderRadius: "var(--radius-sm)",
  },
  eventDateBox: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    background: "rgba(168, 85, 247, 0.08)",
    border: "1px solid rgba(168, 85, 247, 0.2)",
    padding: "6px 12px",
    borderRadius: "6px",
    minWidth: "90px",
  },
  aiNav: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    borderBottom: "1px solid rgba(255,255,255,0.08)",
    paddingBottom: "15px",
  },
  chatLogs: {
    flex: 1,
    overflowY: "auto",
    padding: "10px",
    background: "rgba(0,0,0,0.15)",
    border: "1px solid var(--border-color)",
    borderRadius: "var(--radius-sm)",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  chatBubble: {
    maxWidth: "80%",
    padding: "10px 14px",
    lineHeight: "1.4",
  },
  aiOutputText: {
    color: "#e2e8f0",
    fontSize: "0.9rem",
    whiteSpace: "pre-line",
    background: "rgba(0,0,0,0.15)",
    padding: "12px",
    borderRadius: "6px",
    border: "1px solid var(--border-color)",
    lineHeight: "1.5",
  },
  reportRow: {
    display: "flex",
    justifyContent: "space-between",
    padding: "10px 0",
    borderBottom: "1px solid rgba(255,255,255,0.05)",
    fontSize: "0.9rem",
  },
}

export default Dashboard