package admin

import (
	"backend/internal/modules/utils"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"golang.org/x/crypto/bcrypt"
)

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

func CrearAdmin(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		const adminEmail = "admin@example.com" // Change this to your admin email
		const adminPassword = "ChangeMe123!"   // Change this to a secure password
		const adminTelefono = "0000000000"     // Change this to your phone number

		var exists int
		err := (*db).QueryRow(`
			SELECT COUNT(1)
			FROM usuarios
			WHERE email = @correo
		`, sql.Named("correo", adminEmail)).Scan(&exists)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		if exists > 0 {
			return c.Status(200).JSON(fiber.Map{
				"success": true,
				"message": "El admin ya existe (no se insertó de nuevo)",
				"email":   adminEmail,
			})
		}

		var admins int
		err = (*db).QueryRow(`
			SELECT COUNT(1)
			FROM usuarios
			WHERE rol = 'ADMIN'
		`).Scan(&admins)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		if admins > 0 {
			return c.Status(409).JSON(fiber.Map{
				"success": false,
				"message": "Ya existe al menos un ADMIN. no se ejecuta la accion.",
			})
		}

		hash, _ := bcrypt.GenerateFromPassword([]byte(adminPassword), bcrypt.DefaultCost)

		result, err := (*db).Exec(`
			INSERT INTO usuarios
				(rol, email, password_hash, telefono, estado, email_verificado, es_admin)
			VALUES
				('ADMIN', @correo, @pass, @tel, 'ACTIVO', 1, 1)
		`,
			sql.Named("correo", adminEmail),
			sql.Named("pass", string(hash)),
			sql.Named("tel", adminTelefono),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		idUsuario, _ := result.LastInsertId()

		return c.Status(201).JSON(fiber.Map{
			"success":    true,
			"message":    "Admin creado exitosamente",
			"id_usuario": idUsuario,
			"email":      adminEmail,
		})
	}
}

func ObtenerSolicitudesPendientes(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		rows, err := (*db).Query(`
			SELECT 
				id_solicitud, tipo_usuario, id_usuario, datos_actuales, 
				datos_propuestos, estado, fecha_solicitud, fecha_respuesta,
				id_admin, comentario_admin
			FROM solicitudes_cambio_perfil
			WHERE estado = 'pendiente'
			ORDER BY fecha_solicitud ASC
		`)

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
			var datosActualesStr, datosPropuestosStr string

			err := rows.Scan(
				&s.IDSolicitud,
				&s.TipoUsuario,
				&s.IDUsuario,
				&datosActualesStr,
				&datosPropuestosStr,
				&s.Estado,
				&s.FechaSolicitud,
				&s.FechaRespuesta,
				&s.IDAdmin,
				&s.ComentarioAdmin,
			)

			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al leer solicitud",
				})
			}

			json.Unmarshal([]byte(datosActualesStr), &s.DatosActuales)
			json.Unmarshal([]byte(datosPropuestosStr), &s.DatosPropuestos)

			solicitudes = append(solicitudes, s)
		}

		if solicitudes == nil {
			solicitudes = []SolicitudCambioResponse{}
		}

		utils.RegistrarLog(db, 0, "Obtener Solicitudes Pendientes", "Se obtuvieron todas las solicitudes pendientes")
		return c.JSON(fiber.Map{
			"success": true,
			"total":   len(solicitudes),
			"data":    solicitudes,
		})
	}
}

func AprobarSolicitudCambio(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idSolicitud, err := c.ParamsInt("id")
		if err != nil || idSolicitud <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID de solicitud inválido",
			})
		}

		idAdmin, err := c.ParamsInt("id_admin")
		if err != nil || idAdmin <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID de administrador inválido",
			})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al iniciar transacción",
			})
		}
		defer tx.Rollback()

		var (
			tipoUsuario string
			idUsuario   int
			datosJSON   string
			estado      string
			correo      sql.NullString
		)

		err = tx.QueryRow(`
			SELECT s.tipo_usuario, s.id_usuario, s.datos_propuestos, s.estado, u.email
			FROM solicitudes_cambio_perfil s
			INNER JOIN usuarios u ON u.id_usuario = s.id_usuario
			WHERE s.id_solicitud = @id
		`,
			sql.Named("id", idSolicitud),
		).Scan(&tipoUsuario, &idUsuario, &datosJSON, &estado, &correo)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Solicitud no encontrada",
			})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener solicitud",
			})
		}

		// ✔ ESTADO CORRECTO
		if estado != "pendiente" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "La solicitud ya fue procesada",
			})
		}

		tipoUsuario = strings.ToLower(tipoUsuario)

		var datos map[string]interface{}
		if err := json.Unmarshal([]byte(datosJSON), &datos); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error procesando datos",
			})
		}

		// 🔹 USUARIOS
		for campo, valor := range datos {
			if campo == "telefono" || campo == "telefono_respaldo" {
				_, err = tx.Exec(
					"UPDATE usuarios SET "+campo+" = @v WHERE id_usuario = @id",
					sql.Named("v", valor),
					sql.Named("id", idUsuario),
				)
				if err != nil {
					return c.Status(500).JSON(fiber.Map{
						"success": false,
						"message": "Error actualizando usuario",
					})
				}
			}
		}

		// 🔹 SOCIO
		if tipoUsuario == "socio" {
			for campo, valor := range datos {
				if campo == "nombre" || campo == "apellido" {
					_, err = tx.Exec(
						"UPDATE socios_alojamiento SET "+campo+" = @v WHERE id_socio = @id",
						sql.Named("v", valor),
						sql.Named("id", idUsuario),
					)
					if err != nil {
						return c.Status(500).JSON(fiber.Map{
							"success": false,
							"message": "Error actualizando datos del socio",
						})
					}
				}
			}
		}

		// 🔹 AEROLÍNEA
		if tipoUsuario == "aerolinea" {
			for campo, valor := range datos {
				if campo == "nombre_compania" {
					_, err = tx.Exec(
						"UPDATE aerolineas SET nombre_compania = @v WHERE id_aerolinea = @id",
						sql.Named("v", valor),
						sql.Named("id", idUsuario),
					)
					if err != nil {
						return c.Status(500).JSON(fiber.Map{
							"success": false,
							"message": "Error actualizando aerolínea",
						})
					}
				}
			}
		}

		// ✔ ESTADO CORRECTO
		_, err = tx.Exec(`
			UPDATE solicitudes_cambio_perfil
			SET estado = 'aprobada',
			    id_admin = @admin,
			    fecha_respuesta = GETDATE()
			WHERE id_solicitud = @id
		`,
			sql.Named("admin", idAdmin),
			sql.Named("id", idSolicitud),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error actualizando solicitud",
			})
		}

		if err = tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error confirmando cambios",
			})
		}

		if correo.Valid {
			_ = utils.EnviarCorreo(
				correo.String,
				"Solicitud aprobada",
				"Su solicitud de cambio de información ha sido APROBADA.",
			)
		}

		utils.RegistrarLog(db, idUsuario, "Aprobar Solicitud Cambio", fmt.Sprintf("Solicitud con id: %d fue aprobada", idSolicitud))

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Solicitud aprobada correctamente",
		})
	}
}

func RechazarSolicitudCambio(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idSolicitud, err := c.ParamsInt("id")
		if err != nil || idSolicitud <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID de solicitud inválido",
			})
		}

		idAdmin, err := c.ParamsInt("id_admin")
		if err != nil || idAdmin <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID de admin inválido",
			})
		}

		var body struct {
			Comentario string `json:"comentario_admin"`
		}
		c.BodyParser(&body)

		var correo sql.NullString
		err = (*db).QueryRow(`
			SELECT u.email
			FROM solicitudes_cambio_perfil s
			INNER JOIN usuarios u ON u.id_usuario = s.id_usuario
			WHERE s.id_solicitud = @id AND s.estado = 'pendiente'
		`,
			sql.Named("id", idSolicitud),
		).Scan(&correo)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Solicitud no encontrada o ya procesada",
			})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error validando solicitud",
			})
		}

		_, err = (*db).Exec(`
			UPDATE solicitudes_cambio_perfil
			SET estado = 'rechazada',
			    comentario_admin = @comentario,
			    id_admin = @admin,
			    fecha_respuesta = GETDATE()
			WHERE id_solicitud = @id
		`,
			sql.Named("comentario", body.Comentario),
			sql.Named("admin", idAdmin),
			sql.Named("id", idSolicitud),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al rechazar solicitud",
			})
		}

		if correo.Valid {
			if err := utils.EnviarCorreo(
				correo.String,
				"Solicitud rechazada",
				"Su solicitud de cambio fue RECHAZADA. Motivo: "+body.Comentario,
			); err != nil {
				log.Println("Error enviando correo:", err)
			}
		}

		utils.RegistrarLog(db, 0, "Rechazar Solicitud Cambio", fmt.Sprintf("Solicitud con id: %d fue rechazada", idSolicitud))

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Solicitud rechazada correctamente",
		})
	}
}

func ObtenerSolicitudDetalle(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idSolicitud, err := c.ParamsInt("id")
		if err != nil || idSolicitud <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID de solicitud inválido",
			})
		}

		var s SolicitudCambioResponse
		var datosActualesStr, datosPropuestosStr string

		err = (*db).QueryRow(`
			SELECT 
				id_solicitud, tipo_usuario, id_usuario, datos_actuales, 
				datos_propuestos, estado, fecha_solicitud, fecha_respuesta,
				id_admin, comentario_admin
			FROM solicitudes_cambio_perfil
			WHERE id_solicitud = @id
		`,
			sql.Named("id", idSolicitud),
		).Scan(
			&s.IDSolicitud,
			&s.TipoUsuario,
			&s.IDUsuario,
			&datosActualesStr,
			&datosPropuestosStr,
			&s.Estado,
			&s.FechaSolicitud,
			&s.FechaRespuesta,
			&s.IDAdmin,
			&s.ComentarioAdmin,
		)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Solicitud no encontrada",
			})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al obtener solicitud",
			})
		}

		json.Unmarshal([]byte(datosActualesStr), &s.DatosActuales)
		json.Unmarshal([]byte(datosPropuestosStr), &s.DatosPropuestos)

		return c.JSON(fiber.Map{
			"success": true,
			"data":    s,
		})
	}
}
