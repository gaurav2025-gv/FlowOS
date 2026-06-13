import axios from "axios"

/**
 * - Dev (vite): use `/api` → proxied to backend (same origin, no CORS pain).
 * - Prod: set VITE_API_BASE_URL in .env, or defaults to http://localhost:8081
 */
function resolveBaseURL() {
  const envUrl = import.meta.env.VITE_API_BASE_URL
  if (envUrl && String(envUrl).trim()) return envUrl.replace(/\/$/, "")
  if (import.meta.env.DEV) return "/api"
  return "http://localhost:8081"
}

const api = axios.create({
  baseURL: resolveBaseURL(),
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000,
})

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token")
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

/** Turn generic "Network Error" into something actionable in the UI */
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (!error.response && error.message === "Network Error") {
      error.userMessage =
        "Cannot reach the API. Start the Go backend on port 8081 (run FlowOS from repo root), or set VITE_API_BASE_URL if the server is elsewhere."
    }
    return Promise.reject(error)
  }
)

export default api
