package generardatos

import (
	"database/sql"

	"github.com/gofiber/fiber/v2"
)

type CrearAlojamientoRequest struct {
	IdSocio     int     `json:"id_socio"`
	Nombre      string  `json:"nombre"`
	Destino     string  `json:"destino"`
	Capacidad   int     `json:"capacidad"`
	PrecioNoche float64 `json:"precio_noche"`
	Descripcion string  `json:"descripcion"`
}

type CrearResenaRequest struct {
	IdCliente      int    `json:"id_cliente"`
	Tipo           string `json:"tipo"`
	IdReferenciado int    `json:"id_referenciado"`
	Calificacion   int    `json:"calificacion"`
	Comentario     string `json:"comentario"`
}

func CrearAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		var req CrearAlojamientoRequest

		if err := c.BodyParser(&req); err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "JSON invalido")
		}

		if req.IdSocio == 0 || req.Nombre == "" || req.Destino == "" {
			return fiber.NewError(fiber.StatusBadRequest, "Campos obligatorios faltantes")
		}

		var idAlojamiento int

		err := (*db).QueryRow(`
			INSERT INTO alojamientos (
				id_socio,
				nombre,
				destino,
				capacidad,
				precio_noche,
				descripcion,
				estado
			)
			OUTPUT INSERTED.id_alojamiento
			VALUES (
				@id_socio,
				@nombre,
				@destino,
				@capacidad,
				@precio_noche,
				@descripcion,
				'ACTIVO'
			)
		`,
			sql.Named("id_socio", req.IdSocio),
			sql.Named("nombre", req.Nombre),
			sql.Named("destino", req.Destino),
			sql.Named("capacidad", req.Capacidad),
			sql.Named("precio_noche", req.PrecioNoche),
			sql.Named("descripcion", req.Descripcion),
		).Scan(&idAlojamiento)

		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"Error al crear alojamiento",
			)
		}

		return c.Status(fiber.StatusCreated).JSON(fiber.Map{
			"id_alojamiento": idAlojamiento,
		})
	}
}

func CrearResena(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		var req CrearResenaRequest

		if err := c.BodyParser(&req); err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "JSON invalido")
		}

		if req.IdCliente == 0 || req.IdReferenciado == 0 {
			return fiber.NewError(fiber.StatusBadRequest, "Campos obligatorios faltantes")
		}

		if req.Calificacion < 1 || req.Calificacion > 5 {
			return fiber.NewError(fiber.StatusBadRequest, "Calificación invalida")
		}

		if req.Tipo != "ALOJAMIENTO" && req.Tipo != "AEROLINEA" {
			return fiber.NewError(fiber.StatusBadRequest, "Tipo de reseña invalido")
		}

		_, err := (*db).Exec(`
			INSERT INTO resenas (
				id_cliente,
				tipo,
				id_referenciado,
				calificacion,
				comentario
			)
			VALUES (
				@id_cliente,
				@tipo,
				@id_referenciado,
				@calificacion,
				@comentario
			)
		`,
			sql.Named("id_cliente", req.IdCliente),
			sql.Named("tipo", req.Tipo),
			sql.Named("id_referenciado", req.IdReferenciado),
			sql.Named("calificacion", req.Calificacion),
			sql.Named("comentario", req.Comentario),
		)

		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"Error al crear reseña",
			)
		}

		return c.Status(fiber.StatusCreated).JSON(fiber.Map{
			"mensaje": "Reseña creada correctamente",
		})
	}
}

func LimpiarDatos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		tx, err := (*db).Begin()
		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"No se pudo iniciar la transaccion",
			)
		}

		_, err = tx.Exec(`DELETE FROM resenas`)
		if err != nil {
			tx.Rollback()
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"Error limpiando reseñas",
			)
		}

		_, err = tx.Exec(`DELETE FROM alojamientos`)
		if err != nil {
			tx.Rollback()
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"Error limpiando alojamientos",
			)
		}

		if err := tx.Commit(); err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"No se pudo confirmar la limpieza",
			)
		}

		return c.Status(fiber.StatusOK).JSON(fiber.Map{
			"mensaje": "Limpiado correctamente",
			"tablas": []string{
				"resenas",
				"alojamientos",
			},
		})
	}
}
