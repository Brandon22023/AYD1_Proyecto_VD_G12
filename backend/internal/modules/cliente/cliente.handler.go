package cliente

import (
	"backend/internal/modules/utils"
	"database/sql"
	"fmt"
	"strings"

	"github.com/gofiber/fiber/v2"
	"golang.org/x/crypto/bcrypt"
)

type UpdatePerfilRequest struct {
	Telefono         *string `json:"telefono"`
	TelefonoRespaldo *string `json:"telefono_respaldo"`
	Nombre           *string `json:"nombre"`
	Apellido         *string `json:"apellido"`
	Password         *string `json:"password"`
}

func Mostrar_Cliente(db **sql.DB) fiber.Handler {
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

		var (
			email        string
			telefono     string
			telefonoResp sql.NullString
			nombre       sql.NullString
			apellido     sql.NullString
		)

		err = (*db).QueryRow(`
			SELECT
				u.email,
				u.telefono,
				u.telefono_respaldo,
				c.nombre,
				c.apellido
			FROM usuarios u
			INNER JOIN clientes c ON c.id_cliente = u.id_usuario
			WHERE u.id_usuario = @id
			  AND u.rol = 'CLIENTE'
		`, sql.Named("id", id)).Scan(
			&email,
			&telefono,
			&telefonoResp,
			&nombre,
			&apellido,
		)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Cliente no encontrado",
			})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		data := fiber.Map{
			"id_cliente": id,
			"email":      email,
			"telefono":   telefono,
		}

		if telefonoResp.Valid {
			data["telefono_respaldo"] = telefonoResp.String
		}
		if nombre.Valid {
			data["nombre"] = nombre.String
		}
		if apellido.Valid {
			data["apellido"] = apellido.String
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    data,
		})
	}

	/* Ejemplo respuesta exitosa:
	   {
	   "data": {
	       "apellido": "Pablo",
	       "email": "diegopablos589@gmail.com",
	       "id_cliente": 2,
	       "nombre": "Diego ",
	       "telefono": "12345678",
	       "telefono_respaldo": "45678921"
	   },
	   "success": true
	   }
	*/
}

func EditarCliente(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{"success": false, "message": "Base de datos no disponible"})
		}

		id, err := c.ParamsInt("id")
		if err != nil || id <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "ID inválido"})
		}

		var req UpdatePerfilRequest
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "JSON inválido"})
		}

		if req.Telefono != nil && strings.TrimSpace(*req.Telefono) == "" {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "telefono no puede venir vacío"})
		}
		if req.Password != nil && len(strings.TrimSpace(*req.Password)) < 6 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "password debe tener al menos 6 caracteres"})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al iniciar transacción"})
		}
		defer tx.Rollback()

		var exists int
		err = tx.QueryRow(`
			SELECT 1
			FROM usuarios
			WHERE id_usuario = @id AND rol = 'CLIENTE'
		`, sql.Named("id", id)).Scan(&exists)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{"success": false, "message": "Cliente no encontrado"})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		userSets := []string{}
		userArgs := []any{sql.Named("id", id)}

		if req.Telefono != nil {
			userSets = append(userSets, "telefono = @telefono")
			userArgs = append(userArgs, sql.Named("telefono", strings.TrimSpace(*req.Telefono)))
		}
		if req.TelefonoRespaldo != nil {
			val := strings.TrimSpace(*req.TelefonoRespaldo)
			if val == "" {
				userSets = append(userSets, "telefono_respaldo = NULL")
			} else {
				userSets = append(userSets, "telefono_respaldo = @telefono_respaldo")
				userArgs = append(userArgs, sql.Named("telefono_respaldo", val))
			}
		}
		if req.Password != nil {
			hash, err := bcrypt.GenerateFromPassword([]byte(*req.Password), bcrypt.DefaultCost)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al encriptar contraseña"})
			}
			userSets = append(userSets, "password_hash = @password_hash")
			userArgs = append(userArgs, sql.Named("password_hash", string(hash)))
		}

		if len(userSets) > 0 {
			query := fmt.Sprintf(`
				UPDATE usuarios
				SET %s
				WHERE id_usuario = @id
			`, strings.Join(userSets, ", "))

			if _, err := tx.Exec(query, userArgs...); err != nil {
				return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
			}
		}

		cliSets := []string{}
		cliArgs := []any{sql.Named("id", id)}

		if req.Nombre != nil {
			cliSets = append(cliSets, "nombre = @nombre")
			cliArgs = append(cliArgs, sql.Named("nombre", strings.TrimSpace(*req.Nombre)))
		}
		if req.Apellido != nil {
			cliSets = append(cliSets, "apellido = @apellido")
			cliArgs = append(cliArgs, sql.Named("apellido", strings.TrimSpace(*req.Apellido)))
		}

		if len(cliSets) > 0 {
			query := fmt.Sprintf(`
				UPDATE clientes
				SET %s
				WHERE id_cliente = @id
			`, strings.Join(cliSets, ", "))

			if _, err := tx.Exec(query, cliArgs...); err != nil {
				return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
			}
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al confirmar cambios"})
		}
		utils.RegistrarLog(db, id, "Editar Perfil", "El usuario a editado su perfil")
		return c.JSON(fiber.Map{
			"success": true,
			"message": "Perfil actualizado correctamente",
		})
	}
	/* Ejemplo request JSON (solo envia lo que quieres cambiar):
	{
	"telefono": "5555-5555",
	"telefono_respaldo": "4444-4444",
	"nombre": "Carlos",
	"apellido": "López",
	"password": "NuevaPass123"
	}
	*/
}
