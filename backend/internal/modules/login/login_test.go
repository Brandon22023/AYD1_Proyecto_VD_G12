package login

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/gofiber/fiber/v2"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"golang.org/x/crypto/bcrypt"
)

func setupApp(db *sql.DB) *fiber.App {
	app := fiber.New()
	dbPtr := &db
	app.Post("/login", Login(dbPtr))
	return app
}

func TestLoginClienteExitoso(t *testing.T) {
	app := fiber.New()

	password := "123456"
	hash, _ := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)

	db, mock, err := sqlmock.New()
	require.NoError(t, err)
	defer db.Close()

	mock.ExpectQuery("SELECT id_usuario, rol, email, password_hash, email_verificado, estado").
		WithArgs(sql.Named("email", "cliente@mail.com")).
		WillReturnRows(
			sqlmock.NewRows([]string{
				"id_usuario", "rol", "email", "password_hash", "email_verificado", "estado",
			}).AddRow(
				1, "CLIENTE", "cliente@mail.com", string(hash), true, "ACTIVO",
			),
		)

	dbPtr := &db
	app.Post("/login", Login(dbPtr))

	body := `{"email":"cliente@mail.com","password":"123456"}`
	req := httptest.NewRequest("POST", "/login", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req)
	require.NoError(t, err)

	t.Log("Status:", resp.StatusCode)
	assert.Equal(t, fiber.StatusOK, resp.StatusCode)

	var res map[string]any
	json.NewDecoder(resp.Body).Decode(&res)

	t.Log("Response:", res)

	assert.Equal(t, true, res["success"])
	assert.Equal(t, "Login exitoso", res["message"])

	data := res["data"].(map[string]any)
	assert.Equal(t, "CLIENTE", data["rol"])
	assert.Equal(t, "cliente@mail.com", data["email"])
	assert.Equal(t, true, data["verificado"])

	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestLoginPasswordIncorrecta(t *testing.T) {
	app := fiber.New()

	hash, _ := bcrypt.GenerateFromPassword([]byte("correcta"), bcrypt.DefaultCost)

	db, mock, _ := sqlmock.New()
	defer db.Close()

	mock.ExpectQuery("SELECT id_usuario, rol, email, password_hash, email_verificado, estado").
		WithArgs(sql.Named("email", "user@mail.com")).
		WillReturnRows(
			sqlmock.NewRows([]string{
				"id_usuario", "rol", "email", "password_hash", "email_verificado", "estado",
			}).AddRow(
				2, "CLIENTE", "user@mail.com", string(hash), true, "ACTIVO",
			),
		)

	dbPtr := &db
	app.Post("/login", Login(dbPtr))

	body := `{"email":"user@mail.com","password":"incorrecta"}`
	req := httptest.NewRequest("POST", "/login", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")

	resp, _ := app.Test(req)

	var res map[string]any
	json.NewDecoder(resp.Body).Decode(&res)

	t.Log("Response:", res)

	assert.Equal(t, fiber.StatusUnauthorized, resp.StatusCode)
	assert.Equal(t, "La contraseña es incorrecta", res["message"])
}

func TestLoginCorreoNoVerificado(t *testing.T) {
	app := fiber.New()

	hash, _ := bcrypt.GenerateFromPassword([]byte("123"), bcrypt.DefaultCost)

	db, mock, _ := sqlmock.New()
	defer db.Close()

	mock.ExpectQuery("SELECT id_usuario, rol, email, password_hash, email_verificado, estado").
		WithArgs(sql.Named("email", "nover@mail.com")).
		WillReturnRows(
			sqlmock.NewRows([]string{
				"id_usuario", "rol", "email", "password_hash", "email_verificado", "estado",
			}).AddRow(
				3, "CLIENTE", "nover@mail.com", string(hash), false, "ACTIVO",
			),
		)

	dbPtr := &db
	app.Post("/login", Login(dbPtr))

	req := httptest.NewRequest(
		"POST",
		"/login",
		strings.NewReader(`{"email":"nover@mail.com","password":"123"}`),
	)
	req.Header.Set("Content-Type", "application/json")

	resp, _ := app.Test(req)

	var res map[string]any
	json.NewDecoder(resp.Body).Decode(&res)

	t.Log("Correo no verificado response:", res)

	assert.Equal(t, fiber.StatusForbidden, resp.StatusCode)
	assert.Equal(t, false, res["success"])
	assert.Equal(t, false, res["verificado"])
}

func TestLoginUsuarioNoExiste(t *testing.T) {
	app := fiber.New()

	db, mock, _ := sqlmock.New()
	defer db.Close()

	mock.ExpectQuery("SELECT id_usuario, rol, email, password_hash, email_verificado, estado").
		WithArgs(sql.Named("email", "noexiste@mail.com")).
		WillReturnError(sql.ErrNoRows)

	dbPtr := &db
	app.Post("/login", Login(dbPtr))

	body := `{"email":"noexiste@mail.com","password":"123"}`
	req := httptest.NewRequest("POST", "/login", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")

	resp, _ := app.Test(req)

	var res map[string]any
	json.NewDecoder(resp.Body).Decode(&res)

	t.Log("Usuario no existe response:", res)

	assert.Equal(t, fiber.StatusUnauthorized, resp.StatusCode)
	assert.Equal(t, false, res["success"])
}

func TestLoginDBNoDisponible(t *testing.T) {
	app := fiber.New()

	var db *sql.DB = nil
	dbPtr := &db

	app.Post("/login", Login(dbPtr))

	req := httptest.NewRequest(
		"POST",
		"/login",
		strings.NewReader(`{"email":"x@mail.com","password":"123"}`),
	)
	req.Header.Set("Content-Type", "application/json")

	resp, _ := app.Test(req)

	var res map[string]any
	json.NewDecoder(resp.Body).Decode(&res)

	t.Log("DB no disponible response:", res)

	assert.Equal(t, fiber.StatusServiceUnavailable, resp.StatusCode)
	assert.Equal(t, "Base de datos no disponible", res["message"])
}
