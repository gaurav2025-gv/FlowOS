package main

import (
	"database/sql"
	"log"

	_ "github.com/lib/pq"
)

var db *sql.DB

func initSchema(database *sql.DB) {
	queries := []string{
		`CREATE TABLE IF NOT EXISTS users (
			id SERIAL PRIMARY KEY,
			name VARCHAR(100) NOT NULL,
			email VARCHAR(100) UNIQUE NOT NULL,
			password VARCHAR(255) NOT NULL
		);`,
		`CREATE TABLE IF NOT EXISTS tasks (
			id SERIAL PRIMARY KEY,
			task TEXT NOT NULL,
			priority VARCHAR(20) DEFAULT 'Medium',
			status VARCHAR(20) DEFAULT 'Pending',
			due_date VARCHAR(50),
			user_id INTEGER REFERENCES users(id) ON DELETE CASCADE
		);`,
		`CREATE TABLE IF NOT EXISTS pomodoro_sessions (
			id SERIAL PRIMARY KEY,
			work_minutes INTEGER DEFAULT 25,
			break_minutes INTEGER DEFAULT 5,
			status VARCHAR(50) DEFAULT 'Completed',
			user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		);`,
		`CREATE TABLE IF NOT EXISTS notes (
			id SERIAL PRIMARY KEY,
			title VARCHAR(200) NOT NULL,
			content TEXT,
			user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		);`,
		`CREATE TABLE IF NOT EXISTS goals (
			id SERIAL PRIMARY KEY,
			title VARCHAR(200) NOT NULL,
			target_date VARCHAR(50),
			progress INTEGER DEFAULT 0,
			user_id INTEGER REFERENCES users(id) ON DELETE CASCADE
		);`,
		`CREATE TABLE IF NOT EXISTS streaks (
			user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
			current_streak INTEGER DEFAULT 0,
			last_completed TIMESTAMP
		);`,
		`CREATE TABLE IF NOT EXISTS events (
			id SERIAL PRIMARY KEY,
			title VARCHAR(200) NOT NULL,
			event_date VARCHAR(50),
			user_id INTEGER REFERENCES users(id) ON DELETE CASCADE
		);`,
		`CREATE TABLE IF NOT EXISTS notifications (
			id SERIAL PRIMARY KEY,
			message TEXT NOT NULL,
			status VARCHAR(50) DEFAULT 'unread',
			user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		);`,
		// Migration queries to align pre-existing user schemas with FlowOS V2/V3 specifications
		`ALTER TABLE notes ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;`,
		`ALTER TABLE notifications ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;`,
		`ALTER TABLE pomodoro_sessions ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;`,
	}

	for _, query := range queries {
		_, err := database.Exec(query)
		if err != nil {
			log.Fatalf("Error executing schema query: %v", err)
		}
	}
}

func connectDB() *sql.DB {
	connStr := "host=localhost user=postgres password=Gaurav2529 dbname=flowos sslmode=disable"
	var err error
	db, err = sql.Open("postgres", connStr)
	if err != nil {
		log.Fatal(err)
	}

	initSchema(db)
	return db
}

