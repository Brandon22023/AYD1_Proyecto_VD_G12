package gestionvuelos

import (
	"backend/internal/modules/utils"
	"database/sql"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/websocket/v2"
)

type Vuelo struct {
	IDVuelo        int     `json:"id_vuelo"`
	IDAerolinea    int     `json:"id_aerolinea"`
	Origen         string  `json:"origen"`
	Destino        string  `json:"destino"`
	FechaSalida    string  `json:"fecha_salida"`
	FechaLlegada   string  `json:"fecha_llegada"`
	Precio         float64 `json:"precio"`
	Estado         string  `json:"estado"`
	IDVueloRegreso *int    `json:"id_vuelo_regreso,omitempty"`
}

type VueloGuardado struct {
	IDVuelo      int     `json:"id_vuelo"`
	IDAerolinea  int     `json:"id_aerolinea"`
	Origen       string  `json:"origen"`
	Destino      string  `json:"destino"`
	FechaSalida  string  `json:"fecha_salida"`
	FechaLlegada string  `json:"fecha_llegada"`
	Precio       float64 `json:"precio"`
	Estado       string  `json:"estado"`
}

type VueloSugerencia struct {
	IDVuelo int `json:"id_vuelo"`
}

type AlojamientoSugerido struct {
	IDAlijamiento int             `json:"id_alojamiento"`
	Nombre        string          `json:"nombre"`
	Destino       string          `json:"destino"`
	PrecioNoche   float64         `json:"precio_noche"`
	Calificacion  sql.NullFloat64 `json:"calificacion_promedio"`
}

/*
type Resena struct {
	Cliente      string    `json:"cliente"`
	Calificacion int       `json:"calificacion"`
	Comentario   string    `json:"comentario"`
	Fecha        time.Time `json:"fecha"`
	Respuesta    *string   `json:"respuesta,omitempty"`
}

type Aerolinea struct {
	ID      int      `json:"id"`
	Nombre  string   `json:"nombre"`
	Rating  float64  `json:"rating"`
	Resenas []Resena `json:"resenas"`
}
*/

type ClienteNotificacion struct {
	Email    string
	Nombre   string
	Apellido string
}

func ProcesarCSV(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		fileHeader, err := c.FormFile("file")
		if err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "Archivo CSV no encontrado")
		}

		file, err := fileHeader.Open()
		if err != nil {
			return fiber.NewError(fiber.StatusInternalServerError, "No se pudo abrir el archivo")
		}
		defer file.Close()

		reader := csv.NewReader(file)
		reader.TrimLeadingSpace = true

		var vuelosRedondos = make(map[string][]map[string]string)
		var vuelosSencillos []map[string]string
		linea := 0

		for {
			record, err := reader.Read()
			if err == io.EOF {
				break
			}
			if err != nil {
				return fiber.NewError(fiber.StatusBadRequest, "Error leyendo CSV")
			}

			linea++
			if linea == 1 && strings.ToLower(record[0]) == "id_aerolinea" {
				continue
			}

			if len(record) != 8 {
				return fiber.NewError(fiber.StatusBadRequest, fmt.Sprintf("CSV invalido en linea %d, numero de columnas incorrecto", linea))
			}

			vuelo := map[string]string{
				"id_aerolinea":  record[0],
				"origen":        record[1],
				"destino":       record[2],
				"fecha_salida":  record[3],
				"fecha_llegada": record[4],
				"precio":        record[5],
				"estado":        record[6],
				"grupo_vuelo":   record[7],
			}

			if vuelo["grupo_vuelo"] != "" {
				vuelosRedondos[vuelo["grupo_vuelo"]] = append(vuelosRedondos[vuelo["grupo_vuelo"]], vuelo)
			} else {
				vuelosSencillos = append(vuelosSencillos, vuelo)
			}
		}

		tx, err := (*db).Begin()
		if err != nil {
			return fiber.NewError(fiber.StatusInternalServerError, "Error iniciando transaccion")
		}
		defer tx.Rollback()

		insertQuery := `
			INSERT INTO vuelos (
				id_aerolinea,
				origen,
				destino,
				fecha_salida,
				fecha_llegada,
				precio,
				estado,
				id_vuelo_regreso
			)
			VALUES (@p1, @p2, @p3, @p4, @p5, @p6, @p7, @p8);
			SELECT CAST(SCOPE_IDENTITY() AS INT);
		`

		stmt, err := tx.Prepare(insertQuery)
		if err != nil {
			return fiber.NewError(fiber.StatusInternalServerError, "Error preparando insercion")
		}
		defer stmt.Close()

		insertados := 0

		for _, pareja := range vuelosRedondos {
			if len(pareja) != 2 {
				return fiber.NewError(fiber.StatusBadRequest, "Vuelos redondos deben venir en pares")
			}

			idAerolinea1, _ := strconv.Atoi(pareja[0]["id_aerolinea"])
			precio1, _ := strconv.ParseFloat(pareja[0]["precio"], 64)
			estado1 := strings.ToUpper(strings.TrimSpace(pareja[0]["estado"]))
			if !EstadoValido(estado1) {
				return fiber.NewError(fiber.StatusBadRequest, "estado inválido en vuelo redondo")
			}

			idAerolinea2, _ := strconv.Atoi(pareja[1]["id_aerolinea"])
			precio2, _ := strconv.ParseFloat(pareja[1]["precio"], 64)
			estado2 := strings.ToUpper(strings.TrimSpace(pareja[1]["estado"]))
			if !EstadoValido(estado2) {
				return fiber.NewError(fiber.StatusBadRequest, "estado inválido en vuelo redondo")
			}

			var id1 int
			err = stmt.QueryRow(
				idAerolinea1,
				pareja[0]["origen"],
				pareja[0]["destino"],
				pareja[0]["fecha_salida"],
				pareja[0]["fecha_llegada"],
				precio1,
				estado1,
				nil,
			).Scan(&id1)
			if err != nil {
				return fiber.NewError(fiber.StatusInternalServerError, fmt.Sprintf("Error insertando vuelo redondo 1: %v", err))
			}

			var id2 int
			err = stmt.QueryRow(
				idAerolinea2,
				pareja[1]["origen"],
				pareja[1]["destino"],
				pareja[1]["fecha_salida"],
				pareja[1]["fecha_llegada"],
				precio2,
				estado2,
				id1,
			).Scan(&id2)
			if err != nil {
				return fiber.NewError(fiber.StatusInternalServerError, fmt.Sprintf("Error insertando vuelo redondo 2: %v", err))
			}

			_, err = tx.Exec("UPDATE vuelos SET id_vuelo_regreso = @p1 WHERE id_vuelo = @p2", id2, id1)
			if err != nil {
				return fiber.NewError(fiber.StatusInternalServerError, "Error actualizando vuelo de regreso")
			}

			insertados += 2
		}

		for _, v := range vuelosSencillos {
			idAerolinea, _ := strconv.Atoi(v["id_aerolinea"])
			precio, _ := strconv.ParseFloat(v["precio"], 64)
			estado := strings.ToUpper(strings.TrimSpace(v["estado"]))
			if !EstadoValido(estado) {
				return fiber.NewError(fiber.StatusBadRequest, "estado inválido en vuelo sencillo")
			}

			_, err := stmt.Exec(
				idAerolinea,
				v["origen"],
				v["destino"],
				v["fecha_salida"],
				v["fecha_llegada"],
				precio,
				estado,
				nil,
			)
			if err != nil {
				return fiber.NewError(fiber.StatusInternalServerError, fmt.Sprintf("Error insertando vuelo sencillo: %v", err))
			}

			insertados++
		}

		if err := tx.Commit(); err != nil {
			return fiber.NewError(fiber.StatusInternalServerError, "Error confirmando transacción")
		}

		return c.Status(fiber.StatusCreated).JSON(fiber.Map{
			"mensaje":    "CSV procesado correctamente",
			"insertados": insertados,
		})
	}
}

func RegistrarVuelos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		var vuelos []Vuelo

		if err := c.BodyParser(&vuelos); err != nil {
			var vuelo Vuelo
			if err2 := c.BodyParser(&vuelo); err2 != nil {
				return fiber.NewError(fiber.StatusBadRequest, "JSON invalido")
			}
			vuelos = append(vuelos, vuelo)
		}

		if len(vuelos) == 0 {
			return fiber.NewError(fiber.StatusBadRequest, "No se recibieron vuelos")
		}

		tx, err := (*db).Begin()
		if err != nil {
			return fiber.NewError(fiber.StatusInternalServerError, "Error iniciando transaccion")
		}
		defer tx.Rollback()

		insertQuery := `
			INSERT INTO vuelos (
				id_aerolinea,
				origen,
				destino,
				fecha_salida,
				fecha_llegada,
				precio,
				estado,
				id_vuelo_regreso
			)
			VALUES (@p1,@p2,@p3,@p4,@p5,@p6,@p7,@p8);
			SELECT CAST(SCOPE_IDENTITY() AS INT);
		`

		stmt, err := tx.Prepare(insertQuery)
		if err != nil {
			return fiber.NewError(fiber.StatusInternalServerError, "Error preparando insercion")
		}
		defer stmt.Close()

		insertados := 0

		if len(vuelos) == 1 {
			v := vuelos[0]
			if !EstadoValido(strings.ToUpper(v.Estado)) {
				return fiber.NewError(fiber.StatusBadRequest, "estado invalido")
			}

			_, err := stmt.Exec(
				v.IDAerolinea,
				v.Origen,
				v.Destino,
				v.FechaSalida,
				v.FechaLlegada,
				v.Precio,
				strings.ToUpper(v.Estado),
				nil,
			)
			if err != nil {
				return fiber.NewError(fiber.StatusInternalServerError, "Error insertando vuelo sencillo")
			}
			insertados = 1
		} else if len(vuelos) == 2 {
			v1 := vuelos[0]
			v2 := vuelos[1]

			if !EstadoValido(strings.ToUpper(v1.Estado)) || !EstadoValido(strings.ToUpper(v2.Estado)) {
				return fiber.NewError(fiber.StatusBadRequest, "estado invalido")
			}

			var id1 int
			err := stmt.QueryRow(
				v1.IDAerolinea,
				v1.Origen,
				v1.Destino,
				v1.FechaSalida,
				v1.FechaLlegada,
				v1.Precio,
				strings.ToUpper(v1.Estado),
				nil,
			).Scan(&id1)
			if err != nil {
				return fiber.NewError(fiber.StatusInternalServerError, "Error insertando primer vuelo redondo")
			}

			var id2 int
			err = stmt.QueryRow(
				v2.IDAerolinea,
				v2.Origen,
				v2.Destino,
				v2.FechaSalida,
				v2.FechaLlegada,
				v2.Precio,
				strings.ToUpper(v2.Estado),
				id1,
			).Scan(&id2)
			if err != nil {
				return fiber.NewError(fiber.StatusInternalServerError, "Error insertando segundo vuelo redondo")
			}

			_, err = tx.Exec("UPDATE vuelos SET id_vuelo_regreso = @p1 WHERE id_vuelo = @p2", id2, id1)
			if err != nil {
				return fiber.NewError(fiber.StatusInternalServerError, "Error actualizando vuelo de regreso")
			}

			insertados = 2
		} else {
			return fiber.NewError(fiber.StatusBadRequest, "Solo se pueden registrar 1 o 2 vuelos a la vez")
		}

		if err := tx.Commit(); err != nil {
			return fiber.NewError(fiber.StatusInternalServerError, "Error confirmando transacción")
		}

		return c.Status(fiber.StatusCreated).JSON(fiber.Map{
			"mensaje":    "Vuelos registrados correctamente",
			"insertados": insertados,
		})
	}
}

func ObtenerVuelos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		origen := c.Query("origen")
		destino := c.Query("destino")
		fecha := c.Query("fecha")
		idAerolinea := c.Query("id_aerolinea")
		redondo := c.Query("redondo")
		horaDespegue := c.Query("hora_despegue")
		precioMin := c.Query("precio_min")
		precioMax := c.Query("precio_max")
		tiempoMin := c.Query("tiempo_viaje_min")
		tiempoMax := c.Query("tiempo_viaje_max")
		calificacionMin := c.Query("calificacion_min")
		calificacionMax := c.Query("calificacion_max")

		query := `
			SELECT v.id_vuelo, v.id_aerolinea, v.origen, v.destino,
				   v.fecha_salida, v.fecha_llegada, v.precio, v.estado,
				   v.id_vuelo_regreso,
				   AVG(r.calificacion) as calificacion_promedio
			FROM vuelos v
			LEFT JOIN aerolineas a ON a.id_aerolinea = v.id_aerolinea
			LEFT JOIN resenas r ON r.id_referenciado = a.id_aerolinea AND r.tipo='AEROLINEA'
			WHERE 1=1
		`

		args := []interface{}{}

		if origen != "" {
			query += " AND v.origen LIKE @origen"
			args = append(args, sql.Named("origen", "%"+origen+"%"))
		}
		if destino != "" {
			query += " AND v.destino LIKE @destino"
			args = append(args, sql.Named("destino", "%"+destino+"%"))
		}
		if fecha != "" {
			query += " AND CAST(v.fecha_salida AS DATE) = @fecha"
			args = append(args, sql.Named("fecha", fecha))
		}
		if idAerolinea != "" {
			query += " AND v.id_aerolinea = @idAerolinea"
			args = append(args, sql.Named("idAerolinea", idAerolinea))
		}
		if redondo != "" {
			if redondo == "true" {
				query += " AND v.id_vuelo_regreso IS NOT NULL"
			} else if redondo == "false" {
				query += " AND v.id_vuelo_regreso IS NULL"
			}
		}
		if horaDespegue != "" {
			query += " AND CONVERT(VARCHAR(5), v.fecha_salida, 108) = @horaDespegue"
			args = append(args, sql.Named("horaDespegue", horaDespegue))
		}
		if precioMin != "" {
			query += " AND v.precio >= @precioMin"
			args = append(args, sql.Named("precioMin", precioMin))
		}
		if precioMax != "" {
			query += " AND v.precio <= @precioMax"
			args = append(args, sql.Named("precioMax", precioMax))
		}
		if tiempoMin != "" {
			query += " AND DATEDIFF(MINUTE, v.fecha_salida, v.fecha_llegada) >= @tiempoMin"
			args = append(args, sql.Named("tiempoMin", tiempoMin))
		}
		if tiempoMax != "" {
			query += " AND DATEDIFF(MINUTE, v.fecha_salida, v.fecha_llegada) <= @tiempoMax"
			args = append(args, sql.Named("tiempoMax", tiempoMax))
		}

		query += `
			GROUP BY v.id_vuelo, v.id_aerolinea, v.origen, v.destino, v.fecha_salida, 
					 v.fecha_llegada, v.precio, v.estado, v.id_vuelo_regreso
		`

		havingClauses := []string{}
		if calificacionMin != "" {
			havingClauses = append(havingClauses, "AVG(r.calificacion) >= @calMin")
			args = append(args, sql.Named("calMin", calificacionMin))
		}
		if calificacionMax != "" {
			havingClauses = append(havingClauses, "AVG(r.calificacion) <= @calMax")
			args = append(args, sql.Named("calMax", calificacionMax))
		}
		if len(havingClauses) > 0 {
			query += " HAVING " + strings.Join(havingClauses, " AND ")
		}

		rows, err := (*db).Query(query, args...)
		if err != nil {
			return fiber.NewError(fiber.StatusInternalServerError, "Error ejecutando query: "+err.Error())
		}
		defer rows.Close()

		var vuelos []Vuelo
		for rows.Next() {
			var v Vuelo
			var calProm sql.NullFloat64
			err := rows.Scan(
				&v.IDVuelo,
				&v.IDAerolinea,
				&v.Origen,
				&v.Destino,
				&v.FechaSalida,
				&v.FechaLlegada,
				&v.Precio,
				&v.Estado,
				&v.IDVueloRegreso,
				&calProm,
			)
			if err != nil {
				return fiber.NewError(fiber.StatusInternalServerError, "Error leyendo datos de vuelos: "+err.Error())
			}
			vuelos = append(vuelos, v)
		}

		return c.Status(fiber.StatusOK).JSON(vuelos)
	}
}

func SugerirAlojamientosPorVuelo(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		var req VueloSugerencia
		if err := c.BodyParser(&req); err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "JSON inválido")
		}

		if req.IDVuelo <= 0 {
			return fiber.NewError(fiber.StatusBadRequest, "id_vuelo inválido")
		}

		var destino string
		err := (*db).QueryRow(`
			SELECT destino
			FROM vuelos
			WHERE id_vuelo = @idVuelo
		`, sql.Named("idVuelo", req.IDVuelo)).Scan(&destino)

		if err == sql.ErrNoRows {
			return fiber.NewError(fiber.StatusNotFound, "Vuelo no encontrado")
		}
		if err != nil {
			return fiber.NewError(fiber.StatusInternalServerError, "Error obteniendo vuelo")
		}

		query := `
			SELECT TOP 3
				a.id_alojamiento,
				a.nombre,
				a.destino,
				a.precio_noche,
				AVG(r.calificacion) AS calificacion_promedio
			FROM alojamientos a
			LEFT JOIN resenas r 
				ON r.id_referenciado = a.id_alojamiento
				AND r.tipo = 'ALOJAMIENTO'
			WHERE a.destino = @destino
			  AND a.estado = 'ACTIVO'
			GROUP BY a.id_alojamiento, a.nombre, a.destino, a.precio_noche
			ORDER BY AVG(r.calificacion) DESC
		`

		rows, err := (*db).Query(query, sql.Named("destino", destino))
		if err != nil {
			return fiber.NewError(fiber.StatusInternalServerError, "Error obteniendo alojamientos")
		}
		defer rows.Close()

		var alojamientos []AlojamientoSugerido

		for rows.Next() {
			var a AlojamientoSugerido
			err := rows.Scan(
				&a.IDAlijamiento,
				&a.Nombre,
				&a.Destino,
				&a.PrecioNoche,
				&a.Calificacion,
			)
			if err != nil {
				return fiber.NewError(fiber.StatusInternalServerError, "Error leyendo alojamientos")
			}
			alojamientos = append(alojamientos, a)
		}

		return c.Status(fiber.StatusOK).JSON(fiber.Map{
			"vuelo_id":     req.IDVuelo,
			"destino":      destino,
			"alojamientos": alojamientos,
		})
	}
}

func WebSocketVuelos(db **sql.DB) fiber.Handler {
	return websocket.New(func(c *websocket.Conn) {

		go func() {
			for {
				if _, _, err := c.ReadMessage(); err != nil {
					return
				}
			}
		}()

		fechaInicioStr := c.Query("fecha_inicio")
		fechaFinStr := c.Query("fecha_fin")

		if fechaInicioStr == "" || fechaFinStr == "" {
			c.WriteMessage(websocket.TextMessage,
				[]byte(`{"error":"Debe enviar fecha_inicio y fecha_fin"}`))
			return
		}

		fechaInicio, err := time.Parse("2006-01-02", fechaInicioStr)
		if err != nil {
			c.WriteMessage(websocket.TextMessage,
				[]byte(`{"error":"fecha_inicio invalida"}`))
			return
		}

		fechaFin, err := time.Parse("2006-01-02", fechaFinStr)
		if err != nil {
			c.WriteMessage(websocket.TextMessage,
				[]byte(`{"error":"fecha_fin invalida"}`))
			return
		}

		ticker := time.NewTicker(3 * time.Second)
		defer ticker.Stop()

		for range ticker.C {

			rows, err := (*db).Query(`
				SELECT 
					v.id_vuelo,
					v.id_vuelo_regreso,
					v.origen,
					v.destino,
					v.fecha_salida,
					v.fecha_llegada,
					v.precio,
					v.estado,
					a.id_aerolinea,
					a.nombre_compania,
					ISNULL(AVG(CAST(r.calificacion AS FLOAT)), 0) AS rating_aerolinea
				FROM vuelos v
				JOIN aerolineas a 
					ON a.id_aerolinea = v.id_aerolinea
				LEFT JOIN resenas r 
					ON r.tipo = 'AEROLINEA'
					AND r.id_referenciado = a.id_aerolinea
				WHERE 
					v.fecha_salida BETWEEN @inicio AND @fin
					AND DATEDIFF(HOUR, GETDATE(), v.fecha_salida) >= 24
					AND v.estado <> 'CANCELADO'
				GROUP BY 
					v.id_vuelo,
					v.id_vuelo_regreso,
					v.origen,
					v.destino,
					v.fecha_salida,
					v.fecha_llegada,
					v.precio,
					v.estado,
					a.id_aerolinea,
					a.nombre_compania
			`,
				sql.Named("inicio", fechaInicio),
				sql.Named("fin", fechaFin),
			)

			if err != nil {
				return
			}

			var vuelos []map[string]interface{}

			for rows.Next() {

				var (
					idVuelo        int
					idVueloRegreso sql.NullInt64
					origen         string
					destino        string
					salida         time.Time
					llegada        time.Time
					precio         float64
					estado         string
					idAerolinea    int
					aerolinea      string
					ratingAer      float64
				)

				rows.Scan(
					&idVuelo,
					&idVueloRegreso,
					&origen,
					&destino,
					&salida,
					&llegada,
					&precio,
					&estado,
					&idAerolinea,
					&aerolinea,
					&ratingAer,
				)

				resAerRows, _ := (*db).Query(`
					SELECT TOP 3
						r.calificacion,
						r.comentario,
						r.fecha,
						r.respuesta,
						r.fecha_respuesta,
						c.nombre,
						c.apellido
					FROM resenas r
					JOIN clientes c ON c.id_cliente = r.id_cliente
					WHERE r.tipo = 'AEROLINEA'
					  AND r.id_referenciado = @id
					ORDER BY r.fecha DESC
				`, sql.Named("id", idAerolinea))

				var resenasAer []map[string]interface{}

				for resAerRows.Next() {
					var (
						cal       int
						com       string
						f         time.Time
						resp      sql.NullString
						fechaResp sql.NullTime
						n, a      string
					)

					resAerRows.Scan(
						&cal,
						&com,
						&f,
						&resp,
						&fechaResp,
						&n,
						&a,
					)

					resenasAer = append(resenasAer, map[string]interface{}{
						"cliente":      n + " " + a,
						"calificacion": cal,
						"comentario":   com,
						"fecha":        f,
						"respuesta": func() interface{} {
							if resp.Valid {
								return resp.String
							}
							return nil
						}(),
						"fecha_respuesta": func() interface{} {
							if fechaResp.Valid {
								return fechaResp.Time
							}
							return nil
						}(),
					})
				}
				resAerRows.Close()

				alojRows, _ := (*db).Query(`
					SELECT TOP 3
						al.id_alojamiento,
						al.nombre,
						al.precio_noche,
						ISNULL(AVG(CAST(r.calificacion AS FLOAT)),0) AS rating
					FROM alojamientos al
					LEFT JOIN resenas r
						ON r.tipo = 'ALOJAMIENTO'
						AND r.id_referenciado = al.id_alojamiento
					WHERE al.destino = @destino
					  AND al.estado = 'ACTIVO'
					GROUP BY al.id_alojamiento, al.nombre, al.precio_noche
					ORDER BY rating DESC
				`, sql.Named("destino", destino))

				var alojamientos []map[string]interface{}

				for alojRows.Next() {
					var (
						idA     int
						nom     string
						precioN float64
						rating  float64
					)

					alojRows.Scan(&idA, &nom, &precioN, &rating)

					alojamientos = append(alojamientos, map[string]interface{}{
						"id":           idA,
						"nombre":       nom,
						"precio_noche": precioN,
						"rating":       rating,
					})
				}
				alojRows.Close()

				vuelos = append(vuelos, map[string]interface{}{
					"id_vuelo": idVuelo,
					"id_vuelo_regreso": func() interface{} {
						if idVueloRegreso.Valid {
							return idVueloRegreso.Int64
						}
						return nil
					}(),
					"origen":        origen,
					"destino":       destino,
					"fecha_salida":  salida,
					"fecha_llegada": llegada,
					"precio":        precio,
					"aerolinea": map[string]interface{}{
						"id":      idAerolinea,
						"nombre":  aerolinea,
						"rating":  ratingAer,
						"resenas": resenasAer,
					},
					"sugerencias_alojamiento": alojamientos,
				})
			}

			rows.Close()

			payload, _ := json.Marshal(map[string]interface{}{
				"actualizado": time.Now(),
				"vuelos":      vuelos,
			})

			c.WriteMessage(websocket.TextMessage, payload)
		}
	})
}

func ObtenerVuelosPorID(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idAerolinea := c.Query("id_aerolinea")
		if idAerolinea == "" {
			return fiber.NewError(
				fiber.StatusBadRequest,
				"id_aerolinea es requerido",
			)
		}

		rows, err := (*db).Query(`
			SELECT 
				id_vuelo,
				id_aerolinea,
				origen,
				destino,
				CONVERT(VARCHAR, fecha_salida, 126) AS fecha_salida,
				CONVERT(VARCHAR, fecha_llegada, 126) AS fecha_llegada,
				precio,
				estado,
				id_vuelo_regreso
			FROM vuelos
			WHERE id_aerolinea = @idAerolinea
			ORDER BY fecha_salida
		`,
			sql.Named("idAerolinea", idAerolinea),
		)

		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"Error consultando vuelos: "+err.Error(),
			)
		}
		defer rows.Close()

		var vuelos []Vuelo

		for rows.Next() {
			var v Vuelo
			var idRegreso sql.NullInt64

			err := rows.Scan(
				&v.IDVuelo,
				&v.IDAerolinea,
				&v.Origen,
				&v.Destino,
				&v.FechaSalida,
				&v.FechaLlegada,
				&v.Precio,
				&v.Estado,
				&idRegreso,
			)
			if err != nil {
				return fiber.NewError(
					fiber.StatusInternalServerError,
					"Error leyendo vuelo: "+err.Error(),
				)
			}

			if idRegreso.Valid {
				val := int(idRegreso.Int64)
				v.IDVueloRegreso = &val
			} else {
				v.IDVueloRegreso = nil
			}

			vuelos = append(vuelos, v)
		}

		return c.Status(fiber.StatusOK).JSON(vuelos)
	}
}

func EditarVuelo(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		var body struct {
			IdVuelo      int       `json:"id_vuelo"`
			Origen       string    `json:"origen"`
			Destino      string    `json:"destino"`
			FechaSalida  time.Time `json:"fecha_salida"`
			FechaLlegada time.Time `json:"fecha_llegada"`
			Precio       float64   `json:"precio"`
		}

		if err := c.BodyParser(&body); err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "Datos inválidos")
		}

		_, err := (*db).Exec(`
			UPDATE vuelos
			SET origen = @origen,
			    destino = @destino,
			    fecha_salida = @salida,
			    fecha_llegada = @llegada,
			    precio = @precio
			WHERE id_vuelo = @id
		`,
			sql.Named("origen", body.Origen),
			sql.Named("destino", body.Destino),
			sql.Named("salida", body.FechaSalida),
			sql.Named("llegada", body.FechaLlegada),
			sql.Named("precio", body.Precio),
			sql.Named("id", body.IdVuelo),
		)

		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"No se pudo editar el vuelo",
			)
		}

		clientes, err := ObtenerClientesPorVuelo(*db, body.IdVuelo)
		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"No se pudieron obtener los clientes del vuelo",
			)
		}

		for _, cliente := range clientes {

			asunto := "Actualización de información de su vuelo"

			mensaje := fmt.Sprintf(
				`Estimado/a %s %s,

				Le informamos que los datos de su vuelo han sido modificados.

				Información actualizada del vuelo:
				- Origen: %s
				- Destino: %s
				- Fecha y hora de salida: %s
				- Fecha y hora de llegada: %s
				- Precio: Q%.2f

				Le recomendamos ingresar a la plataforma para revisar los detalles.

				Saludos cordiales.`,
				cliente.Nombre,
				cliente.Apellido,
				body.Origen,
				body.Destino,
				body.FechaSalida.Format("02/01/2006 15:04"),
				body.FechaLlegada.Format("02/01/2006 15:04"),
				body.Precio,
			)

			_ = utils.EnviarCorreo(cliente.Email, asunto, mensaje)
		}

		return c.JSON(fiber.Map{
			"mensaje": "Vuelo actualizado y clientes notificados correctamente",
		})
	}
}

func EliminarVuelo(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idVuelo, err := c.ParamsInt("id_vuelo")
		if err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "ID inválido")
		}

		_, err = (*db).Exec(`
			UPDATE vuelos
			SET estado = 'CANCELADO'
			WHERE id_vuelo = @id
		`, sql.Named("id", idVuelo))

		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"No se pudo cancelar el vuelo",
			)
		}

		clientes, err := ObtenerClientesPorVuelo(*db, idVuelo)
		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"No se pudieron obtener los clientes del vuelo",
			)
		}

		for _, cliente := range clientes {

			asunto := "Cancelación de su vuelo"

			mensaje := fmt.Sprintf(
				`Estimado/a %s %s,

				Le informamos que su vuelo ha sido CANCELADO.

				Lamentamos los inconvenientes ocasionados.
				Le recomendamos ingresar a la plataforma para revisar opciones de reprogramación o reembolso.

				Saludos cordiales.`,
				cliente.Nombre,
				cliente.Apellido,
			)

			_ = utils.EnviarCorreo(cliente.Email, asunto, mensaje)
		}

		return c.JSON(fiber.Map{
			"mensaje": "Vuelo cancelado y clientes notificados correctamente",
		})
	}
}

func AtrasarVuelo(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		var body struct {
			IdVuelo           int    `json:"id_vuelo"`
			NuevaFechaSalida  string `json:"nueva_fecha_salida"`
			NuevaFechaLlegada string `json:"nueva_fecha_llegada"`
		}

		if err := c.BodyParser(&body); err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "Datos inválidos")
		}

		layout := "2006-01-02 15:04:05"

		fechaSalida, err := time.Parse(layout, body.NuevaFechaSalida)
		if err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "Formato inválido de fecha de salida")
		}

		fechaLlegada, err := time.Parse(layout, body.NuevaFechaLlegada)
		if err != nil {
			return fiber.NewError(fiber.StatusBadRequest, "Formato inválido de fecha de llegada")
		}

		_, err = (*db).Exec(`
			UPDATE vuelos
			SET fecha_salida = @salida,
			    fecha_llegada = @llegada,
			    estado = 'RETRASADO'
			WHERE id_vuelo = @id
		`,
			sql.Named("salida", fechaSalida),
			sql.Named("llegada", fechaLlegada),
			sql.Named("id", body.IdVuelo),
		)

		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"No se pudo atrasar el vuelo",
			)
		}

		clientes, err := ObtenerClientesPorVuelo(*db, body.IdVuelo)
		if err != nil {
			return fiber.NewError(
				fiber.StatusInternalServerError,
				"No se pudieron obtener los clientes del vuelo",
			)
		}

		for _, cliente := range clientes {

			asunto := "Notificación de atraso en su vuelo"

			mensaje := fmt.Sprintf(
				`Estimado/a %s %s,
				Le informamos que su vuelo ha sufrido un atraso.

				Nuevos horarios:
				- Fecha y hora de salida: %s
				- Fecha y hora de llegada: %s

				Lamentamos los inconvenientes ocasionados y agradecemos su comprensión.

				Saludos.`,
				cliente.Nombre,
				cliente.Apellido,
				fechaSalida.Format("02/01/2006 15:04"),
				fechaLlegada.Format("02/01/2006 15:04"),
			)

			_ = utils.EnviarCorreo(cliente.Email, asunto, mensaje)
		}

		return c.JSON(fiber.Map{
			"mensaje": "Vuelo atrasado y clientes notificados correctamente",
		})
	}
}

func ObtenerClientesPorVuelo(db *sql.DB, idVuelo int) ([]ClienteNotificacion, error) {

	rows, err := db.Query(`
		SELECT DISTINCT
			u.email,
			c.nombre,
			c.apellido
		FROM detalle_reserva_vuelo drv
		JOIN reservas r ON r.id_reserva = drv.id_reserva
		JOIN clientes c ON c.id_cliente = r.id_cliente
		JOIN usuarios u ON u.id_usuario = c.id_cliente
		WHERE drv.id_vuelo = @id_vuelo
		  AND r.estado = 'CONFIRMADA'
	`, sql.Named("id_vuelo", idVuelo))

	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var clientes []ClienteNotificacion

	for rows.Next() {
		var c ClienteNotificacion
		if err := rows.Scan(&c.Email, &c.Nombre, &c.Apellido); err != nil {
			return nil, err
		}
		clientes = append(clientes, c)
	}

	return clientes, nil
}

func EstadoValido(e string) bool {
	switch e {
	case "PROGRAMADO", "RETRASADO", "CANCELADO":
		return true
	default:
		return false
	}
}
