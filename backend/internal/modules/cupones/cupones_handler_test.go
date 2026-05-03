package cupones

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/gofiber/fiber/v2"
)

func TestCrearCupon_Success(t *testing.T) {
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()

	dbPtr := &db

	fechaExp := time.Date(2025, 12, 31, 0, 0, 0, 0, time.UTC)

	// CrearCupon usa QueryRow(...).Scan(&idCupon) => ExpectQuery (no ExpectExec)
	mock.ExpectQuery(`INSERT INTO cupones`).
		WithArgs(
			"DESC10",
			30.0,
			fechaExp,
			"OTRO", // para evitar que llame ReparticionCuponAlojamiento/Vuelo
			1,
		).
		WillReturnRows(sqlmock.NewRows([]string{"id_cupon"}).AddRow(123))

	app := fiber.New()
	app.Post("/cupones", CrearCupon(dbPtr))

	body := []byte(`{
		"codigo":"DESC10",
		"descuento":30,
		"fecha_expiracion":"2025-12-31",
		"tipo":"OTRO",
		"id_creador":1
	}`)

	req := httptest.NewRequest("POST", "/cupones", bytes.NewReader(body))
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

	var out map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&out)
	if out["success"] != true {
		t.Fatalf("expected success=true, got %+v", out)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("db expectations not met: %v", err)
	}
}

func TestCrearCupon_InvalidDate(t *testing.T) {
	db, _, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()

	dbPtr := &db

	app := fiber.New()
	app.Post("/cupones", CrearCupon(dbPtr))

	// fecha_expiracion inválida
	body := []byte(`{
		"codigo":"DESC10",
		"descuento":30,
		"fecha_expiracion":"31-12-2025",
		"tipo":"ALOJAMIENTO",
		"id_creador":1
	}`)

	req := httptest.NewRequest("POST", "/cupones", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 400 {
		b, _ := io.ReadAll(resp.Body)
		t.Fatalf("expected 400, got %d. body=%s", resp.StatusCode, string(b))
	}
}

/* ======================================
   TESTS: AplicarCuponSiValido (helper)
   ====================================== */

func TestAplicarCuponSiValido_Success(t *testing.T) {
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()

	dbPtr := &db

	// 1) cupón existe
	idCupon := 77
	descuento := 20.0
	fechaExp := time.Now().AddDate(0, 0, 10) // no expirado

	mock.ExpectQuery(`SELECT id_cupon, descuento, fecha_expiracion\s+FROM cupones\s+WHERE codigo = @codigo`).
		WithArgs("DESC20").
		WillReturnRows(sqlmock.NewRows([]string{"id_cupon", "descuento", "fecha_expiracion"}).
			AddRow(idCupon, descuento, fechaExp))

	// 2) cupón asignado y NO usado => fecha_uso NULL
	mock.ExpectQuery(`SELECT cu\.fecha_uso\s+FROM cupones_usados cu\s+WHERE cu\.id_cupon = @id_cupon\s+AND cu\.id_cliente = @id_usuario`).
		WithArgs(idCupon, 7).
		WillReturnRows(sqlmock.NewRows([]string{"fecha_uso"}).AddRow(nil))

	precio := 100.0
	got, err := AplicarCuponSiValido(dbPtr, 7, "DESC20", precio)
	if err != nil {
		t.Fatalf("expected nil error, got %v", err)
	}

	want := 80.0 // 20% de descuento
	if got != want {
		t.Fatalf("expected %.2f, got %.2f", want, got)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("db expectations not met: %v", err)
	}
}

func TestAplicarCuponSiValido_AlreadyUsed(t *testing.T) {
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()

	dbPtr := &db

	idCupon := 90
	descuento := 10.0
	fechaExp := time.Now().AddDate(0, 0, 10)

	mock.ExpectQuery(`SELECT id_cupon, descuento, fecha_expiracion\s+FROM cupones\s+WHERE codigo = @codigo`).
		WithArgs("DESC10").
		WillReturnRows(sqlmock.NewRows([]string{"id_cupon", "descuento", "fecha_expiracion"}).
			AddRow(idCupon, descuento, fechaExp))

	// fecha_uso NO NULL => ya usado
	fechaUso := time.Now().Add(-time.Hour)
	mock.ExpectQuery(`SELECT cu\.fecha_uso\s+FROM cupones_usados cu\s+WHERE cu\.id_cupon = @id_cupon\s+AND cu\.id_cliente = @id_usuario`).
		WithArgs(idCupon, 7).
		WillReturnRows(sqlmock.NewRows([]string{"fecha_uso"}).AddRow(fechaUso))

	precio := 200.0
	got, err := AplicarCuponSiValido(dbPtr, 7, "DESC10", precio)
	if err == nil {
		t.Fatalf("expected error, got nil (precio=%.2f)", got)
	}

	// tu función en ese caso devuelve el mismo precio
	if got != precio {
		t.Fatalf("expected same precio %.2f, got %.2f", precio, got)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("db expectations not met: %v", err)
	}
}
