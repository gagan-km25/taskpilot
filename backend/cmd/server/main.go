// Command server runs the TaskPilot REST API: it waits for PostgreSQL,
// creates the schema, and serves the /api routes.
package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"taskpilot/backend/internal/api"
	"taskpilot/backend/internal/store"
)

// connectAttempts × connectInterval gives the backend enough patience to
// outlast a postgres container's first boot.
const (
	connectAttempts = 30
	connectInterval = 2 * time.Second
)

func main() {
	port := envOr("PORT", "8080")

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	db, err := store.Open(ctx, databaseURL(), connectAttempts, connectInterval)
	if err != nil {
		log.Fatalf("startup: %v", err)
	}
	defer db.Close()

	if err := db.Migrate(ctx); err != nil {
		log.Fatalf("startup: %v", err)
	}
	log.Println("database schema is up to date")

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           api.NewRouter(api.New(db)),
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Printf("TaskPilot API listening on :%s", port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("shutting down")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("shutdown: %v", err)
	}
}

// databaseURL builds the PostgreSQL DSN. DATABASE_URL wins outright; otherwise
// individual DB_* variables are combined, with defaults matching
// docker-compose.yml.
func databaseURL() string {
	if url := os.Getenv("DATABASE_URL"); url != "" {
		return url
	}
	host := envOr("DB_HOST", "db")
	sslmode := envOr("DB_SSLMODE", "disable")
	return fmt.Sprintf(
		"postgres://%s:%s@%s:%s/%s?sslmode=%s",
		envOr("DB_USER", "taskpilot"),
		envOr("DB_PASSWORD", "taskpilot"),
		host,
		envOr("DB_PORT", "5432"),
		envOr("DB_NAME", "taskpilot"),
		sslmode,
	)
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
