# 🌌 FlowOS - Next-Gen Productivity Workspace

FlowOS is a premium, glassmorphic productivity workspace built for developers, students, and power users. Combining high-performance Go APIs, a fluid React frontend, and Gemini AI coaching, FlowOS keeps you in a continuous flow state.

![FlowOS Banner](https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1964&auto=format&fit=crop)

---

## ✨ Core Features

*   **📺 Living Interface**: Fully animated landing page with a gorgeous looping video background, interactive glassmorphism, and responsive modern layouts.
*   **📊 Unified Dashboard**: A command center displaying active tasks, habits/streaks, upcoming calendar events, and real-time progress metrics.
*   **🤖 Gemini AI Coach**: A built-in AI mentor that strictly reviews goals (e.g. drinking water doesn't relate to SDE goals, resetting progress to 0% if requirements aren't met), and compiles actionable blueprints.
*   **📝 Markdown-Friendly Notes**: Quick note-taking with instant search and auto-saving for capturing thoughts instantly.
*   **📅 Event Calendar**: Visual scheduler and planner to map out milestones and daily commitments.
*   **⚡ Pomodoro Timer**: Dedicated work-break flow manager built to streamline focus intervals.
*   **🔑 Secure Architecture**: Token-based authentication using JWT and bcrypt hashing.

---

## 🛠 Tech Stack

### Backend
*   **Language**: Go (Golang)
*   **Framework**: Gin Gonic (REST API Web Framework)
*   **Database**: PostgreSQL
*   **Security**: bcrypt, JSON Web Tokens (JWT)
*   **AI Engine**: Google GenAI SDK (Gemini API)

### Frontend
*   **Framework**: React (Vite)
*   **Styling**: Modern Vanilla CSS, Glassmorphic variables, responsive layout
*   **Routing**: React Router DOM
*   **HTTP Client**: Axios

---

## 🚀 Getting Started

### Prerequisites
*   [Go](https://go.dev/doc/install) (version 1.20+)
*   [Node.js](https://nodejs.org/en) (v18+)
*   [PostgreSQL](https://www.postgresql.org/download/)

### Setup Instructions

1. **Clone the Repository**
   ```bash
   git clone https://github.com/gaurav2025-gv/FlowOS.git
   cd FlowOS
   ```

2. **Configure Environment Variables**
   Create a `.env` file in the root directory:
   ```env
   PORT=8080
   DB_HOST=localhost
   DB_PORT=5432
   DB_USER=your_db_user
   DB_PASSWORD=your_db_password
   DB_NAME=flowos
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

3. **Start the Backend**
   ```bash
   go run main.go
   ```

4. **Start the Frontend**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

---

## 🔒 Security & Best Practices
*   Never commit the `.env` file or API credentials to GitHub.
*   Local background media files are loaded directly from the public asset directory (`frontend/public/bg-video.mp4`) for instant load times (under 1s) and CORS reliability.
