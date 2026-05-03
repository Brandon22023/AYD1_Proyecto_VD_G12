package solicitudes_cambio

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"time"

	"backend/internal/modules/utils"

	"github.com/gofiber/fiber/v2"
)

type SolicitudCambioRequest struct {
	Nombre    *string `json:"nombre"`
	Apellido  *string `json:"apellido"`
	Telefono  *string `json:"telefono"`
	Email     *string `json:"email"`
	Direccion *string `json:"direccion"`
}

type SolicitudCambioResponse struct {
	IDSolicitud     int                    `json:"id_solicitud"`
	TipoUsuario     string                 `json:"tipo_usuario"`
	IDUsuario       int                    `json:"id_usuario"`
	DatosActuales   map[string]interface{} `json:"datos_actuales"`
	DatosPropuestos map[string]interface{} `json:"datos_propuestos"`
	Estado          string                 `json:"estado"`
	FechaSolicitud  time.Time              `json:"fecha_solicitud"`
	FechaRespuesta  *time.Time             `json:"fecha_respuesta"`
	IDAdmin         *int                   `json:"id_admin"`
	ComentarioAdmin *string                `json:"comentario_admin"`
}

type AprobacionRequest struct {
	ComentarioAdmin *string `json:"comentario_admin"`
}

type SolicitudCambioAerolineaRequest struct {
	NombreCompania   *string `json:"nombre_compania"`
	Telefono         *string `json:"telefono"`
	TelefonoRespaldo *string `json:"telefono_respaldo"`
	Comentario       *string `json:"comentario"`
}
type SolicitudCambioSocioRequest struct {
	Nombre           *string `json:"nombre"`
	Apellido         *string `json:"apellido"`
	Telefono         *string `json:"telefono"`
	TelefonoRespaldo *string `json:"telefono_respaldo"`
	Direccion        *string `json:"direccion"`
	Comentario       *string `json:"comentario"`
}

func CrearSolicitudCambioSocio(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idSocio, err := c.ParamsInt("id")
		if err != nil || idSocio <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID del socio inválido",
			})
		}

		var req SolicitudCambioSocioRequest
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		var (
			email            sql.NullString
			nombre           sql.NullString
			apellido         sql.NullString
			telefono         sql.NullString
			telefonoRespaldo sql.NullString
		)

		err = (*db).QueryRow(`
			SELECT 
				u.email,
				s.nombre,
				s.apellido,
				u.telefono,
				u.telefono_respaldo
			FROM usuarios u
			INNER JOIN socios_alojamiento s 
				ON s.id_socio = u.id_usuario
			WHERE u.id_usuario = @id
			  AND u.rol = 'SOCIO'
		`, sql.Named("id", idSocio)).
			Scan(
				&email,
				&nombre,
				&apellido,
				&telefono,
				&telefonoRespaldo,
			)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Socio no encontrado",
			})
		}
		if err != nil {
			log.Println("SQL ERROR:", err)
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener datos del socio",
			})
		}

		// Datos actuales
		datosActuales := map[string]interface{}{
			"nombre":            nombre.String,
			"apellido":          apellido.String,
			"telefono":          telefono.String,
			"telefono_respaldo": telefonoRespaldo.String,
		}

		// Datos propuestos
		datosPropuestos := map[string]interface{}{}

		if req.Nombre != nil {
			datosPropuestos["nombre"] = *req.Nombre
		}
		if req.Apellido != nil {
			datosPropuestos["apellido"] = *req.Apellido
		}
		if req.Telefono != nil {
			datosPropuestos["telefono"] = *req.Telefono
		}
		if req.TelefonoRespaldo != nil {
			datosPropuestos["telefono_respaldo"] = *req.TelefonoRespaldo
		}

		if len(datosPropuestos) == 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "No hay cambios para solicitar",
			})
		}

		actualesJSON, _ := json.Marshal(datosActuales)
		propuestosJSON, _ := json.Marshal(datosPropuestos)

		var comentario sql.NullString
		if req.Comentario != nil && *req.Comentario != "" {
			comentario = sql.NullString{
				String: *req.Comentario,
				Valid:  true,
			}
		}

		res, err := (*db).Exec(`
			INSERT INTO solicitudes_cambio_perfil
			(tipo_usuario, id_usuario, datos_actuales, datos_propuestos, estado, comentario_admin)
			VALUES ('socio', @id, @actuales, @propuestos, 'pendiente', @comentario)
		`,
			sql.Named("id", idSocio),
			sql.Named("actuales", string(actualesJSON)),
			sql.Named("propuestos", string(propuestosJSON)),
			sql.Named("comentario", comentario),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al crear solicitud",
			})
		}

		idSolicitud, _ := res.LastInsertId()

		if email.Valid {
			_ = utils.EnviarCorreo(
				email.String,
				"Solicitud de cambio recibida",
				"Su solicitud de cambio de información ha sido recibida y está en proceso de revisión.",
			)
		}

		utils.RegistrarLog(db, idSocio, "Crear Solicitud Cambio Socio", fmt.Sprintf("Solicitud de cambio creada para socio con id: %d", idSocio))

		return c.Status(201).JSON(fiber.Map{
			"success":      true,
			"message":      "Solicitud creada correctamente",
			"id_solicitud": idSolicitud,
		})
	}
}
func CrearSolicitudCambioAerolinea(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idAerolinea, err := c.ParamsInt("id")
		if err != nil || idAerolinea <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID de aerolínea inválido",
			})
		}

		var req SolicitudCambioAerolineaRequest
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		var (
			correo           sql.NullString
			telefono         sql.NullString
			telefonoRespaldo sql.NullString
			nombreCompania   sql.NullString
		)

		err = (*db).QueryRow(`
			SELECT 
				u.email,
				u.telefono,
				u.telefono_respaldo,
				a.nombre_compania
			FROM usuarios u
			INNER JOIN aerolineas a 
				ON a.id_aerolinea = u.id_usuario
			WHERE u.id_usuario = @id
			  AND u.rol = 'AEROLINEA'
		`, sql.Named("id", idAerolinea)).
			Scan(
				&correo,
				&telefono,
				&telefonoRespaldo,
				&nombreCompania,
			)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Aerolínea no encontrada",
			})
		}
		if err != nil {
			log.Println("SQL ERROR:", err)
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener datos de la aerolínea",
			})
		}

		datosActuales := map[string]interface{}{
			"nombre_compania":   nombreCompania.String,
			"telefono":          telefono.String,
			"telefono_respaldo": telefonoRespaldo.String,
		}

		datosPropuestos := map[string]interface{}{}

		if req.NombreCompania != nil {
			datosPropuestos["nombre_compania"] = *req.NombreCompania
		}
		if req.Telefono != nil {
			datosPropuestos["telefono"] = *req.Telefono
		}
		if req.TelefonoRespaldo != nil {
			datosPropuestos["telefono_respaldo"] = *req.TelefonoRespaldo
		}

		if len(datosPropuestos) == 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "No hay cambios para solicitar",
			})
		}

		actualesJSON, _ := json.Marshal(datosActuales)
		propuestosJSON, _ := json.Marshal(datosPropuestos)

		var comentario sql.NullString
		if req.Comentario != nil && *req.Comentario != "" {
			comentario = sql.NullString{
				String: *req.Comentario,
				Valid:  true,
			}
		}

		res, err := (*db).Exec(`
			INSERT INTO solicitudes_cambio_perfil
			(tipo_usuario, id_usuario, datos_actuales, datos_propuestos, estado, comentario_admin)
			VALUES ('aerolinea', @id, @actuales, @propuestos, 'pendiente', @comentario)
		`,
			sql.Named("id", idAerolinea),
			sql.Named("actuales", string(actualesJSON)),
			sql.Named("propuestos", string(propuestosJSON)),
			sql.Named("comentario", comentario),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al crear solicitud",
			})
		}

		idSolicitud, _ := res.LastInsertId()

		if correo.Valid {
			_ = utils.EnviarCorreo(
				correo.String,
				"Solicitud de cambio recibida",
				"Su solicitud de cambio de información ha sido recibida y está en proceso de revisión.",
			)
		}

		utils.RegistrarLog(db, idAerolinea, "Crear Solicitud Cambio Aerolinea", fmt.Sprintf("Solicitud de cambio creada para aerolínea con id: %d", idAerolinea))

		return c.Status(201).JSON(fiber.Map{
			"success":      true,
			"message":      "Solicitud enviada correctamente",
			"id_solicitud": idSolicitud,
		})
	}
}
func ObtenerSolicitudesPorUsuario(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idUsuario, err := c.ParamsInt("id")
		if err != nil || idUsuario <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID de usuario inválido",
			})
		}

		rows, err := (*db).Query(`
			SELECT 
				id_solicitud, tipo_usuario, id_usuario,
				datos_actuales, datos_propuestos,
				estado, fecha_solicitud, fecha_respuesta,
				id_admin, comentario_admin
			FROM solicitudes_cambio_perfil
			WHERE id_usuario = @id
			ORDER BY fecha_solicitud DESC
		`, sql.Named("id", idUsuario))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener solicitudes",
			})
		}
		defer rows.Close()

		var solicitudes []SolicitudCambioResponse

		for rows.Next() {
			var s SolicitudCambioResponse
			var actualesStr, propuestosStr string
			var comentario sql.NullString

			err := rows.Scan(
				&s.IDSolicitud,
				&s.TipoUsuario,
				&s.IDUsuario,
				&actualesStr,
				&propuestosStr,
				&s.Estado,
				&s.FechaSolicitud,
				&s.FechaRespuesta,
				&s.IDAdmin,
				&comentario,
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al leer solicitudes",
				})
			}

			json.Unmarshal([]byte(actualesStr), &s.DatosActuales)
			json.Unmarshal([]byte(propuestosStr), &s.DatosPropuestos)

			if comentario.Valid {
				s.ComentarioAdmin = &comentario.String
			}

			solicitudes = append(solicitudes, s)
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    solicitudes,
		})
	}
}
