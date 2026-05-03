package admin

import (
	"bytes"
	"database/sql"
	"io"
	"net/http/httptest"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/gofiber/fiber/v2"
)

func TestVetarUsuario_Success(t *testing.T) {
	// Importante: usa matcher REGEXP porque estás usando regex en ExpectQuery/ExpectExec
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()

	dbPtr := &db // tu handler recibe **sql.DB

	// --- mock del notifier (correo) ---
	called := 0
	oldNotifier := notificarUsuarioPorID
	notificarUsuarioPorID = func(_ **sql.DB, _ int, _, _ string) error {
		called++
		return nil
	}
	defer func() { notificarUsuarioPorID = oldNotifier }()

	// --- expectativas SQL ---
	// OJO: sqlmock NO compara sql.Named("id", 7) como Named.
	// Normalmente el driver recibe solo el valor 7 (por eso WithArgs(7)).
	mock.ExpectQuery(`SELECT 1\s+FROM usuarios\s+WHERE id_usuario = @id`).
		WithArgs(7).
		WillReturnRows(sqlmock.NewRows([]string{"1"}).AddRow(1))

	mock.ExpectBegin()

	mock.ExpectExec(`UPDATE usuarios\s+SET estado = 'VETADO'`).
		WithArgs(7).
		WillReturnResult(sqlmock.NewResult(0, 1)) // 1 fila afectada

	// INSERT: respeta el ORDEN de los sql.Named(...) en tu handler
	mock.ExpectExec(`INSERT INTO vetos`).
		WithArgs(
			7,                                 // id_usuario
			"Actividad fraudulenta reiterada", // razon
			sqlmock.AnyArg(),                  // fecha_inicio
			sqlmock.AnyArg(),                  // fecha_fin
		).
		WillReturnResult(sqlmock.NewResult(1, 1))

	mock.ExpectCommit()

	// --- Fiber app + request ---
	app := fiber.New()
	app.Post("/admin/vetar", VetarUsuario(dbPtr))

	body := []byte(`{"id_usuario":7,"razon":"Actividad fraudulenta reiterada"}`)
	req := httptest.NewRequest("POST", "/admin/vetar", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}

	if resp.StatusCode != 200 {
		b, _ := io.ReadAll(resp.Body)
		t.Fatalf("expected 200, got %d. body=%s", resp.StatusCode, string(b))
	}

	if called != 1 {
		t.Fatalf("expected notifier called 1 time, got %d", called)
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("db expectations not met: %v", err)
	}
}

func TestVetarUsuario_AlreadyVetado(t *testing.T) {
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()

	dbPtr := &db

	// notifier no debería llamarse
	oldNotifier := notificarUsuarioPorID
	notificarUsuarioPorID = func(_ **sql.DB, _ int, _, _ string) error {
		t.Fatalf("notifier should not be called")
		return nil
	}
	defer func() { notificarUsuarioPorID = oldNotifier }()

	mock.ExpectQuery(`SELECT 1\s+FROM usuarios\s+WHERE id_usuario = @id`).
		WithArgs(7).
		WillReturnRows(sqlmock.NewRows([]string{"1"}).AddRow(1))

	mock.ExpectBegin()

	// UPDATE afecta 0 filas => ya vetado
	mock.ExpectExec(`UPDATE usuarios\s+SET estado = 'VETADO'`).
		WithArgs(7).
		WillReturnResult(sqlmock.NewResult(0, 0))

	// Tu handler tiene defer tx.Rollback() así que al salir en 409 se ejecuta rollback.
	mock.ExpectRollback()

	app := fiber.New()
	app.Post("/admin/vetar", VetarUsuario(dbPtr))

	body := []byte(`{"id_usuario":7,"razon":"x"}`)
	req := httptest.NewRequest("POST", "/admin/vetar", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}

	if resp.StatusCode != 409 {
		b, _ := io.ReadAll(resp.Body)
		t.Fatalf("expected 409, got %d. body=%s", resp.StatusCode, string(b))
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("db expectations not met: %v", err)
	}
}

func TestCrearVetoTemporal_Success(t *testing.T) {
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherRegexp))
	if err != nil {
		t.Fatalf("sqlmock.New error: %v", err)
	}
	defer db.Close()

	dbPtr := &db

	// mock notifier (correo)
	oldNotifier := notificarUsuarioPorID
	notificarUsuarioPorID = func(_ **sql.DB, _ int, _, _ string) error { return nil }
	defer func() { notificarUsuarioPorID = oldNotifier }()

	// usuario existe
	mock.ExpectQuery(`SELECT 1\s+FROM usuarios\s+WHERE id_usuario = @id`).
		WithArgs(7).
		WillReturnRows(sqlmock.NewRows([]string{"1"}).AddRow(1))

	mock.ExpectBegin()

	// update estado
	mock.ExpectExec(`UPDATE usuarios\s+SET estado = 'VETADO'`).
		WithArgs(7).
		WillReturnResult(sqlmock.NewResult(0, 1))

	// insert vetos (respeta orden de args)
	mock.ExpectExec(`INSERT INTO vetos`).
		WithArgs(
			7,                             // id_usuario
			"Incumplimiento de políticas", // razon
			sqlmock.AnyArg(),              // fecha_inicio
			sqlmock.AnyArg(),              // fecha_fin
		).
		WillReturnResult(sqlmock.NewResult(10, 1))

	mock.ExpectCommit()

	app := fiber.New()
	app.Post("/admin/veto-temporal", CrearVetoTemporal(dbPtr))

	body := []byte(`{"id_usuario":7,"razon":"Incumplimiento de políticas","dias":5}`)
	req := httptest.NewRequest("POST", "/admin/veto-temporal", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}

	if resp.StatusCode != 201 {
		b, _ := io.ReadAll(resp.Body)
		t.Fatalf("expected 201, got %d. body=%s", resp.StatusCode, string(b))
	}

	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatalf("db expectations not met: %v", err)
	}
}
