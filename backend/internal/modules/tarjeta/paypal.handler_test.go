package tarjeta

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"io"
	"net/http/httptest"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/gofiber/fiber/v2"
)

func TestValidarPinCorreo_ValidTrue(t *testing.T) {
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()
	dbPtr := &db

	// 1) SELECT TOP 1 id ...
	mock.ExpectQuery(`SELECT TOP 1 id\s+FROM codigos_verificacion`).
		WithArgs("alguien@gmail.com", "123456", sqlmock.AnyArg()).
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(99))

	// 2) UPDATE ... SET usado=1 WHERE id=@id
	mock.ExpectExec(`UPDATE codigos_verificacion\s+SET usado = 1\s+WHERE id = @id`).
		WithArgs(99).
		WillReturnResult(sqlmock.NewResult(0, 1))

	app := fiber.New()
	app.Post("/pin/validar", ValidarPinCorreo(dbPtr))

	body := []byte(`{"correo":"alguien@gmail.com","pin":"123456"}`)
	req := httptest.NewRequest("POST", "/pin/validar", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		b, _ := io.ReadAll(resp.Body)
		t.Fatalf("expected 200, got %d. body=%s", resp.StatusCode, string(b))
	}

	var out struct {
		Success bool `json:"success"`
		Valid   bool `json:"valid"`
	}
	_ = json.NewDecoder(resp.Body).Decode(&out)

	if !out.Success || !out.Valid {
		t.Fatalf("expected success=true and valid=true, got %+v", out)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("db expectations not met: %v", err)
	}
}

func TestValidarPinCorreo_ValidFalse_NoRows(t *testing.T) {
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()
	dbPtr := &db

	mock.ExpectQuery(`SELECT TOP 1 id\s+FROM codigos_verificacion`).
		WithArgs("alguien@gmail.com", "000000", sqlmock.AnyArg()).
		WillReturnError(sql.ErrNoRows)

	app := fiber.New()
	app.Post("/pin/validar", ValidarPinCorreo(dbPtr))

	body := []byte(`{"correo":"alguien@gmail.com","pin":"000000"}`)
	req := httptest.NewRequest("POST", "/pin/validar", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		b, _ := io.ReadAll(resp.Body)
		t.Fatalf("expected 200, got %d. body=%s", resp.StatusCode, string(b))
	}

	var out struct {
		Success bool `json:"success"`
		Valid   bool `json:"valid"`
	}
	_ = json.NewDecoder(resp.Body).Decode(&out)

	if !out.Success || out.Valid {
		t.Fatalf("expected success=true and valid=false, got %+v", out)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("db expectations not met: %v", err)
	}
}

func TestCrearPaypal_Success(t *testing.T) {
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()
	dbPtr := &db

	// Begin TX
	mock.ExpectBegin()

	// INSERT metodos_pago OUTPUT INSERTED.id_metodo ...
	mock.ExpectQuery(`INSERT INTO metodos_pago`).
		WithArgs(7).
		WillReturnRows(sqlmock.NewRows([]string{"id_metodo"}).AddRow(12))

	// INSERT paypal ...
	mock.ExpectExec(`INSERT INTO paypal`).
		WithArgs(12, "cliente@gmail.com").
		WillReturnResult(sqlmock.NewResult(0, 1))

	mock.ExpectCommit()

	app := fiber.New()
	app.Post("/paypal", CrearPaypal(dbPtr))

	body := []byte(`{"id_cliente":7,"email_paypal":"cliente@gmail.com"}`)
	req := httptest.NewRequest("POST", "/paypal", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 201 {
		b, _ := io.ReadAll(resp.Body)
		t.Fatalf("expected 201, got %d. body=%s", resp.StatusCode, string(b))
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("db expectations not met: %v", err)
	}
}

func TestGetPaypalsCliente_Success(t *testing.T) {
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()
	dbPtr := &db

	rows := sqlmock.NewRows([]string{"id_paypal", "id_metodo", "email_paypal"}).
		AddRow(3, 12, "cliente@gmail.com").
		AddRow(1, 8, "otro@paypal.com")

	mock.ExpectQuery(`SELECT\s+p\.id_paypal,`).
		WithArgs(7).
		WillReturnRows(rows)

	app := fiber.New()
	app.Get("/paypal/:id_cliente", GetPaypalsCliente(dbPtr))

	req := httptest.NewRequest("GET", "/paypal/7", nil)
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		b, _ := io.ReadAll(resp.Body)
		t.Fatalf("expected 200, got %d. body=%s", resp.StatusCode, string(b))
	}

	var out struct {
		Success bool          `json:"success"`
		Data    []fiberPaypal `json:"data"`
	}
	_ = json.NewDecoder(resp.Body).Decode(&out)

	if !out.Success || len(out.Data) != 2 {
		t.Fatalf("expected 2 items, got %+v", out)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("db expectations not met: %v", err)
	}
}

type fiberPaypal struct {
	IdPaypal    int    `json:"id_paypal"`
	IdMetodo    int    `json:"id_metodo"`
	EmailPaypal string `json:"email_paypal"`
}

func TestEliminarPaypal_Success(t *testing.T) {
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()
	dbPtr := &db

	mock.ExpectExec(`UPDATE p\s+SET p\.estado = 'INACTIVA'\s+FROM paypal p`).
		WithArgs(55, 7).
		WillReturnResult(sqlmock.NewResult(0, 1)) // 1 fila afectada

	app := fiber.New()
	app.Delete("/paypal/:id_cliente/:id_paypal", EliminarPaypal(dbPtr))

	req := httptest.NewRequest("DELETE", "/paypal/7/55", nil)
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		b, _ := io.ReadAll(resp.Body)
		t.Fatalf("expected 200, got %d. body=%s", resp.StatusCode, string(b))
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("db expectations not met: %v", err)
	}
}

func TestEliminarPaypal_NotFound(t *testing.T) {
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()
	dbPtr := &db

	mock.ExpectExec(`UPDATE p\s+SET p\.estado = 'INACTIVA'\s+FROM paypal p`).
		WithArgs(55, 7).
		WillReturnResult(sqlmock.NewResult(0, 0)) // 0 filas => 404

	app := fiber.New()
	app.Delete("/paypal/:id_cliente/:id_paypal", EliminarPaypal(dbPtr))

	req := httptest.NewRequest("DELETE", "/paypal/7/55", nil)
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 404 {
		b, _ := io.ReadAll(resp.Body)
		t.Fatalf("expected 404, got %d. body=%s", resp.StatusCode, string(b))
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("db expectations not met: %v", err)
	}
}
