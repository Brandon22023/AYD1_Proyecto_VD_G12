package cupones

import (
	"backend/internal/modules/utils"
	"database/sql"
	"fmt"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
)

func CrearCupon(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		type Request struct {
			Codigo          string  `json:"codigo"`
			Descuento       float64 `json:"descuento"`
			FechaExpiracion string  `json:"fecha_expiracion"` // YYYY-MM-DD
			Tipo            string  `json:"tipo"`
			IdCreador       int     `json:"id_creador"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "JSON inválido",
			})
		}

		if req.Codigo == "" || req.Descuento <= 0 || req.Tipo == "" || req.IdCreador <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Campos obligatorios faltantes o inválidos",
			})
		}

		fechaExp, err := time.Parse("2006-01-02", req.FechaExpiracion)
		if err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Formato de fecha inválido (YYYY-MM-DD)",
			})
		}

		var idCupon int
		err = (*db).QueryRow(`
			INSERT INTO cupones (
				codigo,
				descuento,
				fecha_expiracion,
				tipo,
				id_creador
			)
			OUTPUT INSERTED.id_cupon
			VALUES (
				@codigo,
				@descuento,
				@fecha_expiracion,
				@tipo,
				@id_creador
			)
		`,
			sql.Named("codigo", req.Codigo),
			sql.Named("descuento", req.Descuento),
			sql.Named("fecha_expiracion", fechaExp),
			sql.Named("tipo", req.Tipo),
			sql.Named("id_creador", req.IdCreador),
		).Scan(&idCupon)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		if req.Tipo == "ALOJAMIENTO" {
			ReparticionCuponAlojamiento(db, idCupon, req.Codigo, int(req.Descuento))
		} else if req.Tipo == "VUELO" {
			ReparticionCuponVuelo(db, idCupon, req.Codigo, int(req.Descuento))
		}
		utils.RegistrarLog(db, req.IdCreador, "Crear cupón", fmt.Sprintf("Cupón creado: %s (%s) con %v%% de descuento", req.Codigo, req.Tipo, req.Descuento))

		return c.Status(201).JSON(fiber.Map{
			"success":   true,
			"message":   "Cupón creado correctamente",
			"id_cupon":  idCupon,
			"codigo":    req.Codigo,
			"descuento": req.Descuento,
			"tipo":      req.Tipo,
		})
	}

	/*
		{
		  "codigo": "DESC10",
		  "descuento": 30,  <-- porcentaje
		  "fecha_expiracion": "2025-12-31",
		  "tipo": "ALOJAMIENTO",
		  "id_creador": 1
		}
	*/
}

func ReparticionCuponAlojamiento(db **sql.DB, idCupon int, cupon string, descuento int) error {
	if db == nil || *db == nil {
		return fmt.Errorf("db no disponible")
	}
	if idCupon <= 0 {
		return fmt.Errorf("idCupon inválido")
	}

	now := time.Now()
	startCur := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	startNext := startCur.AddDate(0, 1, 0)
	startPrev := startCur.AddDate(0, -1, 0)

	tx, err := (*db).Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	rows, err := tx.Query(`
		WITH PrevWinners AS (
			SELECT TOP 3
				r.id_cliente
			FROM reservas r
			WHERE r.estado = 'CONFIRMADA'
			  AND r.fecha_reserva >= @start_prev
			  AND r.fecha_reserva <  @start_cur
			GROUP BY r.id_cliente
			ORDER BY SUM(r.total) DESC
		),
		CurrentMonth AS (
			SELECT TOP 3
				r.id_cliente,
				SUM(r.total) AS total_gastado
			FROM reservas r
			WHERE r.estado = 'CONFIRMADA'
			  AND r.fecha_reserva >= @start_cur
			  AND r.fecha_reserva <  @start_next
			  AND NOT EXISTS (
					SELECT 1
					FROM PrevWinners pw
					WHERE pw.id_cliente = r.id_cliente
			  )
			GROUP BY r.id_cliente
			ORDER BY SUM(r.total) DESC
		)
		SELECT id_cliente
		FROM CurrentMonth
		ORDER BY total_gastado DESC
	`,
		sql.Named("start_prev", startPrev),
		sql.Named("start_cur", startCur),
		sql.Named("start_next", startNext),
	)
	if err != nil {
		return err
	}
	defer rows.Close()

	type winner struct{ idCliente int }
	winners := []winner{}

	for rows.Next() {
		var idCliente int
		if err := rows.Scan(&idCliente); err != nil {
			return err
		}
		winners = append(winners, winner{idCliente: idCliente})
	}
	if err := rows.Err(); err != nil {
		return err
	}

	if len(winners) == 0 {
		return nil
	}

	for _, w := range winners {
		_, err := tx.Exec(`
			IF NOT EXISTS (
				SELECT 1
				FROM cupones_usados
				WHERE id_cupon = @id_cupon
				  AND id_cliente = @id_cliente
			)
			BEGIN
				INSERT INTO cupones_usados (id_cupon, id_cliente, fecha_uso)
				VALUES (@id_cupon, @id_cliente, NULL)
			END
		`,
			sql.Named("id_cupon", idCupon),
			sql.Named("id_cliente", w.idCliente),
		)
		if err != nil {
			return err
		}
		asunto := "¡Felicidades! Has recibido un cupón de descuento"
		mensaje := fmt.Sprintf("Estimado cliente,\n\nNos complace informarte que has sido seleccionado como uno de los mejores clientes del mes y, como agradecimiento por tu preferencia, te hemos otorgado un cupón de descuento del %d%% en alojamientos.\n\nTu código de cupón es: %s\n\n¡Aprovecha esta oportunidad para disfrutar de tus próximas reservas con un descuento especial!\n\nGracias por ser parte de nuestra comunidad.\n\nSaludos cordiales,\nEl equipo de Ventas y Descuentos", descuento, cupon)

		utils.NotificarUsuarioPorID(db, w.idCliente, asunto, mensaje)
	}

	if err := tx.Commit(); err != nil {
		return err
	}

	return nil
}

func ReparticionCuponVuelo(db **sql.DB, idCupon int, cupon string, descuento int) error {
	if db == nil || *db == nil {
		return fmt.Errorf("db no disponible")
	}
	if idCupon <= 0 {
		return fmt.Errorf("idCupon inválido")
	}

	now := time.Now()
	startCur := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	startNext := startCur.AddDate(0, 1, 0)
	startPrev := startCur.AddDate(0, -1, 0)

	tx, err := (*db).Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	rows, err := tx.Query(`
		WITH PrevWinners AS (
			SELECT TOP 3
				r.id_cliente
			FROM reservas r
			INNER JOIN detalle_reserva_vuelo drv
				ON drv.id_reserva = r.id_reserva
			WHERE r.estado = 'CONFIRMADA'
			  AND r.fecha_reserva >= @start_prev
			  AND r.fecha_reserva <  @start_cur
			GROUP BY r.id_cliente
			ORDER BY SUM(r.total) DESC
		),
		CurrentMonth AS (
			SELECT TOP 3
				r.id_cliente,
				SUM(r.total) AS total_gastado
			FROM reservas r
			INNER JOIN detalle_reserva_vuelo drv
				ON drv.id_reserva = r.id_reserva
			WHERE r.estado = 'CONFIRMADA'
			  AND r.fecha_reserva >= @start_cur
			  AND r.fecha_reserva <  @start_next
			  AND NOT EXISTS (
					SELECT 1
					FROM PrevWinners pw
					WHERE pw.id_cliente = r.id_cliente
			  )
			GROUP BY r.id_cliente
			ORDER BY SUM(r.total) DESC
		)
		SELECT id_cliente
		FROM CurrentMonth
		ORDER BY total_gastado DESC
	`,
		sql.Named("start_prev", startPrev),
		sql.Named("start_cur", startCur),
		sql.Named("start_next", startNext),
	)
	if err != nil {
		return err
	}
	defer rows.Close()

	type winner struct{ idCliente int }
	winners := []winner{}

	for rows.Next() {
		var idCliente int
		if err := rows.Scan(&idCliente); err != nil {
			return err
		}
		winners = append(winners, winner{idCliente: idCliente})
	}
	if err := rows.Err(); err != nil {
		return err
	}

	if len(winners) == 0 {
		return nil
	}

	for _, w := range winners {
		_, err := tx.Exec(`
			IF NOT EXISTS (
				SELECT 1
				FROM cupones_usados
				WHERE id_cupon = @id_cupon
				  AND id_cliente = @id_cliente
			)
			BEGIN
				INSERT INTO cupones_usados (id_cupon, id_cliente, fecha_uso)
				VALUES (@id_cupon, @id_cliente, NULL)
			END
		`,
			sql.Named("id_cupon", idCupon),
			sql.Named("id_cliente", w.idCliente),
		)
		if err != nil {
			return err
		}

		asunto := "¡Felicidades! Has recibido un cupón de descuento"
		mensaje := fmt.Sprintf(
			"Estimado cliente,\n\nNos complace informarte que has sido seleccionado como uno de los mejores clientes del mes y, como agradecimiento por tu preferencia, te hemos otorgado un cupón de descuento del %d%% en vuelos.\n\nTu código de cupón es: %s\n\n¡Aprovecha esta oportunidad para disfrutar de tus próximos vuelos con un descuento especial!\n\nGracias por ser parte de nuestra comunidad.\n\nSaludos cordiales,\nEl equipo de Ventas y Descuentos",
			descuento,
			cupon,
		)

		utils.NotificarUsuarioPorID(db, w.idCliente, asunto, mensaje)
	}

	if err := tx.Commit(); err != nil {
		return err
	}

	return nil
}

func AplicarCuponSiValido(db **sql.DB, idUsuario int, codigoCupon string, precio float64) (float64, error) {
	if db == nil || *db == nil {
		return 0, fmt.Errorf("db no disponible")
	}
	if idUsuario <= 0 {
		return 0, fmt.Errorf("idUsuario inválido")
	}
	codigoCupon = strings.TrimSpace(codigoCupon)
	if codigoCupon == "" {
		return 0, fmt.Errorf("codigoCupon vacío")
	}
	if precio < 0 {
		return 0, fmt.Errorf("precio inválido")
	}

	// 1) Buscar cupón y descuento
	var (
		idCupon   int
		descuento float64
		fechaExp  time.Time
	)
	err := (*db).QueryRow(`
		SELECT id_cupon, descuento, fecha_expiracion
		FROM cupones
		WHERE codigo = @codigo
	`,
		sql.Named("codigo", codigoCupon),
	).Scan(&idCupon, &descuento, &fechaExp)

	if err == sql.ErrNoRows {
		return precio, fmt.Errorf("cupón no existe")
	}
	if err != nil {
		return 0, err
	}

	// 2) Validar expiración (DATE -> lo tomamos como fin del día)
	now := time.Now()

	if now.After(fechaExp.Add(24 * time.Hour)) {
		return precio, fmt.Errorf("cupón expirado")
	}

	// 3) Verificar que el cupón esté asignado al usuario y NO usado (fecha_uso IS NULL)
	var fechaUso sql.NullTime
	err = (*db).QueryRow(`
		SELECT cu.fecha_uso
		FROM cupones_usados cu
		WHERE cu.id_cupon = @id_cupon
		  AND cu.id_cliente = @id_usuario
	`,
		sql.Named("id_cupon", idCupon),
		sql.Named("id_usuario", idUsuario),
	).Scan(&fechaUso)

	if err == sql.ErrNoRows {
		return precio, fmt.Errorf("cupón no asignado a este usuario")
	}
	if err != nil {
		return 0, err
	}

	if fechaUso.Valid {
		return precio, fmt.Errorf("cupón ya fue usado")
	}

	// 4) Aplicar descuento (porcentaje)
	if descuento <= 0 {
		return precio, fmt.Errorf("descuento inválido")
	}
	if descuento > 100 {
		descuento = 100
	}

	nuevoPrecio := precio * (1.0 - (descuento / 100.0))
	if nuevoPrecio < 0 {
		nuevoPrecio = 0
	}

	return nuevoPrecio, nil
}

func GetCuponesUsadosCliente(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idCliente, err := c.ParamsInt("id_cliente")
		if err != nil || idCliente <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_cliente inválido",
			})
		}

		rows, err := (*db).Query(`
			SELECT
				cu.id_cupon,
				cu.codigo,
				cu.descuento,
				cu.tipo,
				cu.fecha_expiracion,
				cus.fecha_uso
			FROM cupones_usados cus
			INNER JOIN cupones cu ON cu.id_cupon = cus.id_cupon
			WHERE cus.id_cliente = @id_cliente
			  AND cus.fecha_uso IS NOT NULL
			ORDER BY cus.fecha_uso DESC
		`, sql.Named("id_cliente", idCliente))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer rows.Close()

		var data []fiber.Map

		for rows.Next() {
			var (
				idCupon   int
				codigo    string
				descuento float64
				tipo      string
				fechaExp  sql.NullTime
				fechaUso  sql.NullTime
			)

			if err := rows.Scan(&idCupon, &codigo, &descuento, &tipo, &fechaExp, &fechaUso); err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": err.Error(),
				})
			}

			item := fiber.Map{
				"id_cupon":  idCupon,
				"codigo":    codigo,
				"descuento": descuento,
				"tipo":      tipo,
				"fecha_uso": nil,
				"expira_en": nil,
			}

			if fechaUso.Valid {
				item["fecha_uso"] = fechaUso.Time
			}
			if fechaExp.Valid {
				item["expira_en"] = fechaExp.Time
			}

			data = append(data, item)
		}

		if err := rows.Err(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    data,
		})
	}
	/*
		Ejempĺo de respuesta:
			{
			  "success": true,
			  "data": [
			    {
			      "id_cupon": 10,
			      "codigo": "DESC30",
			      "descuento": 30,
			      "tipo": "ALOJAMIENTO",
			      "expira_en": "2025-12-31T00:00:00Z",
			      "fecha_uso": "2025-12-28T10:11:12Z"
			    }
			  ]
			}
	*/
}

func GetCuponesVuelo(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		rows, err := (*db).Query(`
			SELECT
				id_cupon,
				codigo,
				descuento,
				fecha_expiracion,
				tipo,
				id_creador
			FROM cupones
			WHERE tipo = 'VUELO'
			ORDER BY id_cupon DESC
		`)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}
		defer rows.Close()

		var data []fiber.Map
		for rows.Next() {
			var (
				idCupon   int
				codigo    string
				descuento float64
				fechaExp  sql.NullTime
				tipo      string
				idCreador int
			)

			if err := rows.Scan(&idCupon, &codigo, &descuento, &fechaExp, &tipo, &idCreador); err != nil {
				return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
			}

			item := fiber.Map{
				"id_cupon":         idCupon,
				"codigo":           codigo,
				"descuento":        descuento,
				"tipo":             tipo,
				"id_creador":       idCreador,
				"fecha_expiracion": nil,
			}
			if fechaExp.Valid {
				item["fecha_expiracion"] = fechaExp.Time
			}

			data = append(data, item)
		}

		if err := rows.Err(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    data,
		})
	}

	/* Ejemplo de respuesta:
		{
	    "data": [
	        {
	            "codigo": "ENERO",
	            "descuento": 57,
	            "fecha_expiracion": "2025-12-31T00:00:00Z",
	            "id_creador": 6,
	            "id_cupon": 6,
	            "tipo": "VUELO"
	        }
	    ],
	    "success": true
	}
	*/
}

func GetCuponesAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		rows, err := (*db).Query(`
			SELECT
				id_cupon,
				codigo,
				descuento,
				fecha_expiracion,
				tipo,
				id_creador
			FROM cupones
			WHERE tipo = 'ALOJAMIENTO'
			ORDER BY id_cupon DESC
		`)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}
		defer rows.Close()

		var data []fiber.Map
		for rows.Next() {
			var (
				idCupon   int
				codigo    string
				descuento float64
				fechaExp  sql.NullTime
				tipo      string
				idCreador int
			)

			if err := rows.Scan(&idCupon, &codigo, &descuento, &fechaExp, &tipo, &idCreador); err != nil {
				return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
			}

			item := fiber.Map{
				"id_cupon":         idCupon,
				"codigo":           codigo,
				"descuento":        descuento,
				"tipo":             tipo,
				"id_creador":       idCreador,
				"fecha_expiracion": nil,
			}
			if fechaExp.Valid {
				item["fecha_expiracion"] = fechaExp.Time
			}

			data = append(data, item)
		}

		if err := rows.Err(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    data,
		})
	}

	/* Ejemplo de respuesta:
	{
	    "data": [
	        {
	            "codigo": "PANCHO",
	            "descuento": 10,
	            "fecha_expiracion": "2025-12-31T00:00:00Z",
	            "id_creador": 6,
	            "id_cupon": 5,
	            "tipo": "ALOJAMIENTO"
	        },
	        {
	            "codigo": "DESC1000",
	            "descuento": 10,
	            "fecha_expiracion": "2025-12-31T00:00:00Z",
	            "id_creador": 1,
	            "id_cupon": 4,
	            "tipo": "ALOJAMIENTO"
	        },
	        {
	            "codigo": "DESC100",
	            "descuento": 10,
	            "fecha_expiracion": "2025-12-31T00:00:00Z",
	            "id_creador": 1,
	            "id_cupon": 3,
	            "tipo": "ALOJAMIENTO"
	        },
	        {
	            "codigo": "DESC10",
	            "descuento": 10,
	            "fecha_expiracion": "2025-12-31T00:00:00Z",
	            "id_creador": 1,
	            "id_cupon": 1,
	            "tipo": "ALOJAMIENTO"
	        }
	    ],
	    "success": true
	}
	*/
}
