package reportessocios

import (
	"database/sql"
	"math"
	"strconv"
	"time"

	"github.com/gofiber/fiber/v2"
)

type SocioAlojamiento struct {
	IdSocio     int     `json:"id_socio"`
	Nombre      string  `json:"nombre"`
	Apellido    string  `json:"apellido"`
	PrecioNoche float64 `json:"precio_noche"`
}

type UsuarioInfo struct {
	IdUsuario int    `json:"id_usuario"`
	Nombre    string `json:"nombre"`
	Apellido  string `json:"apellido"`
}

type EstadiaInfo struct {
	FechaInicio  time.Time `json:"fecha_inicio"`
	FechaFin     time.Time `json:"fecha_fin"`
	DuracionDias int       `json:"duracion_dias"`
}

type RespuestaSocio struct {
	Comentario string    `json:"comentario"`
	Fecha      time.Time `json:"fecha"`
}

type ResenaInfo struct {
	Calificacion   int             `json:"calificacion"`
	Comentario     string          `json:"comentario"`
	Fecha          time.Time       `json:"fecha"`
	RespuestaSocio *RespuestaSocio `json:"respuesta_socio,omitempty"`
}

type UsoAlojamiento struct {
	Usuario UsuarioInfo `json:"usuario"`
	Estadia EstadiaInfo `json:"estadia"`
	Resena  *ResenaInfo `json:"resena,omitempty"`
}

type ResenaReporte struct {
	Usuario      UsuarioInfo     `json:"usuario"`
	Calificacion int             `json:"calificacion"`
	Comentario   string          `json:"comentario"`
	Fecha        time.Time       `json:"fecha"`
	Respuesta    *RespuestaSocio `json:"respuesta,omitempty"`
}

type EvidenciaRequest struct {
	Tipo   string `json:"tipo"`
	Base64 string `json:"base64"`
}

type Request struct {
	IdEmisor           int                `json:"id_emisor"`
	IdUsuarioReportado int                `json:"id_usuario_reportado"`
	Motivo             string             `json:"motivo"`
	Evidencias         []EvidenciaRequest `json:"evidencias"`
}

func UsuariosQueUsaronAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idAlojamiento, err := c.ParamsInt("id_alojamiento")
		if err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "ID de alojamiento invalido")
		}

		var socio SocioAlojamiento
		err = (*db).QueryRow(`
			SELECT
				s.id_socio,
				s.nombre,
				s.apellido,
				a.precio_noche
			FROM alojamientos a
			JOIN socios_alojamiento s ON s.id_socio = a.id_socio
			WHERE a.id_alojamiento = @id
		`, sql.Named("id", idAlojamiento)).
			Scan(&socio.IdSocio, &socio.Nombre, &socio.Apellido, &socio.PrecioNoche)

		if err != nil {
			return fiber.NewError(
				fiber.StatusNotFound,
				"Alojamiento o socio no encontrado",
			)
		}

		rows, err := (*db).Query(`
			SELECT
				u.id_usuario,
				c.nombre,
				c.apellido,

				dra.fecha_inicio,
				dra.fecha_fin,
				DATEDIFF(day, dra.fecha_inicio, dra.fecha_fin),

				re.calificacion,
				re.comentario,
				re.fecha,
				re.respuesta,
				re.fecha_respuesta
			FROM detalle_reserva_alojamiento dra
			JOIN reservas r ON r.id_reserva = dra.id_reserva
			JOIN clientes c ON c.id_cliente = r.id_cliente
			JOIN usuarios u ON u.id_usuario = c.id_cliente
			LEFT JOIN resenas re 
				ON re.id_cliente = c.id_cliente
			   AND re.tipo = 'ALOJAMIENTO'
			   AND re.id_referenciado = dra.id_alojamiento
			WHERE dra.id_alojamiento = @id
			  AND r.estado = 'CONFIRMADA'
			ORDER BY dra.fecha_inicio DESC
		`, sql.Named("id", idAlojamiento))

		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"Error al obtener los usos",
			)
		}
		defer rows.Close()

		usos := []UsoAlojamiento{}

		for rows.Next() {

			var uso UsoAlojamiento

			var (
				calificacion   sql.NullInt64
				comentario     sql.NullString
				fechaResena    sql.NullTime
				respComentario sql.NullString
				respFecha      sql.NullTime
			)

			err := rows.Scan(
				&uso.Usuario.IdUsuario,
				&uso.Usuario.Nombre,
				&uso.Usuario.Apellido,

				&uso.Estadia.FechaInicio,
				&uso.Estadia.FechaFin,
				&uso.Estadia.DuracionDias,

				&calificacion,
				&comentario,
				&fechaResena,
				&respComentario,
				&respFecha,
			)

			if err != nil {
				return fiber.NewError(
					fiber.StatusInternalServerError,
					"Error al leer los datos",
				)
			}

			if calificacion.Valid {
				uso.Resena = &ResenaInfo{
					Calificacion: int(calificacion.Int64),
					Comentario:   comentario.String,
					Fecha:        fechaResena.Time,
				}

				if respComentario.Valid {
					uso.Resena.RespuestaSocio = &RespuestaSocio{
						Comentario: respComentario.String,
						Fecha:      respFecha.Time,
					}
				}
			}

			usos = append(usos, uso)
		}

		return c.JSON(fiber.Map{
			"socio_alojamiento": socio,
			"usos":              usos,
		})
	}
}

func ReporteResenasAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idAlojamiento, err := c.ParamsInt("id_alojamiento")
		if err != nil {
			return fiber.NewError(
				fiber.StatusBadRequest,
				"ID de alojamiento inválido",
			)
		}

		rows, err := (*db).Query(`
			SELECT
				u.id_usuario,
				c.nombre,
				c.apellido,

				r.calificacion,
				r.comentario,
				r.fecha,

				r.respuesta,
				r.fecha_respuesta
			FROM resenas r
			JOIN clientes c ON c.id_cliente = r.id_cliente
			JOIN usuarios u ON u.id_usuario = c.id_cliente
			WHERE r.tipo = 'ALOJAMIENTO'
			  AND r.id_referenciado = @id
			ORDER BY r.fecha DESC
		`, sql.Named("id", idAlojamiento))

		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"Error al obtener las reseñas",
			)
		}
		defer rows.Close()

		var resenas []ResenaReporte

		for rows.Next() {

			var r ResenaReporte

			var (
				respComentario sql.NullString
				respFecha      sql.NullTime
			)

			err := rows.Scan(
				&r.Usuario.IdUsuario,
				&r.Usuario.Nombre,
				&r.Usuario.Apellido,

				&r.Calificacion,
				&r.Comentario,
				&r.Fecha,

				&respComentario,
				&respFecha,
			)

			if err != nil {
				return fiber.NewError(
					fiber.StatusInternalServerError,
					"Error al leer las reseñas",
				)
			}

			if respComentario.Valid {
				r.Respuesta = &RespuestaSocio{
					Comentario: respComentario.String,
					Fecha:      respFecha.Time,
				}
			}

			resenas = append(resenas, r)
		}

		return c.JSON(fiber.Map{
			"id_alojamiento": idAlojamiento,
			"total_resenas":  len(resenas),
			"resenas":        resenas,
		})
	}
}

func ReportarUsuario(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		var body Request
		if err := c.BodyParser(&body); err != nil {
			return fiber.NewError(
				fiber.StatusBadRequest,
				"Datos invalidos",
			)
		}

		tx, err := (*db).Begin()
		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"No se pudo iniciar la transaccion",
			)
		}
		defer tx.Rollback()

		var idReporte int
		err = tx.QueryRow(`
			INSERT INTO reportes
				(id_emisor, tipo, id_referenciado, motivo, estado)
			OUTPUT INSERTED.id_reporte
			VALUES
				(@id_emisor, 'USUARIO', @id_referenciado, @motivo, 'ENVIADO')
		`,
			sql.Named("id_emisor", body.IdEmisor),
			sql.Named("id_referenciado", body.IdUsuarioReportado),
			sql.Named("motivo", body.Motivo),
		).Scan(&idReporte)

		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"No se pudo crear el reporte",
			)
		}

		for _, ev := range body.Evidencias {

			_, err := tx.Exec(`
				INSERT INTO evidencias_reporte
					(id_reporte, url_archivo, tipo)
				VALUES
					(@id_reporte, @archivo, @tipo)
			`,
				sql.Named("id_reporte", idReporte),
				sql.Named("archivo", ev.Base64),
				sql.Named("tipo", ev.Tipo),
			)

			if err != nil {
				return fiber.NewError(
					fiber.StatusInternalServerError,
					"Error al guardar evidencias",
				)
			}
		}

		if err := tx.Commit(); err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"No se pudo confirmar el reporte",
			)
		}

		return c.Status(fiber.StatusCreated).JSON(fiber.Map{
			"mensaje":    "Reporte enviado correctamente",
			"id_reporte": idReporte,
		})
	}
}

func ReportesDeUsuarioAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idAlojamiento, err := c.ParamsInt("id_alojamiento")
		if err != nil {
			return fiber.NewError(
				fiber.StatusBadRequest,
				"ID de alojamiento invalido",
			)
		}

		rows, err := (*db).Query(`
			SELECT
				r.id_reporte,
				r.motivo,
				r.estado,
				r.fecha,

				u.id_usuario,
				c.nombre,
				c.apellido,
				
				ISNULL(CASE 
					WHEN CHARINDEX('base64,', ev.url_archivo) > 0 
					THEN SUBSTRING(ev.url_archivo, CHARINDEX('base64,', ev.url_archivo) + 7, LEN(ev.url_archivo))
					ELSE ev.url_archivo
				END, ''),
				ISNULL(ev.tipo, '')
			FROM reportes r
			JOIN usuarios u ON u.id_usuario = r.id_emisor
			JOIN clientes c ON c.id_cliente = u.id_usuario
			LEFT JOIN evidencias_reporte ev ON ev.id_reporte = r.id_reporte
			WHERE r.tipo = 'ALOJAMIENTO'
			  AND r.id_referenciado = @id
			ORDER BY r.fecha DESC, ev.id_evidencia ASC
		`, sql.Named("id", idAlojamiento))

		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"Error al obtener reportes",
			)
		}
		defer rows.Close()

		type Evidencia struct {
			Tipo    string `json:"tipo"`
			Base64  string `json:"base64"`
		}

		type Reporte struct {
			IdReporte  int          `json:"id_reporte"`
			Motivo     string       `json:"motivo"`
			Estado     string       `json:"estado"`
			Fecha      time.Time    `json:"fecha"`
			Cliente    struct {
				IdUsuario int    `json:"id_usuario"`
				Nombre    string `json:"nombre"`
				Apellido  string `json:"apellido"`
			} `json:"cliente"`
			Evidencias []Evidencia `json:"evidencias"`
		}

		reportesMap := make(map[int]*Reporte)
		var reportesOrder []int

		for rows.Next() {
			var r Reporte
			var evBase64, evTipo string

			err := rows.Scan(
				&r.IdReporte,
				&r.Motivo,
				&r.Estado,
				&r.Fecha,
				&r.Cliente.IdUsuario,
				&r.Cliente.Nombre,
				&r.Cliente.Apellido,
				&evBase64,
				&evTipo,
			)

			if err != nil {
				return fiber.NewError(
					fiber.StatusInternalServerError,
					"Error al leer reportes",
				)
			}

			if _, exists := reportesMap[r.IdReporte]; !exists {
				r.Evidencias = []Evidencia{}
				reportesMap[r.IdReporte] = &r
				reportesOrder = append(reportesOrder, r.IdReporte)
			}

			if evBase64 != "" {
				reportesMap[r.IdReporte].Evidencias = append(
					reportesMap[r.IdReporte].Evidencias,
					Evidencia{Tipo: evTipo, Base64: evBase64},
				)
			}
		}

		var reportes []Reporte
		for _, id := range reportesOrder {
			reportes = append(reportes, *reportesMap[id])
		}

		return c.JSON(fiber.Map{
			"id_alojamiento": idAlojamiento,
			"total_reportes": len(reportes),
			"reportes":       reportes,
		})
	}
}

func ReportesGananciasAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idSocioStr := c.Query("id_socio")
		idAlojStr := c.Query("id_alojamiento")

		if idSocioStr == "" && idAlojStr == "" {
			return fiber.NewError(
				fiber.StatusBadRequest,
				"Debe enviar id_socio o id_alojamiento",
			)
		}

		if idSocioStr != "" && idAlojStr != "" {
			return fiber.NewError(
				fiber.StatusBadRequest,
				"Solo puede enviar id_socio o id_alojamiento, no ambos",
			)
		}

		type GananciaAlojamiento struct {
			IdAlojamiento  int     `json:"id_alojamiento"`
			Nombre         string  `json:"nombre"`
			CantidadVentas int     `json:"cantidad_ventas"`
			GananciaTotal  float64 `json:"ganancia_total"`
		}

		var (
			rows         *sql.Rows
			err          error
			ganancias    = []GananciaAlojamiento{}
			totalGeneral float64
		)

		if idSocioStr != "" {

			idSocio, err := strconv.Atoi(idSocioStr)
			if err != nil {
				return fiber.NewError(
					fiber.StatusBadRequest,
					"id_socio inválido",
				)
			}

			rows, err = (*db).Query(`
				SELECT
					a.id_alojamiento,
					a.nombre,
					COUNT(dc.id_detalle) AS cantidad_ventas,
					ISNULL(SUM(dc.subtotal), 0) AS ganancia_total
				FROM alojamientos a
				LEFT JOIN DETALLE_COMPRA dc 
					ON dc.id_alojamiento = a.id_alojamiento
					AND dc.tipo = 'ALOJAMIENTO'
				LEFT JOIN COMPRA co 
					ON co.id_compra = dc.id_compra
					AND co.estado = 'CONFIRMADA'
				WHERE a.id_socio = @id_socio
				GROUP BY a.id_alojamiento, a.nombre
				ORDER BY ganancia_total DESC
			`, sql.Named("id_socio", idSocio))

		} else {
			idAloj, err := strconv.Atoi(idAlojStr)
			if err != nil {
				return fiber.NewError(
					fiber.StatusBadRequest,
					"id_alojamiento inválido",
				)
			}

			rows, err = (*db).Query(`
				SELECT
					a.id_alojamiento,
					a.nombre,
					COUNT(dc.id_detalle) AS cantidad_ventas,
					ISNULL(SUM(dc.subtotal), 0) AS ganancia_total
				FROM alojamientos a
				LEFT JOIN DETALLE_COMPRA dc 
					ON dc.id_alojamiento = a.id_alojamiento
					AND dc.tipo = 'ALOJAMIENTO'
				LEFT JOIN COMPRA co 
					ON co.id_compra = dc.id_compra
					AND co.estado = 'CONFIRMADA'
				WHERE a.id_alojamiento = @id_alojamiento
				GROUP BY a.id_alojamiento, a.nombre
			`, sql.Named("id_alojamiento", idAloj))
		}

		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"Error al obtener ganancias",
			)
		}
		defer rows.Close()

		for rows.Next() {
			var g GananciaAlojamiento

			err := rows.Scan(
				&g.IdAlojamiento,
				&g.Nombre,
				&g.CantidadVentas,
				&g.GananciaTotal,
			)
			if err != nil {
				return fiber.NewError(
					fiber.StatusInternalServerError,
					"Error al leer datos de ganancias",
				)
			}

			totalGeneral += g.GananciaTotal
			ganancias = append(ganancias, g)
		}

		totalGeneral = math.Round(totalGeneral*100) / 100
		gananciaSocio := math.Round(totalGeneral*0.80*100) / 100
		gananciaBKNGHUB := math.Round(totalGeneral*0.20*100) / 100

		return c.JSON(fiber.Map{
			"ganancia_total_general": totalGeneral,
			"ganancia_socio_80":      gananciaSocio,
			"ganancia_BKNGHUB_20":    gananciaBKNGHUB,
			"alojamientos":           ganancias,
		})

	}
}

