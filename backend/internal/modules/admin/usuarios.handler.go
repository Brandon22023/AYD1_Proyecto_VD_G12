package admin

import (
	"backend/internal/modules/utils"
	"database/sql"
	"fmt"
	"time"

	"github.com/gofiber/fiber/v2"
)

var notificarUsuarioPorID = func(db **sql.DB, idUsuario int, asunto, mensaje string) error {

	utils.NotificarUsuarioPorID(db, idUsuario, asunto, mensaje)
	return nil
}

func VetarUsuario(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{"success": false, "message": "Base de datos no disponible"})
		}

		type Request struct {
			IdUsuario int    `json:"id_usuario"`
			Razon     string `json:"razon"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil || req.IdUsuario <= 0 || req.Razon == "" {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "Datos inválidos (id_usuario y razon son requeridos)"})
		}

		var exists int
		err := (*db).QueryRow(`
			SELECT 1
			FROM usuarios
			WHERE id_usuario = @id
		`, sql.Named("id", req.IdUsuario)).Scan(&exists)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{"success": false, "message": "Usuario no encontrado"})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al iniciar transacción"})
		}
		defer tx.Rollback()

		res, err := tx.Exec(`
			UPDATE usuarios
			SET estado = 'VETADO'
			WHERE id_usuario = @id
			  AND estado <> 'VETADO'
		`, sql.Named("id", req.IdUsuario))
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		affected, _ := res.RowsAffected()
		if affected == 0 {
			return c.Status(409).JSON(fiber.Map{"success": false, "message": "El usuario ya estaba vetado"})
		}

		fechaInicio := time.Now()
		fechaFin := fechaInicio.AddDate(100, 0, 0)

		_, err = tx.Exec(`
			INSERT INTO vetos (
				id_usuario,
				razon,
				tipo,
				fecha_inicio,
				fecha_fin,
				estado
			)
			VALUES (
				@id_usuario,
				@razon,
				'PERMANENTE',
				@fecha_inicio,
				@fecha_fin,
				'ACTIVO'
			)
		`,
			sql.Named("id_usuario", req.IdUsuario),
			sql.Named("razon", req.Razon),
			sql.Named("fecha_inicio", fechaInicio),
			sql.Named("fecha_fin", fechaFin),
		)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al confirmar transacción"})
		}

		asunto := "Notificación de suspensión"
		mensaje := fmt.Sprintf(
			"Hola,\n\nTu cuenta ha sido vetada permanentemente por el siguiente motivo:\n- %s\n\n",
			req.Razon,
		)

		_ = notificarUsuarioPorID(db, req.IdUsuario, asunto, mensaje)
		utils.RegistrarLog(db, req.IdUsuario, "Vetar usuario", fmt.Sprintf("Usuario vetado permanentemente por: %s", req.Razon))
		return c.JSON(fiber.Map{
			"success": true,
			"message": "Usuario vetado y notificado por correo",
		})
	}
	/*
		{
		  "id_usuario": 7,
		  "razon": "Actividad fraudulenta reiterada"
		}
	*/
}

func CrearVetoTemporal(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		type Request struct {
			IdUsuario int    `json:"id_usuario"`
			Razon     string `json:"razon"`
			Dias      int    `json:"dias"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "JSON inválido"})
		}

		if req.IdUsuario <= 0 || req.Razon == "" || req.Dias <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_usuario, razon y dias son obligatorios (dias > 0)",
			})
		}

		fechaInicio := time.Now()
		fechaFin := fechaInicio.Add(time.Duration(req.Dias) * 24 * time.Hour)

		// Validar que el usuario exista
		var exists int
		if err := (*db).QueryRow(`
			SELECT 1
			FROM usuarios
			WHERE id_usuario = @id
		`, sql.Named("id", req.IdUsuario)).Scan(&exists); err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{"success": false, "message": "Usuario no encontrado"})
		} else if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al iniciar transacción"})
		}
		defer tx.Rollback()

		// 1) Vetar usuario
		_, err = tx.Exec(`
			UPDATE usuarios
			SET estado = 'VETADO'
			WHERE id_usuario = @id
		`, sql.Named("id", req.IdUsuario))
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		res, err := tx.Exec(`
			INSERT INTO vetos (
				id_usuario,
				razon,
				tipo,
				fecha_inicio,
				fecha_fin,
				estado
			)
			VALUES (
				@id_usuario,
				@razon,
				'TEMPORAL',
				@fecha_inicio,
				@fecha_fin,
				'ACTIVO'
			)
		`,
			sql.Named("id_usuario", req.IdUsuario),
			sql.Named("razon", req.Razon),
			sql.Named("fecha_inicio", fechaInicio),
			sql.Named("fecha_fin", fechaFin),
		)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al confirmar transacción"})
		}

		idVeto, _ := res.LastInsertId()

		asunto := "Notificación de suspensión temporal"
		mensaje := fmt.Sprintf(
			"Tu cuenta ha sido vetada temporalmente por %d día(s).\n\nMotivo:\n- %s\n\nFecha inicio: %s\nFecha fin: %s",
			req.Dias,
			req.Razon,
			fechaInicio.Format("2006-01-02 15:04:05"),
			fechaFin.Format("2006-01-02 15:04:05"),
		)

		_ = notificarUsuarioPorID(db, req.IdUsuario, asunto, mensaje)
		utils.RegistrarLog(db, req.IdUsuario, "Vetar usuario", fmt.Sprintf("Usuario vetado temporalmente por: %s", req.Razon))

		return c.Status(201).JSON(fiber.Map{
			"success":      true,
			"message":      "Veto temporal registrado y correo enviado",
			"id_veto":      idVeto,
			"id_usuario":   req.IdUsuario,
			"fecha_inicio": fechaInicio,
			"fecha_fin":    fechaFin,
			"estado":       "ACTIVO",
			"tipo":         "TEMPORAL",
		})
	}

	/*
		{
		  "id_usuario": 7,
		  "razon": "Incumplimiento de políticas",
		  "dias": 5
		}
	*/
}
