package reservas

import (
	"database/sql"
	"time"

	"github.com/gofiber/fiber/v2"
)

func AgregarAlojamientoAlCarrito(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		type Request struct {
			IdCliente     int    `json:"id_cliente"`
			IdAlojamiento int    `json:"id_alojamiento"`
			FechaInicio   string `json:"fecha_inicio"`
			FechaFin      string `json:"fecha_fin"`
			IdVuelo       *int   `json:"id_vuelo,omitempty"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos: " + err.Error(),
			})
		}

		if req.IdCliente == 0 || req.IdAlojamiento == 0 || req.FechaInicio == "" || req.FechaFin == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Te fañta completar datos",
			})
		}

		fechaInicio, err := time.Parse("2006-01-02", req.FechaInicio)
		if err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Formato de fecha_inicio inválido",
			})
		}

		fechaFin, err := time.Parse("2006-01-02", req.FechaFin)
		if err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Formato de fecha_fin inválido",
			})
		}

		ahora := time.Now()
		hoyInicio := time.Date(ahora.Year(), ahora.Month(), ahora.Day(), 0, 0, 0, 0, ahora.Location())
		fechaMinimaReserva := hoyInicio.Add(24 * time.Hour)

		if fechaInicio.Before(fechaMinimaReserva) {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "La reserva debe hacerse con al menos 24 horas de anticipación",
			})
		}

		// Validar que fecha_fin sea después de fecha_inicio
		if fechaFin.Before(fechaInicio) || fechaFin.Equal(fechaInicio) {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "La fecha de fin debe ser posterior a la fecha de inicio",
			})
		}

		var precioNoche float64
		var nombreAlojamiento, destino string
		err = (*db).QueryRow(`
			SELECT precio_noche, nombre, destino
			FROM alojamientos
			WHERE id_alojamiento = @id AND estado = 'ACTIVO'
		`, sql.Named("id", req.IdAlojamiento)).Scan(&precioNoche, &nombreAlojamiento, &destino)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Alojamiento no encontrado o no está disponible",
			})
		}

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		var existeTraslape int
		err = (*db).QueryRow(`
			SELECT COUNT(*)
			FROM detalle_reserva_alojamiento dra
			INNER JOIN reservas r ON dra.id_reserva = r.id_reserva
			WHERE dra.id_alojamiento = @id_alojamiento
			  AND r.estado IN ('PENDIENTE', 'CONFIRMADA')
			  AND (
			    -- Nueva reserva empieza durante una existente
			    (@fecha_inicio >= dra.fecha_inicio AND @fecha_inicio < dra.fecha_fin)
			    OR
			    -- Nueva reserva termina durante una existente
			    (@fecha_fin > dra.fecha_inicio AND @fecha_fin <= dra.fecha_fin)
			    OR
			    -- Nueva reserva contiene completamente una existente
			    (@fecha_inicio <= dra.fecha_inicio AND @fecha_fin >= dra.fecha_fin)
			  )
		`,
			sql.Named("id_alojamiento", req.IdAlojamiento),
			sql.Named("fecha_inicio", req.FechaInicio),
			sql.Named("fecha_fin", req.FechaFin),
		).Scan(&existeTraslape)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al verificar disponibilidad: " + err.Error(),
			})
		}

		if existeTraslape > 0 {
			return c.Status(409).JSON(fiber.Map{
				"success": false,
				"message": "El alojamiento no está disponible en las fechas seleccionadas. Ya existe otra reserva.",
			})
		}

		noches := int(fechaFin.Sub(fechaInicio).Hours() / 24)
		totalAlojamiento := float64(noches) * precioNoche
		var precioVuelo float64

		if req.IdVuelo != nil && *req.IdVuelo > 0 {
			err = (*db).QueryRow(`
				SELECT precio
				FROM vuelos
				WHERE id_vuelo = @id AND estado = 'PROGRAMADO'
			`, sql.Named("id", *req.IdVuelo)).Scan(&precioVuelo)

			if err == sql.ErrNoRows {
				return c.Status(404).JSON(fiber.Map{
					"success": false,
					"message": "Vuelo no encontrado o no está disponible",
				})
			}

			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": err.Error(),
				})
			}
		}

		var idCarrito int
		err = (*db).QueryRow(`
			SELECT id_carrito
			FROM CARRITO_COMPRAS
			WHERE id_cliente = @id_cliente AND estado = 'ACTIVO'
		`, sql.Named("id_cliente", req.IdCliente)).Scan(&idCarrito)
		if err == sql.ErrNoRows {
			err = (*db).QueryRow(`
				INSERT INTO CARRITO_COMPRAS (id_cliente, estado, total)
				OUTPUT INSERTED.id_carrito
				VALUES (@id_cliente, 'ACTIVO', 0)
			`, sql.Named("id_cliente", req.IdCliente)).Scan(&idCarrito)

			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al crear carrito: " + err.Error(),
				})
			}
		} else if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al buscar carrito: " + err.Error(),
			})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al iniciar transacción",
			})
		}
		defer tx.Rollback()

		_, err = tx.Exec(`
			INSERT INTO DETALLE_CARRITO (
				id_carrito, tipo, id_alojamiento, fecha_inicio, fecha_fin,
				cantidad, precio_unitario, subtotal
			)
			VALUES (
				@id_carrito, 'ALOJAMIENTO', @id_alojamiento, @fecha_inicio, @fecha_fin,
				1, @precio_unitario, @subtotal
			)
		`,
			sql.Named("id_carrito", idCarrito),
			sql.Named("id_alojamiento", req.IdAlojamiento),
			sql.Named("fecha_inicio", req.FechaInicio),
			sql.Named("fecha_fin", req.FechaFin),
			sql.Named("precio_unitario", totalAlojamiento),
			sql.Named("subtotal", totalAlojamiento),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al agregar alojamiento al carrito: " + err.Error(),
			})
		}

		if req.IdVuelo != nil && *req.IdVuelo > 0 {
			_, err = tx.Exec(`
				INSERT INTO DETALLE_CARRITO (
					id_carrito, tipo, id_vuelo,
					cantidad, precio_unitario, subtotal
				)
				VALUES (
					@id_carrito, 'VUELO', @id_vuelo,
					1, @precio_unitario, @subtotal
				)
			`,
				sql.Named("id_carrito", idCarrito),
				sql.Named("id_vuelo", *req.IdVuelo),
				sql.Named("precio_unitario", precioVuelo),
				sql.Named("subtotal", precioVuelo),
			)

			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al agregar vuelo al carrito: " + err.Error(),
				})
			}
		}
		_, err = tx.Exec(`
			UPDATE CARRITO_COMPRAS
			SET total = (
				SELECT SUM(subtotal)
				FROM DETALLE_CARRITO
				WHERE id_carrito = @id_carrito
			)
			WHERE id_carrito = @id_carrito
		`, sql.Named("id_carrito", idCarrito))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al actualizar total del carrito",
			})
		}

		if err = tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al confirmar transacción",
			})
		}

		return c.Status(201).JSON(fiber.Map{
			"success": true,
			"message": "Alojamiento agregado al carrito exitosamente",
			"data": fiber.Map{
				"id_carrito":        idCarrito,
				"total_alojamiento": totalAlojamiento,
				"total_vuelo":       precioVuelo,
				"noches":            noches,
				"alojamiento":       nombreAlojamiento,
				"destino":           destino,
			},
		})
	}
}

func ObtenerReservasCliente(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idCliente := c.Params("id_cliente")

		rows, err := (*db).Query(`
			SELECT r.id_reserva, r.tipo, r.total, r.estado, r.fecha_reserva
			FROM reservas r
			WHERE r.id_cliente = @id_cliente
			ORDER BY r.fecha_reserva DESC
		`, sql.Named("id_cliente", idCliente))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer rows.Close()

		var reservas []fiber.Map

		for rows.Next() {
			var idReserva int
			var tipo, estado, fechaReserva string
			var total float64

			rows.Scan(&idReserva, &tipo, &total, &estado, &fechaReserva)

			reservas = append(reservas, fiber.Map{
				"id_reserva":    idReserva,
				"tipo":          tipo,
				"total":         total,
				"estado":        estado,
				"fecha_reserva": fechaReserva,
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    reservas,
			"total":   len(reservas),
		})
	}
}

func ObtenerDetalleReserva(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idReserva := c.Params("id_reserva")
		var reserva struct {
			ID           int
			IdCliente    int
			Tipo         string
			Total        float64
			Estado       string
			FechaReserva string
		}

		err := (*db).QueryRow(`
			SELECT id_reserva, id_cliente, tipo, total, estado, fecha_reserva
			FROM reservas
			WHERE id_reserva = @id
		`, sql.Named("id", idReserva)).Scan(
			&reserva.ID,
			&reserva.IdCliente,
			&reserva.Tipo,
			&reserva.Total,
			&reserva.Estado,
			&reserva.FechaReserva,
		)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Reserva no encontrada",
			})
		}

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		resultado := fiber.Map{
			"id_reserva":    reserva.ID,
			"id_cliente":    reserva.IdCliente,
			"tipo":          reserva.Tipo,
			"total":         reserva.Total,
			"estado":        reserva.Estado,
			"fecha_reserva": reserva.FechaReserva,
		}

		if reserva.Tipo == "ALOJAMIENTO" || reserva.Tipo == "AMBOS" {
			var fechaInicio, fechaFin, nombre, destino, descripcion string
			var precioNoche float64
			var idAlojamiento int

			err = (*db).QueryRow(`
				SELECT 
				    dra.fecha_inicio, dra.fecha_fin,
				    a.id_alojamiento, a.nombre, a.destino, a.descripcion, a.precio_noche
				FROM detalle_reserva_alojamiento dra
				INNER JOIN alojamientos a ON dra.id_alojamiento = a.id_alojamiento
				WHERE dra.id_reserva = @id
			`, sql.Named("id", idReserva)).Scan(
				&fechaInicio, &fechaFin, &idAlojamiento, &nombre, &destino, &descripcion, &precioNoche)

			if err == nil {
				inicio, _ := time.Parse("2006-01-02", fechaInicio)
				fin, _ := time.Parse("2006-01-02", fechaFin)
				noches := int(fin.Sub(inicio).Hours() / 24)

				resultado["alojamiento"] = fiber.Map{
					"id_alojamiento": idAlojamiento,
					"nombre":         nombre,
					"destino":        destino,
					"descripcion":    descripcion,
					"fecha_inicio":   fechaInicio,
					"fecha_fin":      fechaFin,
					"noches":         noches,
					"precio_noche":   precioNoche,
					"total":          float64(noches) * precioNoche,
				}
			}
		}
		if reserva.Tipo == "VUELO" || reserva.Tipo == "AMBOS" {
			var origen, destino, fechaSalida, fechaLlegada, aerolinea, estadoVuelo string
			var precio float64
			var idVuelo int

			err = (*db).QueryRow(`
				SELECT 
				    v.id_vuelo, v.origen, v.destino, v.fecha_salida, v.fecha_llegada, 
				    v.precio, v.estado,
				    a.nombre_compania
				FROM detalle_reserva_vuelo drv
				INNER JOIN vuelos v ON drv.id_vuelo = v.id_vuelo
				INNER JOIN aerolineas a ON v.id_aerolinea = a.id_aerolinea
				WHERE drv.id_reserva = @id
			`, sql.Named("id", idReserva)).Scan(
				&idVuelo, &origen, &destino, &fechaSalida, &fechaLlegada,
				&precio, &estadoVuelo, &aerolinea)

			if err == nil {
				resultado["vuelo"] = fiber.Map{
					"id_vuelo":      idVuelo,
					"origen":        origen,
					"destino":       destino,
					"fecha_salida":  fechaSalida,
					"fecha_llegada": fechaLlegada,
					"precio":        precio,
					"estado":        estadoVuelo,
					"aerolinea":     aerolinea,
				}
			}
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    resultado,
		})
	}
}

func VerificarDisponibilidad(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		type Request struct {
			IdAlojamiento int    `json:"id_alojamiento"`
			FechaInicio   string `json:"fecha_inicio"`
			FechaFin      string `json:"fecha_fin"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		var existeTraslape int
		err := (*db).QueryRow(`
			SELECT COUNT(*)
			FROM detalle_reserva_alojamiento dra
			INNER JOIN reservas r ON dra.id_reserva = r.id_reserva
			WHERE dra.id_alojamiento = @id_alojamiento
			  AND r.estado IN ('PENDIENTE', 'CONFIRMADA')
			  AND (
			    (@fecha_inicio >= dra.fecha_inicio AND @fecha_inicio < dra.fecha_fin)
			    OR
			    (@fecha_fin > dra.fecha_inicio AND @fecha_fin <= dra.fecha_fin)
			    OR
			    (@fecha_inicio <= dra.fecha_inicio AND @fecha_fin >= dra.fecha_fin)
			  )
		`,
			sql.Named("id_alojamiento", req.IdAlojamiento),
			sql.Named("fecha_inicio", req.FechaInicio),
			sql.Named("fecha_fin", req.FechaFin),
		).Scan(&existeTraslape)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		disponible := existeTraslape == 0

		return c.JSON(fiber.Map{
			"success":    true,
			"disponible": disponible,
			"message": func() string {
				if disponible {
					return "El alojamiento está disponible en las fechas seleccionadas"
				}
				return "El alojamiento no está disponible. Ya existe una reserva en ese rango."
			}(),
		})
	}
}

func ObtenerClientesAlojadosPorSocio(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idSocio := c.Params("id_socio")

		rows, err := (*db).Query(`
		SELECT DISTINCT
			c.id_cliente,
			c.nombre,
			c.apellido,
			u.email,
			a.id_alojamiento,
			a.nombre AS alojamiento,
			dra.fecha_inicio,
			dra.fecha_fin,
			r.estado,
			r.fecha_reserva,
			r.total
		FROM alojamientos a
		INNER JOIN detalle_reserva_alojamiento dra 
			ON a.id_alojamiento = dra.id_alojamiento
		INNER JOIN reservas r 
			ON dra.id_reserva = r.id_reserva
		INNER JOIN clientes c 
			ON r.id_cliente = c.id_cliente
		INNER JOIN usuarios u
			ON c.id_cliente = u.id_usuario
		WHERE a.id_socio = @id_socio
		ORDER BY r.fecha_reserva DESC
	`, sql.Named("id_socio", idSocio))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer rows.Close()

		var clientes []fiber.Map

		for rows.Next() {
			var (
				idCliente     int
				nombre        string
				apellido      string
				email         string
				idAlojamiento int
				alojamiento   string
				fechaInicio   string
				fechaFin      string
				estado        string
				fechaReserva  string
				total         float64
			)

			err := rows.Scan(
				&idCliente,
				&nombre,
				&apellido,
				&email,
				&idAlojamiento,
				&alojamiento,
				&fechaInicio,
				&fechaFin,
				&estado,
				&fechaReserva,
				&total,
			)

			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": err.Error(),
				})
			}

			clientes = append(clientes, fiber.Map{
				"id_cliente":     idCliente,
				"nombre":         nombre,
				"apellido":       apellido,
				"email":          email,
				"id_alojamiento": idAlojamiento,
				"alojamiento":    alojamiento,
				"fecha_inicio":   fechaInicio,
				"fecha_fin":      fechaFin,
				"estado":         estado,
				"fecha_reserva":  fechaReserva,
				"total":          total,
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"total":   len(clientes),
			"data":    clientes,
		})
	}
}
