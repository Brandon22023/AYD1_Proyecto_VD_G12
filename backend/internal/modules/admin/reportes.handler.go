package admin

import (
	"database/sql"

	"github.com/gofiber/fiber/v2"
)

type UsuarioGasto struct {
	IDUsuario       int     `json:"id_usuario"`
	Nombre          string  `json:"nombre"`
	Apellido        string  `json:"apellido"`
	Email           string  `json:"email"`
	TotalGastado    float64 `json:"total_gastado"`
	CantidadCompras int     `json:"cantidad_compras"`
}

func HistorialUsuariosGastaron(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		rows, err := (*db).Query(`
			SELECT 
				u.id_usuario,
				ISNULL(cl.nombre, '') AS nombre,
				ISNULL(cl.apellido, '') AS apellido,
				u.email,
				SUM(p.monto) AS total_gastado,
				COUNT(DISTINCT p.id_pago) AS cantidad_compras
			FROM usuarios u
			INNER JOIN clientes cl ON cl.id_cliente = u.id_usuario
			INNER JOIN COMPRA co ON co.id_cliente = cl.id_cliente
			INNER JOIN PAGOS p ON p.id_carrito = co.id_carrito
			WHERE p.estado = 'APROBADO'
			GROUP BY u.id_usuario, cl.nombre, cl.apellido, u.email
			HAVING SUM(p.monto) > 0
			ORDER BY total_gastado DESC
		`)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener datos: " + err.Error(),
			})
		}
		defer rows.Close()

		var usuarios []UsuarioGasto
		var totalGastadoGeneral float64
		var totalCompras int

		for rows.Next() {
			var u UsuarioGasto
			err := rows.Scan(
				&u.IDUsuario,
				&u.Nombre,
				&u.Apellido,
				&u.Email,
				&u.TotalGastado,
				&u.CantidadCompras,
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al leer datos: " + err.Error(),
				})
			}

			totalGastadoGeneral += u.TotalGastado
			totalCompras += u.CantidadCompras
			usuarios = append(usuarios, u)
		}

		if usuarios == nil {
			usuarios = []UsuarioGasto{}
		}

		return c.JSON(fiber.Map{
			"success":       true,
			"total_usuarios": len(usuarios),
			"total_gastado":  totalGastadoGeneral,
			"total_compras":  totalCompras,
			"usuarios":       usuarios,
		})
	}
}

type VueloComprado struct {
	IDVuelo         int     `json:"id_vuelo"`
	Origen          string  `json:"origen"`
	Destino         string  `json:"destino"`
	FechaSalida     string  `json:"fecha_salida"`
	FechaLlegada    string  `json:"fecha_llegada"`
	Precio          float64 `json:"precio"`
	Estado          string  `json:"estado"`
	NombreAerolinea string  `json:"nombre_aerolinea"`
	CantidadVendida int     `json:"cantidad_vendida"`
	TotalVentas     float64 `json:"total_ventas"`
	FechaCompra     string  `json:"fecha_compra"`
}

func HistorialVuelos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		rows, err := (*db).Query(`
			SELECT 
				v.id_vuelo,
				v.origen,
				v.destino,
				CONVERT(VARCHAR, v.fecha_salida, 126) AS fecha_salida,
				CONVERT(VARCHAR, v.fecha_llegada, 126) AS fecha_llegada,
				v.precio,
				v.estado,
				ISNULL(a.nombre_compania, 'N/A') AS nombre_aerolinea,
				COUNT(dc.id_detalle) AS cantidad_vendida,
				SUM(dc.subtotal) AS total_ventas,
				CONVERT(VARCHAR, co.fecha_compra, 126) AS fecha_compra
			FROM vuelos v
			INNER JOIN DETALLE_COMPRA dc ON dc.id_vuelo = v.id_vuelo AND dc.tipo = 'VUELO'
			INNER JOIN COMPRA co ON co.id_compra = dc.id_compra AND co.estado = 'CONFIRMADA'
			LEFT JOIN aerolineas a ON a.id_aerolinea = v.id_aerolinea
			GROUP BY 
				v.id_vuelo, v.origen, v.destino, v.fecha_salida, v.fecha_llegada,
				v.precio, v.estado, a.nombre_compania, co.fecha_compra
			ORDER BY co.fecha_compra DESC
		`)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener datos: " + err.Error(),
			})
		}
		defer rows.Close()

		var vuelos []VueloComprado
		var totalVuelos int
		var totalVentas float64
		var totalAsientosVendidos int

		for rows.Next() {
			var v VueloComprado
			err := rows.Scan(
				&v.IDVuelo,
				&v.Origen,
				&v.Destino,
				&v.FechaSalida,
				&v.FechaLlegada,
				&v.Precio,
				&v.Estado,
				&v.NombreAerolinea,
				&v.CantidadVendida,
				&v.TotalVentas,
				&v.FechaCompra,
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al leer datos: " + err.Error(),
				})
			}

			totalVentas += v.TotalVentas
			totalAsientosVendidos += v.CantidadVendida
			vuelos = append(vuelos, v)
		}

		totalVuelos = len(vuelos)

		if vuelos == nil {
			vuelos = []VueloComprado{}
		}

		return c.JSON(fiber.Map{
			"success":                 true,
			"total_vuelos":            totalVuelos,
			"total_ventas":            totalVentas,
			"total_asientos_vendidos": totalAsientosVendidos,
			"vuelos":                  vuelos,
		})
	}
}

type AlojamientoReservado struct {
	IDAlojamiento   int     `json:"id_alojamiento"`
	NombreAloj      string  `json:"nombre_alojamiento"`
	Destino         string  `json:"destino"`
	PrecioNoche     float64 `json:"precio_noche"`
	IDSocio         int     `json:"id_socio"`
	NombreSocio     string  `json:"nombre_socio"`
	ApellidoSocio   string  `json:"apellido_socio"`
	CantidadReservas int    `json:"cantidad_reservas"`
	TotalNoches     int     `json:"total_noches"`
	TotalVentas     float64 `json:"total_ventas"`
	FechaCompra     string  `json:"fecha_compra"`
}

func HistorialAlojamientos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		rows, err := (*db).Query(`
			SELECT 
				a.id_alojamiento,
				a.nombre AS nombre_alojamiento,
				a.destino,
				a.precio_noche,
				s.id_socio,
				ISNULL(s.nombre, '') AS nombre_socio,
				ISNULL(s.apellido, '') AS apellido_socio,
				COUNT(dc.id_detalle) AS cantidad_reservas,
				ISNULL(SUM(DATEDIFF(day, dc.fecha_inicio, dc.fecha_fin)), 0) AS total_noches,
				SUM(dc.subtotal) AS total_ventas,
				CONVERT(VARCHAR, co.fecha_compra, 126) AS fecha_compra
			FROM alojamientos a
			INNER JOIN DETALLE_COMPRA dc ON dc.id_alojamiento = a.id_alojamiento AND dc.tipo = 'ALOJAMIENTO'
			INNER JOIN COMPRA co ON co.id_compra = dc.id_compra AND co.estado = 'CONFIRMADA'
			LEFT JOIN socios_alojamiento s ON s.id_socio = a.id_socio
			GROUP BY 
				a.id_alojamiento, a.nombre, a.destino, a.precio_noche,
				s.id_socio, s.nombre, s.apellido, co.fecha_compra
			ORDER BY co.fecha_compra DESC
		`)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener datos: " + err.Error(),
			})
		}
		defer rows.Close()

		var alojamientos []AlojamientoReservado
		var totalAlojamientos int
		var totalVentas float64
		var totalReservas int
		var totalNoches int

		for rows.Next() {
			var a AlojamientoReservado
			err := rows.Scan(
				&a.IDAlojamiento,
				&a.NombreAloj,
				&a.Destino,
				&a.PrecioNoche,
				&a.IDSocio,
				&a.NombreSocio,
				&a.ApellidoSocio,
				&a.CantidadReservas,
				&a.TotalNoches,
				&a.TotalVentas,
				&a.FechaCompra,
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al leer datos: " + err.Error(),
				})
			}

			totalVentas += a.TotalVentas
			totalReservas += a.CantidadReservas
			totalNoches += a.TotalNoches
			alojamientos = append(alojamientos, a)
		}

		totalAlojamientos = len(alojamientos)

		if alojamientos == nil {
			alojamientos = []AlojamientoReservado{}
		}

		return c.JSON(fiber.Map{
			"success":            true,
			"total_alojamientos": totalAlojamientos,
			"total_ventas":       totalVentas,
			"total_reservas":     totalReservas,
			"total_noches":       totalNoches,
			"alojamientos":       alojamientos,
		})
	}
}

type DestinoVisitado struct {
	Destino         string  `json:"destino"`
	TotalVisitas    int     `json:"total_visitas"`
	TotalVentas     float64 `json:"total_ventas"`
	TipoServicio    string  `json:"tipo_servicio"`
}

func DestinosMasVisitados(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		rows, err := (*db).Query(`
			SELECT 
				destino,
				SUM(total_visitas) AS total_visitas,
				SUM(total_ventas) AS total_ventas,
				STRING_AGG(tipo_servicio, ', ') AS tipo_servicio
			FROM (
				-- Destinos de alojamientos
				SELECT 
					a.destino,
					COUNT(dc.id_detalle) AS total_visitas,
					SUM(dc.subtotal) AS total_ventas,
					'Alojamiento' AS tipo_servicio
				FROM alojamientos a
				INNER JOIN DETALLE_COMPRA dc ON dc.id_alojamiento = a.id_alojamiento AND dc.tipo = 'ALOJAMIENTO'
				INNER JOIN COMPRA co ON co.id_compra = dc.id_compra AND co.estado = 'CONFIRMADA'
				GROUP BY a.destino
				
				UNION ALL
				
				-- Destinos de vuelos
				SELECT 
					v.destino,
					COUNT(dc.id_detalle) AS total_visitas,
					SUM(dc.subtotal) AS total_ventas,
					'Vuelo' AS tipo_servicio
				FROM vuelos v
				INNER JOIN DETALLE_COMPRA dc ON dc.id_vuelo = v.id_vuelo AND dc.tipo = 'VUELO'
				INNER JOIN COMPRA co ON co.id_compra = dc.id_compra AND co.estado = 'CONFIRMADA'
				GROUP BY v.destino
			) AS destinos_combinados
			GROUP BY destino
			ORDER BY total_visitas DESC
		`)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener datos: " + err.Error(),
			})
		}
		defer rows.Close()

		var destinos []DestinoVisitado
		var totalVisitasGlobal int
		var totalVentasGlobal float64

		for rows.Next() {
			var d DestinoVisitado
			err := rows.Scan(
				&d.Destino,
				&d.TotalVisitas,
				&d.TotalVentas,
				&d.TipoServicio,
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al leer datos: " + err.Error(),
				})
			}

			totalVisitasGlobal += d.TotalVisitas
			totalVentasGlobal += d.TotalVentas
			destinos = append(destinos, d)
		}

		if destinos == nil {
			destinos = []DestinoVisitado{}
		}

		return c.JSON(fiber.Map{
			"success":        true,
			"total_destinos": len(destinos),
			"total_visitas":  totalVisitasGlobal,
			"total_ventas":   totalVentasGlobal,
			"destinos":       destinos,
		})
	}
}

type UsoClientesStats struct {
	SoloVuelos      int `json:"solo_vuelos"`
	SoloAlojamiento int `json:"solo_alojamiento"`
	Ambos           int `json:"ambos"`
	TotalClientes   int `json:"total_clientes"`
}


func GraficaUsoClientes(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		rows, err := (*db).Query(`
			WITH ClientesVuelos AS (
				SELECT DISTINCT co.id_cliente
				FROM COMPRA co
				INNER JOIN DETALLE_COMPRA dc ON dc.id_compra = co.id_compra
				WHERE dc.tipo = 'VUELO' AND co.estado = 'CONFIRMADA'
			),
			ClientesAlojamientos AS (
				SELECT DISTINCT co.id_cliente
				FROM COMPRA co
				INNER JOIN DETALLE_COMPRA dc ON dc.id_compra = co.id_compra
				WHERE dc.tipo = 'ALOJAMIENTO' AND co.estado = 'CONFIRMADA'
			)
			SELECT 
				(SELECT COUNT(*) FROM ClientesVuelos WHERE id_cliente NOT IN (SELECT id_cliente FROM ClientesAlojamientos)) AS solo_vuelos,
				(SELECT COUNT(*) FROM ClientesAlojamientos WHERE id_cliente NOT IN (SELECT id_cliente FROM ClientesVuelos)) AS solo_alojamiento,
				(SELECT COUNT(*) FROM ClientesVuelos WHERE id_cliente IN (SELECT id_cliente FROM ClientesAlojamientos)) AS ambos,
				(SELECT COUNT(DISTINCT id_cliente) FROM COMPRA WHERE estado = 'CONFIRMADA') AS total_clientes
		`)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener datos: " + err.Error(),
			})
		}
		defer rows.Close()

		var stats UsoClientesStats

		if rows.Next() {
			err := rows.Scan(
				&stats.SoloVuelos,
				&stats.SoloAlojamiento,
				&stats.Ambos,
				&stats.TotalClientes,
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al leer datos: " + err.Error(),
				})
			}
		}

		return c.JSON(fiber.Map{
			"success":          true,
			"solo_vuelos":      stats.SoloVuelos,
			"solo_alojamiento": stats.SoloAlojamiento,
			"ambos":            stats.Ambos,
			"total_clientes":   stats.TotalClientes,
		})
	}
}
