import { useState, useEffect } from "react"
import api from "../services/api"

function Tasks() {
  const [task, setTask] = useState("")
  const [priority, setPriority] = useState("")
  const [tasks, setTasks] = useState([])

  useEffect(() => {
    fetchTasks()
  }, [])

  const fetchTasks = async () => {
    try {
      const token = localStorage.getItem("token")
      const response = await api.get("/tasks", {
        headers: { Authorization: `Bearer ${token}` },
      })
      setTasks(response.data)
    } catch (error) {
      console.log(error)
    }
  }

  const createTask = async () => {
    try {
      const token = localStorage.getItem("token")
      await api.post(
        "/task",
        { task, priority, status: "Pending" },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      fetchTasks()
    } catch (error) {
      console.log(error)
    }
  }

  return (
    <div style={{ padding: "32px", maxWidth: "720px", margin: "0 auto" }}>
      <div className="glass-card animate-fade-in">
        <h1 style={{ marginBottom: "8px", letterSpacing: "0.04em" }}>Tasks</h1>
        <p style={{ marginBottom: "24px", fontWeight: "300" }}>
          Quick list — matches your FlowOS neon theme.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <input placeholder="Task" value={task} onChange={(e) => setTask(e.target.value)} />
          <input
            placeholder="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          />
          <button type="button" className="btn-primary" onClick={createTask} style={{ alignSelf: "flex-start" }}>
            Add Task
          </button>
        </div>

        <hr style={{ margin: "28px 0", border: "none", borderTop: "1px solid var(--border-color)" }} />

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {tasks.map((t, index) => (
            <div
              key={index}
              style={{
                padding: "16px",
                borderRadius: "var(--radius-md)",
                background: "rgba(255,255,255,0.03)",
                border: "1px solid var(--border-color)",
              }}
            >
              <h3 style={{ marginBottom: "6px", fontWeight: "500" }}>{t.task}</h3>
              <p style={{ fontSize: "0.9rem" }}>
                Priority: {t.priority}
              </p>
              <p style={{ fontSize: "0.9rem" }}>
                Status: {t.status}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default Tasks
