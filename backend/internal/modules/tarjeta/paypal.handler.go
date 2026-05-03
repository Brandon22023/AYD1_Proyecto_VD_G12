package tarjeta

import (
	"backend/internal/modules/utils"
	"database/sql"
	"fmt"
	"math/rand"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
)

func generarPIN6() string {
	rand.NewSource(time.Now().UnixNano())
	n := rand.Intn(1000000)
	return fmt.Sprintf("%06d", n)
}

func EnviarPinCorreo(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		type Request struct {
			Correo string `json:"correo"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil || req.Correo == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "correo es requerido",
			})
		}

		pin := generarPIN6()

		asunto := "Tu código de verificación"
		mensaje := "Tu PIN de verificación es: " + pin + "\n\nEste código expira en 2 minutos."

		if err := utils.EnviarCorreo(req.Correo, asunto, mensaje); err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error enviando correo: " + err.Error(),
			})
		}

		ahora := time.Now()
		expira := ahora.Add(2 * time.Minute)

		_, err := (*db).Exec(`
			INSERT INTO codigos_verificacion (correo, codigo, creado_en, expiracion, usado)
			VALUES (@correo, @codigo, @creado_en, @expiracion, 0)
		`,
			sql.Named("correo", req.Correo),
			sql.Named("codigo", pin),
			sql.Named("creado_en", ahora),
			sql.Named("expiracion", expira),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error insertando código: " + err.Error(),
			})
		}
		utils.RegistrarLog(db, 0, "Enviar PIN correo", fmt.Sprintf("PIN enviado al correo: %s", req.Correo))

		return c.JSON(fiber.Map{
			"success": true,
			"message": "PIN enviado y guardado",
		})
	}
}

func ValidarPinCorreo(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		type Request struct {
			Correo string `json:"correo"`
			Pin    string `json:"pin"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil || req.Correo == "" || req.Pin == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "correo y pin son requeridos",
			})
		}

		ahora := time.Now()

		var id int
		err := (*db).QueryRow(`
			SELECT TOP 1 id
			FROM codigos_verificacion
			WHERE correo = @correo
			  AND codigo = @codigo
			  AND usado = 0
			  AND expiracion > @ahora
			ORDER BY id DESC
		`,
			sql.Named("correo", req.Correo),
			sql.Named("codigo", req.Pin),
			sql.Named("ahora", ahora),
		).Scan(&id)

		if err == sql.ErrNoRows {

			return c.JSON(fiber.Map{
				"success": true,
				"valid":   false,
			})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		_, err = (*db).Exec(`
			UPDATE codigos_verificacion
			SET usado = 1
			WHERE id = @id
		`, sql.Named("id", id))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": "Error actualizando usado: " + err.Error(),
			})
		}
		utils.RegistrarLog(db, 0, "Validar PIN correo", fmt.Sprintf("PIN validado para el correo: %s", req.Correo))

		return c.JSON(fiber.Map{
			"success": true,
			"valid":   true,
		})
	}

	/*
		{
		  "correo": "alguien@gmail.com",
		  "pin": "123456"
		}
	*/
}

func CrearPaypal(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		type Request struct {
			IdCliente   int    `json:"id_cliente"`
			EmailPaypal string `json:"email_paypal"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "JSON inválido",
			})
		}

		req.EmailPaypal = strings.TrimSpace(req.EmailPaypal)

		if req.IdCliente <= 0 || req.EmailPaypal == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_cliente y email_paypal son obligatorios",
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

		var idMetodo int
		err = tx.QueryRow(`
			INSERT INTO metodos_pago (id_cliente, tipo)
			OUTPUT INSERTED.id_metodo
			VALUES (@id_cliente, 'PAYPAL')
		`,
			sql.Named("id_cliente", req.IdCliente),
		).Scan(&idMetodo)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		_, err = tx.Exec(`
			INSERT INTO paypal (id_metodo, email_paypal, estado)
			VALUES (@id_metodo, @email_paypal, 'ACTIVA')
		`,
			sql.Named("id_metodo", idMetodo),
			sql.Named("email_paypal", req.EmailPaypal),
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
		utils.RegistrarLog(db, req.IdCliente, "Crear PayPal", fmt.Sprintf("Cuenta PayPal creada: %s", req.EmailPaypal))

		return c.Status(201).JSON(fiber.Map{
			"success":   true,
			"message":   "PayPal registrado correctamente",
			"id_metodo": idMetodo,
		})
	}
	/*
		{
		  "id_cliente": 7,
		  "email_paypal": "cliente@gmail.com"
		}
	*/
}

func GetPaypalsCliente(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idCliente, err := c.ParamsInt("id_cliente")
		if err != nil || idCliente <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_cliente inválido",
			})
		}

		rows, err := (*db).Query(`
			SELECT
				p.id_paypal,
				p.id_metodo,
				p.email_paypal
			FROM paypal p
			INNER JOIN metodos_pago m ON m.id_metodo = p.id_metodo
			WHERE m.id_cliente = @id_cliente
			  AND m.tipo = 'PAYPAL'
			  AND p.estado = 'ACTIVA'
			ORDER BY p.id_paypal DESC
		`, sql.Named("id_cliente", idCliente))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		defer rows.Close()

		var paypals []fiber.Map

		for rows.Next() {
			var (
				idPaypal int
				idMetodo int
				email    string
			)

			if err := rows.Scan(&idPaypal, &idMetodo, &email); err != nil {
				return c.Status(500).JSON(fiber.Map{
					"success": false,
					"message": err.Error(),
				})
			}

			paypals = append(paypals, fiber.Map{
				"id_paypal":    idPaypal,
				"id_metodo":    idMetodo,
				"email_paypal": email,
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    paypals,
		})
	}
	/*
		{
		  "success": true,
		  "data": [
		    {
		      "id_paypal": 3,
		      "id_metodo": 12,
		      "email_paypal": "cliente@gmail.com"
		    },
		    {
		      "id_paypal": 1,
		      "id_metodo": 8,
		      "email_paypal": "otrocorreo@paypal.com"
		    }
		  ]
		}
	*/
}
func EliminarPaypal(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idCliente, err := c.ParamsInt("id_cliente")
		if err != nil || idCliente <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "id_cliente inválido"})
		}

		idPaypal, err := c.ParamsInt("id_paypal")
		if err != nil || idPaypal <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "id_paypal inválido"})
		}

		res, err := (*db).Exec(`
			UPDATE p
			SET p.estado = 'INACTIVA'
			FROM paypal p
			INNER JOIN metodos_pago m ON m.id_metodo = p.id_metodo
			WHERE p.id_paypal = @id_paypal
			  AND m.id_cliente = @id_cliente
			  AND m.tipo = 'PAYPAL'
			  AND p.estado = 'ACTIVA'
		`,
			sql.Named("id_paypal", idPaypal),
			sql.Named("id_cliente", idCliente),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		affected, _ := res.RowsAffected()
		if affected == 0 {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "PayPal no encontrado o ya está inactivo",
			})
		}
		utils.RegistrarLog(db, idCliente, "Eliminar PayPal", fmt.Sprintf("Cuenta PayPal eliminada: ID %d", idPaypal))

		return c.JSON(fiber.Map{
			"success": true,
			"message": "PayPal desactivado correctamente",
		})
	}
}
