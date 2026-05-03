package main

import (
	"backend/internal/routes"
	"database/sql"
	"fmt"
	"log"
	"os"
	"time"

	_ "github.com/denisenkom/go-mssqldb"
	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
)

var db *sql.DB

func main() {

	app := fiber.New()

	// Configurar CORS globalmente
	app.Use(cors.New(cors.Config{
		AllowOrigins: "*",
		AllowMethods: "GET,POST,PUT,DELETE,OPTIONS",
		AllowHeaders: "Origin, Content-Type, Accept, Authorization",
	}))

	routes.SetupRoutes(app, &db)

	host := getEnv("API_HOST", "0.0.0.0")
	port := getEnv("API_PORT", "4000")

	go func() {
		if err := connectDB(); err != nil {
			log.Println("Advertencia: No se pudo conectar a la base de datos:", err)
			log.Println("El servidor continuará sin base de datos")
		}
	}()

	log.Printf("API escuchando en http://%s:%s", host, port)

	if err := app.Listen(fmt.Sprintf("%s:%s", host, port)); err != nil {
		log.Fatal("Error al iniciar servidor:", err)
	}
}

func connectDB() error {
	server := getEnv("DB_SERVER", "localhost")
	port := getEnv("SQL_PORT", "1433")
	user := getEnv("DB_USER", "sa")
	password := getEnv("SA_PASSWORD", "your_secure_password")
	database := getEnv("DB_NAME", "AYD_DATABASE")

	connString := fmt.Sprintf(
		"server=%s;port=%s;user id=%s;password=%s;database=%s;encrypt=disable",
		server, port, user, password, database,
	)

	var err error
	db, err = sql.Open("sqlserver", connString)
	if err != nil {
		return err
	}

	for i := 1; i <= 10; i++ {
		err = db.Ping()
		if err == nil {
			log.Println("Conexión exitosa a la base de datos")
			return nil
		}
		log.Printf("Reintento %d/10...", i)
		time.Sleep(5 * time.Second)
	}

	return fmt.Errorf("no se pudo conectar después de varios intentos: %v", err)
}

func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}
