package user

import (
	"backend/internal/modules/utils"
	"database/sql"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
)

func CrearOCarritoActivo(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		type Request struct {
			IdCliente int `json:"id_cliente"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		var idCarrito int
		err := (*db).QueryRow(`
			SELECT id_carrito
			FROM CARRITO_COMPRAS
			WHERE id_cliente = @id_cliente AND estado = 'ACTIVO'
		`, sql.Named("id_cliente", req.IdCliente)).Scan(&idCarrito)

		if err == nil {
			return c.JSON(fiber.Map{
				"success":    true,
				"id_carrito": idCarrito,
				"message":    "Carrito activo existente",
			})
		}

		result, err := (*db).Exec(`
			INSERT INTO CARRITO_COMPRAS (id_cliente)
			VALUES (@id_cliente)
		`, sql.Named("id_cliente", req.IdCliente))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		idNuevo, _ := result.LastInsertId()
		utils.RegistrarLog(db, req.IdCliente, "Crear Carrito", fmt.Sprintf("Carrito creado con id: %d", idNuevo))
		return c.Status(201).JSON(fiber.Map{
			"success":    true,
			"id_carrito": idNuevo,
			"message":    "Carrito creado correctamente",
		})
	}
}

func AgregarDetalleCarrito(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		type Request struct {
			IdCarrito     int     `json:"id_carrito"`
			Tipo          string  `json:"tipo"`
			IdAlojamiento *int    `json:"id_alojamiento"`
			IdVuelo       *int    `json:"id_vuelo"`
			FechaInicio   *string `json:"fecha_inicio"`
			FechaFin      *string `json:"fecha_fin"`
			Cantidad      int     `json:"cantidad"`
			Precio        float64 `json:"precio_unitario"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		if req.Cantidad <= 0 {
			req.Cantidad = 1
		}

		subtotal := float64(req.Cantidad) * req.Precio

		if req.Tipo == "ALOJAMIENTO" && req.IdAlojamiento == nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_alojamiento requerido",
			})
		}

		if req.Tipo == "VUELO" && req.IdVuelo == nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_vuelo requerido",
			})
		}

		_, err := (*db).Exec(`
			INSERT INTO DETALLE_CARRITO (
				id_carrito, tipo, id_alojamiento, id_vuelo,
				fecha_inicio, fecha_fin,
				cantidad, precio_unitario, subtotal
			)
			VALUES (
				@id_carrito, @tipo, @id_alojamiento, @id_vuelo,
				@fecha_inicio, @fecha_fin,
				@cantidad, @precio, @subtotal
			)
		`,
			sql.Named("id_carrito", req.IdCarrito),
			sql.Named("tipo", req.Tipo),
			sql.Named("id_alojamiento", req.IdAlojamiento),
			sql.Named("id_vuelo", req.IdVuelo),
			sql.Named("fecha_inicio", req.FechaInicio),
			sql.Named("fecha_fin", req.FechaFin),
			sql.Named("cantidad", req.Cantidad),
			sql.Named("precio", req.Precio),
			sql.Named("subtotal", subtotal),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		_, _ = (*db).Exec(`
			UPDATE CARRITO_COMPRAS
			SET total = (
				SELECT SUM(subtotal)
				FROM DETALLE_CARRITO
				WHERE id_carrito = @id_carrito
			)
			WHERE id_carrito = @id_carrito
		`, sql.Named("id_carrito", req.IdCarrito))

		utils.RegistrarLog(db, req.IdCarrito, "Agregar Detalle Carrito", fmt.Sprintf("Detalle agregado al carrito con id: %d", req.IdCarrito))

		return c.Status(201).JSON(fiber.Map{
			"success": true,
			"message": "Item agregado al carrito",
		})
	}
}

func EliminarDetalleCarrito(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idDetalle := c.Params("id_detalle")
		if idDetalle == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_detalle requerido",
			})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		var idCarrito int
		err = tx.QueryRow(`
			SELECT dc.id_carrito
			FROM DETALLE_CARRITO dc
			INNER JOIN CARRITO_COMPRAS cc
				ON cc.id_carrito = dc.id_carrito
			WHERE dc.id_detalle = @id_detalle
			  AND cc.estado = 'ACTIVO'
		`, sql.Named("id_detalle", idDetalle)).Scan(&idCarrito)

		if err == sql.ErrNoRows {
			tx.Rollback()
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Artículo no encontrado o carrito no activo",
			})
		}

		if err != nil {
			tx.Rollback()
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		_, err = tx.Exec(`
			DELETE FROM DETALLE_CARRITO
			WHERE id_detalle = @id_detalle
		`, sql.Named("id_detalle", idDetalle))

		if err != nil {
			tx.Rollback()
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		_, err = tx.Exec(`
			UPDATE CARRITO_COMPRAS
			SET total = ISNULL((
				SELECT SUM(subtotal)
				FROM DETALLE_CARRITO
				WHERE id_carrito = @id_carrito
			), 0)
			WHERE id_carrito = @id_carrito
		`, sql.Named("id_carrito", idCarrito))

		if err != nil {
			tx.Rollback()
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		tx.Commit()
		//log
		utils.RegistrarLog(db, idCarrito, "Eliminar Detalle Carrito", fmt.Sprintf("Detalle eliminado del carrito con id: %d", idCarrito))

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Artículo eliminado del carrito",
		})
	}
}

func ObtenerCarritoCliente(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idCliente := c.Params("id_cliente")
		if idCliente == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_cliente requerido",
			})
		}

		var (
			idCarrito int
			total     float64
			estado    string
		)

		err := (*db).QueryRow(`
			SELECT id_carrito, total, estado
			FROM CARRITO_COMPRAS
			WHERE id_cliente = @id_cliente
			  AND estado = 'ACTIVO'
		`, sql.Named("id_cliente", idCliente)).Scan(&idCarrito, &total, &estado)

		if err == sql.ErrNoRows {
			return c.JSON(fiber.Map{
				"success": true,
				"message": "El cliente no tiene carrito activo",
				"carrito": nil,
			})
		}

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		rows, err := (*db).Query(`
			SELECT 
				id_detalle,
				tipo,
				id_alojamiento,
				id_vuelo,
				fecha_inicio,
				fecha_fin,
				cantidad,
				precio_unitario,
				subtotal
			FROM DETALLE_CARRITO
			WHERE id_carrito = @id_carrito
		`, sql.Named("id_carrito", idCarrito))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer rows.Close()

		var detalles []fiber.Map

		for rows.Next() {
			var (
				idDetalle   int
				tipo        string
				idAloj      sql.NullInt64
				idVuelo     sql.NullInt64
				fechaInicio sql.NullString
				fechaFin    sql.NullString
				cantidad    int
				precioUnit  float64
				subtotal    float64
			)

			if err := rows.Scan(
				&idDetalle,
				&tipo,
				&idAloj,
				&idVuelo,
				&fechaInicio,
				&fechaFin,
				&cantidad,
				&precioUnit,
				&subtotal,
			); err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": err.Error(),
				})
			}

			detalle := fiber.Map{
				"id_detalle":      idDetalle,
				"tipo":            tipo,
				"id_alojamiento":  nil,
				"id_vuelo":        nil,
				"fecha_inicio":    nil,
				"fecha_fin":       nil,
				"cantidad":        cantidad,
				"precio_unitario": precioUnit,
				"subtotal":        subtotal,
			}

			if idAloj.Valid {
				detalle["id_alojamiento"] = idAloj.Int64
			}
			if idVuelo.Valid {
				detalle["id_vuelo"] = idVuelo.Int64
			}
			if fechaInicio.Valid {
				detalle["fecha_inicio"] = fechaInicio.String
			}
			if fechaFin.Valid {
				detalle["fecha_fin"] = fechaFin.String
			}

			detalles = append(detalles, detalle)
		}

		return c.JSON(fiber.Map{
			"success": true,
			"carrito": fiber.Map{
				"id_carrito": idCarrito,
				"estado":     estado,
				"total":      total,
				"detalles":   detalles,
			},
		})
	}
}

func PagarCarrito2(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idCliente := c.Params("id_cliente")
		if idCliente == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_cliente requerido",
			})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		var idCarrito int
		var total float64

		err = tx.QueryRow(`
			SELECT id_carrito, total
			FROM CARRITO_COMPRAS
			WHERE id_cliente = @id_cliente
			  AND estado = 'ACTIVO'
		`, sql.Named("id_cliente", idCliente)).Scan(&idCarrito, &total)

		if err == sql.ErrNoRows {
			tx.Rollback()
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "No hay carrito activo",
			})
		}

		var idCompra int
		err = tx.QueryRow(`
			INSERT INTO COMPRA (id_cliente, total)
			OUTPUT INSERTED.id_compra
			VALUES (@id_cliente, @total)
		`, sql.Named("id_cliente", idCliente),
			sql.Named("total", total),
		).Scan(&idCompra)

		if err != nil {
			tx.Rollback()
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		_, err = tx.Exec(`
			INSERT INTO DETALLE_COMPRA (
				id_compra, tipo, id_alojamiento, id_vuelo,
				fecha_inicio, fecha_fin,
				cantidad, precio_unitario, subtotal
			)
			SELECT 
				@id_compra, tipo, id_alojamiento, id_vuelo,
				fecha_inicio, fecha_fin,
				cantidad, precio_unitario, subtotal
			FROM DETALLE_CARRITO
			WHERE id_carrito = @id_carrito
		`, sql.Named("id_compra", idCompra),
			sql.Named("id_carrito", idCarrito),
		)

		if err != nil {
			tx.Rollback()
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		_, err = tx.Exec(`
			UPDATE CARRITO_COMPRAS
			SET estado = 'PAGADO',
			    fecha_actualizacion = SYSDATETIME()
			WHERE id_carrito = @id_carrito
		`, sql.Named("id_carrito", idCarrito))

		if err != nil {
			tx.Rollback()
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		_, _ = tx.Exec(`
			INSERT INTO CARRITO_COMPRAS (id_cliente, total, estado)
			VALUES (@id_cliente, 0, 'ACTIVO')
		`, sql.Named("id_cliente", idCliente))

		tx.Commit()

		return c.JSON(fiber.Map{
			"success":   true,
			"message":   "Pago realizado con éxito",
			"id_compra": idCompra,
		})
	}
}
func PagarCarrito(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idCliente := c.Params("id_cliente")
		if idCliente == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_cliente requerido",
			})
		}

		type Request struct {
			IdTarjeta int    `json:"id_tarjeta"`
			Cupon     string `json:"cupon"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil || req.IdTarjeta <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_tarjeta requerido",
			})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer tx.Rollback()

		// =========================
		// 1. Obtener carrito activo
		// =========================
		var idCarrito int
		var total float64
		var itemConDescuento fiber.Map

		err = tx.QueryRow(`
			SELECT id_carrito, total
			FROM CARRITO_COMPRAS
			WHERE id_cliente = @id_cliente
			  AND estado = 'ACTIVO'
		`, sql.Named("id_cliente", idCliente)).Scan(&idCarrito, &total)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "No hay carrito activo",
			})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		// 2. Recalcular total real
		// =========================
		_ = tx.QueryRow(`
			SELECT ISNULL(SUM(subtotal), 0)
			FROM DETALLE_CARRITO
			WHERE id_carrito = @id_carrito
		`, sql.Named("id_carrito", idCarrito)).Scan(&total)

		if total <= 0 {
			return c.Status(409).JSON(fiber.Map{
				"success": false,
				"message": "El carrito está vacío",
			})
		}

		var cuponAplicado string
		var descuentoAplicado float64
		totalOriginal := total

		if req.Cupon != "" {
			req.Cupon = strings.TrimSpace(req.Cupon)
			idClienteInt, errConv := strconv.Atoi(idCliente)
			if errConv != nil {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": "ID de cliente inválido",
				})
			}

			var idCupon int
			var descuento float64
			var fechaExp time.Time
			var tipoCupon string

			err = tx.QueryRow(`
				SELECT id_cupon, descuento, fecha_expiracion, tipo
				FROM cupones
				WHERE codigo = @codigo
			`, sql.Named("codigo", req.Cupon)).Scan(&idCupon, &descuento, &fechaExp, &tipoCupon)

			if err == sql.ErrNoRows {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": "Error con el cupón: cupón no existe",
				})
			}
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al verificar cupón: " + err.Error(),
				})
			}

			// Validar expiración
			now := time.Now()
			if now.After(fechaExp.Add(24 * time.Hour)) {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": "Error con el cupón: cupón expirado",
				})
			}

			var fechaUso sql.NullTime
			err = tx.QueryRow(`
				SELECT fecha_uso
				FROM cupones_usados
				WHERE id_cupon = @id_cupon
				  AND id_cliente = @id_cliente
			`,
				sql.Named("id_cupon", idCupon),
				sql.Named("id_cliente", idClienteInt),
			).Scan(&fechaUso)

			if err == sql.ErrNoRows {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": "Error con el cupón: cupón no asignado a este usuario",
				})
			}
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al verificar cupón: " + err.Error(),
				})
			}

			if fechaUso.Valid {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": "Error con el cupón: cupón ya fue usado",
				})
			}

			// Obtener detalles del item más caro del tipo del cupón
			var idDetalle int
			var precioItem float64
			var idAloj sql.NullInt64
			var idVuel sql.NullInt64

			err = tx.QueryRow(`
				SELECT TOP 1 id_detalle, subtotal, id_alojamiento, id_vuelo
				FROM DETALLE_CARRITO
				WHERE id_carrito = @id_carrito
				  AND tipo = @tipo
				ORDER BY subtotal DESC
			`,
				sql.Named("id_carrito", idCarrito),
				sql.Named("tipo", tipoCupon),
			).Scan(&idDetalle, &precioItem, &idAloj, &idVuel)

			if err == sql.ErrNoRows {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": fmt.Sprintf("Error con el cupón: el carrito no contiene items de tipo %s", tipoCupon),
				})
			}
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al verificar items del carrito: " + err.Error(),
				})
			}

			if descuento > 100 {
				descuento = 100
			}
			descuentoAplicado = precioItem * (descuento / 100.0)
			total = total - descuentoAplicado
			if total < 0 {
				total = 0
			}
			cuponAplicado = req.Cupon

			itemConDescuento = fiber.Map{
				"tipo":                 tipoCupon,
				"precio_original":      precioItem,
				"precio_con_descuento": precioItem - descuentoAplicado,
				"porcentaje_descuento": descuento,
			}
			if idAloj.Valid {
				itemConDescuento["id_alojamiento"] = idAloj.Int64
			}
			if idVuel.Valid {
				itemConDescuento["id_vuelo"] = idVuel.Int64
			}
		}

		// =========================
		// 3. Validar tarjeta
		// =========================
		var saldo float64
		var idMetodo int

		err = tx.QueryRow(`
			SELECT t.saldo, t.id_metodo
			FROM tarjetas t
			INNER JOIN metodos_pago mp ON mp.id_metodo = t.id_metodo
			WHERE t.id_tarjeta = @id_tarjeta
			  AND mp.id_cliente = @id_cliente
			  AND t.estado = 'ACTIVA'
		`,
			sql.Named("id_tarjeta", req.IdTarjeta),
			sql.Named("id_cliente", idCliente),
		).Scan(&saldo, &idMetodo)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Tarjeta no válida",
			})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		if saldo < total {
			return c.Status(409).JSON(fiber.Map{
				"success": false,
				"message": "Saldo insuficiente",
			})
		}

		// =========================
		// 4. Debitar tarjeta
		// =========================
		res, err := tx.Exec(`
			UPDATE tarjetas
			SET saldo = saldo - @total
			WHERE id_tarjeta = @id_tarjeta
			  AND estado = 'ACTIVA'
			  AND saldo >= @total
		`,
			sql.Named("total", total),
			sql.Named("id_tarjeta", req.IdTarjeta),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		affected, _ := res.RowsAffected()
		if affected == 0 {
			return c.Status(409).JSON(fiber.Map{
				"success": false,
				"message": "No se pudo debitar la tarjeta",
			})
		}

		fecha := time.Now()

		// =========================
		// 5. Crear PAGO (PRIMERO)
		// =========================
		var idPago int
		err = tx.QueryRow(`
			INSERT INTO PAGOS (id_carrito, monto, fecha_pago, estado, id_metodo)
			OUTPUT INSERTED.id_pago
			VALUES (@id_carrito, @monto, @fecha, 'APROBADO', @id_metodo)
		`,
			sql.Named("id_carrito", idCarrito),
			sql.Named("monto", total),
			sql.Named("fecha", fecha),
			sql.Named("id_metodo", idMetodo),
		).Scan(&idPago)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		// 6. Crear COMPRA
		// =========================
		var idCompra int
		err = tx.QueryRow(`
			INSERT INTO COMPRA (
				id_cliente,
				id_carrito,
				id_pago,
				total
			)
			OUTPUT INSERTED.id_compra
			VALUES (
				@id_cliente,
				@id_carrito,
				@id_pago,
				@total
			)
		`,
			sql.Named("id_cliente", idCliente),
			sql.Named("id_carrito", idCarrito),
			sql.Named("id_pago", idPago),
			sql.Named("total", total),
		).Scan(&idCompra)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		// 7. Pasar detalles a compra
		// =========================
		_, err = tx.Exec(`
			INSERT INTO DETALLE_COMPRA (
				id_compra, tipo, id_alojamiento, id_vuelo,
				fecha_inicio, fecha_fin,
				cantidad, precio_unitario, subtotal
			)
			SELECT 
				@id_compra, tipo, id_alojamiento, id_vuelo,
				fecha_inicio, fecha_fin,
				cantidad, precio_unitario, subtotal
			FROM DETALLE_CARRITO
			WHERE id_carrito = @id_carrito
		`,
			sql.Named("id_compra", idCompra),
			sql.Named("id_carrito", idCarrito),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		// 8. Cerrar carrito
		// =========================
		_, err = tx.Exec(`
			UPDATE CARRITO_COMPRAS
			SET estado = 'CANCELADO'
			WHERE id_carrito = @id_carrito
		`, sql.Named("id_carrito", idCarrito))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		// 9. Crear nuevo carrito
		// =========================
		_, err = tx.Exec(`
			INSERT INTO CARRITO_COMPRAS (id_cliente, total, estado)
			VALUES (@id_cliente, 0, 'ACTIVO')
		`, sql.Named("id_cliente", idCliente))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		// REGUSTAR LA RESERVA
		// =========================
		rows, err := tx.Query(`
			SELECT tipo, id_alojamiento, id_vuelo, fecha_inicio, fecha_fin
			FROM DETALLE_CARRITO
			WHERE id_carrito = @id_carrito
		`, sql.Named("id_carrito", idCarrito))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al leer detalles del carrito: " + err.Error(),
			})
		}

		type DetalleCarrito struct {
			Tipo          string
			IdAlojamiento sql.NullInt64
			IdVuelo       sql.NullInt64
			FechaInicio   sql.NullString
			FechaFin      sql.NullString
		}

		var detalles []DetalleCarrito
		for rows.Next() {
			var d DetalleCarrito
			if err := rows.Scan(&d.Tipo, &d.IdAlojamiento, &d.IdVuelo, &d.FechaInicio, &d.FechaFin); err != nil {
				rows.Close()
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al procesar detalles: " + err.Error(),
				})
			}
			detalles = append(detalles, d)
		}
		rows.Close()

		if len(detalles) > 0 {
			// Determinar tipo de reserva
			tieneAlojamiento := false
			tieneVuelo := false
			for _, d := range detalles {
				if d.Tipo == "ALOJAMIENTO" {
					tieneAlojamiento = true
				}
				if d.Tipo == "VUELO" {
					tieneVuelo = true
				}
			}

			tipoReserva := ""
			if tieneAlojamiento && tieneVuelo {
				tipoReserva = "AMBOS"
			} else if tieneAlojamiento {
				tipoReserva = "ALOJAMIENTO"
			} else if tieneVuelo {
				tipoReserva = "VUELO"
			}

			if tipoReserva != "" {
				var idReserva int
				err = tx.QueryRow(`
					INSERT INTO reservas (id_cliente, tipo, total, estado, fecha_reserva)
					OUTPUT INSERTED.id_reserva
					VALUES (@id_cliente, @tipo, @total, 'CONFIRMADA', @fecha)
				`,
					sql.Named("id_cliente", idCliente),
					sql.Named("tipo", tipoReserva),
					sql.Named("total", total),
					sql.Named("fecha", fecha),
				).Scan(&idReserva)

				if err != nil {
					return c.Status(500).JSON(fiber.Map{
						"success": false,
						"message": "Error al crear reserva: " + err.Error(),
					})
				}

				_, err = tx.Exec(`
					INSERT INTO LOG (id_usuario, accion, detalle, fecha_hora)
					VALUES (@id_usuario, @accion, @detalle, GETDATE())
				`,
					sql.Named("id_usuario", idCliente),
					sql.Named("accion", "Se creó reserva"),
					sql.Named("detalle", fmt.Sprintf("Cliente creó reserva #%d - Tipo: %s, Total: $%.2f", idReserva, tipoReserva, total)),
				)
				if err != nil {
			
					fmt.Printf("Error al crear log de reserva: %v\n", err)
				}

				for _, d := range detalles {
					if d.Tipo == "ALOJAMIENTO" && d.IdAlojamiento.Valid {
						_, err = tx.Exec(`
							INSERT INTO detalle_reserva_alojamiento (id_reserva, id_alojamiento, fecha_inicio, fecha_fin)
							VALUES (@id_reserva, @id_alojamiento, @fecha_inicio, @fecha_fin)
						`,
							sql.Named("id_reserva", idReserva),
							sql.Named("id_alojamiento", d.IdAlojamiento.Int64),
							sql.Named("fecha_inicio", d.FechaInicio.String),
							sql.Named("fecha_fin", d.FechaFin.String),
						)
						if err != nil {
							return c.Status(500).JSON(fiber.Map{
								"success": false,
								"message": "Error al guardar detalle alojamiento: " + err.Error(),
							})
						}
					} else if d.Tipo == "VUELO" && d.IdVuelo.Valid {
						_, err = tx.Exec(`
							INSERT INTO detalle_reserva_vuelo (id_reserva, id_vuelo)
							VALUES (@id_reserva, @id_vuelo)
						`,
							sql.Named("id_reserva", idReserva),
							sql.Named("id_vuelo", d.IdVuelo.Int64),
						)
						if err != nil {
							return c.Status(500).JSON(fiber.Map{
								"success": false,
								"message": "Error al guardar detalle vuelo: " + err.Error(),
							})
						}
					}
				}
				/*_, err = tx.Exec(`
					INSERT INTO pagos (id_reserva, monto, fecha_pago, estado)
					VALUES (@id_reserva, @monto, @fecha, 'APROBADO')
				`,
					sql.Named("id_reserva", idReserva),
					sql.Named("monto", total),
					sql.Named("fecha", fecha),
				)*/

				if err != nil {
					return c.Status(500).JSON(fiber.Map{
						"success": false,
						"message": "Error al registrar pago: " + err.Error(),
					})
				}
			}
		}

		if cuponAplicado != "" {
			_, err = tx.Exec(`
				UPDATE cupones_usados
				SET fecha_uso = SYSDATETIME()
				WHERE id_cliente = @id_cliente
				  AND id_cupon = (SELECT id_cupon FROM cupones WHERE codigo = @codigo)
				  AND fecha_uso IS NULL
			`,
				sql.Named("id_cliente", idCliente),
				sql.Named("codigo", cuponAplicado),
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al marcar cupón como usado: " + err.Error(),
				})
			}
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al confirmar transacción",
			})
		}

		//log

		utils.RegistrarLog(db, idCarrito, "Pago Carrito", fmt.Sprintf("Carrito con id %d pagado y convertido en compra con id %d", idCarrito, idCompra))

		respuesta := fiber.Map{
			"success":   true,
			"message":   "Pago realizado con éxito. Reserva confirmada.",
			"id_compra": idCompra,
			"id_pago":   idPago,
			"monto":     total,
		}

		if cuponAplicado != "" {
			respuesta["cupon"] = fiber.Map{
				"codigo":             cuponAplicado,
				"descuento_aplicado": descuentoAplicado,
				"total_original":     totalOriginal,
				"item_con_descuento": itemConDescuento,
			}
		}

		return c.JSON(respuesta)
	}
}
func SolicitarReembolso(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		type Request struct {
			IdPago    int    `json:"id_pago"`
			Excusa    string `json:"excusa"`
			IdUsuario int    `json:"id_usuario"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil ||
			req.IdPago <= 0 ||
			req.IdUsuario <= 0 ||
			req.Excusa == "" {

			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		var existe int
		err := (*db).QueryRow(`
			SELECT COUNT(1)
			FROM reembolsos
			WHERE id_pago = @id_pago
		`, sql.Named("id_pago", req.IdPago)).Scan(&existe)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al verificar reembolso existente",
			})
		}

		if existe > 0 {
			return c.Status(409).JSON(fiber.Map{
				"success": false,
				"message": "Reembolso ya realizado para este pago",
			})
		}

		var (
			monto     float64
			fechaPago time.Time
			idMetodo  int
		)

		err = (*db).QueryRow(`
			SELECT monto, fecha_pago, id_metodo
			FROM pagos
			WHERE id_pago = @id_pago
			  AND estado = 'APROBADO'
		`, sql.Named("id_pago", req.IdPago)).
			Scan(&monto, &fechaPago, &idMetodo)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Pago no encontrado o no aprobado",
			})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al consultar pago",
			})
		}

		if time.Since(fechaPago) > 24*time.Hour {
			return c.Status(409).JSON(fiber.Map{
				"success": false,
				"message": "El reembolso solo puede solicitarse dentro de las primeras 24 horas",
			})
		}

		_, err = (*db).Exec(`
			INSERT INTO reembolsos (
				id_usuario,
				id_pago,
				monto,
				id_metodo_pago,
				excusa,
				estado,
				fecha_solicitud
			)
			VALUES (
				@id_usuario,
				@id_pago,
				@monto,
				@id_metodo,
				@excusa,
				'PENDIENTE',
				SYSDATETIME()
			)
		`,
			sql.Named("id_usuario", req.IdUsuario),
			sql.Named("id_pago", req.IdPago),
			sql.Named("monto", monto),
			sql.Named("id_metodo", idMetodo),
			sql.Named("excusa", req.Excusa),
		)

		if err != nil {
			if strings.Contains(err.Error(), "uq_reembolso_pago") {
				return c.Status(409).JSON(fiber.Map{
					"success": false,
					"message": "Reembolso ya realizado para este pago",
				})
			}

			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al solicitar reembolso",
			})
		}

		//log
		utils.RegistrarLog(db, req.IdUsuario, "Solicitud de Reembolso", fmt.Sprintf("Usuario con id %d solicitó reembolso para el pago con id %d", req.IdUsuario, req.IdPago))
		return c.Status(201).JSON(fiber.Map{
			"success": true,
			"message": "Reembolso solicitado correctamente",
			"estado":  "PENDIENTE",
		})
	}
}

func ListarReembolsosSolicitados(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idUsuario, err := c.ParamsInt("id_usuario")
		if err != nil || idUsuario <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_usuario inválido",
			})
		}

		rows, err := (*db).Query(`
			SELECT
				id_reembolso,
				monto,
				fecha_solicitud,
				estado,
				excusa
			FROM REEMBOLSOS
			WHERE id_usuario = @id_usuario
			ORDER BY fecha_solicitud DESC
		`, sql.Named("id_usuario", idUsuario))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al consultar reembolsos",
			})
		}
		defer rows.Close()

		var reembolsos []fiber.Map

		for rows.Next() {
			var (
				idReembolso    int
				monto          float64
				fechaSolicitud time.Time
				estado         string
				excusa         string
			)

			if err := rows.Scan(&idReembolso, &monto, &fechaSolicitud, &estado, &excusa); err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al leer datos",
				})
			}

			reembolsos = append(reembolsos, fiber.Map{
				"id_reembolso":    idReembolso,
				"monto":           monto,
				"fecha_solicitud": fechaSolicitud,
				"estado":          estado,
				"excusa":          excusa,
			})
		}

		if err := rows.Err(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error en iteración de resultados",
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    reembolsos,
		})
	}
}
func AceptarReembolso(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idReembolso, err := c.ParamsInt("id_reembolso")
		if err != nil || idReembolso <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID de reembolso inválido",
			})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false})
		}
		defer tx.Rollback()

		var (
			monto      float64
			idMetodo   int
			tipoMetodo string
		)

		// 🔹 Obtener datos del reembolso + tipo de método
		err = tx.QueryRow(`
			SELECT r.monto, r.id_metodo_pago, m.tipo
			FROM REEMBOLSOS r
			INNER JOIN metodos_pago m ON m.id_metodo = r.id_metodo_pago
			WHERE r.id_reembolso = @id
			  AND r.estado = 'PENDIENTE'
		`, sql.Named("id", idReembolso)).
			Scan(&monto, &idMetodo, &tipoMetodo)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Reembolso no encontrado o ya procesado",
			})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false})
		}

		// 🔹 SI ES TARJETA → devolver saldo
		if tipoMetodo == "TARJETA" {
			_, err = tx.Exec(`
				UPDATE tarjetas
				SET saldo = saldo + @monto
				WHERE id_metodo = @id_metodo
				  AND estado = 'ACTIVA'
			`,
				sql.Named("monto", monto),
				sql.Named("id_metodo", idMetodo),
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al devolver saldo a la tarjeta",
				})
			}
		}

		// 🔹 Marcar reembolso como ACEPTADO
		_, err = tx.Exec(`
			UPDATE REEMBOLSOS
			SET estado = 'ACEPTADO',
			    fecha_respuesta = SYSDATETIME()
			WHERE id_reembolso = @id
		`, sql.Named("id", idReembolso))
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false})
		}

		// 🔹 Registrar contabilidad
		_, err = tx.Exec(`
			INSERT INTO GANANCIA_PERDIDA (tipo, monto, descripcion)
			VALUES ('PERDIDA', @monto, 'Reembolso aceptado')
		`, sql.Named("monto", monto))
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false})
		}

		//log
		utils.RegistrarLog(db, idReembolso, "Aceptar Reembolso", fmt.Sprintf("Reembolso con id %d aceptado", idReembolso))

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Reembolso aceptado correctamente",
		})
	}
}

func RechazarReembolso(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idReembolso, err := c.ParamsInt("id_reembolso")
		if err != nil || idReembolso <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID de reembolso inválido",
			})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer tx.Rollback()

		var monto float64

		err = tx.QueryRow(`
			SELECT monto
			FROM REEMBOLSOS
			WHERE id_reembolso = @id
			  AND estado = 'PENDIENTE'
		`, sql.Named("id", idReembolso)).Scan(&monto)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Reembolso no encontrado o ya procesado",
			})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false})
		}

		// 1️⃣ Rechazar reembolso
		_, err = tx.Exec(`
			UPDATE REEMBOLSOS
			SET estado = 'RECHAZADO',
			    fecha_respuesta = SYSDATETIME()
			WHERE id_reembolso = @id
		`, sql.Named("id", idReembolso))
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false})
		}

		// 2️⃣ Registrar GANANCIA
		_, err = tx.Exec(`
			INSERT INTO GANANCIA_PERDIDA (tipo, monto, descripcion)
			VALUES ('GANANCIA', @monto, 'Reembolso rechazado')
		`, sql.Named("monto", monto))
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false})
		}

		//log
		utils.RegistrarLog(db, idReembolso, "Rechazar Reembolso", fmt.Sprintf("Reembolso con id %d rechazado", idReembolso))
		return c.JSON(fiber.Map{
			"success": true,
			"message": "Reembolso rechazado correctamente",
		})
	}
}
func ObtenerTodosReembolsos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		// 🔹 Validar DB
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		// 🔹 Consulta todos los reembolsos
		rows, err := (*db).Query(`
            SELECT 
                r.id_reembolso,
                r.id_usuario,
                r.id_pago,
                r.monto,
                r.estado,
                r.excusa,
                r.fecha_solicitud,
                r.fecha_respuesta,
                c.nombre AS nombre_usuario
            FROM REEMBOLSOS r
            JOIN CLIENTES c ON r.id_usuario = c.id_cliente
            ORDER BY r.fecha_solicitud DESC
        `)
		if err != nil {
			fmt.Println("Error al obtener reembolsos:", err)
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener reembolsos",
			})
		}
		defer rows.Close()

		type Reembolso struct {
			IdReembolso    int     `json:"id_reembolso"`
			IdUsuario      int     `json:"id_usuario"`
			NombreUsuario  string  `json:"nombre_usuario"`
			IdPago         int     `json:"id_pago"`
			Monto          float64 `json:"monto"`
			Estado         string  `json:"estado"`
			Excusa         string  `json:"excusa"`
			FechaSolicitud string  `json:"fecha_solicitud"`
			FechaRespuesta *string `json:"fecha_respuesta,omitempty"`
		}

		var reembolsos []Reembolso

		for rows.Next() {
			var r Reembolso
			var fechaRespuesta *time.Time

			if err := rows.Scan(
				&r.IdReembolso,
				&r.IdUsuario,
				&r.IdPago,
				&r.Monto,
				&r.Estado,
				&r.Excusa,
				&r.FechaSolicitud,
				&fechaRespuesta,
				&r.NombreUsuario,
			); err != nil {
				fmt.Println("Error scan reembolso:", err)
				continue
			}

			// Convertir fecha_respuesta a string si existe
			if fechaRespuesta != nil {
				s := fechaRespuesta.Format("2006-01-02 15:04:05")
				r.FechaRespuesta = &s
			}

			reembolsos = append(reembolsos, r)
		}
		//log
		utils.RegistrarLog(db, 0, "Obtener Todos Reembolsos", "Se obtuvieron todos los reembolsos solicitados")

		return c.Status(200).JSON(fiber.Map{
			"success": true,
			"data":    reembolsos,
		})
	}
}

func ListarPagosCliente(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		idUsuario := c.Params("id_usuario")

		// Validar que sea un número
		idCliente, err := strconv.Atoi(idUsuario)
		if err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID de usuario inválido",
			})
		}

		// Consulta uniendo PAGOS con CARRITO_COMPRAS y CLIENTES
		rows, err := (*db).Query(`
			SELECT p.id_pago, p.monto, p.fecha_pago
			FROM PAGOS p
			INNER JOIN CARRITO_COMPRAS c ON p.id_carrito = c.id_carrito
			WHERE c.id_cliente = @id_cliente
			  AND p.estado = 'APROBADO'
		`, sql.Named("id_cliente", idCliente))
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener pagos",
			})
		}
		defer rows.Close()

		var pagos []fiber.Map
		for rows.Next() {
			var id int
			var monto float64
			var fecha time.Time

			if err := rows.Scan(&id, &monto, &fecha); err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al leer pagos",
				})
			}

			pagos = append(pagos, fiber.Map{
				"id_pago": id,
				"monto":   monto,
				"fecha":   fecha,
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"pagos":   pagos,
		})
	}
}

func GetPagosActivosSinReembolso(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idUsuario, err := c.ParamsInt("id_usuario")
		if err != nil || idUsuario <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_usuario inválido",
			})
		}

		rows, err := (*db).Query(`
			SELECT
				p.id_pago,
				p.id_carrito,
				p.monto,
				p.fecha_pago,
				p.estado,
				p.id_metodo
			FROM PAGOS p
			WHERE p.estado = 'APROBADO'
			  AND EXISTS (
				  SELECT 1
				  FROM METODOS_PAGO mp
				  WHERE mp.id_metodo = p.id_metodo
				    AND mp.id_cliente = @id_usuario
			  )
			  AND NOT EXISTS (
				  SELECT 1
				  FROM REEMBOLSOS r
				  WHERE r.id_usuario = @id_usuario
				    AND r.id_metodo_pago = p.id_metodo
				    AND r.monto = p.monto
			  )
			ORDER BY p.fecha_pago DESC
		`, sql.Named("id_usuario", idUsuario))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer rows.Close()

		var pagos []fiber.Map

		for rows.Next() {
			var (
				idPago    int
				idCarrito int
				monto     float64
				fechaPago string
				estado    string
				idMetodo  int
			)

			if err := rows.Scan(&idPago, &idCarrito, &monto, &fechaPago, &estado, &idMetodo); err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": err.Error(),
				})
			}

			pagos = append(pagos, fiber.Map{
				"id_pago":    idPago,
				"id_carrito": idCarrito,
				"monto":      monto,
				"fecha_pago": fechaPago,
				"estado":     estado,
				"id_metodo":  idMetodo,
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    pagos,
		})
	}
}

func PagarCarritoPaypal(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idCliente := c.Params("id_cliente")
		if idCliente == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_cliente requerido",
			})
		}

		type Request struct {
			IdPaypal int    `json:"id_paypal"`
			Cupon    string `json:"cupon"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil || req.IdPaypal <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_paypal requerido",
			})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer tx.Rollback()

		// =========================
		// 1. Obtener carrito activo
		// =========================
		var idCarrito int
		var total float64
		var itemConDescuento fiber.Map

		err = tx.QueryRow(`
			SELECT id_carrito, total
			FROM CARRITO_COMPRAS
			WHERE id_cliente = @id_cliente
			  AND estado = 'ACTIVO'
		`, sql.Named("id_cliente", idCliente)).Scan(&idCarrito, &total)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "No hay carrito activo",
			})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		// 2. Recalcular total real
		// =========================
		_ = tx.QueryRow(`
			SELECT ISNULL(SUM(subtotal), 0)
			FROM DETALLE_CARRITO
			WHERE id_carrito = @id_carrito
		`, sql.Named("id_carrito", idCarrito)).Scan(&total)

		if total <= 0 {
			return c.Status(409).JSON(fiber.Map{
				"success": false,
				"message": "El carrito está vacío",
			})
		}

		var cuponAplicado string
		var descuentoAplicado float64
		totalOriginal := total

		if req.Cupon != "" {
			req.Cupon = strings.TrimSpace(req.Cupon)
			idClienteInt, errConv := strconv.Atoi(idCliente)
			if errConv != nil {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": "ID de cliente inválido",
				})
			}

			var idCupon int
			var descuento float64
			var fechaExp time.Time
			var tipoCupon string

			err = tx.QueryRow(`
				SELECT id_cupon, descuento, fecha_expiracion, tipo
				FROM cupones
				WHERE codigo = @codigo
			`, sql.Named("codigo", req.Cupon)).Scan(&idCupon, &descuento, &fechaExp, &tipoCupon)

			if err == sql.ErrNoRows {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": "Error con el cupón: cupón no existe",
				})
			}
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al verificar cupón: " + err.Error(),
				})
			}

			// Validar expiración
			now := time.Now()
			if now.After(fechaExp.Add(24 * time.Hour)) {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": "Error con el cupón: cupón expirado",
				})
			}

			var fechaUso sql.NullTime
			err = tx.QueryRow(`
				SELECT fecha_uso
				FROM cupones_usados
				WHERE id_cupon = @id_cupon
				  AND id_cliente = @id_cliente
			`,
				sql.Named("id_cupon", idCupon),
				sql.Named("id_cliente", idClienteInt),
			).Scan(&fechaUso)

			if err == sql.ErrNoRows {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": "Error con el cupón: cupón no asignado a este usuario",
				})
			}
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al verificar cupón: " + err.Error(),
				})
			}

			if fechaUso.Valid {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": "Error con el cupón: cupón ya fue usado",
				})
			}

			// Obtener detalles del item más caro del tipo del cupón
			var idDetalle int
			var precioItem float64
			var idAloj sql.NullInt64
			var idVuel sql.NullInt64

			err = tx.QueryRow(`
				SELECT TOP 1 id_detalle, subtotal, id_alojamiento, id_vuelo
				FROM DETALLE_CARRITO
				WHERE id_carrito = @id_carrito
				  AND tipo = @tipo
				ORDER BY subtotal DESC
			`,
				sql.Named("id_carrito", idCarrito),
				sql.Named("tipo", tipoCupon),
			).Scan(&idDetalle, &precioItem, &idAloj, &idVuel)

			if err == sql.ErrNoRows {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": fmt.Sprintf("Error con el cupón: el carrito no contiene items de tipo %s", tipoCupon),
				})
			}
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al verificar items del carrito: " + err.Error(),
				})
			}

			if descuento > 100 {
				descuento = 100
			}
			descuentoAplicado = precioItem * (descuento / 100.0)
			total = total - descuentoAplicado
			if total < 0 {
				total = 0
			}
			cuponAplicado = req.Cupon

			itemConDescuento = fiber.Map{
				"tipo":                 tipoCupon,
				"precio_original":      precioItem,
				"precio_con_descuento": precioItem - descuentoAplicado,
				"porcentaje_descuento": descuento,
			}
			if idAloj.Valid {
				itemConDescuento["id_alojamiento"] = idAloj.Int64
			}
			if idVuel.Valid {
				itemConDescuento["id_vuelo"] = idVuel.Int64
			}
		}

		// =========================
		// 3. Validar PayPal (pertenezca al cliente) y obtener id_metodo
		// =========================
		var idMetodo int
		err = tx.QueryRow(`
			SELECT p.id_metodo
			FROM paypal p
			INNER JOIN metodos_pago mp ON mp.id_metodo = p.id_metodo
			WHERE p.id_paypal = @id_paypal
			  AND mp.id_cliente = @id_cliente
			  AND mp.tipo = 'PAYPAL'
		`,
			sql.Named("id_paypal", req.IdPaypal),
			sql.Named("id_cliente", idCliente),
		).Scan(&idMetodo)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "PayPal no válido para este cliente",
			})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		fecha := time.Now()

		// =========================
		// 4. Insert en GANANCIA_PERDIDA (GANANCIA)
		// =========================
		_, err = tx.Exec(`
			INSERT INTO GANANCIA_PERDIDA (fecha_registro, tipo, monto, descripcion)
			VALUES (@fecha, 'GANANCIA', @monto, @descripcion)
		`,
			sql.Named("fecha", fecha),
			sql.Named("monto", total),
			sql.Named("descripcion", "Pago con PayPal del carrito ID: "+fmt.Sprint(idCarrito)),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		// 5. Crear PAGO
		// =========================
		var idPago int
		err = tx.QueryRow(`
			INSERT INTO PAGOS (id_carrito, monto, fecha_pago, estado, id_metodo)
			OUTPUT INSERTED.id_pago
			VALUES (@id_carrito, @monto, @fecha, 'APROBADO', @id_metodo)
		`,
			sql.Named("id_carrito", idCarrito),
			sql.Named("monto", total),
			sql.Named("fecha", fecha),
			sql.Named("id_metodo", idMetodo),
		).Scan(&idPago)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		// 6. Crear COMPRA
		// =========================
		var idCompra int
		err = tx.QueryRow(`
			INSERT INTO COMPRA (
				id_cliente,
				id_carrito,
				id_pago,
				total
			)
			OUTPUT INSERTED.id_compra
			VALUES (
				@id_cliente,
				@id_carrito,
				@id_pago,
				@total
			)
		`,
			sql.Named("id_cliente", idCliente),
			sql.Named("id_carrito", idCarrito),
			sql.Named("id_pago", idPago),
			sql.Named("total", total),
		).Scan(&idCompra)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		// 7. Pasar detalles a compra
		// =========================
		_, err = tx.Exec(`
			INSERT INTO DETALLE_COMPRA (
				id_compra, tipo, id_alojamiento, id_vuelo,
				fecha_inicio, fecha_fin,
				cantidad, precio_unitario, subtotal
			)
			SELECT 
				@id_compra, tipo, id_alojamiento, id_vuelo,
				fecha_inicio, fecha_fin,
				cantidad, precio_unitario, subtotal
			FROM DETALLE_CARRITO
			WHERE id_carrito = @id_carrito
		`,
			sql.Named("id_compra", idCompra),
			sql.Named("id_carrito", idCarrito),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		// 8. Cerrar carrito
		// =========================
		_, err = tx.Exec(`
			UPDATE CARRITO_COMPRAS
			SET estado = 'CANCELADO'
			WHERE id_carrito = @id_carrito
		`, sql.Named("id_carrito", idCarrito))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		// 9. Crear nuevo carrito
		// =========================
		_, err = tx.Exec(`
			INSERT INTO CARRITO_COMPRAS (id_cliente, total, estado)
			VALUES (@id_cliente, 0, 'ACTIVO')
		`, sql.Named("id_cliente", idCliente))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		// =========================
		//REGISTRAR LA RESERVA
		// =========================
		rows, err := tx.Query(`
			SELECT tipo, id_alojamiento, id_vuelo, fecha_inicio, fecha_fin
			FROM DETALLE_CARRITO
			WHERE id_carrito = @id_carrito
		`, sql.Named("id_carrito", idCarrito))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al leer detalles del carrito: " + err.Error(),
			})
		}

		type DetalleCarrito struct {
			Tipo          string
			IdAlojamiento sql.NullInt64
			IdVuelo       sql.NullInt64
			FechaInicio   sql.NullString
			FechaFin      sql.NullString
		}

		var detalles []DetalleCarrito
		for rows.Next() {
			var d DetalleCarrito
			if err := rows.Scan(&d.Tipo, &d.IdAlojamiento, &d.IdVuelo, &d.FechaInicio, &d.FechaFin); err != nil {
				rows.Close()
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al procesar detalles: " + err.Error(),
				})
			}
			detalles = append(detalles, d)
		}
		rows.Close()

		if len(detalles) > 0 {
			// Determinar tipo de reserva
			tieneAlojamiento := false
			tieneVuelo := false
			for _, d := range detalles {
				if d.Tipo == "ALOJAMIENTO" {
					tieneAlojamiento = true
				}
				if d.Tipo == "VUELO" {
					tieneVuelo = true
				}
			}

			tipoReserva := ""
			if tieneAlojamiento && tieneVuelo {
				tipoReserva = "AMBOS"
			} else if tieneAlojamiento {
				tipoReserva = "ALOJAMIENTO"
			} else if tieneVuelo {
				tipoReserva = "VUELO"
			}

			if tipoReserva != "" {
				// Crear la reserva
				var idReserva int
				err = tx.QueryRow(`
					INSERT INTO reservas (id_cliente, tipo, total, estado, fecha_reserva)
					OUTPUT INSERTED.id_reserva
					VALUES (@id_cliente, @tipo, @total, 'CONFIRMADA', @fecha)
				`,
					sql.Named("id_cliente", idCliente),
					sql.Named("tipo", tipoReserva),
					sql.Named("total", total),
					sql.Named("fecha", fecha),
				).Scan(&idReserva)

				if err != nil {
					return c.Status(500).JSON(fiber.Map{
						"success": false,
						"message": "Error al crear reserva: " + err.Error(),
					})
				}

				// Registrar log de creación de reserva con PayPal
				_, err = tx.Exec(`
					INSERT INTO LOG (id_usuario, accion, detalle, fecha_hora)
					VALUES (@id_usuario, @accion, @detalle, GETDATE())
				`,
					sql.Named("id_usuario", idCliente),
					sql.Named("accion", "RESERVA_CREADA_PAYPAL"),
					sql.Named("detalle", fmt.Sprintf("Cliente creó reserva #%d - Tipo: %s, Total: $%.2f, Método: PayPal", idReserva, tipoReserva, total)),
				)
				if err != nil {
					// No fallar la transacción por el log, solo registrar el error
					fmt.Printf("Error al crear log de reserva: %v\n", err)
				}

				for _, d := range detalles {
					if d.Tipo == "ALOJAMIENTO" && d.IdAlojamiento.Valid {
						_, err = tx.Exec(`
							INSERT INTO detalle_reserva_alojamiento (id_reserva, id_alojamiento, fecha_inicio, fecha_fin)
							VALUES (@id_reserva, @id_alojamiento, @fecha_inicio, @fecha_fin)
						`,
							sql.Named("id_reserva", idReserva),
							sql.Named("id_alojamiento", d.IdAlojamiento.Int64),
							sql.Named("fecha_inicio", d.FechaInicio.String),
							sql.Named("fecha_fin", d.FechaFin.String),
						)
						if err != nil {
							return c.Status(500).JSON(fiber.Map{
								"success": false,
								"message": "Error al guardar detalle alojamiento: " + err.Error(),
							})
						}
					} else if d.Tipo == "VUELO" && d.IdVuelo.Valid {
						_, err = tx.Exec(`
							INSERT INTO detalle_reserva_vuelo (id_reserva, id_vuelo)
							VALUES (@id_reserva, @id_vuelo)
						`,
							sql.Named("id_reserva", idReserva),
							sql.Named("id_vuelo", d.IdVuelo.Int64),
						)
						if err != nil {
							return c.Status(500).JSON(fiber.Map{
								"success": false,
								"message": "Error al guardar detalle vuelo: " + err.Error(),
							})
						}
					}
				}

				/*_, err = tx.Exec(`
					INSERT INTO pagos (id_reserva, monto, fecha_pago, estado)
					VALUES (@id_reserva, @monto, @fecha, 'APROBADO')
				`,
					sql.Named("id_reserva", idReserva),
					sql.Named("monto", total),
					sql.Named("fecha", fecha),
				)*/

				if err != nil {
					return c.Status(500).JSON(fiber.Map{
						"success": false,
						"message": "Error al registrar pago: " + err.Error(),
					})
				}
			}
		}

		if cuponAplicado != "" {
			_, err = tx.Exec(`
				UPDATE cupones_usados
				SET fecha_uso = SYSDATETIME()
				WHERE id_cliente = @id_cliente
				  AND id_cupon = (SELECT id_cupon FROM cupones WHERE codigo = @codigo)
				  AND fecha_uso IS NULL
			`,
				sql.Named("id_cliente", idCliente),
				sql.Named("codigo", cuponAplicado),
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al marcar cupón como usado: " + err.Error(),
				})
			}
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al confirmar transacción",
			})
		}

		respuesta := fiber.Map{
			"success":   true,
			"message":   "Pago con PayPal realizado con éxito. Reserva confirmada.",
			"id_compra": idCompra,
			"id_pago":   idPago,
			"monto":     total,
		}

		//log

		utils.RegistrarLog(db, idCompra, "Pagar Carrito PayPal", fmt.Sprintf("Carrito ID %d pagado con PayPal. Monto: %.2f", idCarrito, total))
		if cuponAplicado != "" {
			respuesta["cupon"] = fiber.Map{
				"codigo":             cuponAplicado,
				"descuento_aplicado": descuentoAplicado,
				"total_original":     totalOriginal,
				"item_con_descuento": itemConDescuento,
			}
		}

		return c.JSON(respuesta)
	}
}
