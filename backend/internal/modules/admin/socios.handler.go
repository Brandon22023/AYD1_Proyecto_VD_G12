package admin

import (
	"backend/internal/modules/utils"
	"crypto/rand"
	"database/sql"
	"log"
	"math/big"

	"github.com/gofiber/fiber/v2"
	"golang.org/x/crypto/bcrypt"
)

func GetSociosPendientes(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		rows, err := (*db).Query(`
			SELECT
				s.id_socio,
				s.nombre,
				s.apellido,
				s.cui,
				s.genero,
				s.foto_perfil,
				s.estado,
				u.email,
				u.telefono,
				u.fecha_registro
			FROM socios_alojamiento s
			INNER JOIN usuarios u ON u.id_usuario = s.id_socio
			WHERE s.estado = 'PENDIENTE'
			ORDER BY u.fecha_registro DESC
		`)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}
		defer rows.Close()

		var socios []fiber.Map

		for rows.Next() {
			var (
				id                            int
				nombre, apellido, cui, genero sql.NullString
				fotoPerfil                    sql.NullString
				estado, fechaRegistro         string
				email                         string
				telefono                      sql.NullString
			)

			if err := rows.Scan(
				&id,
				&nombre,
				&apellido,
				&cui,
				&genero,
				&fotoPerfil,
				&estado,
				&email,
				&telefono,
				&fechaRegistro,
			); err != nil {
				return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
			}

			s := fiber.Map{
				"id_socio":       id,
				"email":          email,
				"estado":         estado,
				"fecha_registro": fechaRegistro,
			}

			if nombre.Valid {
				s["nombre"] = nombre.String
			}
			if apellido.Valid {
				s["apellido"] = apellido.String
			}
			if cui.Valid {
				s["cui"] = cui.String
			}
			if genero.Valid {
				s["genero"] = genero.String
			}
			if fotoPerfil.Valid {
				s["foto_perfil"] = fotoPerfil.String
			}
			if telefono.Valid {
				s["telefono"] = telefono.String
			}

			socios = append(socios, s)
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    socios,
		})
	}
}

func AprobarSocio(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{"success": false, "message": "Base de datos no disponible"})
		}

		id, err := c.ParamsInt("id")
		if err != nil || id <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "ID inválido"})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al iniciar transacción"})
		}
		defer tx.Rollback()

		res, err := tx.Exec(`
			UPDATE socios_alojamiento
			SET estado = 'ACEPTADO'
			WHERE id_socio = @id
			  AND estado = 'PENDIENTE'
		`, sql.Named("id", id))
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		affected, _ := res.RowsAffected()
		if affected == 0 {
			return c.Status(409).JSON(fiber.Map{
				"success": false,
				"message": "No se pudo aprobar: no existe o ya no está en PENDIENTE",
			})
		}

		_, err = tx.Exec(`
			UPDATE usuarios
			SET estado = 'ACTIVO'
			WHERE id_usuario = @id
		`, sql.Named("id", id))
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al confirmar"})
		}
		pass, err := ContraseñaTemporal(12, 3)
		if err != nil {
			log.Println("Error:", err)
		}
		asunto := "Estado de solicitud de socio"
		mensaje := "Le notificamos que su solicitud para ser socio fue aceptada.\n\n" +
			"Su contraseña temporal es: " + pass + "\n\n" +
			"Por favor, cambie esta contraseña al iniciar sesión."

		hash, err := bcrypt.GenerateFromPassword(
			[]byte(pass),
			bcrypt.DefaultCost,
		)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al encriptar contraseña",
			})
		}
		passwordHash := string(hash)

		utils.NotificarUsuarioPorID(
			db,
			id,
			asunto,
			mensaje,
		)
		_, err = (*db).Exec(`
			UPDATE usuarios
			SET password_hash = @password
			WHERE id_usuario = @id
		`,
			sql.Named("password", passwordHash),
			sql.Named("id", id),
		)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al actualizar contraseña del socio",
			})
		}
		utils.RegistrarLog(db, id, "Aprobar socio", "Solicitud de socio aprobada y contraseña temporal asignada")

		return c.JSON(fiber.Map{
			"success":  true,
			"message":  "Socio aprobado",
			"id_socio": id,
		})
	}
}

func RechazarSocio(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{"success": false, "message": "Base de datos no disponible"})
		}

		id, err := c.ParamsInt("id")
		if err != nil || id <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "ID inválido"})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al iniciar transacción"})
		}
		defer tx.Rollback()

		res, err := tx.Exec(`
			UPDATE socios_alojamiento
			SET estado = 'RECHAZADO'
			WHERE id_socio = @id
			  AND estado = 'PENDIENTE'
		`, sql.Named("id", id))
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		affected, _ := res.RowsAffected()
		if affected == 0 {
			return c.Status(409).JSON(fiber.Map{
				"success": false,
				"message": "No se pudo rechazar: no existe o ya no está en PENDIENTE",
			})
		}

		_, err = tx.Exec(`
			UPDATE usuarios
			SET estado = 'RECHAZADO'
			WHERE id_usuario = @id
		`, sql.Named("id", id))
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al confirmar"})
		}

		utils.NotificarUsuarioPorID(
			db,
			id,
			"Solicitud rechazada",
			"Lamentamos informarle que su solicitud fue rechazada.",
		)
		utils.RegistrarLog(db, id, "Rechazar socio", "Solicitud de socio rechazada")

		return c.JSON(fiber.Map{
			"success":  true,
			"message":  "Socio rechazado",
			"id_socio": id,
		})
	}
}

func ContraseñaTemporal(letras int, numeros int) (string, error) {
	const letrasChars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
	const numerosChars = "0123456789"

	password := make([]byte, letras+numeros)

	for i := 0; i < letras; i++ {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(len(letrasChars))))
		if err != nil {
			return "", err
		}
		password[i] = letrasChars[n.Int64()]
	}

	for i := 0; i < numeros; i++ {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(len(numerosChars))))
		if err != nil {
			return "", err
		}
		password[letras+i] = numerosChars[n.Int64()]
	}

	return string(password), nil
}
