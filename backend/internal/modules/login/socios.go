package login

import (
	"database/sql"

	"github.com/gofiber/fiber/v2"
	"golang.org/x/crypto/bcrypt"
)

func ActualizarContraseñaSocio(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		id, err := c.ParamsInt("id")
		if err != nil || id <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID inválido",
			})
		}

		type Request struct {
			Password string `json:"password"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil || req.Password == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Password es requerido",
			})
		}

		hash, err := bcrypt.GenerateFromPassword(
			[]byte(req.Password),
			bcrypt.DefaultCost,
		)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al encriptar contraseña",
			})
		}

		res, err := (*db).Exec(`
			UPDATE usuarios
			SET password_hash = @password,
			    estado = 'ACTIVO'
			WHERE id_usuario = @id
		`,
			sql.Named("password", string(hash)),
			sql.Named("id", id),
		)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		affected, _ := res.RowsAffected()
		if affected == 0 {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Usuario no encontrado",
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Contraseña actualizada y usuario activado correctamente",
		})
	}
}

func ValidarSocioPendienteContra(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		type request struct {
			Email    string `json:"email"`
			Password string `json:"password"`
		}

		var req request
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		usuario, err := obtenerUsuarioPorEmail(*db, req.Email)
		if err != nil {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Socio no encontrado",
			})
		}

		if usuario.Rol != "SOCIO" {
			return c.Status(403).JSON(fiber.Map{
				"success": false,
				"message": "Usuario no autorizado",
			})
		}

		if err := bcrypt.CompareHashAndPassword([]byte(usuario.PasswordHash), []byte(req.Password)); err != nil {
			return c.Status(401).JSON(fiber.Map{
				"success": false,
				"message": "Contraseña incorrecta",
			})
		}

		if usuario.Estado == "ACTIVO" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "El socio ya tiene acceso",
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Socio pendiente validado",
			"data": fiber.Map{
				"id_usuario": usuario.ID,
				"email":      usuario.Email,
				"rol":        usuario.Rol,
				"estado":     usuario.Estado,
			},
		})
	}
}
