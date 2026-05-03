package register

import (
	"database/sql"
	"io"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/gofiber/fiber/v2"
	"github.com/stretchr/testify/assert"
)

func setupApp(t *testing.T) (*fiber.App, sqlmock.Sqlmock, *sql.DB) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("Error creando mock: %s", err)
	}

	app := fiber.New()
	app.Post("/register", RegistrarUsuario(&db))

	return app, mock, db
}

func TestRegistrarCliente(t *testing.T) {
	app, mock, _ := setupApp(t)

	reqBody := `{
		"rol": "CLIENTE",
		"email": "cliente@mail.com",
		"password": "123456",
		"telefono": "12345678",
		"nombre": "Diego",
		"apellido": "Pablo"
	}`

	mock.ExpectBegin()
	mock.ExpectQuery("INSERT INTO usuarios").
		WithArgs("CLIENTE", "cliente@mail.com", sqlmock.AnyArg(), "12345678", "").
		WillReturnRows(sqlmock.NewRows([]string{"id_usuario"}).AddRow(1))
	mock.ExpectExec("INSERT INTO clientes").
		WithArgs(1, "Diego", "Pablo").
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	req := httptest.NewRequest("POST", "/register", strings.NewReader(reqBody))
	req.Header.Set("Content-Type", "application/json")
	resp, _ := app.Test(req)

	body, _ := io.ReadAll(resp.Body)
	t.Log(string(body))
	assert.Equal(t, 201, resp.StatusCode)

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("Expectations not met: %s", err)
	}
}

func TestRegistrarSocio(t *testing.T) {
	app, mock, _ := setupApp(t)

	reqBody := `{
		"rol": "SOCIO",
		"email": "socio@mail.com",
		"telefono": "12345678",
		"nombre": "Juan",
		"apellido": "Perez",
		"cui": "1234567890101",
		"genero": "M",
		"foto_perfil": "foto.png"
	}`

	mock.ExpectBegin()
	mock.ExpectQuery("INSERT INTO usuarios").
		WithArgs("SOCIO", "socio@mail.com", "__NO_PASSWORD__", "12345678", "").
		WillReturnRows(sqlmock.NewRows([]string{"id_usuario"}).AddRow(2))
	mock.ExpectExec("INSERT INTO socios_alojamiento").
		WithArgs(2, "Juan", "Perez", "1234567890101", "M", "foto.png").
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	req := httptest.NewRequest("POST", "/register", strings.NewReader(reqBody))
	req.Header.Set("Content-Type", "application/json")
	resp, _ := app.Test(req)

	body, _ := io.ReadAll(resp.Body)
	t.Log(string(body))
	assert.Equal(t, 201, resp.StatusCode)

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("Expectations not met: %s", err)
	}
}

func TestRegistrarAerolinea(t *testing.T) {
	app, mock, _ := setupApp(t)

	reqBody := `{
		"rol": "AEROLINEA",
		"email": "aero@mail.com",
		"telefono": "12345678",
		"nombre_compania": "Aero S.A.",
		"nit": "123456789",
		"foto_logo": "logo.png"
	}`

	mock.ExpectBegin()
	mock.ExpectQuery("INSERT INTO usuarios").
		WithArgs("AEROLINEA", "aero@mail.com", "__NO_PASSWORD__", "12345678", "").
		WillReturnRows(sqlmock.NewRows([]string{"id_usuario"}).AddRow(3))
	mock.ExpectExec("INSERT INTO aerolineas").
		WithArgs(3, "Aero S.A.", "123456789", "logo.png").
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	req := httptest.NewRequest("POST", "/register", strings.NewReader(reqBody))
	req.Header.Set("Content-Type", "application/json")
	resp, _ := app.Test(req)

	body, _ := io.ReadAll(resp.Body)
	t.Log(string(body))
	assert.Equal(t, 201, resp.StatusCode)

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("Expectations not met: %s", err)
	}
}

func TestRegistrarUsuarioErrorValidacion(t *testing.T) {
	app, _, _ := setupApp(t)

	reqBody := `{
		"rol": "CLIENTE",
		"email": "",
		"password": "123456",
		"telefono": "12345678",
		"nombre": "Diego",
		"apellido": "Pablo"
	}`

	req := httptest.NewRequest("POST", "/register", strings.NewReader(reqBody))
	req.Header.Set("Content-Type", "application/json")
	resp, _ := app.Test(req)

	body, _ := io.ReadAll(resp.Body)
	t.Log(string(body))
	assert.Equal(t, 400, resp.StatusCode)
	assert.Contains(t, string(body), "Email es requerido")
}

// Test de error por DB (sin DB)
func TestRegistrarUsuarioErrorDB(t *testing.T) {
	app := fiber.New()
	app.Post("/register", RegistrarUsuario(nil)) // DB nula

	reqBody := `{
		"rol": "CLIENTE",
		"email": "test@mail.com",
		"password": "123456",
		"telefono": "12345678",
		"nombre": "Diego",
		"apellido": "Pablo"
	}`

	req := httptest.NewRequest("POST", "/register", strings.NewReader(reqBody))
	req.Header.Set("Content-Type", "application/json")
	resp, _ := app.Test(req)

	body, _ := io.ReadAll(resp.Body)
	t.Log(string(body))
	assert.Equal(t, 503, resp.StatusCode)
	assert.Contains(t, string(body), "Base de datos no disponible")
}
