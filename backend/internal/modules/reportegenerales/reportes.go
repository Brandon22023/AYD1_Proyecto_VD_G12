package reportegenerales

import (
	"database/sql"
	"strconv"
	"time"

	"github.com/gofiber/fiber/v2"
)

func LogsRegistroVetos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(fiber.StatusServiceUnavailable).JSON([]fiber.Map{})
		}

		query := `
			SELECT 
				l.id_log,
				l.id_usuario,
				u.email,
				u.rol,
				l.accion,
				l.detalle,
				l.fecha_hora
			FROM LOG l
			LEFT JOIN usuarios u ON u.id_usuario = l.id_usuario
			WHERE 
				UPPER(l.accion) LIKE '%REGISTRAR%'
				OR UPPER(l.accion) LIKE '%VETAR%'
			ORDER BY l.fecha_hora DESC
		`

		rows, err := (*db).Query(query)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON([]fiber.Map{})
		}
		defer rows.Close()

		type LogRegistroVeto struct {
			IDLog     int       `json:"id_log"`
			IDUsuario *int      `json:"id_usuario"`
			Email     *string   `json:"email"`
			Rol       *string   `json:"rol"`
			Accion    string    `json:"accion"`
			Detalle   *string   `json:"detalle"`
			FechaHora time.Time `json:"fecha_hora"`
		}

		logs := make([]LogRegistroVeto, 0)

		for rows.Next() {
			var log LogRegistroVeto
			if err := rows.Scan(
				&log.IDLog,
				&log.IDUsuario,
				&log.Email,
				&log.Rol,
				&log.Accion,
				&log.Detalle,
				&log.FechaHora,
			); err != nil {
				return c.Status(fiber.StatusInternalServerError).JSON([]fiber.Map{})
			}
			logs = append(logs, log)
		}

		return c.Status(fiber.StatusOK).JSON(logs)
	}
}

func UsuariosAceptadosRechazados(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		query := `
			SELECT
				rol,
				SUM(CASE WHEN estado = 'ACTIVO' THEN 1 ELSE 0 END) AS aceptados,
				SUM(CASE WHEN estado = 'RECHAZADO' THEN 1 ELSE 0 END) AS rechazados
			FROM usuarios
			WHERE estado IN ('ACTIVO', 'RECHAZADO')
			GROUP BY rol
			ORDER BY rol
		`

		rows, err := (*db).Query(query)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON([]fiber.Map{})
		}
		defer rows.Close()

		type GraficaUsuarios struct {
			Rol        string `json:"rol"`
			Aceptados  int    `json:"aceptados"`
			Rechazados int    `json:"rechazados"`
		}

		resultado := make([]GraficaUsuarios, 0)

		for rows.Next() {
			var r GraficaUsuarios
			if err := rows.Scan(
				&r.Rol,
				&r.Aceptados,
				&r.Rechazados,
			); err != nil {
				return c.Status(fiber.StatusInternalServerError).JSON([]fiber.Map{})
			}
			resultado = append(resultado, r)
		}

		return c.Status(fiber.StatusOK).JSON(resultado)
	}
}

func DestinosMasUtilizados(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		rows, err := (*db).Query(`
			SELECT destino, SUM(cantidad) as total_reservas
			FROM (
				-- Reservas de alojamiento
				SELECT a.destino, COUNT(dra.id_detalle) as cantidad
				FROM reservas r
				JOIN detalle_reserva_alojamiento dra ON r.id_reserva = dra.id_reserva
				JOIN alojamientos a ON dra.id_alojamiento = a.id_alojamiento
				WHERE r.estado = 'CONFIRMADA'
				GROUP BY a.destino

				UNION ALL

				-- Reservas de vuelos
				SELECT v.destino, COUNT(drv.id_detalle) as cantidad
				FROM reservas r
				JOIN detalle_reserva_vuelo drv ON r.id_reserva = drv.id_reserva
				JOIN vuelos v ON drv.id_vuelo = v.id_vuelo
				WHERE r.estado = 'CONFIRMADA'
				GROUP BY v.destino
			) as sub
			GROUP BY destino
			ORDER BY total_reservas DESC
		`)
		if err != nil {
			return fiber.NewError(fiber.StatusInternalServerError, "Error al obtener destinos")
		}
		defer rows.Close()

		result := make(map[string]int)

		for rows.Next() {
			var destino string
			var total int
			if err := rows.Scan(&destino, &total); err != nil {
				return fiber.NewError(fiber.StatusInternalServerError, "Error al leer datos de destinos")
			}
			result[destino] = total
		}

		return c.JSON(result)
	}
}

func IngresosAlojamientoVuelo(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idAlojStr := c.Query("id_alojamiento")
		idVueloStr := c.Query("id_vuelo")

		if (idAlojStr == "" && idVueloStr == "") || (idAlojStr != "" && idVueloStr != "") {
			return fiber.NewError(fiber.StatusBadRequest, "Debe enviar solo id_alojamiento o id_vuelo")
		}

		var (
			rows *sql.Rows
			err  error
		)

		if idAlojStr != "" {
			idAloj, convErr := strconv.Atoi(idAlojStr)
			if convErr != nil {
				return fiber.NewError(fiber.StatusBadRequest, "id_alojamiento inválido")
			}

			rows, err = (*db).Query(`
				SELECT COUNT(*) AS cantidad_reservas, ISNULL(SUM(subtotal), 0) AS total_ingresos
				FROM DETALLE_COMPRA
				WHERE tipo = 'ALOJAMIENTO' AND id_alojamiento = @id_alojamiento
			`, sql.Named("id_alojamiento", idAloj))

		} else {
			idVuelo, convErr := strconv.Atoi(idVueloStr)
			if convErr != nil {
				return fiber.NewError(fiber.StatusBadRequest, "id_vuelo inválido")
			}

			rows, err = (*db).Query(`
				SELECT COUNT(*) AS cantidad_reservas, ISNULL(SUM(subtotal), 0) AS total_ingresos
				FROM DETALLE_COMPRA
				WHERE tipo = 'VUELO' AND id_vuelo = @id_vuelo
			`, sql.Named("id_vuelo", idVuelo))
		}

		if err != nil {
			return fiber.NewError(fiber.StatusInternalServerError, "Error al obtener ingresos")
		}
		defer rows.Close()

		var cantidad int
		var total float64

		if rows.Next() {
			err := rows.Scan(&cantidad, &total)
			if err != nil {
				return fiber.NewError(fiber.StatusInternalServerError, "Error al leer datos de ingresos")
			}
		}

		return c.JSON(fiber.Map{
			"cantidad_reservas": cantidad,
			"total_ingresos":    total,
		})
	}
}

func ResumenReportes(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		rows, err := (*db).Query(`
			SELECT 
				estado,
				COUNT(*) AS cantidad
			FROM reportes
			GROUP BY estado
			ORDER BY estado
		`)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON([]fiber.Map{})
		}
		defer rows.Close()

		type ResumenReporte struct {
			Estado   string `json:"estado"`
			Cantidad int    `json:"cantidad"`
		}

		resultado := make([]ResumenReporte, 0)

		for rows.Next() {
			var r ResumenReporte
			if err := rows.Scan(&r.Estado, &r.Cantidad); err != nil {
				return c.Status(fiber.StatusInternalServerError).JSON([]fiber.Map{})
			}
			resultado = append(resultado, r)
		}

		return c.JSON(resultado)
	}
}
