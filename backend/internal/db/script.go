package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/exec"
	"time"

	_ "github.com/denisenkom/go-mssqldb"
	"github.com/joho/godotenv"
)

var db *sql.DB

func main() {
	if err := godotenv.Load(".env"); err != nil {
		log.Println("Advertencia: No se encontró archivo .env, usando variables del sistema")
	}

	log.Println("Iniciando contenedor de base de datos...")
	if err := startDockerCompose(); err != nil {
		log.Fatal("Error al iniciar Docker:", err)
	}

	log.Println("Esperando a que SQL Server inicie...")
	time.Sleep(45 * time.Second)

	if err := connectDB(); err != nil {
		log.Fatal("Error al conectar con la base de datos:", err)
	}
	defer db.Close()

	setupRoutes()

	port := getEnv("API_PORT", "8080")
	host := getEnv("API_HOST", "0.0.0.0")

	log.Printf("API escuchando en http://%s:%s", host, port)

	if err := http.ListenAndServe(fmt.Sprintf("%s:%s", host, port), nil); err != nil {
		log.Fatal(" Error al iniciar servidor:", err)
	}
}

func startDockerCompose() error {
	cmd := exec.Command("docker-compose", "up", "-d")
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	return cmd.Run()
}

func connectDB() error {
	server := getEnv("DB_SERVER", "localhost")
	port := getEnv("SQL_PORT", "14332")
	user := getEnv("DB_USER", "sa")
	password := getEnv("SA_PASSWORD", "your_secure_password")

	var err error
	db, err = sql.Open("sqlserver", connString)
	if err != nil {
		return err
	}
	for i := 0; i < 10; i++ {
		err = db.Ping()
		if err == nil {
			log.Println("Conexión exitosa a la base de datos")
			return nil
		}
		log.Printf("Reintento %d/10...", i+1)
		time.Sleep(5 * time.Second)
	}

	return fmt.Errorf("no se pudo conectar después de varios intentos: %v", err)
}

func getEnv(key, defaultValue string) string {
	value := os.Getenv(key)
	if value == "" {
		return defaultValue
	}
	return value
}

func setupRoutes() {
	http.HandleFunc("/health", healthCheck)
}

func healthCheck(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"status":  "OK",
		"message": "API y base de datos funcionando correctamente",
	})
}
