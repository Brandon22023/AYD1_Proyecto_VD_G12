package login

import (
	"crypto/rand"
	"database/sql"
	"fmt"
	"log"
	"math/big"
	"net/smtp"
	"os"
	"time"

	"github.com/gofiber/fiber/v2"
	"golang.org/x/crypto/bcrypt"
)

type Aerolinea struct {
	ID             int    `json:"id_aerolinea"`
	NombreCompania string `json:"nombre_compania"`
	NIT            string `json:"nit"`
	FotoLogo       string `json:"foto_logo"`
	Aprobado       bool   `json:"aprobado"`
	Correo         string `json:"correo"`
}

type CitaRequest struct {
	IDAerolinea     int    `json:"id_aerolinea"`
	NombreAerolinea string `json:"nombre_aerolinea"`
	FechaCita       string `json:"fecha_cita"`
	Descripcion     string `json:"descripcion"`
}

type Cita struct {
	ID              int    `json:"id_cita"`
	IDAerolinea     int    `json:"id_aerolinea"`
	NombreAerolinea string `json:"nombre_aerolinea"`
	FechaCita       string `json:"fecha_cita"`
	Descripcion     string `json:"descripcion"`
	Correo          string `json:"correo"`
}

type AceptarAerolineaRequest struct {
	IDAerolinea int    `json:"id_aerolinea"`
	Email       string `json:"email"`
}

type CambiarPasswordRequest struct {
	Email            string `json:"email"`
	PasswordTemporal string `json:"password_temporal"`
	PasswordNueva    string `json:"password_nueva"`
}

type RechazarAerolineaRequest struct {
	IDAerolinea int    `json:"id_aerolinea"`
	Motivo      string `json:"motivo"`
}

func AerolineasPendientesAprobacion(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
				"error": "Base de datos no disponible",
			})
		}

		query := `
			SELECT id_aerolinea, nombre_compania, nit, foto_logo, aprobado
			FROM aerolineas
			WHERE aprobado = 0;
		`

		rows, err := (*db).Query(query)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error": "Error al obtener aerolíneas: " + err.Error(),
			})
		}
		defer rows.Close()

		var aerolineas []Aerolinea

		for rows.Next() {
			var a Aerolinea
			if err := rows.Scan(
				&a.ID,
				&a.NombreCompania,
				&a.NIT,
				&a.FotoLogo,
				&a.Aprobado,
			); err != nil {
				return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
					"error": "Error al leer resultados: " + err.Error(),
				})
			}

			correo, err := ObtenerCorreoAerolinea(*db, a.ID)
			if err != nil {
				return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
					"error": "Error obteniendo correo de aerolínea: " + err.Error(),
				})
			}
			a.Correo = correo

			aerolineas = append(aerolineas, a)
		}

		return c.JSON(aerolineas)
	}
}

func GuardarCita(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
				"error": "Base de datos no disponible",
			})
		}

		var req CitaRequest
		log.Println("FECHA RECIBIDA: " + req.FechaCita)
		if err := c.BodyParser(&req); err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Datos inválidos: " + err.Error(),
			})
		}

		query := `
			INSERT INTO citas_aerolinea (id_aerolinea, nombre_aerolinea, fecha_cita, descripcion)
			VALUES (@p1, @p2, @p3, @p4);
		`

		_, err := (*db).Exec(query, req.IDAerolinea, req.NombreAerolinea, req.FechaCita, req.Descripcion)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error": "Error al guardar la cita: " + err.Error(),
			})
		}

		correo, err := ObtenerCorreoAerolinea(*db, req.IDAerolinea)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		fechaCita, _ := time.Parse(time.RFC3339, req.FechaCita)

		mensaje := fmt.Sprintf(
			"Hola,\n\n"+
				"Su solicitud de registro como aerolínea en BKNG-HUB está en proceso.\n"+
				"Su cita ha sido programada para el día %s a las %s.\n\n"+
				"Gracias por utilizar BKNG-HUB.",
			fechaCita.Format("02/01/2006"),
			fechaCita.Format("15:04"),
		)

		err = EnviarCorreo(
			correo,
			"Cita para registro de aerolínea en BKNG-HUB",
			mensaje,
			*db,
		)

		if err != nil {
			log.Println("No se pudo enviar el correo:", err)
		}

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Cita guardada correctamente",
		})
	}
}

func ObtenerCitas(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
				"error": "Base de datos no disponible",
			})
		}

		query := `
			SELECT id_cita, id_aerolinea, nombre_aerolinea, fecha_cita, descripcion
			FROM citas_aerolinea;
		`

		rows, err := (*db).Query(query)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error": "Error al obtener citas: " + err.Error(),
			})
		}
		defer rows.Close()

		var citas []Cita

		for rows.Next() {
			var cta Cita

			if err := rows.Scan(
				&cta.ID,
				&cta.IDAerolinea,
				&cta.NombreAerolinea,
				&cta.FechaCita,
				&cta.Descripcion,
			); err != nil {
				return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
					"error": "Error al leer resultados: " + err.Error(),
				})
			}

			correo, err := ObtenerCorreoAerolinea(*db, cta.IDAerolinea)
			if err != nil {
				cta.Correo = ""
			} else {
				cta.Correo = correo
			}

			citas = append(citas, cta)
		}

		return c.JSON(citas)
	}
}

func AceptarAerolinea(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		var req AceptarAerolineaRequest
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		passwordPlano, err := GenerarPasswordTemporal()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error generando contraseña",
			})
		}

		hash, err := bcrypt.GenerateFromPassword(
			[]byte(passwordPlano),
			bcrypt.DefaultCost,
		)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error encriptando contraseña",
			})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error iniciando transacción",
			})
		}
		defer tx.Rollback()

		_, err = tx.Exec(`
			UPDATE aerolineas
			SET aprobado = 1
			WHERE id_aerolinea = @id
		`, sql.Named("id", req.IDAerolinea))
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error aprobando aerolínea",
			})
		}

		_, err = tx.Exec(`
			UPDATE usuarios
			SET estado = 'ACTIVO',
			    password_hash = @pass
			WHERE email = @email
		`,
			sql.Named("pass", string(hash)),
			sql.Named("email", req.Email),
		)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error actualizando usuario",
			})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error confirmando transacción",
			})
		}

		mensaje := fmt.Sprintf(
			"Hola,\n\n"+
				"Su solicitud de registro ha sido aprobada en BKNG-HUB.\n\n"+
				"Sus credenciales de acceso son:\n\n"+
				"Usuario: %s\n"+
				"Contraseña: %s\n\n"+
				"Por favor conserve esta información.\n\n"+
				"Saludos,\nEquipo BKNG-HUB",
			req.Email,
			passwordPlano,
		)

		err = EnviarCorreo(
			req.Email,
			"Acceso al portal BKNG-HUB",
			mensaje,
			*db,
		)
		if err != nil {
			log.Println("No se pudo enviar correo:", err)
		}

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Aerolínea aprobada y credenciales enviadas",
		})
	}
}

func RechazarAerolinea(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		var req RechazarAerolineaRequest
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Datos inválidos",
			})
		}

		if req.IDAerolinea == 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_aerolinea es obligatorio",
			})
		}

		correo, err := ObtenerCorreoAerolinea(*db, req.IDAerolinea)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error iniciando transacción",
			})
		}
		defer tx.Rollback()

		_, err = tx.Exec(`
			UPDATE aerolineas
			SET aprobado = 0
			WHERE id_aerolinea = @id
		`, sql.Named("id", req.IDAerolinea))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error actualizando aerolínea",
			})
		}

		_, err = tx.Exec(`
			UPDATE usuarios
			SET estado = 'RECHAZADO'
			WHERE id_usuario = @id
		`, sql.Named("id", req.IDAerolinea))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error actualizando usuario",
			})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error confirmando transacción",
			})
		}

		mensaje := "Lamentamos informarte que tu solicitud de registro como aerolínea ha sido rechazada."
		if req.Motivo != "" {
			mensaje += "\n\nMotivo: " + req.Motivo
		}

		err = EnviarCorreo(
			correo,
			"Solicitud de registro rechazada - BKNG-HUB",
			mensaje,
			*db,
		)
		if err != nil {
			log.Println("No se pudo enviar correo de rechazo:", err)
		}

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Aerolínea rechazada correctamente",
		})
	}
}

func EnviarCorreo(correoDestino, asunto, mensajeTexto string, db *sql.DB) error {
	email := os.Getenv("CorreoSistema")
	password := os.Getenv("ContraCorreoSistema")

	if email == "" || password == "" {
		return fmt.Errorf("no se encontraron credenciales en .env")
	}

	smtpHost := "smtp.gmail.com"
	smtpPort := "587"
	auth := smtp.PlainAuth("", email, password, smtpHost)

	mensaje := fmt.Sprintf(`Subject: %s
	To: %s
	From: %s
	MIME-version: 1.0;
	Content-Type: text/plain; charset="UTF-8";

	%s
	`, asunto, correoDestino, email, mensajeTexto)

	err := smtp.SendMail(smtpHost+":"+smtpPort, auth, email, []string{correoDestino}, []byte(mensaje))
	if err != nil {
		log.Println("Error enviando correo:", err)
		return err
	}

	log.Println("Correo enviado a", correoDestino)

	return nil
}

func ObtenerCorreoAerolinea(db *sql.DB, idAerolinea int) (string, error) {
	var correo string

	query := `
		SELECT u.email
		FROM aerolineas a
		INNER JOIN usuarios u ON a.id_aerolinea = u.id_usuario
		WHERE a.id_aerolinea = @id;
	`

	err := db.QueryRow(query, sql.Named("id", idAerolinea)).Scan(&correo)
	if err != nil {
		if err == sql.ErrNoRows {
			return "", fmt.Errorf("no se encontró la aerolínea")
		}
		return "", err
	}

	return correo, nil
}

func GenerarPasswordTemporal() (string, error) {
	const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
	const length = 10

	password := make([]byte, length)
	for i := range password {
		num, err := rand.Int(rand.Reader, big.NewInt(int64(len(chars))))
		if err != nil {
			return "", err
		}
		password[i] = chars[num.Int64()]
	}
	return string(password), nil
}
