package alojamientos

import (
	"database/sql"
	"strconv"

	"github.com/gofiber/fiber/v2"
)

func CrearAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		var body struct {
			IdSocio     int      `json:"id_socio"`
			Nombre      string   `json:"nombre"`
			Destino     string   `json:"destino"`
			Capacidad   int      `json:"capacidad"`
			PrecioNoche float64  `json:"precio_noche"`
			Descripcion string   `json:"descripcion"`
			Fotos       []string `json:"fotos"`
		}

		if err := c.BodyParser(&body); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		/* VALIDACIONES */
		if body.IdSocio <= 0 ||
			body.Nombre == "" ||
			body.Destino == "" ||
			body.Capacidad <= 0 ||
			body.PrecioNoche <= 0 {

			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Campos obligatorios incompletos o inválidos",
			})
		}

		if len(body.Fotos) < 5 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Debe subir al menos 5 fotos",
			})
		}

		/* TRANSACCIÓN */
		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer tx.Rollback()

		/* INSERT ALOJAMIENTO + OBTENER ID (SQL SERVER) */
		var idAlojamiento int

		err = tx.QueryRow(`
			INSERT INTO alojamientos
				(id_socio, nombre, destino, capacidad, precio_noche, descripcion, estado)
			OUTPUT INSERTED.id_alojamiento
			VALUES
				(@id_socio, @nombre, @destino, @capacidad, @precio, @descripcion, 'ACTIVO')
		`,
			sql.Named("id_socio", body.IdSocio),
			sql.Named("nombre", body.Nombre),
			sql.Named("destino", body.Destino),
			sql.Named("capacidad", body.Capacidad),
			sql.Named("precio", body.PrecioNoche),
			sql.Named("descripcion", body.Descripcion),
		).Scan(&idAlojamiento)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		/* INSERT FOTOS */
		for _, url := range body.Fotos {

			if url == "" {
				continue
			}

			_, err := tx.Exec(`
				INSERT INTO fotos_alojamiento (id_alojamiento, url_foto)
				VALUES (@id, @url)
			`,
				sql.Named("id", idAlojamiento),
				sql.Named("url", url),
			)

			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al guardar fotos",
				})
			}
		}

		/* COMMIT */
		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al confirmar la transacción",
			})
		}

		return c.Status(201).JSON(fiber.Map{
			"success":        true,
			"message":        "Alojamiento creado correctamente",
			"id_alojamiento": idAlojamiento,
			"fotos":          len(body.Fotos),
		})
	}
}
func ActualizarAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idStr := c.Params("id_alojamiento")
		id, err := strconv.Atoi(idStr)
		if err != nil || id <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID inválido",
			})
		}

		var body struct {
			Nombre      string   `json:"nombre"`
			Destino     string   `json:"destino"`
			Capacidad   int      `json:"capacidad"`
			PrecioNoche float64  `json:"precio_noche"`
			Descripcion string   `json:"descripcion"`
			Fotos       []string `json:"fotos"`
		}

		if err := c.BodyParser(&body); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		if body.Nombre == "" || body.Destino == "" ||
			body.Capacidad <= 0 || body.PrecioNoche <= 0 {

			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos incompletos o inválidos",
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

		result, err := tx.Exec(`
			UPDATE alojamientos
			SET nombre = @nombre,
			    destino = @destino,
			    capacidad = @capacidad,
			    precio_noche = @precio,
			    descripcion = @descripcion
			WHERE id_alojamiento = @id
		`,
			sql.Named("nombre", body.Nombre),
			sql.Named("destino", body.Destino),
			sql.Named("capacidad", body.Capacidad),
			sql.Named("precio", body.PrecioNoche),
			sql.Named("descripcion", body.Descripcion),
			sql.Named("id", id),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		rows, _ := result.RowsAffected()
		if rows == 0 {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Alojamiento no encontrado",
			})
		}

		if body.Fotos != nil {

			if len(body.Fotos) < 5 {
				return c.Status(400).JSON(fiber.Map{
					"success": false,
					"message": "Debe subir al menos 5 fotos",
				})
			}

			_, err = tx.Exec(`
				DELETE FROM fotos_alojamiento
				WHERE id_alojamiento = @id
			`, sql.Named("id", id))

			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al eliminar fotos anteriores",
				})
			}

			for _, url := range body.Fotos {
				if url == "" {
					continue
				}

				_, err := tx.Exec(`
					INSERT INTO fotos_alojamiento (id_alojamiento, url_foto)
					VALUES (@id, @url)
				`,
					sql.Named("id", id),
					sql.Named("url", url),
				)

				if err != nil {
					return c.Status(500).JSON(fiber.Map{
						"success": false,
						"message": "Error al guardar nuevas fotos",
					})
				}
			}
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al confirmar la transacción",
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Alojamiento y fotos actualizados correctamente",
		})
	}
}

func EliminarAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idStr := c.Params("id_alojamiento")
		id, err := strconv.Atoi(idStr)
		if err != nil || id <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID inválido",
			})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}
		defer tx.Rollback()

		_, err = tx.Exec(`
			DELETE FROM fotos_alojamiento
			WHERE id_alojamiento = @id
		`, sql.Named("id", id))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al eliminar fotos"})
		}

		result, err := tx.Exec(`
			DELETE FROM alojamientos
			WHERE id_alojamiento = @id
		`, sql.Named("id", id))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al eliminar alojamiento"})
		}

		rows, _ := result.RowsAffected()
		if rows == 0 {
			return c.Status(404).JSON(fiber.Map{"success": false, "message": "Alojamiento no encontrado"})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al confirmar eliminación"})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Alojamiento eliminado correctamente",
		})
	}
}
func OcultarAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		id := c.Params("id_alojamiento")

		_, err := (*db).Exec(`
			UPDATE alojamientos
			SET estado = 'OCULTO'
			WHERE id_alojamiento = @id
		`, sql.Named("id", id))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		return c.JSON(fiber.Map{"success": true})
	}
}

func ActivarAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		id := c.Params("id_alojamiento")

		_, err := (*db).Exec(`
			UPDATE alojamientos
			SET estado = 'ACTIVO'
			WHERE id_alojamiento = @id
		`, sql.Named("id", id))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		return c.JSON(fiber.Map{"success": true})
	}
}
func ObtenerAlojamientosSocio(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idSocio := c.Params("id_socio")

		rows, err := (*db).Query(`
			SELECT 
				a.id_alojamiento,
				a.nombre,
				a.destino,
				a.capacidad,
				a.precio_noche,
				a.estado,
				a.descripcion,
				f.id_foto,
				f.url_foto
			FROM alojamientos a
			LEFT JOIN fotos_alojamiento f 
				ON a.id_alojamiento = f.id_alojamiento
			WHERE a.id_socio = @id
			ORDER BY a.id_alojamiento
		`, sql.Named("id", idSocio))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}
		defer rows.Close()

		// Mapa para agrupar alojamientos
		alojamientos := make(map[int]fiber.Map)

		for rows.Next() {
			var (
				id, capacidad                        int
				nombre, destino, estado, descripcion string
				precio                               float64
				idFoto                               sql.NullInt64
				urlFoto                              sql.NullString
			)

			rows.Scan(
				&id, &nombre, &destino,
				&capacidad, &precio, &estado, &descripcion,
				&idFoto, &urlFoto,
			)

			// Si no existe, lo creamos
			if _, exists := alojamientos[id]; !exists {
				alojamientos[id] = fiber.Map{
					"id_alojamiento": id,
					"nombre":         nombre,
					"destino":        destino,
					"capacidad":      capacidad,
					"precio_noche":   precio,
					"estado":         estado,
					"descripcion":    descripcion,
					"fotos":          []fiber.Map{},
				}
			}

			// Agregar foto si existe
			if idFoto.Valid {
				alojamientos[id]["fotos"] = append(
					alojamientos[id]["fotos"].([]fiber.Map),
					fiber.Map{
						"id_foto":  idFoto.Int64,
						"url_foto": urlFoto.String,
					},
				)
			}
		}

		// Convertir mapa a slice
		var lista []fiber.Map
		for _, alojamiento := range alojamientos {
			lista = append(lista, alojamiento)
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    lista,
		})
	}
}

func ObtenerTodosAlojamientos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		rows, err := (*db).Query(`
			SELECT 
				a.id_alojamiento,
				a.id_socio,
				a.nombre,
				a.destino,
				a.capacidad,
				a.precio_noche,
				a.descripcion,
				a.estado,
				f.id_foto,
				f.url_foto
			FROM alojamientos a
			LEFT JOIN fotos_alojamiento f 
				ON a.id_alojamiento = f.id_alojamiento
			ORDER BY a.id_alojamiento
		`)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}
		defer rows.Close()

		alojamientos := make(map[int]fiber.Map)

		for rows.Next() {
			var (
				id, idSocio, capacidad               int
				nombre, destino, descripcion, estado string
				precio                               float64
				idFoto                               sql.NullInt64
				urlFoto                              sql.NullString
			)

			rows.Scan(
				&id, &idSocio, &nombre, &destino,
				&capacidad, &precio, &descripcion, &estado,
				&idFoto, &urlFoto,
			)

			if _, exists := alojamientos[id]; !exists {
				alojamientos[id] = fiber.Map{
					"id_alojamiento": id,
					"id_socio":       idSocio,
					"nombre":         nombre,
					"destino":        destino,
					"capacidad":      capacidad,
					"precio_noche":   precio,
					"descripcion":    descripcion,
					"estado":         estado,
					"fotos":          []fiber.Map{},
				}
			}

			if idFoto.Valid {
				alojamientos[id]["fotos"] = append(
					alojamientos[id]["fotos"].([]fiber.Map),
					fiber.Map{
						"id_foto":  idFoto.Int64,
						"url_foto": urlFoto.String,
					},
				)
			}
		}

		var lista []fiber.Map
		for _, alojamiento := range alojamientos {
			lista = append(lista, alojamiento)
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    lista,
		})
	}
}

func ObtenerDetalleAlojamiento(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idAlojamiento := c.Params("id_alojamiento")
		rows, err := (*db).Query(`
			SELECT 
				a.id_alojamiento,
				a.id_socio,
				s.nombre AS nombre_socio,
				a.nombre,
				a.destino,
				a.capacidad,
				a.precio_noche,
				a.descripcion,
				a.estado,
				f.id_foto,
				f.url_foto
			FROM alojamientos a
			INNER JOIN socios_alojamiento s ON a.id_socio = s.id_socio
			LEFT JOIN fotos_alojamiento f ON a.id_alojamiento = f.id_alojamiento
			WHERE a.id_alojamiento = @id AND a.estado = 'ACTIVO'
		`, sql.Named("id", idAlojamiento))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer rows.Close()

		var alojamiento fiber.Map
		var fotos []fiber.Map
		encontrado := false

		for rows.Next() {
			if !encontrado {
				var id, idSocio, capacidad int
				var nombre, nombreSocio, destino, descripcion, estado string
				var precioNoche float64
				var idFoto sql.NullInt64
				var urlFoto sql.NullString

				rows.Scan(&id, &idSocio, &nombreSocio, &nombre, &destino, &capacidad, &precioNoche,
					&descripcion, &estado, &idFoto, &urlFoto)

				alojamiento = fiber.Map{
					"id_alojamiento": id,
					"id_socio":       idSocio,
					"nombre_socio":   nombreSocio,
					"nombre":         nombre,
					"destino":        destino,
					"capacidad":      capacidad,
					"precio_noche":   precioNoche,
					"descripcion":    descripcion,
					"estado":         estado,
				}

				if idFoto.Valid {
					fotos = append(fotos, fiber.Map{
						"id_foto":  idFoto.Int64,
						"url_foto": urlFoto.String,
					})
				}

				encontrado = true
			} else {
				// Solo agregar fotos adicionales
				var idFoto sql.NullInt64
				var urlFoto sql.NullString
				var dummy1, dummy2, dummy3 int
				var dummy4, dummy5, dummy6, dummy7, dummy9 string
				var dummy8 float64

				rows.Scan(&dummy1, &dummy2, &dummy9, &dummy4, &dummy5, &dummy3, &dummy8,
					&dummy6, &dummy7, &idFoto, &urlFoto)

				if idFoto.Valid {
					fotos = append(fotos, fiber.Map{
						"id_foto":  idFoto.Int64,
						"url_foto": urlFoto.String,
					})
				}
			}
		}

		if !encontrado {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "El alojamiento no esta activo",
			})
		}
		resenasRows, err := (*db).Query(`
			SELECT 
				r.id_resena,
				r.calificacion,
				r.comentario,
				r.respuesta,
				r.fecha_respuesta,
				r.fecha,
				c.nombre,
				c.apellido,
				s.nombre AS socio_nombre,
				s.apellido AS socio_apellido,
				s.foto_perfil AS socio_foto
			FROM resenas r
			INNER JOIN clientes c ON r.id_cliente = c.id_cliente
			INNER JOIN alojamientos a ON a.id_alojamiento = r.id_referenciado
			INNER JOIN socios_alojamiento s ON s.id_socio = a.id_socio
			WHERE r.tipo = 'ALOJAMIENTO' 
			  AND r.id_referenciado = @id
			ORDER BY r.fecha DESC
		`, sql.Named("id", idAlojamiento))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer resenasRows.Close()

		var resenas []fiber.Map
		var sumaCalificaciones float64
		var totalResenas int

		for resenasRows.Next() {
			var idResena, calificacion int
			var comentario, fecha, nombreCliente, apellidoCliente string
			var socioNombre, socioApellido, socioFoto string
			var respuesta, fechaRespuesta sql.NullString

			resenasRows.Scan(&idResena, &calificacion, &comentario, &respuesta, 
				&fechaRespuesta, &fecha, &nombreCliente, &apellidoCliente,
				&socioNombre, &socioApellido, &socioFoto)

			resena := fiber.Map{
				"id_resena":    idResena,
				"calificacion": calificacion,
				"comentario":   comentario,
				"fecha":        fecha,
				"cliente":      nombreCliente + " " + apellidoCliente,
			}

			if respuesta.Valid && respuesta.String != "" {
				resena["respuesta"] = fiber.Map{
					"texto":        respuesta.String,
					"fecha":        fechaRespuesta.String,
					"socio_nombre": socioNombre + " " + socioApellido,
					"socio_foto":   socioFoto,
				}
			}

			resenas = append(resenas, resena)

			sumaCalificaciones += float64(calificacion)
			totalResenas++
		}

		var promedioCalificacion float64
		if totalResenas > 0 {
			promedioCalificacion = sumaCalificaciones / float64(totalResenas)
		}

		alojamiento["promedio_calificacion"] = promedioCalificacion
		alojamiento["total_resenas"] = totalResenas
		alojamiento["fotos"] = fotos

		return c.JSON(fiber.Map{
			"success": true,
			"data": fiber.Map{
				"alojamiento": alojamiento,
				"resenas":     resenas,
			},
		})
	}
}

func ObtenerVuelosSugeridos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		idAlojamiento := c.Params("id_alojamiento")
		var destino string
		err := (*db).QueryRow(`
			SELECT destino
			FROM alojamientos
			WHERE id_alojamiento = @id AND estado = 'ACTIVO'
		`, sql.Named("id", idAlojamiento)).Scan(&destino)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Alojamiento no encontrado",
			})
		}

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		rows, err := (*db).Query(`
			SELECT TOP 3 
			    v.id_vuelo,
			    v.origen,
			    v.destino,
			    v.fecha_salida,
			    v.fecha_llegada,
			    v.precio,
			    v.estado,
			    a.id_aerolinea,
			    a.nombre_compania,
			    a.foto_logo,
			    ISNULL(AVG(CAST(r.calificacion AS FLOAT)), 0) as promedio_calificacion,
			    COUNT(r.id_resena) as total_resenas
			FROM vuelos v
			INNER JOIN aerolineas a ON v.id_aerolinea = a.id_aerolinea
			LEFT JOIN resenas r ON r.tipo = 'AEROLINEA' 
			                   AND r.id_referenciado = a.id_aerolinea
			WHERE v.destino = @destino
			  AND v.estado = 'PROGRAMADO'
			  AND v.fecha_salida > DATEADD(HOUR, 24, SYSDATETIME())
			  AND a.aprobado = 1
			GROUP BY v.id_vuelo, v.origen, v.destino, v.fecha_salida, 
			         v.fecha_llegada, v.precio, v.estado, 
			         a.id_aerolinea, a.nombre_compania, a.foto_logo
			ORDER BY promedio_calificacion DESC, v.precio ASC
		`, sql.Named("destino", destino))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer rows.Close()

		var vuelos []fiber.Map

		for rows.Next() {
			var idVuelo, idAerolinea, totalResenas int
			var origen, destinoVuelo, fechaSalida, fechaLlegada, estado, nombreCompania string
			var precio, promedioCalificacion float64
			var fotoLogo sql.NullString

			rows.Scan(&idVuelo, &origen, &destinoVuelo, &fechaSalida, &fechaLlegada,
				&precio, &estado, &idAerolinea, &nombreCompania, &fotoLogo,
				&promedioCalificacion, &totalResenas)

			vuelo := fiber.Map{
				"id_vuelo":              idVuelo,
				"origen":                origen,
				"destino":               destinoVuelo,
				"fecha_salida":          fechaSalida,
				"fecha_llegada":         fechaLlegada,
				"precio":                precio,
				"estado":                estado,
				"id_aerolinea":          idAerolinea,
				"nombre_compania":       nombreCompania,
				"promedio_calificacion": promedioCalificacion,
				"total_resenas":         totalResenas,
			}

			if fotoLogo.Valid {
				vuelo["foto_logo"] = fotoLogo.String
			}

			vuelos = append(vuelos, vuelo)
		}

		return c.JSON(fiber.Map{
			"success":         true,
			"destino":         destino,
			"vuelos_sugeridos": vuelos,
			"total":           len(vuelos),
		})
	}
}

func BuscarYFiltrarAlojamientos(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {


		busqueda := c.Query("busqueda", "")        
		destino := c.Query("destino", "")          
		socio := c.Query("socio", "")              
		nombre := c.Query("nombre", "")            
		
		ordenar := c.Query("ordenar", "")          
		capacidadMin := c.Query("capacidad_min", "0")
		
		capMin, err := strconv.Atoi(capacidadMin)
		if err != nil {
			capMin = 0
		}

		query := `
			SELECT 
				a.id_alojamiento,
				a.nombre,
				a.destino,
				a.capacidad,
				a.precio_noche,
				a.descripcion,
				a.estado,
				a.id_socio,
				s.nombre as nombre_socio,
				s.apellido as apellido_socio,
				ISNULL(AVG(CAST(r.calificacion AS FLOAT)), 0) as promedio_calificacion,
				COUNT(r.id_resena) as total_resenas
			FROM alojamientos a
			INNER JOIN socios_alojamiento s ON a.id_socio = s.id_socio
			LEFT JOIN resenas r ON r.tipo = 'ALOJAMIENTO' 
			                   AND r.id_referenciado = a.id_alojamiento
			WHERE a.estado = 'ACTIVO'
		`

		if busqueda != "" {
			query += ` AND (
				a.nombre LIKE '%' + @busqueda + '%'
				OR a.destino LIKE '%' + @busqueda + '%'
				OR s.nombre LIKE '%' + @busqueda + '%'
				OR s.apellido LIKE '%' + @busqueda + '%'
			)`
		}

		if destino != "" {
			query += ` AND a.destino LIKE '%' + @destino + '%'`
		}

		if nombre != "" {
			query += ` AND a.nombre LIKE '%' + @nombre + '%'`
		}

		if socio != "" {
			query += ` AND (s.nombre LIKE '%' + @socio + '%' OR s.apellido LIKE '%' + @socio + '%')`
		}

		if capMin > 0 {
			query += ` AND a.capacidad >= @capacidad_min`
		}

		query += `
			GROUP BY a.id_alojamiento, a.nombre, a.destino, a.capacidad, 
			         a.precio_noche, a.descripcion, a.estado, a.id_socio,
			         s.nombre, s.apellido
		`
		switch ordenar {
		case "alfabetico_asc":
			query += ` ORDER BY a.nombre ASC`
		case "alfabetico_desc":
			query += ` ORDER BY a.nombre DESC`
		case "calificacion_asc":
			query += ` ORDER BY promedio_calificacion ASC, a.nombre ASC`
		case "calificacion_desc":
			query += ` ORDER BY promedio_calificacion DESC, a.nombre ASC`
		case "precio_asc":
			query += ` ORDER BY a.precio_noche ASC`
		case "precio_desc":
			query += ` ORDER BY a.precio_noche DESC`
		case "capacidad_asc":
			query += ` ORDER BY a.capacidad ASC`
		case "capacidad_desc":
			query += ` ORDER BY a.capacidad DESC`
		default:
			query += ` ORDER BY promedio_calificacion DESC, a.nombre ASC`
		}

		// Ejecutar consulta
		rows, err := (*db).Query(query,
			sql.Named("busqueda", busqueda),
			sql.Named("destino", destino),
			sql.Named("nombre", nombre),
			sql.Named("socio", socio),
			sql.Named("capacidad_min", capMin),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer rows.Close()

		var alojamientos []fiber.Map

		for rows.Next() {
			var idAlojamiento, capacidad, idSocio, totalResenas int
			var nombre, destino, descripcion, estado, nombreSocio, apellidoSocio string
			var precioNoche, promedioCalificacion float64

			err := rows.Scan(
				&idAlojamiento,
				&nombre,
				&destino,
				&capacidad,
				&precioNoche,
				&descripcion,
				&estado,
				&idSocio,
				&nombreSocio,
				&apellidoSocio,
				&promedioCalificacion,
				&totalResenas,
			)

			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": err.Error(),
				})
			}

			fotosRows, err := (*db).Query(`
				SELECT url_foto
				FROM fotos_alojamiento
				WHERE id_alojamiento = @id
			`, sql.Named("id", idAlojamiento))

			var fotos []string
			if err == nil {
				defer fotosRows.Close()
				for fotosRows.Next() {
					var urlFoto string
					fotosRows.Scan(&urlFoto)
					fotos = append(fotos, urlFoto)
				}
			}

			alojamiento := fiber.Map{
				"id_alojamiento":        idAlojamiento,
				"nombre":                nombre,
				"destino":               destino,
				"capacidad":             capacidad,
				"precio_noche":          precioNoche,
				"descripcion":           descripcion,
				"estado":                estado,
				"id_socio":              idSocio,
				"nombre_socio":          nombreSocio + " " + apellidoSocio,
				"promedio_calificacion": promedioCalificacion,
				"total_resenas":         totalResenas,
				"fotos":                 fotos,
			}

			alojamientos = append(alojamientos, alojamiento)
		}

		return c.JSON(fiber.Map{
			"success":      true,
			"alojamientos": alojamientos,
			"total":        len(alojamientos),
			"filtros": fiber.Map{
				"busqueda":     busqueda,
				"destino":      destino,
				"nombre":       nombre,
				"socio":        socio,
				"ordenar":      ordenar,
				"capacidad_min": capMin,
			},
		})
	}
}

