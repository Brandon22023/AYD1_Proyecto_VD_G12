package reportes

import (
	"backend/internal/modules/utils"
	"database/sql"
	"fmt"
	"time"

	"github.com/gofiber/fiber/v2"
)

type ServicioAdquirido struct {
	Tipo         string    `json:"tipo"`
	ID           int       `json:"id_servicio"`
	Nombre       string    `json:"nombre"`
	FechaInicio  *string   `json:"fecha_inicio,omitempty"`
	FechaFin     *string   `json:"fecha_fin,omitempty"`
	FechaSalida  *string   `json:"fecha_salida,omitempty"`
	FechaLlegada *string   `json:"fecha_llegada,omitempty"`
	Origen       *string   `json:"origen,omitempty"`
	Destino      string    `json:"destino"`
	IDCompra     int       `json:"id_compra"`
	FechaCompra  time.Time `json:"fecha_compra"`
}

type CrearReporteRequest struct {
	Tipo           string   `json:"tipo"`
	IDReferenciado int      `json:"id_referenciado"`
	Motivo         string   `json:"motivo"`
	Evidencias     []string `json:"evidencias"`
	TiposEvidencia []string `json:"tipos_evidencia"`
}

type Reporte struct {
	IDReporte      int       `json:"id_reporte"`
	Tipo           string    `json:"tipo"`
	IDReferenciado int       `json:"id_referenciado"`
	NombreServicio string    `json:"nombre_servicio"`
	Motivo         string    `json:"motivo"`
	Estado         string    `json:"estado"`
	Fecha          time.Time `json:"fecha"`
}

type DetalleReporte struct {
	IDReporte      int                `json:"id_reporte"`
	Tipo           string             `json:"tipo"`
	IDReferenciado int                `json:"id_referenciado"`
	NombreServicio string             `json:"nombre_servicio"`
	Motivo         string             `json:"motivo"`
	Estado         string             `json:"estado"`
	Fecha          time.Time          `json:"fecha"`
	Evidencias     []EvidenciaReporte `json:"evidencias"`
}

type EvidenciaReporte struct {
	IDEvidencia int    `json:"id_evidencia"`
	URLArchivo  string `json:"url_archivo"`
	Tipo        string `json:"tipo"`
}

//PARA VER LOS SERVICIOS QUE HA ADQUIRIDO EL CLIENTE POR FALTA DE DATOS NO SE PUDO COMPROBAR BIEN SU FUNCIONAMIENTO
/*  {
    "tipo": "ALOJAMIENTO",
    "id": 9,
    "nombre": "Villa Luxury",
    "fecha_inicio": "2025-12-25T00:00:00Z",
    "fecha_fin": "2025-12-28T00:00:00Z",
    "destino": "Atitlán",
    "id_compra": 1,
    "fecha_compra": "2025-12-15T10:30:00Z"
  }*/
func ObtenerServiciosAdquiridos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		idCliente := c.Params("id_cliente")
		queryAlojamientos := `
			SELECT DISTINCT 
				'ALOJAMIENTO' as tipo,
				a.id_alojamiento as id,
				a.nombre,
				dc.fecha_inicio,
				dc.fecha_fin,
				a.destino,
				co.id_compra,
				co.fecha_compra
			FROM COMPRA co
			INNER JOIN DETALLE_COMPRA dc ON co.id_compra = dc.id_compra
			INNER JOIN alojamientos a ON dc.id_alojamiento = a.id_alojamiento
			WHERE co.id_cliente = @p1 AND dc.tipo = 'ALOJAMIENTO'
			ORDER BY co.fecha_compra DESC
		`

		rowsAlojamientos, err := (*db).Query(queryAlojamientos, idCliente)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Error al obtener alojamientos: " + err.Error()})
		}
		defer rowsAlojamientos.Close()

		servicios := []ServicioAdquirido{}

		for rowsAlojamientos.Next() {
			var servicio ServicioAdquirido
			err := rowsAlojamientos.Scan(
				&servicio.Tipo,
				&servicio.ID,
				&servicio.Nombre,
				&servicio.FechaInicio,
				&servicio.FechaFin,
				&servicio.Destino,
				&servicio.IDCompra,
				&servicio.FechaCompra,
			)
			if err != nil {
				continue
			}
			servicios = append(servicios, servicio)
		}
		queryVuelos := `
			SELECT DISTINCT 
				'VUELO' as tipo,
				v.id_vuelo as id,
				aero.nombre_compania as nombre,
				v.fecha_salida,
				v.fecha_llegada,
				v.origen,
				v.destino,
				co.id_compra,
				co.fecha_compra
			FROM COMPRA co
			INNER JOIN DETALLE_COMPRA dc ON co.id_compra = dc.id_compra
			INNER JOIN vuelos v ON dc.id_vuelo = v.id_vuelo
			INNER JOIN aerolineas aero ON v.id_aerolinea = aero.id_aerolinea
			WHERE co.id_cliente = @p1 AND dc.tipo = 'VUELO'
			ORDER BY co.fecha_compra DESC
		`

		rowsVuelos, err := (*db).Query(queryVuelos, idCliente)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Error al obtener vuelos: " + err.Error()})
		}
		defer rowsVuelos.Close()

		for rowsVuelos.Next() {
			var servicio ServicioAdquirido
			err := rowsVuelos.Scan(
				&servicio.Tipo,
				&servicio.ID,
				&servicio.Nombre,
				&servicio.FechaInicio,
				&servicio.FechaFin,
				&servicio.Origen,
				&servicio.Destino,
				&servicio.IDCompra,
				&servicio.FechaCompra,
			)
			if err != nil {
				continue
			}
			servicios = append(servicios, servicio)
		}

		return c.JSON(servicios)
	}
}

//PARA QUE EL CLIENTE PUEDA CREAR UN REPORTE
/*{
  "tipo": "ALOJAMIENTO",
  "id_referenciado": 1, id del alojamiento o vuelo
  "motivo": "El socio no me dejó entrar a la hora indicada",
  "evidencias": ["url1.jpg", "url2.mp4"],
  "tipos_evidencia": ["FOTO", "VIDEO"]
}*/
func CrearReporte(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		idCliente := c.Params("id_cliente")

		var request CrearReporteRequest
		if err := c.BodyParser(&request); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": "Datos inválidos"})
		}
		if request.Tipo != "ALOJAMIENTO" && request.Tipo != "VUELO" {
			return c.Status(400).JSON(fiber.Map{"error": "Tipo debe ser ALOJAMIENTO o VUELO"})
		}
		if request.Motivo == "" {
			return c.Status(400).JSON(fiber.Map{"error": "El motivo es obligatorio"})
		}
		if len(request.Evidencias) != len(request.TiposEvidencia) {
			return c.Status(400).JSON(fiber.Map{"error": "No inserto ripo"})
		}

		var count int
		if request.Tipo == "ALOJAMIENTO" {
			queryVerificar := `
				SELECT COUNT(*)
				FROM COMPRA co
				INNER JOIN DETALLE_COMPRA dc ON co.id_compra = dc.id_compra
				WHERE co.id_cliente = @p1 AND dc.id_alojamiento = @p2
			`
			err := (*db).QueryRow(queryVerificar, idCliente, request.IDReferenciado).Scan(&count)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{"error": "Error al verificar servicio"})
			}
		} else {
			queryVerificar := `
				SELECT COUNT(*)
				FROM COMPRA co
				INNER JOIN DETALLE_COMPRA dc ON co.id_compra = dc.id_compra
				WHERE co.id_cliente = @p1 AND dc.id_vuelo = @p2
			`
			err := (*db).QueryRow(queryVerificar, idCliente, request.IDReferenciado).Scan(&count)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{"error": "Error al verificar servicio"})
			}
		}

		if count == 0 {
			return c.Status(400).JSON(fiber.Map{"error": "No puedes reportar un servicio que no has adquirido"})
		}
		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Error al iniciar transacción"})
		}
		defer tx.Rollback()
		queryReporte := `
			INSERT INTO reportes (id_emisor, tipo, id_referenciado, motivo, estado)
			OUTPUT INSERTED.id_reporte
			VALUES (@p1, @p2, @p3, @p4, 'ENVIADO')
		`

		var idReporte int
		err = tx.QueryRow(queryReporte, idCliente, request.Tipo, request.IDReferenciado, request.Motivo).Scan(&idReporte)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Error al crear reporte: " + err.Error()})
		}

		if len(request.Evidencias) > 0 {
			for i, evidencia := range request.Evidencias {
				queryEvidencia := `
					INSERT INTO evidencias_reporte (id_reporte, url_archivo, tipo)
					VALUES (@p1, @p2, @p3)
				`
				_, err = tx.Exec(queryEvidencia, idReporte, evidencia, request.TiposEvidencia[i])
				if err != nil {
					return c.Status(500).JSON(fiber.Map{"error": "Error al guardar evidencia"})
				}
			}
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Error al confirmar transacción"})
		}
		utils.RegistrarLog(
			db,
			func() int {
				var id int
				fmt.Sscanf(idCliente, "%d", &id)
				return id
			}(),
			"Cliente reportó servicio",
			fmt.Sprintf("Cliente creó reporte tipo %s para servicio ID %d", request.Tipo, request.IDReferenciado),
		)

		return c.Status(201).JSON(fiber.Map{
			"mensaje":    "Reporte creado exitosamente",
			"id_reporte": idReporte,
		})
	}
}

func ObtenerHistorialReportes(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		idCliente := c.Params("id_cliente")

		query := `
			SELECT 
				r.id_reporte,
				r.tipo,
				r.id_referenciado,
				CASE 
					WHEN r.tipo = 'ALOJAMIENTO' THEN a.nombre
					WHEN r.tipo = 'VUELO' THEN aero.nombre_compania
					ELSE 'Desconocido'
				END as nombre_servicio,
				r.motivo,
				r.estado,
				r.fecha
			FROM reportes r
			LEFT JOIN alojamientos a ON r.tipo = 'ALOJAMIENTO' AND r.id_referenciado = a.id_alojamiento
			LEFT JOIN vuelos v ON r.tipo = 'VUELO' AND r.id_referenciado = v.id_vuelo
			LEFT JOIN aerolineas aero ON v.id_aerolinea = aero.id_aerolinea
			WHERE r.id_emisor = @p1
			ORDER BY r.fecha DESC
		`

		rows, err := (*db).Query(query, idCliente)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Error al obtener reportes: " + err.Error()})
		}
		defer rows.Close()

		reportes := []Reporte{}
		for rows.Next() {
			var reporte Reporte
			err := rows.Scan(
				&reporte.IDReporte,
				&reporte.Tipo,
				&reporte.IDReferenciado,
				&reporte.NombreServicio,
				&reporte.Motivo,
				&reporte.Estado,
				&reporte.Fecha,
			)
			if err != nil {
				continue
			}
			reportes = append(reportes, reporte)
		}

		return c.JSON(reportes)
	}
}
func AprobarReporte(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{"success": false, "message": "Base de datos no disponible"})
		}

		idReporte, err := c.ParamsInt("id_reporte")
		if err != nil || idReporte <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "ID de reporte inválido"})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al iniciar transacción"})
		}
		defer tx.Rollback()

		var estadoActual string
		err = tx.QueryRow(`SELECT estado FROM reportes WHERE id_reporte = @id`, sql.Named("id", idReporte)).Scan(&estadoActual)
		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{"success": false, "message": "Reporte no encontrado"})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al consultar reporte"})
		}

		if estadoActual != "ENVIADO" && estadoActual != "EN_REVISION" {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "El reporte no puede ser aprobado"})
		}

		_, err = tx.Exec(`UPDATE reportes SET estado = 'ACEPTADO' WHERE id_reporte = @id`,
			sql.Named("id", idReporte),
		)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al actualizar reporte"})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al confirmar cambios"})
		}

		return c.JSON(fiber.Map{"success": true, "message": "Reporte aprobado correctamente"})
	}
}

func RechazarReporte(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{"success": false, "message": "Base de datos no disponible"})
		}

		idReporte, err := c.ParamsInt("id_reporte")
		if err != nil || idReporte <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "ID de reporte inválido"})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al iniciar transacción"})
		}
		defer tx.Rollback()

		var estadoActual string
		err = tx.QueryRow(`SELECT estado FROM reportes WHERE id_reporte = @id`, sql.Named("id", idReporte)).Scan(&estadoActual)
		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{"success": false, "message": "Reporte no encontrado"})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al consultar reporte"})
		}

		if estadoActual != "ENVIADO" && estadoActual != "EN_REVISION" {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "El reporte no puede ser rechazado"})
		}

		_, err = tx.Exec(`UPDATE reportes SET estado = 'RECHAZADO' WHERE id_reporte = @id`,
			sql.Named("id", idReporte),
		)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al actualizar reporte"})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al confirmar cambios"})
		}

		return c.JSON(fiber.Map{"success": true, "message": "Reporte rechazado correctamente"})
	}
}

type ReporteVueloAerolinea struct {
	IDReporte     int                `json:"id_reporte"`
	IDVuelo       int                `json:"id_vuelo"`
	Origen        string             `json:"origen"`
	Destino       string             `json:"destino"`
	FechaSalida   time.Time          `json:"fecha_salida"`
	FechaLlegada  time.Time          `json:"fecha_llegada"`
	NombreCliente string             `json:"nombre_cliente"`
	EmailCliente  string             `json:"email_cliente"`
	Motivo        string             `json:"motivo"`
	Estado        string             `json:"estado"`
	FechaReporte  time.Time          `json:"fecha_reporte"`
	Evidencias    []EvidenciaReporte `json:"evidencias"`
}

func ObtenerReportesAerolinea(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		idAerolinea := c.Params("id_aerolinea")
		if idAerolinea == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID de aerolínea requerido",
			})
		}

		estado := c.Query("estado")
		fechaInicio := c.Query("fecha_inicio")
		fechaFin := c.Query("fecha_fin")

		query := `
			SELECT 
				r.id_reporte,
				v.id_vuelo,
				v.origen,
				v.destino,
				v.fecha_salida,
				v.fecha_llegada,
				CONCAT(cl.nombre, ' ', cl.apellido) as nombre_cliente,
				u.email as email_cliente,
				r.motivo,
				r.estado,
				r.fecha
			FROM reportes r
			INNER JOIN vuelos v ON r.id_referenciado = v.id_vuelo
			INNER JOIN clientes cl ON r.id_emisor = cl.id_cliente
			INNER JOIN usuarios u ON cl.id_cliente = u.id_usuario
			WHERE v.id_aerolinea = @id_aerolinea
			  AND r.tipo = 'VUELO'
		`

		args := []interface{}{sql.Named("id_aerolinea", idAerolinea)}

		if estado != "" {
			query += " AND r.estado = @estado"
			args = append(args, sql.Named("estado", estado))
		}

		if fechaInicio != "" && fechaFin != "" {
			query += " AND r.fecha BETWEEN @fecha_inicio AND @fecha_fin"
			args = append(args, sql.Named("fecha_inicio", fechaInicio), sql.Named("fecha_fin", fechaFin))
		}

		query += " ORDER BY r.fecha DESC"

		rows, err := (*db).Query(query, args...)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener reportes: " + err.Error(),
			})
		}
		defer rows.Close()

		reportes := []ReporteVueloAerolinea{}
		for rows.Next() {
			var reporte ReporteVueloAerolinea
			err := rows.Scan(
				&reporte.IDReporte,
				&reporte.IDVuelo,
				&reporte.Origen,
				&reporte.Destino,
				&reporte.FechaSalida,
				&reporte.FechaLlegada,
				&reporte.NombreCliente,
				&reporte.EmailCliente,
				&reporte.Motivo,
				&reporte.Estado,
				&reporte.FechaReporte,
			)
			if err != nil {
				continue
			}

			evidencias := []EvidenciaReporte{}
			rowsEvidencias, errEv := (*db).Query(`
				SELECT id_evidencia, url_archivo, tipo
				FROM evidencias_reporte
				WHERE id_reporte = @id_reporte
			`, sql.Named("id_reporte", reporte.IDReporte))

			if errEv == nil {
				defer rowsEvidencias.Close()
				for rowsEvidencias.Next() {
					var evidencia EvidenciaReporte
					if err := rowsEvidencias.Scan(&evidencia.IDEvidencia, &evidencia.URLArchivo, &evidencia.Tipo); err == nil {
						evidencias = append(evidencias, evidencia)
					}
				}
			}

			reporte.Evidencias = evidencias
			reportes = append(reportes, reporte)
		}

		return c.JSON(fiber.Map{
			"success":  true,
			"reportes": reportes,
		})
	}
}
