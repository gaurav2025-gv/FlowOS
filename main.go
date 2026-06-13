package main

import (
	"bufio"
	"context"
	"database/sql"
	"fmt"
	"log"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	_ "github.com/lib/pq"
	"golang.org/x/crypto/bcrypt"
	"google.golang.org/genai"
)

func loadEnv() {
	file, err := os.Open(".env")
	if err != nil {
		return // Ignore if file doesn't exist
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		parts := strings.SplitN(line, "=", 2)
		if len(parts) == 2 {
			key := strings.TrimSpace(parts[0])
			value := strings.TrimSpace(parts[1])
			value = strings.Trim(value, `"'`)
			os.Setenv(key, value)
		}
	}
}


type User struct {
	ID       int    `json:"id"`
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

type Task struct {
	ID       int    `json:"id"`
	Task     string `json:"task"`
	Priority string `json:"priority"`
	Status   string `json:"status"`
	DueDate  string `json:"due_date"`
}

type Pomodoro struct {
	ID           int    `json:"id"`
	WorkMinutes  int    `json:"work_minutes"`
	BreakMinutes int    `json:"break_minutes"`
	Status       string `json:"status"`
}

type Note struct {
	ID        int    `json:"id"`
	Title     string `json:"title"`
	Content   string `json:"content"`
	CreatedAt string `json:"created_at,omitempty"`
}

type Goal struct {
	ID         int    `json:"id"`
	Title      string `json:"title"`
	TargetDate string `json:"target_date"`
	Progress   int    `json:"progress"`
}

type Streak struct {
	CurrentStreak int    `json:"current_streak"`
	LastCompleted string `json:"last_completed"`
}

type Event struct {
	ID        int    `json:"id"`
	Title     string `json:"title"`
	EventDate string `json:"event_date"`
}

type Notification struct {
	ID        int    `json:"id"`
	Message   string `json:"message"`
	Status    string `json:"status"`
	CreatedAt string `json:"created_at,omitempty"`
}

func createToken(userID int) (string, error) {
	token := jwt.NewWithClaims(
		jwt.SigningMethodHS256,
		jwt.MapClaims{
			"user_id": userID,
			"exp":     time.Now().Add(24 * time.Hour).Unix(),
		},
	)
	return token.SignedString([]byte("mysecretkey"))
}

func getUserID(tokenString string) (int, error) {
	token, err := jwt.Parse(
		tokenString,
		func(token *jwt.Token) (interface{}, error) {
			return []byte("mysecretkey"), nil
		},
	)
	if err != nil {
		return 0, err
	}

	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok || !token.Valid {
		return 0, fmt.Errorf("invalid token claims")
	}

	userIDVal, exists := claims["user_id"]
	if !exists {
		return 0, fmt.Errorf("user_id not found in token")
	}

	switch val := userIDVal.(type) {
	case float64:
		return int(val), nil
	case int:
		return val, nil
	default:
		return 0, fmt.Errorf("invalid user_id type in token")
	}
}

func AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if len(authHeader) < 8 {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "No token"})
			c.Abort()
			return
		}

		tokenString := authHeader[7:]
		userID, err := getUserID(tokenString)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid token"})
			c.Abort()
			return
		}

		c.Set("userID", userID)
		c.Next()
	}
}

func CORSMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Browsers reject Allow-Origin: * together with Allow-Credentials: true.
		// Echo the request Origin when present so credentialed / cross-port dev works.
		origin := c.Request.Header.Get("Origin")
		if origin != "" {
			c.Writer.Header().Set("Access-Control-Allow-Origin", origin)
			c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
		} else {
			c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
		}
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	}
}

func askGemini(prompt string) (string, error) {
	ctx := context.Background()
	apiKey := os.Getenv("GEMINI_API_KEY")
	if apiKey == "" {
		log.Println("GEMINI_API_KEY is not set. Using fallback simulation.")
		return "AI Brain: Running in sandbox mode. Set GEMINI_API_KEY to receive real-time study habits guidance.", nil
	}

	client, err := genai.NewClient(
		ctx,
		&genai.ClientConfig{
			APIKey: apiKey,
		},
	)
	if err != nil {
		return "", err
	}

	modelsToTry := []string{
		"gemini-2.5-flash",
		"gemini-2.5-flash-lite",
		"gemini-2.5-pro",
	}

	var lastErr error
	var response *genai.GenerateContentResponse

	for _, modelName := range modelsToTry {
		response, err = client.Models.GenerateContent(
			ctx,
			modelName,
			genai.Text(prompt),
			nil,
		)
		if err == nil {
			return response.Text(), nil
		}
		log.Printf("Gemini call for model %s failed: %v", modelName, err)
		lastErr = err
	}

	return "", lastErr
}

func main() {
	loadEnv()
	db = connectDB()
	defer db.Close()

	r := gin.Default()
	r.Use(CORSMiddleware())

	r.GET("/", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"message": "FlowOS Backend API is running successfully!"})
	})

	// Auth Routes
	r.POST("/signup", func(c *gin.Context) {
		var user User
		if err := c.BindJSON(&user); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data"})
			return
		}

		hashedPassword, err := bcrypt.GenerateFromPassword([]byte(user.Password), bcrypt.DefaultCost)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Password hashing failed"})
			return
		}

		query := `INSERT INTO users (name, email, password) VALUES ($1, $2, $3) RETURNING id`
		var newUserID int
		err = db.QueryRow(query, user.Name, user.Email, string(hashedPassword)).Scan(&newUserID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Email already exists or database error"})
			return
		}

		// Initialize Streak
		_, _ = db.Exec(`INSERT INTO streaks (user_id, current_streak, last_completed) VALUES ($1, 0, $2)`, newUserID, time.Now().Add(-48*time.Hour))

		c.JSON(http.StatusOK, gin.H{"message": "Signup successful"})
	})

	r.POST("/login", func(c *gin.Context) {
		var user User
		if err := c.BindJSON(&user); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data"})
			return
		}

		var userID int
		var name string
		var storedPassword string

		query := `SELECT id, name, password FROM users WHERE email=$1`
		err := db.QueryRow(query, user.Email).Scan(&userID, &name, &storedPassword)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "User not found"})
			return
		}

		err = bcrypt.CompareHashAndPassword([]byte(storedPassword), []byte(user.Password))
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Incorrect password"})
			return
		}

		token, err := createToken(userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Token generation failed"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"message": "Login successful",
			"name":    name,
			"token":   token,
		})
	})

	// V1 Tasks Routes
	r.POST("/task", AuthMiddleware(), func(c *gin.Context) {
		var task Task
		if err := c.BindJSON(&task); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data"})
			return
		}

		userID := c.MustGet("userID").(int)
		query := `INSERT INTO tasks (task, priority, status, due_date, user_id) VALUES ($1, $2, $3, $4, $5)`
		_, err := db.Exec(query, task.Task, task.Priority, task.Status, task.DueDate, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database write error"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Task created"})
	})

	r.GET("/tasks", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		query := `SELECT id, task, priority, status, due_date FROM tasks WHERE user_id=$1`
		rows, err := db.Query(query, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database read error"})
			return
		}
		defer rows.Close()

		tasks := []Task{}
		for rows.Next() {
			var t Task
			var dueDate sql.NullString
			if err := rows.Scan(&t.ID, &t.Task, &t.Priority, &t.Status, &dueDate); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Data scan error"})
				return
			}
			t.DueDate = dueDate.String
			tasks = append(tasks, t)
		}

		c.JSON(http.StatusOK, tasks)
	})

	r.PUT("/task/:id", AuthMiddleware(), func(c *gin.Context) {
		idStr := c.Param("id")
		taskID, err := strconv.Atoi(idStr)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid task ID"})
			return
		}

		var task Task
		if err := c.BindJSON(&task); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid data"})
			return
		}

		userID := c.MustGet("userID").(int)
		query := `UPDATE tasks SET task=$1, priority=$2, status=$3, due_date=$4 WHERE id=$5 AND user_id=$6`
		_, err = db.Exec(query, task.Task, task.Priority, task.Status, task.DueDate, taskID, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Update failed"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Task updated"})
	})

	r.DELETE("/task/:id", AuthMiddleware(), func(c *gin.Context) {
		idStr := c.Param("id")
		taskID, err := strconv.Atoi(idStr)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid task ID"})
			return
		}

		userID := c.MustGet("userID").(int)
		query := `DELETE FROM tasks WHERE id=$1 AND user_id=$2`
		_, err = db.Exec(query, taskID, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Delete failed"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Task deleted"})
	})

	r.GET("/tasks/filter/:status", AuthMiddleware(), func(c *gin.Context) {
		status := c.Param("status")
		userID := c.MustGet("userID").(int)
		query := `SELECT id, task, priority, status, due_date FROM tasks WHERE user_id=$1 AND status=$2`
		rows, err := db.Query(query, userID, status)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
			return
		}
		defer rows.Close()

		tasks := []Task{}
		for rows.Next() {
			var t Task
			var dueDate sql.NullString
			if err := rows.Scan(&t.ID, &t.Task, &t.Priority, &t.Status, &dueDate); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Data scan error"})
				return
			}
			t.DueDate = dueDate.String
			tasks = append(tasks, t)
		}
		c.JSON(http.StatusOK, tasks)
	})

	r.GET("/tasks/sort", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		query := `
			SELECT id, task, priority, status, due_date FROM tasks WHERE user_id=$1
			ORDER BY 
			CASE 
				WHEN priority='High' THEN 1
				WHEN priority='Medium' THEN 2
				WHEN priority='Low' THEN 3
				ELSE 4
			END`
		rows, err := db.Query(query, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
			return
		}
		defer rows.Close()

		tasks := []Task{}
		for rows.Next() {
			var t Task
			var dueDate sql.NullString
			if err := rows.Scan(&t.ID, &t.Task, &t.Priority, &t.Status, &dueDate); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Data scan error"})
				return
			}
			t.DueDate = dueDate.String
			tasks = append(tasks, t)
		}
		c.JSON(http.StatusOK, tasks)
	})

	r.GET("/tasks/overdue", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		query := `
			SELECT id, task, priority, status, due_date FROM tasks 
			WHERE user_id=$1 AND due_date < TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD') AND status != 'Completed'`
		rows, err := db.Query(query, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
			return
		}
		defer rows.Close()

		tasks := []Task{}
		for rows.Next() {
			var t Task
			var dueDate sql.NullString
			if err := rows.Scan(&t.ID, &t.Task, &t.Priority, &t.Status, &dueDate); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Data scan error"})
				return
			}
			t.DueDate = dueDate.String
			tasks = append(tasks, t)
		}
		c.JSON(http.StatusOK, tasks)
	})

	r.GET("/tasks/today", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		query := `
			SELECT id, task, priority, status, due_date FROM tasks 
			WHERE user_id=$1 AND due_date = TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD')`
		rows, err := db.Query(query, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
			return
		}
		defer rows.Close()

		tasks := []Task{}
		for rows.Next() {
			var t Task
			var dueDate sql.NullString
			if err := rows.Scan(&t.ID, &t.Task, &t.Priority, &t.Status, &dueDate); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Data scan error"})
				return
			}
			t.DueDate = dueDate.String
			tasks = append(tasks, t)
		}
		c.JSON(http.StatusOK, tasks)
	})

	r.GET("/dashboard", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		var total, completed, pending int

		_ = db.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1`, userID).Scan(&total)
		_ = db.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status='Completed'`, userID).Scan(&completed)
		_ = db.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status='Pending'`, userID).Scan(&pending)

		c.JSON(http.StatusOK, gin.H{
			"total":     total,
			"completed": completed,
			"pending":   pending,
		})
	})

	r.GET("/progress", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		var total, completed int

		_ = db.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1`, userID).Scan(&total)
		_ = db.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status='Completed'`, userID).Scan(&completed)

		progress := 0.0
		if total > 0 {
			progress = (float64(completed) / float64(total)) * 100
		}

		c.JSON(http.StatusOK, gin.H{"progress": progress})
	})

	// V2 Productivity Routes
	r.POST("/pomodoro", AuthMiddleware(), func(c *gin.Context) {
		var session Pomodoro
		if err := c.BindJSON(&session); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data"})
			return
		}

		userID := c.MustGet("userID").(int)
		query := `INSERT INTO pomodoro_sessions (work_minutes, break_minutes, status, user_id) VALUES ($1, $2, $3, $4)`
		_, err := db.Exec(query, session.WorkMinutes, session.BreakMinutes, session.Status, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Pomodoro focus logged"})
	})

	r.GET("/pomodoro", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		query := `SELECT id, work_minutes, break_minutes, status, created_at FROM pomodoro_sessions WHERE user_id=$1 ORDER BY created_at ASC`
		rows, err := db.Query(query, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database read error"})
			return
		}
		defer rows.Close()

		type PomodoroResponse struct {
			ID           int       `json:"id"`
			WorkMinutes  int       `json:"work_minutes"`
			BreakMinutes int       `json:"break_minutes"`
			Status       string    `json:"status"`
			CreatedAt    time.Time `json:"created_at"`
		}

		sessions := []PomodoroResponse{}
		for rows.Next() {
			var s PomodoroResponse
			if err := rows.Scan(&s.ID, &s.WorkMinutes, &s.BreakMinutes, &s.Status, &s.CreatedAt); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Data scan error"})
				return
			}
			sessions = append(sessions, s)
		}
		c.JSON(http.StatusOK, sessions)
	})

	r.GET("/notes", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		query := `SELECT id, title, content FROM notes WHERE user_id=$1 ORDER BY created_at DESC`
		rows, err := db.Query(query, userID)
		if err != nil {
			log.Printf("Error querying notes for userID %d: %v", userID, err)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database read error: " + err.Error()})
			return
		}
		defer rows.Close()

		notes := []Note{}
		for rows.Next() {
			var n Note
			if err := rows.Scan(&n.ID, &n.Title, &n.Content); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Data scan error"})
				return
			}
			notes = append(notes, n)
		}
		c.JSON(http.StatusOK, notes)
	})

	r.POST("/note", AuthMiddleware(), func(c *gin.Context) {
		var note Note
		if err := c.BindJSON(&note); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data"})
			return
		}

		userID := c.MustGet("userID").(int)
		query := `INSERT INTO notes (title, content, user_id) VALUES ($1, $2, $3) RETURNING id`
		var noteID int
		err := db.QueryRow(query, note.Title, note.Content, userID).Scan(&noteID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database write error"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Note created", "id": noteID})
	})

	r.PUT("/note/:id", AuthMiddleware(), func(c *gin.Context) {
		idStr := c.Param("id")
		noteID, err := strconv.Atoi(idStr)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid note ID"})
			return
		}

		var note Note
		if err := c.BindJSON(&note); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid data"})
			return
		}

		userID := c.MustGet("userID").(int)
		query := `UPDATE notes SET title=$1, content=$2 WHERE id=$3 AND user_id=$4`
		_, err = db.Exec(query, note.Title, note.Content, noteID, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Update failed"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Note updated"})
	})

	r.DELETE("/note/:id", AuthMiddleware(), func(c *gin.Context) {
		idStr := c.Param("id")
		noteID, err := strconv.Atoi(idStr)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid note ID"})
			return
		}

		userID := c.MustGet("userID").(int)
		query := `DELETE FROM notes WHERE id=$1 AND user_id=$2`
		_, err = db.Exec(query, noteID, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Delete failed"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Note deleted"})
	})

	r.POST("/goal", AuthMiddleware(), func(c *gin.Context) {
		var goal Goal
		if err := c.BindJSON(&goal); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data"})
			return
		}

		userID := c.MustGet("userID").(int)
		query := `INSERT INTO goals (title, target_date, progress, user_id) VALUES ($1, $2, $3, $4)`
		_, err := db.Exec(query, goal.Title, goal.TargetDate, goal.Progress, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database write error"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Goal created"})
	})

	r.GET("/goals", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		query := `SELECT id, title, target_date, progress FROM goals WHERE user_id=$1`
		rows, err := db.Query(query, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database read error"})
			return
		}
		defer rows.Close()

		goals := []Goal{}
		for rows.Next() {
			var g Goal
			if err := rows.Scan(&g.ID, &g.Title, &g.TargetDate, &g.Progress); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Data scan error"})
				return
			}
			goals = append(goals, g)
		}
		c.JSON(http.StatusOK, goals)
	})

	r.PUT("/goal/:id", AuthMiddleware(), func(c *gin.Context) {
		idStr := c.Param("id")
		goalID, err := strconv.Atoi(idStr)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid goal ID"})
			return
		}

		var goal Goal
		if err := c.BindJSON(&goal); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid data"})
			return
		}

		userID := c.MustGet("userID").(int)
		query := `UPDATE goals SET title=$1, target_date=$2, progress=$3 WHERE id=$4 AND user_id=$5`
		_, err = db.Exec(query, goal.Title, goal.TargetDate, goal.Progress, goalID, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Update failed"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Goal updated"})
	})

	r.DELETE("/goal/:id", AuthMiddleware(), func(c *gin.Context) {
		idStr := c.Param("id")
		goalID, err := strconv.Atoi(idStr)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid goal ID"})
			return
		}

		userID := c.MustGet("userID").(int)
		query := `DELETE FROM goals WHERE id=$1 AND user_id=$2`
		_, err = db.Exec(query, goalID, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Delete failed"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Goal deleted"})
	})

	r.GET("/streak", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		var streak int
		var lastCompleted time.Time
		err := db.QueryRow(`SELECT current_streak, last_completed FROM streaks WHERE user_id=$1`, userID).Scan(&streak, &lastCompleted)
		if err == sql.ErrNoRows {
			c.JSON(http.StatusOK, gin.H{"current_streak": 0, "last_completed": ""})
			return
		} else if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"current_streak": streak, "last_completed": lastCompleted.Format("2006-01-02")})
	})

	r.POST("/streak/init", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		_, err := db.Exec(`INSERT INTO streaks (current_streak, last_completed, user_id) VALUES (0, $1, $2) ON CONFLICT (user_id) DO NOTHING`, time.Now().Add(-48*time.Hour), userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "Streak initialized"})
	})

	r.PUT("/streak/update", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		var streak int
		var lastDate time.Time

		err := db.QueryRow(`SELECT current_streak, last_completed FROM streaks WHERE user_id=$1`, userID).Scan(&streak, &lastDate)
		if err == sql.ErrNoRows {
			streak = 0
			lastDate = time.Now().Add(-48 * time.Hour)
			_, _ = db.Exec(`INSERT INTO streaks (user_id, current_streak, last_completed) VALUES ($1, 0, $2)`, userID, lastDate)
		} else if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Streak query failed"})
			return
		}

		now := time.Now()
		if lastDate.Year() == now.Year() && lastDate.YearDay() == now.YearDay() {
			// Already completed today, keep same
		} else if now.Sub(lastDate).Hours() <= 36 {
			streak++
		} else {
			streak = 1
		}

		_, err = db.Exec(`UPDATE streaks SET current_streak=$1, last_completed=$2 WHERE user_id=$3`, streak, now, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Streak update failed"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"current_streak": streak})
	})

	r.GET("/events", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		query := `SELECT id, title, event_date FROM events WHERE user_id=$1 ORDER BY event_date ASC`
		rows, err := db.Query(query, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database read error"})
			return
		}
		defer rows.Close()

		events := []Event{}
		for rows.Next() {
			var e Event
			if err := rows.Scan(&e.ID, &e.Title, &e.EventDate); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Data scan error"})
				return
			}
			events = append(events, e)
		}
		c.JSON(http.StatusOK, events)
	})

	r.POST("/event", AuthMiddleware(), func(c *gin.Context) {
		var event Event
		if err := c.BindJSON(&event); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data"})
			return
		}

		userID := c.MustGet("userID").(int)
		query := `INSERT INTO events (title, event_date, user_id) VALUES ($1, $2, $3)`
		_, err := db.Exec(query, event.Title, event.EventDate, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Event created"})
	})

	r.GET("/notifications", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		query := `SELECT id, message, status FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20`
		rows, err := db.Query(query, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database read error"})
			return
		}
		defer rows.Close()

		notifications := []Notification{}
		for rows.Next() {
			var n Notification
			if err := rows.Scan(&n.ID, &n.Message, &n.Status); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Data scan error"})
				return
			}
			notifications = append(notifications, n)
		}
		c.JSON(http.StatusOK, notifications)
	})

	r.POST("/notification", AuthMiddleware(), func(c *gin.Context) {
		var notif Notification
		if err := c.BindJSON(&notif); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data"})
			return
		}

		userID := c.MustGet("userID").(int)
		query := `INSERT INTO notifications (message, status, user_id) VALUES ($1, $2, $3)`
		_, err := db.Exec(query, notif.Message, notif.Status, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Notification created"})
	})

	// V3 Analytics Routes
	r.GET("/analytics", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		var completed, focusSessions, streak int

		_ = db.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status='Completed'`, userID).Scan(&completed)
		_ = db.QueryRow(`SELECT COUNT(*) FROM pomodoro_sessions WHERE user_id=$1 AND status='Completed'`, userID).Scan(&focusSessions)
		_ = db.QueryRow(`SELECT current_streak FROM streaks WHERE user_id=$1`, userID).Scan(&streak)

		c.JSON(http.StatusOK, gin.H{
			"completed_tasks": completed,
			"focus_sessions":  focusSessions,
			"current_streak":  streak,
		})
	})

	r.GET("/weekly-report", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		var completed, focus, streak int

		_ = db.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status='Completed'`, userID).Scan(&completed)
		_ = db.QueryRow(`SELECT COUNT(*) FROM pomodoro_sessions WHERE user_id=$1`, userID).Scan(&focus)
		_ = db.QueryRow(`SELECT current_streak FROM streaks WHERE user_id=$1`, userID).Scan(&streak)

		productivity := "Average"
		if completed > 15 {
			productivity = "Great"
		} else if completed > 8 {
			productivity = "Good"
		}

		c.JSON(http.StatusOK, gin.H{
			"completed_tasks": completed,
			"current_streak":  streak,
			"focus_sessions":  focus,
			"productivity":    productivity,
		})
	})

	// V4 AI Brain Endpoints
	r.POST("/ai/ask", AuthMiddleware(), func(c *gin.Context) {
		var req struct {
			Question string `json:"question"`
		}
		if err := c.BindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question input"})
			return
		}

		userID := c.MustGet("userID").(int)
		// Fetch recent tasks for context
		var taskList string
		rows, err := db.Query(`SELECT task, priority, status FROM tasks WHERE user_id=$1 LIMIT 10`, userID)
		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var t, p, s string
				_ = rows.Scan(&t, &p, &s)
				taskList += fmt.Sprintf("- %s (Priority: %s, Status: %s)\n", t, p, s)
			}
		}

		prompt := fmt.Sprintf("You are the FlowOS AI Brain productivity assistant. The user is asking: %s\n\nHere is their current task list for context:\n%s\nProvide a friendly, highly actionable SDE-level productivity advice.", req.Question, taskList)
		ans, err := askGemini(prompt)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, gin.H{"answer": ans})
	})

	r.POST("/ai/plan", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)

		var tasksContext string
		rows, err := db.Query(`SELECT task, priority, due_date FROM tasks WHERE user_id=$1 AND status='Pending'`, userID)
		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var t, p, d string
				_ = rows.Scan(&t, &p, &d)
				tasksContext += fmt.Sprintf("- %s (Priority: %s, Due: %s)\n", t, p, d)
			}
		}

		var goalsContext string
		rowsG, err := db.Query(`SELECT title, progress FROM goals WHERE user_id=$1`, userID)
		if err == nil {
			defer rowsG.Close()
			for rowsG.Next() {
				var gt string
				var gp int
				_ = rowsG.Scan(&gt, &gp)
				goalsContext += fmt.Sprintf("- Goal: %s (Progress: %d%%)\n", gt, gp)
			}
		}

		prompt := fmt.Sprintf(`Create a high-productivity hourly study/work schedule for today.
Pending Tasks:
%s
Long-Term Goals:
%s
Structure the daily plan logically, detailing blocks for High-priority tasks, deep work sessions, and breaks.`, tasksContext, goalsContext)

		plan, err := askGemini(prompt)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, gin.H{"plan": plan})
	})

	r.GET("/ai/habits", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		var completed, focusSessions, streak int

		_ = db.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status='Completed'`, userID).Scan(&completed)
		_ = db.QueryRow(`SELECT COUNT(*) FROM pomodoro_sessions WHERE user_id=$1`, userID).Scan(&focusSessions)
		_ = db.QueryRow(`SELECT current_streak FROM streaks WHERE user_id=$1`, userID).Scan(&streak)

		prompt := fmt.Sprintf(`Analyze the user's productivity habits.
Stats:
- Completed Tasks: %d
- Pomodoro Sessions: %d
- Current Streak: %d days

Provide 3 key actionable SDE habit tips to increase performance, maintain momentum, and avoid burnout.`, completed, focusSessions, streak)

		insights, err := askGemini(prompt)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, gin.H{"habits_analysis": insights})
	})

	r.GET("/ai/suggest", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)

		var tasksContext string
		rows, err := db.Query(`SELECT task, priority, due_date FROM tasks WHERE user_id=$1 AND status='Pending'`, userID)
		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var t, p, d string
				_ = rows.Scan(&t, &p, &d)
				tasksContext += fmt.Sprintf("- %s (Priority: %s, Due: %s)\n", t, p, d)
			}
		}

		prompt := fmt.Sprintf(`Here are my pending tasks:
%s
Recommend exactly 2 tasks I should start focusing on right now. Keep your explanation concise and justify your prioritization based on urgency or workload.`, tasksContext)

		suggestions, err := askGemini(prompt)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, gin.H{"suggestions": suggestions})
	})

	r.POST("/ai/schedule", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)

		var tasksContext string
		rows, err := db.Query(`SELECT task, priority, due_date FROM tasks WHERE user_id=$1 AND status='Pending'`, userID)
		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var t, p, d string
				_ = rows.Scan(&t, &p, &d)
				tasksContext += fmt.Sprintf("- %s (Priority: %s, Due: %s)\n", t, p, d)
			}
		}

		prompt := fmt.Sprintf(`Organize these tasks into morning, afternoon, and evening slots based on priority and due dates:
%s
Return a neat schedule layout.`, tasksContext)

		schedule, err := askGemini(prompt)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, gin.H{"schedule": schedule})
	})

	r.POST("/ai/summarize-notes", AuthMiddleware(), func(c *gin.Context) {
		var req struct {
			NoteContent string `json:"note_content"`
		}
		if err := c.BindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid note content"})
			return
		}

		prompt := fmt.Sprintf(`Summarize the following note into a concise, professional summary with bullet points:
%s`, req.NoteContent)

		summary, err := askGemini(prompt)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, gin.H{"summary": summary})
	})

	r.GET("/ai/predict-productivity", AuthMiddleware(), func(c *gin.Context) {
		userID := c.MustGet("userID").(int)
		var completed, focusSessions int

		_ = db.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status='Completed'`, userID).Scan(&completed)
		_ = db.QueryRow(`SELECT COUNT(*) FROM pomodoro_sessions WHERE user_id=$1`, userID).Scan(&focusSessions)

		prompt := fmt.Sprintf(`Based on my completed tasks (%d) and pomodoro sessions (%d) this week:
1. Predict my productivity score (out of 100) for next week.
2. Provide a 2-sentence productivity forecast.`, completed, focusSessions)

		prediction, err := askGemini(prompt)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, gin.H{"prediction": prediction})
	})
	r.POST("/ai/update-goal-progress", AuthMiddleware(), func(c *gin.Context) {
		var req struct {
			GoalID int `json:"goal_id"`
		}
		if err := c.BindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input"})
			return
		}
		userID := c.MustGet("userID").(int)
		var currentProgress int
		var goalTitle string
		err := db.QueryRow(`SELECT progress, title FROM goals WHERE id=$1 AND user_id=$2`, req.GoalID, userID).Scan(&currentProgress, &goalTitle)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Goal not found"})
			return
		}

		var completedTasksList, pendingTasksList string
		rowsT, err := db.Query(`SELECT task, priority, status FROM tasks WHERE user_id=$1`, userID)
		if err == nil {
			defer rowsT.Close()
			for rowsT.Next() {
				var t, p, s string
				_ = rowsT.Scan(&t, &p, &s)
				if s == "Completed" {
					completedTasksList += fmt.Sprintf("- %s (Priority: %s)\n", t, p)
				} else {
					pendingTasksList += fmt.Sprintf("- %s (Priority: %s)\n", t, p)
				}
			}
		}

		var focusSessionsCount int
		_ = db.QueryRow(`SELECT COUNT(*) FROM pomodoro_sessions WHERE user_id=$1 AND status='Completed'`, userID).Scan(&focusSessionsCount)

		prompt := fmt.Sprintf(`You are the FlowOS AI Goal Auditor.
The user is working towards the long-term goal: "%s".
Their current progress is recorded as %d%%.

Here is their actual workload status:
Completed Tasks:
%s
Pending Tasks:
%s
Focus Sessions Completed: %d

You must evaluate their progress with EXTREME STRICTNESS and critical SDE-level scrutiny. Follow these rules:
1. SEMANTIC RELEVANCY FILTER: Check each completed task. Do they directly and semantically advance the long-term goal ("%s")?
   - General wellness tasks, basic habits, or unrelated routines (e.g. "drink water", "go walk", "eat food", "clean room") do NOT count. If they have only completed such unrelated/basic tasks, their progress should be 0%% or decreased immediately to 0%%.
   - Do NOT award even 1%% of progress for irrelevant wellness chores.
2. TECHNICAL CHECKLIST ROADMAP: Provide a tough, realistic coaching feedback text. Tell them what their recent progress is (identify irrelevant work if necessary) and outline the actual high-bar technical roadmap required to advance towards "%s" (e.g., for technical goals, tell them to complete 1500+ LeetCode problems, code complex distributed backend systems, study system design patterns).
3. Determine what the new absolute progress percentage (an integer between 0 and 100) should be. If they have done no goal-relevant work, set it to 0%%.

Format your output EXACTLY as:
Progress: [number] | Feedback: [your strict coaching analysis text]`, goalTitle, currentProgress, completedTasksList, pendingTasksList, focusSessionsCount, goalTitle, goalTitle)

		response, err := askGemini(prompt)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		newProgress := currentProgress
		feedback := "AI is analyzing your workload. Try completing more tasks to increase progress!"
		
		parts := strings.SplitN(response, "|", 2)
		if len(parts) == 2 {
			progPart := strings.TrimSpace(parts[0])
			feedbackPart := strings.TrimSpace(parts[1])
			
			re := regexp.MustCompile(`\d+`)
			if match := re.FindString(progPart); match != "" {
				fmt.Sscanf(match, "%d", &newProgress)
			}
			
			if idx := strings.Index(feedbackPart, ":"); idx != -1 {
				feedback = strings.TrimSpace(feedbackPart[idx+1:])
			} else {
				feedback = feedbackPart
			}
		} else {
			re := regexp.MustCompile(`\d+`)
			if match := re.FindString(response); match != "" {
				fmt.Sscanf(match, "%d", &newProgress)
			}
		}

		if newProgress < 0 {
			newProgress = 0
		}
		if newProgress > 100 {
			newProgress = 100
		}
		_, err = db.Exec(`UPDATE goals SET progress=$1 WHERE id=$2 AND user_id=$3`, newProgress, req.GoalID, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update goal"})
			return
		}
		c.JSON(http.StatusOK, gin.H{
			"goal_id":      req.GoalID,
			"new_progress": newProgress,
			"feedback":     feedback,
		})
	})
	r.Run(":8081")
}