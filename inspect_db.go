//go:build ignore

// Standalone DB inspection helper — excluded from normal `go build` (avoids duplicate main).
// Run: go run inspect_db.go

package main

import (
	"database/sql"
	"fmt"
	"log"

	_ "github.com/lib/pq"
)

func main() {
	connStr := "host=localhost user=postgres password=Gaurav2529 dbname=flowos sslmode=disable"
	db, err := sql.Open("postgres", connStr)
	if err != nil {
		log.Fatalf("Failed to open DB: %v", err)
	}
	defer db.Close()

	tables := []string{"notes", "notifications", "users", "tasks", "pomodoro_sessions", "goals", "streaks", "events"}

	fmt.Println("--- Database Table Column Verification ---")
	for _, tableName := range tables {
		fmt.Printf("\nTable: %s\n", tableName)
		rows, err := db.Query(`
			SELECT column_name, data_type, is_nullable 
			FROM information_schema.columns 
			WHERE table_name = $1 
			ORDER BY ordinal_position`, tableName)
		if err != nil {
			fmt.Printf("  Error querying columns: %v\n", err)
			continue
		}
		
		count := 0
		for rows.Next() {
			var colName, dataType, isNullable string
			if err := rows.Scan(&colName, &dataType, &isNullable); err != nil {
				fmt.Printf("  Scan error: %v\n", err)
				break
			}
			fmt.Printf("  - %s (%s, Nullable: %s)\n", colName, dataType, isNullable)
			count++
		}
		rows.Close()

		if count == 0 {
			fmt.Println("  [Table not found or has no columns]")
		}
	}
}
