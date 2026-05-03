package register

import (
	"backend/internal/modules/utils"
	"database/sql"
	"fmt"
	"log"
	"net/smtp"
	"os"
	"strings"

	"github.com/gofiber/fiber/v2"
	"golang.org/x/crypto/bcrypt"
)

const PLACEHOLDER_PASSWORD = "__NO_PASSWORD__"

type RegisterRequest struct {
	Rol              string `json:"rol"`
	Email            string `json:"email"`
	Password         string `json:"password,omitempty"`
	Telefono         string `json:"telefono"`
	TelefonoRespaldo string `json:"telefono_respaldo,omitempty"`

	Nombre   string `json:"nombre,omitempty"`
	Apellido string `json:"apellido,omitempty"`

	CUI        string `json:"cui,omitempty"`
	Genero     string `json:"genero,omitempty"`
	FotoPerfil string `json:"foto_perfil,omitempty"`

	NombreCompania string `json:"nombre_compania,omitempty"`
	NIT            string `json:"nit,omitempty"`
	FotoLogo       string `json:"foto_logo,omitempty"`
}
type UpdateUserRequest struct {
	Password         string `json:"password,omitempty"`
	Telefono         string `json:"telefono,omitempty"`
	TelefonoRespaldo string `json:"telefono_respaldo,omitempty"`

	Nombre   string `json:"nombre,omitempty"`
	Apellido string `json:"apellido,omitempty"`

	FotoPerfil string `json:"foto_perfil,omitempty"`

	NombreCompania string `json:"nombre_compania,omitempty"`
}

type ValidationError struct {
	Message string
}

func (e *ValidationError) Error() string {
	return e.Message
}

func validarRequest(req RegisterRequest) error {

	if req.Email == "" {
		return &ValidationError{"Email es requerido"}
	}

	if req.Telefono == "" {
		return &ValidationError{"Teléfono es requerido"}
	}

	rol := strings.ToUpper(req.Rol)

	if rol != "CLIENTE" && rol != "SOCIO" && rol != "AEROLINEA" && rol != "ADMIN" {
		return &ValidationError{"Rol inválido"}
	}

	if (rol == "CLIENTE" || rol == "ADMIN") && req.Password == "" {
		return &ValidationError{"Password es requerido"}
	}

	if rol == "CLIENTE" || rol == "SOCIO" {
		if req.Nombre == "" || req.Apellido == "" {
			return &ValidationError{"Nombre y apellido son requeridos"}
		}
	}

	if rol == "SOCIO" {
		if req.CUI == "" || req.Genero == "" || req.FotoPerfil == "" {
			return &ValidationError{"Datos incompletos para SOCIO"}
		}
	}

	if rol == "AEROLINEA" {
		if req.NombreCompania == "" || req.NIT == "" {
			return &ValidationError{"Datos incompletos para AEROLINEA"}
		}
	}

	return nil
}

func RegistrarUsuario(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		var req RegisterRequest
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "JSON inválido",
			})
		}

		if err := validarRequest(req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		rol := strings.ToUpper(req.Rol)

		passwordHash := PLACEHOLDER_PASSWORD

		if rol == "CLIENTE" || rol == "ADMIN" {
			hash, err := bcrypt.GenerateFromPassword(
				[]byte(req.Password),
				bcrypt.DefaultCost,
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al encriptar contraseña",
				})
			}
			passwordHash = string(hash)
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al iniciar transacción",
			})
		}
		defer tx.Rollback()

		var idUsuario int
		err = tx.QueryRow(`
			INSERT INTO usuarios
				(rol, email, password_hash, telefono, telefono_respaldo)
			OUTPUT INSERTED.id_usuario
			VALUES
				(@rol, @email, @pass, @tel, @telResp)
		`,
			sql.Named("rol", rol),
			sql.Named("email", req.Email),
			sql.Named("pass", passwordHash),
			sql.Named("tel", req.Telefono),
			sql.Named("telResp", req.TelefonoRespaldo),
		).Scan(&idUsuario)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		switch rol {

		case "CLIENTE":
			_, err = tx.Exec(`
				INSERT INTO clientes (id_cliente, nombre, apellido)
				VALUES (@id, @nombre, @apellido)
			`,
				sql.Named("id", idUsuario),
				sql.Named("nombre", req.Nombre),
				sql.Named("apellido", req.Apellido),
			)

		case "SOCIO":
			_, err = tx.Exec(`
				INSERT INTO socios_alojamiento
					(id_socio, nombre, apellido, cui, genero, foto_perfil)
				VALUES
					(@id, @nombre, @apellido, @cui, @genero, @foto)
			`,
				sql.Named("id", idUsuario),
				sql.Named("nombre", req.Nombre),
				sql.Named("apellido", req.Apellido),
				sql.Named("cui", req.CUI),
				sql.Named("genero", req.Genero),
				sql.Named("foto", req.FotoPerfil),
			)

		case "AEROLINEA":
			_, err = tx.Exec(`
				INSERT INTO aerolineas
					(id_aerolinea, nombre_compania, nit, foto_logo)
				VALUES
					(@id, @nombre, @nit, @foto)
			`,
				sql.Named("id", idUsuario),
				sql.Named("nombre", req.NombreCompania),
				sql.Named("nit", req.NIT),
				sql.Named("foto", req.FotoLogo),
			)
		}

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al confirmar transacción",
			})
		}

		if rol == "SOCIO" {
			asunto := "Solicitud de socio en proceso"
			mensaje := "Gracias por registrarte como socio de alojamiento.\n\n" +
				"Su solicitud está en proceso de revisión por parte de nuestro equipo administrativo.\n\n" +
				"Le notificaremos por correo electrónico cuando su solicitud sea aprobada o rechazada.\n\n" +
				"Gracias por su paciencia."

			if err := EnviarCorreoNotificacion(req.Email, req.Nombre, req.Apellido, asunto, mensaje); err != nil {
				log.Println("Error enviando correo al socio:", err)
			}
		}
		utils.RegistrarLog(db, idUsuario, "Registrar Usuario", fmt.Sprintf("Usuario registrado con id: %d y rol: %s", idUsuario, rol))

		return c.Status(201).JSON(fiber.Map{
			"success":    true,
			"message":    "Usuario registrado correctamente",
			"id_usuario": idUsuario,
		})
	}
}
func VerUsuarios(db **sql.DB) fiber.Handler {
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
				u.rol,
				u.email,
				u.telefono,
				u.telefono_respaldo,
				u.estado,
				u.fecha_registro,

				c.nombre AS cliente_nombre,
				c.apellido AS cliente_apellido,

				s.nombre AS socio_nombre,
				s.apellido AS socio_apellido,
				s.cui,
				s.genero,
				s.foto_perfil,

				a.nombre_compania,
				a.nit

			FROM usuarios u
			LEFT JOIN clientes c
				ON u.id_usuario = c.id_cliente
			LEFT JOIN socios_alojamiento s
				ON u.id_usuario = s.id_socio
			LEFT JOIN aerolineas a
				ON u.id_usuario = a.id_aerolinea
			ORDER BY u.id_usuario
		`)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer rows.Close()

		var usuarios []fiber.Map

		for rows.Next() {
			var (
				id                           int
				rol, email, estado, fechaReg string
				telefono, telefonoResp       sql.NullString

				clienteNombre, clienteApellido sql.NullString

				socioNombre, socioApellido sql.NullString
				cui, genero, fotoPerfil    sql.NullString

				nombreCompania, nit sql.NullString
			)

			err := rows.Scan(
				&id,
				&rol,
				&email,
				&telefono,
				&telefonoResp,
				&estado,
				&fechaReg,

				&clienteNombre,
				&clienteApellido,

				&socioNombre,
				&socioApellido,
				&cui,
				&genero,
				&fotoPerfil,

				&nombreCompania,
				&nit,
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": err.Error(),
				})
			}

			u := fiber.Map{
				"id_usuario":     id,
				"rol":            rol,
				"email":          email,
				"estado":         estado,
				"fecha_registro": fechaReg,
			}

			if telefono.Valid {
				u["telefono"] = telefono.String
			}
			if telefonoResp.Valid {
				u["telefono_respaldo"] = telefonoResp.String
			}

			/* ===== DATOS SEGÚN ROL ===== */
			if rol == "CLIENTE" {
				u["nombre"] = clienteNombre.String
				u["apellido"] = clienteApellido.String
			}

			if rol == "SOCIO" {
				u["nombre"] = socioNombre.String
				u["apellido"] = socioApellido.String
				u["cui"] = cui.String
				u["genero"] = genero.String
				u["foto_perfil"] = fotoPerfil.String
			}

			if rol == "AEROLINEA" {
				u["nombre_compania"] = nombreCompania.String
				u["nit"] = nit.String
			}

			usuarios = append(usuarios, u)
		}

		utils.RegistrarLog(db, 0, "Ver Usuarios", "Se obtuvieron todos los usuarios")
		return c.JSON(fiber.Map{
			"success": true,
			"data":    usuarios,
		})
	}
}

func EditarUsuario(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		idUsuario := c.Params("id")
		if idUsuario == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "ID de usuario requerido",
			})
		}

		var req UpdateUserRequest
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "JSON inválido",
			})
		}

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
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

		/* ===== PASSWORD (opcional) ===== */
		if req.Password != "" {
			hash, err := bcrypt.GenerateFromPassword(
				[]byte(req.Password),
				bcrypt.DefaultCost,
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": "Error al encriptar contraseña",
				})
			}

			_, err = tx.Exec(`
				UPDATE usuarios
				SET password_hash = @pass
				WHERE id_usuario = @id
			`,
				sql.Named("pass", string(hash)),
				sql.Named("id", idUsuario),
			)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": err.Error(),
				})
			}
		}

		/* ===== USUARIOS ===== */
		_, err = tx.Exec(`
			UPDATE usuarios
			SET
				telefono = COALESCE(NULLIF(@tel,''), telefono),
				telefono_respaldo = COALESCE(NULLIF(@telResp,''), telefono_respaldo)
			WHERE id_usuario = @id
		`,
			sql.Named("tel", req.Telefono),
			sql.Named("telResp", req.TelefonoRespaldo),
			sql.Named("id", idUsuario),
		)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		/* ===== DETECTAR ROL ===== */
		var rol string
		err = tx.QueryRow(`
			SELECT rol FROM usuarios WHERE id_usuario = @id
		`,
			sql.Named("id", idUsuario),
		).Scan(&rol)

		if err != nil {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Usuario no encontrado",
			})
		}

		/* ===== SEGÚN ROL ===== */
		switch rol {

		case "CLIENTE":
			_, err = tx.Exec(`
				UPDATE clientes
				SET
					nombre = COALESCE(NULLIF(@nombre,''), nombre),
					apellido = COALESCE(NULLIF(@apellido,''), apellido)
				WHERE id_cliente = @id
			`,
				sql.Named("nombre", req.Nombre),
				sql.Named("apellido", req.Apellido),
				sql.Named("id", idUsuario),
			)

		case "SOCIO":
			_, err = tx.Exec(`
				UPDATE socios_alojamiento
				SET
					nombre = COALESCE(NULLIF(@nombre,''), nombre),
					apellido = COALESCE(NULLIF(@apellido,''), apellido),
					foto_perfil = COALESCE(NULLIF(@foto,''), foto_perfil)
				WHERE id_socio = @id
			`,
				sql.Named("nombre", req.Nombre),
				sql.Named("apellido", req.Apellido),
				sql.Named("foto", req.FotoPerfil),
				sql.Named("id", idUsuario),
			)

		case "AEROLINEA":
			_, err = tx.Exec(`
				UPDATE aerolineas
				SET
					nombre_compania = COALESCE(NULLIF(@nombre,''), nombre_compania)
				WHERE id_aerolinea = @id
			`,
				sql.Named("nombre", req.NombreCompania),
				sql.Named("id", idUsuario),
			)
		}

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al confirmar transacción",
			})
		}

		utils.RegistrarLog(db, 0, "Editar Usuario", fmt.Sprintf("Usuario con id: %s fue editado", idUsuario))

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Usuario actualizado correctamente",
		})
	}
}

func GetUsuarios(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		rows, err := (*db).Query(`
			SELECT id_usuario, rol, email, telefono, telefono_respaldo, estado, fecha_registro
			FROM usuarios
		`)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer rows.Close()

		var usuarios []fiber.Map

		for rows.Next() {
			var id int
			var rol, email, estado, fechaRegistro string
			var telefono, telefonoRespaldo sql.NullString

			if err := rows.Scan(
				&id, &rol, &email,
				&telefono, &telefonoRespaldo,
				&estado, &fechaRegistro,
			); err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": err.Error(),
				})
			}

			u := fiber.Map{
				"id_usuario":     id,
				"rol":            rol,
				"email":          email,
				"estado":         estado,
				"fecha_registro": fechaRegistro,
			}

			if telefono.Valid {
				u["telefono"] = telefono.String
			}
			if telefonoRespaldo.Valid {
				u["telefono_respaldo"] = telefonoRespaldo.String
			}

			usuarios = append(usuarios, u)
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    usuarios,
		})
	}
}

func RegistrarClienteTest(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		type Request struct {
			Email    string `json:"email"`
			Password string `json:"password"`
			Telefono string `json:"telefono"`
			Nombre   string `json:"nombre"`
			Apellido string `json:"apellido"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "JSON inválido",
			})
		}

		if req.Email == "" || req.Password == "" || req.Telefono == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos incompletos",
			})
		}

		hash, err := bcrypt.GenerateFromPassword(
			[]byte(req.Password),
			bcrypt.DefaultCost,
		)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al encriptar contraseña",
			})
		}

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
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

		var idUsuario int
		err = tx.QueryRow(`
			INSERT INTO usuarios
				(rol, email, password_hash, telefono, estado, email_verificado)
			OUTPUT INSERTED.id_usuario
			VALUES
				('CLIENTE', @email, @pass, @tel, 'ACTIVO', 1)
		`,
			sql.Named("email", req.Email),
			sql.Named("pass", string(hash)),
			sql.Named("tel", req.Telefono),
		).Scan(&idUsuario)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		_, err = tx.Exec(`
			INSERT INTO clientes (id_cliente, nombre, apellido)
			VALUES (@id, @nombre, @apellido)
		`,
			sql.Named("id", idUsuario),
			sql.Named("nombre", req.Nombre),
			sql.Named("apellido", req.Apellido),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error al confirmar transacción",
			})
		}

		return c.Status(201).JSON(fiber.Map{
			"success":    true,
			"message":    "Cliente de prueba creado y verificado",
			"id_usuario": idUsuario,
		})
	}
}

func EnviarCorreo(id int, nombre, apellido string) error {
	return nil
}

func EnviarCorreoNotificacion(correo, nombre, apellido, asunto, mensaje string) error {

	usuario := os.Getenv("CorreoSistema")
	password := os.Getenv("ContraCorreoSistema")

	if usuario == "" || password == "" {
		return fmt.Errorf("variables de correo no configuradas")
	}

	host := "smtp.gmail.com"
	port := "587"

	headers := fmt.Sprintf(
		"From: %s\r\nTo: %s\r\nSubject: %s\r\n\r\n",
		usuario, correo, asunto,
	)

	body := fmt.Sprintf(
		"Hola %s %s,\n\n%s\n\n\n\nGracias.",
		nombre, apellido, mensaje,
	)

	msg := []byte(headers + body)

	auth := smtp.PlainAuth("", usuario, password, host)

	err := smtp.SendMail(
		host+":"+port,
		auth,
		usuario,
		[]string{correo},
		msg,
	)

	if err != nil {
		return fmt.Errorf("error enviando correo: %w", err)
	}

	return nil
}
func BuscarDatosPorID(db **sql.DB, id int) (string, string, string, error) {
	var correo string
	var nombre string
	var apellido string

	err := (*db).QueryRow(`
	SELECT u.email, s.nombre, s.apellido
	FROM usuarios u
	JOIN socios_alojamiento s ON s.id_socio = u.id_usuario
	WHERE u.id_usuario = @p1
	`, id).Scan(&correo, &nombre, &apellido)

	if err != nil {
		return "", "", "", fmt.Errorf("usuario no encontrado")
	}

	return correo, nombre, apellido, nil
}

func GetClienteByID(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		id := c.Params("id")

		var (
			idUsuario        int
			email            string
			telefono         string
			telefonoRespaldo sql.NullString
			estado           string
			fechaRegistro    string
			nombre           string
			apellido         string
		)

		err := (*db).QueryRow(`
			SELECT 
				u.id_usuario,
				u.email,
				u.telefono,
				u.telefono_respaldo,
				u.estado,
				u.fecha_registro,
				c.nombre,
				c.apellido
			FROM usuarios u
			INNER JOIN clientes c
				ON u.id_usuario = c.id_cliente
			WHERE u.id_usuario = @id
		`, sql.Named("id", id)).Scan(
			&idUsuario,
			&email,
			&telefono,
			&telefonoRespaldo,
			&estado,
			&fechaRegistro,
			&nombre,
			&apellido,
		)

		if err != nil {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Cliente no encontrado",
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data": fiber.Map{
				"id_cliente": idUsuario,
				"email":      email,
				"telefono":   telefono,
				"estado":     estado,
				"fecha":      fechaRegistro,
				"nombre":     nombre,
				"apellido":   apellido,
				"telefono_respaldo": func() any {
					if telefonoRespaldo.Valid {
						return telefonoRespaldo.String
					}
					return nil
				}(),
			},
		})
	}
}

func GetSocioByID(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		id := c.Params("id")

		var (
			email         string
			telefono      string
			estadoUsuario string
			nombre        string
			apellido      string
			cui           string
			genero        string
			fotoPerfil    string
			estadoSocio   string
		)

		err := (*db).QueryRow(`
			SELECT 
				u.email,
				u.telefono,
				u.estado,
				s.nombre,
				s.apellido,
				s.cui,
				s.genero,
				s.foto_perfil,
				s.estado
			FROM usuarios u
			INNER JOIN socios_alojamiento s
				ON u.id_usuario = s.id_socio
			WHERE u.id_usuario = @id
		`, sql.Named("id", id)).Scan(
			&email,
			&telefono,
			&estadoUsuario,
			&nombre,
			&apellido,
			&cui,
			&genero,
			&fotoPerfil,
			&estadoSocio,
		)

		if err != nil {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Socio no encontrado",
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data": fiber.Map{
				"id_socio":       id,
				"email":          email,
				"telefono":       telefono,
				"estado_usuario": estadoUsuario,
				"estado_socio":   estadoSocio,
				"nombre":         nombre,
				"apellido":       apellido,
				"cui":            cui,
				"genero":         genero,
				"foto_perfil":    fotoPerfil,
			},
		})
	}
}

func GetAerolineaByID(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		id := c.Params("id")

		var (
			email          string
			telefono       string
			estadoUsuario  string
			nombreCompania string
			nit            string
			fotoLogo       sql.NullString
			aprobado       bool
		)

		err := (*db).QueryRow(`
			SELECT 
				u.email,
				u.telefono,
				u.estado,
				a.nombre_compania,
				a.nit,
				a.foto_logo,
				a.aprobado
			FROM usuarios u
			INNER JOIN aerolineas a
				ON u.id_usuario = a.id_aerolinea
			WHERE u.id_usuario = @id
		`, sql.Named("id", id)).Scan(
			&email,
			&telefono,
			&estadoUsuario,
			&nombreCompania,
			&nit,
			&fotoLogo,
			&aprobado,
		)

		if err != nil {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Aerolínea no encontrada",
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data": fiber.Map{
				"id_aerolinea": id,
				"email":        email,
				"telefono":     telefono,
				"estado":       estadoUsuario,
				"nombre":       nombreCompania,
				"nit":          nit,
				"aprobado":     aprobado,
				"foto_logo": func() any {
					if fotoLogo.Valid {
						return fotoLogo.String
					}
					return nil
				}(),
			},
		})
	}
}
