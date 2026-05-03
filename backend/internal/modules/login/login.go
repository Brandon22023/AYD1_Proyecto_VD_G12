package login

import (
	"backend/internal/modules/utils"
	"database/sql"
	"fmt"
	"log"
	"time"

	"github.com/gofiber/fiber/v2"
	"golang.org/x/crypto/bcrypt"
)

type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type Usuario struct {
	ID              int
	Rol             string
	Email           string
	PasswordHash    string
	EmailVerificado bool
	Estado          string
}

type ConfirmarCorreoRequest struct {
	Correo string `json:"correo"`
	Codigo string `json:"codigo"`
}

func Login(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var req LoginRequest
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		usuario, err := obtenerUsuarioPorEmail(*db, req.Email)
		if err != nil {
			return c.Status(401).JSON(fiber.Map{
				"success": false,
				"message": "Este usuario/correo aun no ha sido regustrado",
			})
		}

		if err := bcrypt.CompareHashAndPassword([]byte(usuario.PasswordHash), []byte(req.Password)); err != nil {
			return c.Status(401).JSON(fiber.Map{
				"success": false,
				"message": "La contraseña es incorrecta",
			})
		}

		if usuario.Estado == "VETADO" {
			vetoVencido, err := utils.PuedeAccederUsuario(db, usuario.ID)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error verificando estado del veto",
				})
			}

			if !vetoVencido {
				return c.Status(403).JSON(fiber.Map{
					"success": false,
					"message": "Usted ha sido vetado del sistema. Contacte con el administrador para mas informacion",
				})
			}

		}

		switch usuario.Rol {
		case "CLIENTE":
			return validarLoginCliente(c, usuario, *db)

		case "SOCIO":
			return validarLoginSocio(c, usuario, *db)

		case "AEROLINEA":
			return validarLoginAerolinea(c, usuario, *db)

		case "ADMIN":
			return validarLoginAdmin(c, usuario, *db)

		default:
			return c.Status(400).JSON(fiber.Map{
				"success": false})
		}
	}
}

func validarLoginCliente(c *fiber.Ctx, usuario *Usuario, db *sql.DB) error {
	if !usuario.EmailVerificado {

		EnviarCorreoConfirmacion(usuario.Email, db, false)

		return c.Status(403).JSON(fiber.Map{
			"success":    false,
			"message":    "El correo electronico aun no ha sido verificado. Por favor verifique su registro.",
			"verificado": false,
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Login exitoso",
		"data": fiber.Map{
			"id_usuario": usuario.ID,
			"rol":        usuario.Rol,
			"email":      usuario.Email,
			"verificado": usuario.EmailVerificado,
		},
	})
}

func validarLoginSocio(c *fiber.Ctx, usuario *Usuario, db *sql.DB) error {
	if !usuario.EmailVerificado {

		EnviarCorreoConfirmacion(usuario.Email, db, false)

		return c.Status(403).JSON(fiber.Map{
			"success":    false,
			"message":    "El correo electronico aun no ha sido verificado. Por favor verifique su registro.",
			"verificado": false,
		})
	}

	if usuario.Estado != "ACTIVO" {
		return c.JSON(fiber.Map{
			"success":                true,
			"message":                "Socio pendiente: cambia tu contraseña temporal",
			"requiresPasswordChange": true,
			"data": fiber.Map{
				"id_usuario": usuario.ID,
				"rol":        usuario.Rol,
				"email":      usuario.Email,
				"verificado": usuario.EmailVerificado,
				"estado":     usuario.Estado,
			},
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Login exitoso",
		"data": fiber.Map{
			"id_usuario": usuario.ID,
			"rol":        usuario.Rol,
			"email":      usuario.Email,
			"verificado": usuario.EmailVerificado,
			"estado":     usuario.Estado,
		},
	})
}

func validarLoginAerolinea(c *fiber.Ctx, usuario *Usuario, db *sql.DB) error {
	if !usuario.EmailVerificado {

		EnviarCorreoConfirmacion(usuario.Email, db, false)

		return c.Status(403).JSON(fiber.Map{
			"success":    false,
			"message":    "El correo electronico aun no ha sido verificado. Por favor verifique su registro.",
			"verificado": false,
		})
	}

	log.Println(usuario.Estado)

	if usuario.Estado != "ACTIVO" {
		return c.Status(403).JSON(fiber.Map{
			"success": false,
			"message": "Tu solicitud aun no ha sido aprobada por el administrador",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Login exitoso",
		"data": fiber.Map{
			"id_usuario": usuario.ID,
			"rol":        usuario.Rol,
			"email":      usuario.Email,
			"verificado": usuario.EmailVerificado,
		},
	})
}

func validarLoginAdmin(c *fiber.Ctx, usuario *Usuario, db *sql.DB) error {
	if !usuario.EmailVerificado {

		EnviarCorreoConfirmacion(usuario.Email, db, false)

		return c.Status(403).JSON(fiber.Map{
			"success":    false,
			"message":    "El correo electronico aun no ha sido verificado. Por favor verifique su registro.",
			"verificado": false,
		})
	}

	EnviarCorreoConfirmacion(usuario.Email, db, true)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Login exitoso",
		"data": fiber.Map{
			"id_usuario": usuario.ID,
			"rol":        usuario.Rol,
			"email":      usuario.Email,
			"verificado": usuario.EmailVerificado,
		},
	})
}

func obtenerUsuarioPorEmail(db *sql.DB, email string) (*Usuario, error) {
	var u Usuario
	query := `
		SELECT id_usuario, rol, email, password_hash, email_verificado, estado
		FROM usuarios 
		WHERE email = @email
	`

	err := db.QueryRow(query, sql.Named("email", email)).Scan(
		&u.ID, &u.Rol, &u.Email, &u.PasswordHash, &u.EmailVerificado, &u.Estado,
	)

	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("usuario no encontrado")
		}
		return nil, err
	}

	return &u, nil
}

func ConfirmarCorreo(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		var req ConfirmarCorreoRequest
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "JSON inválido",
			})
		}

		var codigoDB string
		var expiracion time.Time
		var usado bool

		query := `
			SELECT codigo, expiracion, usado
			FROM codigos_confirmacion
			WHERE correo = @p1 AND usado = 0
		`

		err := (*db).QueryRow(query, req.Correo).Scan(&codigoDB, &expiracion, &usado)
		if err != nil {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Código no encontrado o ya usado",
			})
		}

		if time.Now().After(expiracion) {
			nuevoCodigo := GenerarCodigo()

			if err := RegistrarCodigo(req.Correo, nuevoCodigo, *db); err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error generando nuevo código",
				})
			}

			if err := EnviarCorreoConfirmacion(req.Correo, *db, false); err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error enviando nuevo código",
				})
			}

			return c.JSON(fiber.Map{
				"success": false,
				"message": "Código expirado. Se ha enviado un nuevo código a tu correo",
			})
		}

		if req.Codigo != codigoDB {
			return c.Status(401).JSON(fiber.Map{
				"success": false,
				"message": "Código incorrecto",
			})
		}

		updateCodigo := `UPDATE codigos_confirmacion SET usado = 1 WHERE correo = @p1 AND codigo = @p2`
		_, err = (*db).Exec(updateCodigo, req.Correo, req.Codigo)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error actualizando el codigo",
			})
		}

		rol, err := BuscarRolPorCorreo(*db, req.Correo)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al buscar rol del usuario: " + err.Error(),
			})
		}

		if rol == "SOCIO" {
			updateUsuario := `
				UPDATE usuarios
				SET estado = 'PENDIENTE',
					email_verificado = 1
				WHERE email = @p1
			`
			_, err = (*db).Exec(updateUsuario, req.Correo)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error actualizando estado del usuario",
				})
			}
		} else {
			updateUsuario := `
				UPDATE usuarios
				SET estado = 'ACTIVO',
					email_verificado = 1
				WHERE email = @p1
			`
			_, err = (*db).Exec(updateUsuario, req.Correo)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error actualizando estado del usuario",
				})
			}
		}

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Correo confirmado y usuario activado correctamente",
		})
	}
}

func BuscarRolPorCorreo(db *sql.DB, correo string) (string, error) {
	var rol string

	query := `SELECT rol FROM usuarios WHERE email = @correo;`

	err := db.QueryRow(query, sql.Named("correo", correo)).Scan(&rol)
	if err != nil {
		if err == sql.ErrNoRows {
			return "", nil
		}
		return "", err
	}

	return rol, nil
}
