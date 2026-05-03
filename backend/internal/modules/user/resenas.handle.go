package user

import (
	"database/sql"
	"strings"

	"github.com/gofiber/fiber/v2"
)

func CrearResena(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		var body struct {
			IdCliente      int    `json:"id_cliente"`
			Tipo           string `json:"tipo"`
			IdReferenciado int    `json:"id_referenciado"`
			Calificacion   int    `json:"calificacion"`
			Comentario     string `json:"comentario"`
		}

		if err := c.BodyParser(&body); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		if body.Calificacion < 1 || body.Calificacion > 5 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "La calificación debe estar entre 1 y 5",
			})
		}

		_, err := (*db).Exec(`
			INSERT INTO resenas
				(id_cliente, tipo, id_referenciado, calificacion, comentario)
			VALUES
				(@id_cliente, @tipo, @id_ref, @calificacion, @comentario)
		`,
			sql.Named("id_cliente", body.IdCliente),
			sql.Named("tipo", body.Tipo),
			sql.Named("id_ref", body.IdReferenciado),
			sql.Named("calificacion", body.Calificacion),
			sql.Named("comentario", body.Comentario),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		return c.Status(201).JSON(fiber.Map{
			"success": true,
			"message": "Reseña creada correctamente",
		})
	}
}

func ResponderResena(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idResena := c.Params("id_resena")

		var body struct {
			Respuesta string `json:"respuesta"`
		}

		if err := c.BodyParser(&body); err != nil || body.Respuesta == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Respuesta inválida",
			})
		}

		result, err := (*db).Exec(`
			UPDATE resenas
			SET respuesta = @respuesta,
			    fecha_respuesta = SYSDATETIME()
			WHERE id_resena = @id
			  AND respuesta IS NULL
		`,
			sql.Named("respuesta", body.Respuesta),
			sql.Named("id", idResena),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		rows, _ := result.RowsAffected()
		if rows == 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "La reseña ya fue respondida o no existe",
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Respuesta enviada correctamente",
		})
	}
}

func ObtenerResenasAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		id := c.Params("id_alojamiento")

				rows, err := (*db).Query(`
						SELECT
								r.id_resena,
								r.calificacion,
								r.comentario,
								r.respuesta,
								r.fecha,
								r.fecha_respuesta,
								r.id_cliente,
								c.nombre,
								c.apellido
						FROM resenas r
						LEFT JOIN usuarios u ON u.id_usuario = r.id_cliente
						LEFT JOIN clientes c ON c.id_cliente = u.id_usuario
						WHERE r.tipo = 'ALOJAMIENTO'
							AND r.id_referenciado = @id
						ORDER BY r.fecha DESC
				`, sql.Named("id", id))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer rows.Close()

		var lista []fiber.Map

		for rows.Next() {
			var idResena, calificacion, idCliente int
			var comentario, respuesta sql.NullString
			var fecha, fechaResp sql.NullTime
			var nombre, apellido sql.NullString

			rows.Scan(
				&idResena,
				&calificacion,
				&comentario,
				&respuesta,
				&fecha,
				&fechaResp,
				&idCliente,
				&nombre,
				&apellido,
			)

			cliente := fiber.Map{"id_cliente": idCliente}
			if nombre.Valid || apellido.Valid {
				full := strings.TrimSpace(nombre.String + " " + apellido.String)
				cliente["nombre_completo"] = full
				if nombre.Valid {
					cliente["nombre"] = nombre.String
				}
				if apellido.Valid {
					cliente["apellido"] = apellido.String
				}
			}

			lista = append(lista, fiber.Map{
				"id_resena":       idResena,
				"calificacion":    calificacion,
				"comentario":      comentario.String,
				"respuesta":       respuesta.String,
				"fecha":           fecha.Time,
				"fecha_respuesta": fechaResp.Time,
				"cliente":         cliente,
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    lista,
		})
	}
}

func ObtenerResenasAerolinea(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		id := c.Params("id_aerolinea")

		rows, err := (*db).Query(`
			SELECT
				r.id_resena,
				r.calificacion,
				r.comentario,
				r.respuesta,
				r.fecha,
				r.fecha_respuesta,
				r.id_cliente,
				u.email,
				c.nombre,
				c.apellido
			FROM resenas r
			LEFT JOIN usuarios u ON u.id_usuario = r.id_cliente
			LEFT JOIN clientes c ON c.id_cliente = u.id_usuario
			WHERE r.tipo = 'AEROLINEA'
			  AND r.id_referenciado = @id
			ORDER BY r.fecha DESC
		`, sql.Named("id", id))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}
		defer rows.Close()

		var lista []fiber.Map

		for rows.Next() {
			var idResena, calificacion, idCliente int
			var comentario, respuesta sql.NullString
			var fecha, fechaResp sql.NullTime
			var nombre, apellido, email sql.NullString

			errScan := rows.Scan(
				&idResena,
				&calificacion,
				&comentario,
				&respuesta,
				&fecha,
				&fechaResp,
				&idCliente,
				&email,
				&nombre,
				&apellido,
			)
			if errScan != nil {
				continue
			}

			cliente := fiber.Map{"id_cliente": idCliente}
			if email.Valid {
				cliente["email"] = email.String
			}
			if nombre.Valid || apellido.Valid {
				full := strings.TrimSpace(nombre.String + " " + apellido.String)
				cliente["nombre_completo"] = full
				if nombre.Valid {
					cliente["nombre"] = nombre.String
				}
				if apellido.Valid {
					cliente["apellido"] = apellido.String
				}
			}

			lista = append(lista, fiber.Map{
				"id_resena":       idResena,
				"calificacion":    calificacion,
				"comentario":      comentario.String,
				"respuesta":       respuesta.String,
				"fecha":           fecha.Time,
				"fecha_respuesta": fechaResp.Time,
				"cliente":         cliente,
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    lista,
		})
	}
}
