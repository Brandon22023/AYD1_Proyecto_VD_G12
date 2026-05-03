package reportesaerolineas

import (
	"database/sql"
	"math"
	"strconv"
	"time"

	"github.com/gofiber/fiber/v2"
)

func ReportesGananciasAerolineas(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idVueloStr := c.Query("id_vuelo")

		idAerolinea := c.Query("id_aerolinea")

		if idVueloStr == "" {
			return fiber.NewError(
				fiber.StatusBadRequest,
				"Debe enviar id_vuelo",
			)
		}

		idVuelo, err := strconv.Atoi(idVueloStr)
		if err != nil {
			return fiber.NewError(
				fiber.StatusBadRequest,
				"id_vuelo inválido",
			)
		}

		type GananciaVuelo struct {
			IdVuelo        int     `json:"id_vuelo"`
			Origen         string  `json:"origen"`
			Destino        string  `json:"destino"`
			CantidadVentas int     `json:"cantidad_ventas"`
			GananciaTotal  float64 `json:"ganancia_total"`
		}

		var (
			g GananciaVuelo
		)

		err = (*db).QueryRow(`
			SELECT
				v.id_vuelo,
				v.origen,
				v.destino,
				COUNT(dc.id_detalle) AS cantidad_ventas,
				ISNULL(SUM(dc.subtotal), 0) AS ganancia_total
			FROM vuelos v
			LEFT JOIN DETALLE_COMPRA dc
				ON dc.id_vuelo = v.id_vuelo
				AND dc.tipo = 'VUELO'
			LEFT JOIN COMPRA co
				ON co.id_compra = dc.id_compra
				AND co.estado = 'CONFIRMADA'
			WHERE v.id_vuelo = @id_vuelo
			GROUP BY v.id_vuelo, v.origen, v.destino
		`, sql.Named("id_vuelo", idVuelo)).Scan(
			&g.IdVuelo,
			&g.Origen,
			&g.Destino,
			&g.CantidadVentas,
			&g.GananciaTotal,
		)

		if err == sql.ErrNoRows {
			return fiber.NewError(
				fiber.StatusNotFound,
				"No se encontraron ganancias para el vuelo",
			)
		}

		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"Error al obtener ganancias del vuelo",
			)
		}

		g.GananciaTotal = math.Round(g.GananciaTotal*100) / 100
		gananciaAerolinea := math.Round(g.GananciaTotal*0.90*100) / 100
		gananciaBKNGHUB := math.Round(g.GananciaTotal*0.10*100) / 100

		return c.JSON(fiber.Map{
			"id_vuelo":              g.IdVuelo,
			"origen":                g.Origen,
			"destino":               g.Destino,
			"cantidad_ventas":       g.CantidadVentas,
			"ganancia_total":        g.GananciaTotal,
			"ganancia_aerolinea_90": gananciaAerolinea,
			"ganancia_BKNGHUB_10":   gananciaBKNGHUB,
			"id_aerolinea":          idAerolinea,
		})
	}
}

func HistorialVuelosVendidos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		idAerolinea, err := c.ParamsInt("id_aerolinea")
		if err != nil || idAerolinea <= 0 {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "ID de aerolínea inválido",
			})
		}

		type VueloVendido struct {
			NombreVuelo      string    `json:"nombre_vuelo"`
			Origen           string    `json:"origen"`
			Destino          string    `json:"destino"`
			FechaCompra      time.Time `json:"fecha_compra"`
			CantidadVendidos int       `json:"cantidad_vendidos"`
			TotalGanado      float64   `json:"total_ganado"`
		}

		rows, err := (*db).Query(`
			SELECT
				CONCAT(v.origen, ' - ', v.destino, ' (ID: ', v.id_vuelo, ')') AS nombre_vuelo,
				v.origen,
				v.destino,
				co.fecha_compra,
				COUNT(dc.id_detalle) AS cantidad_vendidos,
				ISNULL(SUM(dc.subtotal), 0) AS total_ganado
			FROM vuelos v
			INNER JOIN DETALLE_COMPRA dc
				ON dc.id_vuelo = v.id_vuelo
				AND dc.tipo = 'VUELO'
			INNER JOIN COMPRA co
				ON co.id_compra = dc.id_compra
				AND co.estado = 'CONFIRMADA'
			WHERE v.id_aerolinea = @id_aerolinea
			GROUP BY v.id_vuelo, v.origen, v.destino, co.fecha_compra
			ORDER BY co.fecha_compra DESC
		`, sql.Named("id_aerolinea", idAerolinea))

		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener historial de vuelos: " + err.Error(),
			})
		}
		defer rows.Close()

		var vuelos []VueloVendido
		var totalVendidos int
		var totalGanado float64

		for rows.Next() {
			var v VueloVendido

			err := rows.Scan(
				&v.NombreVuelo,
				&v.Origen,
				&v.Destino,
				&v.FechaCompra,
				&v.CantidadVendidos,
				&v.TotalGanado,
			)
			if err != nil {
				return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
					"success": false,
					"message": "Error al leer datos: " + err.Error(),
				})
			}

			v.TotalGanado = math.Round(v.TotalGanado*100) / 100
			totalVendidos += v.CantidadVendidos
			totalGanado += v.TotalGanado

			vuelos = append(vuelos, v)
		}

		if vuelos == nil {
			vuelos = []VueloVendido{}
		}

		totalGanado = math.Round(totalGanado*100) / 100

		return c.JSON(fiber.Map{
			"success":         true,
			"id_aerolinea":    idAerolinea,
			"total_registros": len(vuelos),
			"total_vendidos":  totalVendidos,
			"total_ganado":    totalGanado,
			"vuelos":          vuelos,
		})
	}
}

func ReporteCalificacionesAerolinea(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		idAerolinea, err := c.ParamsInt("id_aerolinea")
		if err != nil || idAerolinea <= 0 {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "ID de aerolínea inválido",
			})
		}

		type Resena struct {
			IDResena      int       `json:"id_resena"`
			NombreCliente string    `json:"nombre_cliente"`
			Comentario    string    `json:"comentario"`
			Calificacion  int       `json:"calificacion"`
			Fecha         time.Time `json:"fecha"`
		}

		rows, err := (*db).Query(`
			SELECT
				r.id_resena,
				CONCAT(cl.nombre, ' ', cl.apellido) AS nombre_cliente,
				r.comentario,
				r.calificacion,
				r.fecha
			FROM resenas r
			INNER JOIN clientes cl ON cl.id_cliente = r.id_cliente
			WHERE r.tipo = 'AEROLINEA'
			  AND r.id_referenciado = @id_aerolinea
			ORDER BY r.fecha DESC
		`, sql.Named("id_aerolinea", idAerolinea))

		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener reseñas: " + err.Error(),
			})
		}
		defer rows.Close()

		var resenas []Resena
		var totalCalificacion int

		for rows.Next() {
			var r Resena

			err := rows.Scan(
				&r.IDResena,
				&r.NombreCliente,
				&r.Comentario,
				&r.Calificacion,
				&r.Fecha,
			)
			if err != nil {
				return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
					"success": false,
					"message": "Error al leer reseñas: " + err.Error(),
				})
			}

			totalCalificacion += r.Calificacion
			resenas = append(resenas, r)
		}

		if resenas == nil {
			resenas = []Resena{}
		}

		var promedioCalificacion float64
		if len(resenas) > 0 {
			promedioCalificacion = float64(totalCalificacion) / float64(len(resenas))
			promedioCalificacion = math.Round(promedioCalificacion*100) / 100
		}

		return c.JSON(fiber.Map{
			"success":               true,
			"id_aerolinea":          idAerolinea,
			"total_resenas":         len(resenas),
			"promedio_calificacion": promedioCalificacion,
			"resenas":               resenas,
		})
	}
}

func ReporteEstadoVuelos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		idAerolinea, err := c.ParamsInt("id_aerolinea")
		if err != nil || idAerolinea <= 0 {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "ID de aerolínea inválido",
			})
		}

		estadoFiltro := c.Query("estado")

		type VueloEstado struct {
			IDVuelo      int       `json:"id_vuelo"`
			Origen       string    `json:"origen"`
			Destino      string    `json:"destino"`
			FechaSalida  time.Time `json:"fecha_salida"`
			FechaLlegada time.Time `json:"fecha_llegada"`
			Estado       string    `json:"estado"`
			Precio       float64   `json:"precio"`
		}

		query := `
			SELECT
				id_vuelo,
				origen,
				destino,
				fecha_salida,
				fecha_llegada,
				estado,
				precio
			FROM vuelos
			WHERE id_aerolinea = @id_aerolinea
		`
		if estadoFiltro != "" {
			query += " AND estado = @estado"
		}

		query += " ORDER BY fecha_salida DESC"

		var rows *sql.Rows
		if estadoFiltro != "" {
			rows, err = (*db).Query(query,
				sql.Named("id_aerolinea", idAerolinea),
				sql.Named("estado", estadoFiltro))
		} else {
			rows, err = (*db).Query(query,
				sql.Named("id_aerolinea", idAerolinea))
		}

		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener vuelos: " + err.Error(),
			})
		}
		defer rows.Close()

		var vuelos []VueloEstado
		var contadorEstados = map[string]int{
			"PROGRAMADO": 0,
			"RETRASADO":  0,
			"CANCELADO":  0,
		}

		for rows.Next() {
			var v VueloEstado

			err := rows.Scan(
				&v.IDVuelo,
				&v.Origen,
				&v.Destino,
				&v.FechaSalida,
				&v.FechaLlegada,
				&v.Estado,
				&v.Precio,
			)
			if err != nil {
				return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
					"success": false,
					"message": "Error al leer vuelos: " + err.Error(),
				})
			}

			contadorEstados[v.Estado]++
			vuelos = append(vuelos, v)
		}

		if vuelos == nil {
			vuelos = []VueloEstado{}
		}

		return c.JSON(fiber.Map{
			"success":      true,
			"id_aerolinea": idAerolinea,
			"total_vuelos": len(vuelos),
			"programados":  contadorEstados["PROGRAMADO"],
			"retrasados":   contadorEstados["RETRASADO"],
			"cancelados":   contadorEstados["CANCELADO"],
			"vuelos":       vuelos,
		})
	}
}
