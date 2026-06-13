import { useState, useEffect, useRef } from "react"
import { useNavigate, Link } from "react-router-dom"
import api from "../services/api"

function Signup() {
  const navigate = useNavigate()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [loading, setLoading] = useState(false)
  const videoRef = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    if (video) {
      video.muted = true
      video.playsInline = true
      const playVideo = () => {
        video.play().catch(err => {
          console.warn("Autoplay was prevented, waiting for user interaction:", err)
        })
      }
      
      // Try playing immediately
      playVideo()

      // Fallback: play as soon as there is any user interaction on the document
      const handleInteraction = () => {
        if (video.paused) {
          playVideo()
        }
        document.removeEventListener("click", handleInteraction)
        document.removeEventListener("keydown", handleInteraction)
        document.removeEventListener("touchstart", handleInteraction)
      }

      document.addEventListener("click", handleInteraction)
      document.addEventListener("keydown", handleInteraction)
      document.addEventListener("touchstart", handleInteraction)

      return () => {
        document.removeEventListener("click", handleInteraction)
        document.removeEventListener("keydown", handleInteraction)
        document.removeEventListener("touchstart", handleInteraction)
      }
    }
  }, [])

  const handleSignup = async (e) => {
    e.preventDefault()
    if (!name || !email || !password) {
      setError("Please fill in all fields")
      return
    }

    setError("")
    setSuccess("")
    setLoading(true)

    try {
      await api.post("/signup", { name, email, password })
      setSuccess("Account created successfully! Redirecting...")
      setTimeout(() => {
        navigate("/")
      }, 1500)
    } catch (err) {
      setError(err.userMessage || err.response?.data?.error || "Registration failed. Try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.container}>
      {/* Background Video */}
      <video
        ref={videoRef}
        autoPlay
        loop
        muted
        playsInline
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          zIndex: -2,
          pointerEvents: "none"
        }}
      >
        <source src="/bg-video.mp4" type="video/mp4" />
      </video>
      {/* Dark glass backdrop overlay for readability */}
      <div style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        backgroundColor: "rgba(8, 9, 21, 0.72)",
        backdropFilter: "blur(6px)",
        zIndex: -1,
        pointerEvents: "none"
      }} />

      <div style={styles.glassCard} className="glass-card animate-fade-in">
        <div style={styles.logoContainer}>
          <div style={styles.logoIcon}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{color: "#fff"}}>
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
            </svg>
          </div>
          <h1 style={styles.logoText}>Flow<span style={styles.logoAccent}>OS</span></h1>
        </div>
        
        <h2 style={styles.title}>Create Account</h2>
        <p style={styles.subtitle}>Get started with your productivity OS</p>

        {error && <div style={styles.errorAlert}>{error}</div>}
        {success && <div style={styles.successAlert}>{success}</div>}

        <form onSubmit={handleSignup} style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Full Name</label>
            <input
              type="text"
              placeholder="Gaurav Singh"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={styles.input}
              required
            />
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Email Address</label>
            <input
              type="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={styles.input}
              required
            />
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Password</label>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={styles.input}
              required
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary" style={styles.button}>
            {loading ? "Registering..." : "Create Workspace"}
          </button>
        </form>

        <div style={styles.footer}>
          <span style={styles.footerText}>Already have an account? </span>
          <Link to="/" style={styles.link}>Sign In</Link>
        </div>
      </div>
    </div>
  )
}

const styles = {
  container: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "100vh",
    width: "100vw",
    padding: "20px",
  },
  glassCard: {
    width: "100%",
    maxWidth: "420px",
    padding: "40px 32px",
    display: "flex",
    flexDirection: "column",
    textAlign: "left",
  },
  logoContainer: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    marginBottom: "24px",
  },
  logoIcon: {
    width: "40px",
    height: "40px",
    borderRadius: "var(--radius-md)",
    background: "var(--gradient-primary)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 0 20px rgba(0, 242, 255, 0.35)",
  },
  logoText: {
    fontSize: "1.55rem",
    fontWeight: "600",
    letterSpacing: "0.045em",
    color: "#fff",
    margin: 0,
  },
  logoAccent: {
    color: "var(--accent-teal)",
  },
  title: {
    fontSize: "1.65rem",
    fontWeight: "500",
    letterSpacing: "0.04em",
    marginBottom: "6px",
    color: "#fff",
  },
  subtitle: {
    fontSize: "0.9rem",
    fontWeight: "300",
    letterSpacing: "0.035em",
    color: "var(--text-secondary)",
    marginBottom: "28px",
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "20px",
  },
  inputGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  label: {
    fontSize: "0.78rem",
    fontWeight: "500",
    color: "var(--text-secondary)",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
  },
  input: {
    width: "100%",
    fontSize: "0.95rem",
  },
  button: {
    width: "100%",
    padding: "12px",
    fontSize: "1rem",
    marginTop: "10px",
  },
  errorAlert: {
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    border: "1px solid rgba(239, 68, 68, 0.28)",
    color: "#fecaca",
    padding: "12px 16px",
    borderRadius: "var(--radius-md)",
    fontSize: "0.85rem",
    marginBottom: "20px",
    lineHeight: "1.4",
  },
  successAlert: {
    backgroundColor: "rgba(34, 197, 94, 0.12)",
    border: "1px solid rgba(34, 197, 94, 0.28)",
    color: "#86efac",
    padding: "12px 16px",
    borderRadius: "var(--radius-md)",
    fontSize: "0.85rem",
    marginBottom: "20px",
    lineHeight: "1.4",
  },
  footer: {
    marginTop: "28px",
    textAlign: "center",
    fontSize: "0.9rem",
  },
  footerText: {
    color: "var(--text-secondary)",
  },
  link: {
    color: "var(--accent-teal)",
    fontWeight: "500",
    textDecoration: "none",
    letterSpacing: "0.03em",
  },
}

export default Signup