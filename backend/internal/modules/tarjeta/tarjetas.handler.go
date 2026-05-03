package tarjeta

import (
	"backend/internal/modules/utils"
	"database/sql"
	"fmt"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
)

func CrearMetodoPago(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		type Request struct {
			IdCliente       int     `json:"id_cliente"`
			Tipo            string  `json:"tipo"` // TARJETA o PAYPAL
			Numero          string  `json:"numero,omitempty"`
			NombreTitular   string  `json:"nombre_titular,omitempty"`
			FechaExpiracion string  `json:"fecha_expiracion,omitempty"` // YYYY-MM-DD
			Marca           string  `json:"marca,omitempty"`
			Saldo           float64 `json:"saldo,omitempty"`
			Pin             string  `json:"pin,omitempty"`
			EmailPaypal     string  `json:"email_paypal,omitempty"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "JSON inválido"})
		}

		// Validación básica
		if req.IdCliente <= 0 || (req.Tipo != "TARJETA" && req.Tipo != "PAYPAL") {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "Campos obligatorios faltantes o tipo inválido"})
		}

		tx, err := (*db).Begin()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al iniciar transacción"})
		}
		defer tx.Rollback()

		// Insertar en metodos_pago y obtener id_metodo
		var idMetodo int
		err = tx.QueryRow(`
			INSERT INTO metodos_pago (id_cliente, tipo)
			OUTPUT INSERTED.id_metodo
			VALUES (@id_cliente, @tipo)
		`,
			sql.Named("id_cliente", req.IdCliente),
			sql.Named("tipo", req.Tipo),
		).Scan(&idMetodo)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		// Insert según tipo
		switch req.Tipo {
		case "TARJETA":
			// Validación de campos tarjeta
			if req.Numero == "" || req.NombreTitular == "" || req.FechaExpiracion == "" || req.Marca == "" || req.Pin == "" {
				return c.Status(400).JSON(fiber.Map{"success": false, "message": "Campos obligatorios de tarjeta faltantes"})
			}
			// Validar fecha
			if _, err := time.Parse("2006-01-02", req.FechaExpiracion); err != nil {
				return c.Status(400).JSON(fiber.Map{"success": false, "message": "Formato de fecha inválido. Use YYYY-MM-DD"})
			}

			_, err = tx.Exec(`
				INSERT INTO tarjetas (
					id_metodo, numero, nombre_titular, fecha_expiracion, marca, saldo, pin, estado
				) VALUES (
					@id_metodo, @numero, @nombre, @fecha, @marca, @saldo, @pin, 'ACTIVA'
				)
			`,
				sql.Named("id_metodo", idMetodo),
				sql.Named("numero", req.Numero),
				sql.Named("nombre", req.NombreTitular),
				sql.Named("fecha", req.FechaExpiracion),
				sql.Named("marca", req.Marca),
				sql.Named("saldo", req.Saldo),
				sql.Named("pin", req.Pin),
			)

		case "PAYPAL":
			// Validación de campo PayPal
			if req.EmailPaypal == "" {
				return c.Status(400).JSON(fiber.Map{"success": false, "message": "Campo email_paypal obligatorio"})
			}

			_, err = tx.Exec(`
				INSERT INTO paypal (id_metodo, email_paypal)
				VALUES (@id_metodo, @email)
			`,
				sql.Named("id_metodo", idMetodo),
				sql.Named("email", req.EmailPaypal),
			)
		}

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		if err := tx.Commit(); err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": "Error al confirmar transacción"})
		}
		utils.RegistrarLog(db, req.IdCliente, "Crear método de pago", fmt.Sprintf("Método de pago creado: %s", req.Tipo))

		return c.Status(201).JSON(fiber.Map{"success": true, "message": "Método de pago registrado correctamente"})
	}
}

func GetTarjetasCliente(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{"success": false, "message": "Base de datos no disponible"})
		}

		idCliente, err := c.ParamsInt("id_cliente")
		if err != nil || idCliente <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "id_cliente inválido"})
		}

		rows, err := (*db).Query(`
			SELECT
				t.id_tarjeta,
				t.id_metodo,
				t.numero,
				t.nombre_titular,
				CONVERT(varchar(10), t.fecha_expiracion, 23) AS fecha_expiracion,
				t.marca,
				t.saldo
			FROM tarjetas t
			INNER JOIN metodos_pago m ON m.id_metodo = t.id_metodo
			WHERE m.id_cliente = @id_cliente 
			  AND m.tipo = 'TARJETA'
			  AND t.estado = 'ACTIVA'
			ORDER BY t.id_tarjeta DESC
		`, sql.Named("id_cliente", idCliente))

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}
		defer rows.Close()

		var tarjetas []fiber.Map

		for rows.Next() {
			var (
				idTarjeta, idMetodo                    int
				numero, nombreTitular, fechaExp, marca string
				saldo                                  float64
			)

			if err := rows.Scan(&idTarjeta, &idMetodo, &numero, &nombreTitular, &fechaExp, &marca, &saldo); err != nil {
				return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
			}

			mask := numero
			if len(numero) >= 4 {
				mask = "**** **** **** " + numero[len(numero)-4:]
			} else {
				mask = "****"
			}

			tarjetas = append(tarjetas, fiber.Map{
				"id_tarjeta":       idTarjeta,
				"id_metodo":        idMetodo,
				"numero_mask":      mask,
				"nombre_titular":   nombreTitular,
				"fecha_expiracion": fechaExp,
				"marca":            marca,
				"saldo":            saldo,
			})
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data":    tarjetas,
		})
	}
}

func GetTarjetaCliente(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{"success": false, "message": "Base de datos no disponible"})
		}

		idCliente, err := c.ParamsInt("id_cliente")
		if err != nil || idCliente <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "id_cliente inválido"})
		}

		idTarjeta, err := c.ParamsInt("id_tarjeta")
		if err != nil || idTarjeta <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "id_tarjeta inválido"})
		}

		var (
			idMetodo                               int
			numero, nombreTitular, fechaExp, marca string
			saldo                                  float64
		)

		err = (*db).QueryRow(`
			SELECT
				t.id_metodo,
				t.numero,
				t.nombre_titular,
				CONVERT(varchar(10), t.fecha_expiracion, 23) AS fecha_expiracion,
				t.marca,
				t.saldo
			FROM tarjetas t
			INNER JOIN metodos_pago m ON m.id_metodo = t.id_metodo
			WHERE t.id_tarjeta = @id_tarjeta
			  AND m.id_cliente = @id_cliente
			  AND m.tipo = 'TARJETA'
			  AND t.estado = 'ACTIVA'
		`,
			sql.Named("id_tarjeta", idTarjeta),
			sql.Named("id_cliente", idCliente),
		).Scan(&idMetodo, &numero, &nombreTitular, &fechaExp, &marca, &saldo)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{"success": false, "message": "Tarjeta no encontrada"})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		mask := "****"
		if len(numero) >= 4 {
			mask = "**** **** **** " + numero[len(numero)-4:]
		}

		return c.JSON(fiber.Map{
			"success": true,
			"data": fiber.Map{
				"id_cliente":       idCliente,
				"id_tarjeta":       idTarjeta,
				"id_metodo":        idMetodo,
				"numero_mask":      mask,
				"nombre_titular":   nombreTitular,
				"fecha_expiracion": fechaExp,
				"marca":            marca,
				"saldo":            saldo,
			},
		})
	}
}

func ActualizarTarjeta(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{"success": false, "message": "Base de datos no disponible"})
		}

		idCliente, err := c.ParamsInt("id_cliente")
		if err != nil || idCliente <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "id_cliente inválido"})
		}

		idTarjeta, err := c.ParamsInt("id_tarjeta")
		if err != nil || idTarjeta <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "id_tarjeta inválido"})
		}

		type Request struct {
			NombreTitular   *string `json:"nombre_titular"`
			FechaExpiracion *string `json:"fecha_expiracion"`
			Marca           *string `json:"marca"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "JSON inválido"})
		}

		if req.NombreTitular == nil && req.FechaExpiracion == nil && req.Marca == nil {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "No hay campos para actualizar"})
		}

		var idMetodo int
		err = (*db).QueryRow(`
			SELECT t.id_metodo
			FROM tarjetas t
			INNER JOIN metodos_pago m ON m.id_metodo = t.id_metodo
			WHERE t.id_tarjeta = @id_tarjeta
			  AND m.id_cliente = @id_cliente
			  AND m.tipo = 'TARJETA'
		`,
			sql.Named("id_tarjeta", idTarjeta),
			sql.Named("id_cliente", idCliente),
		).Scan(&idMetodo)

		if err == sql.ErrNoRows {
			return c.Status(404).JSON(fiber.Map{"success": false, "message": "Tarjeta no encontrada para este cliente"})
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		sets := []string{}
		args := []any{
			sql.Named("id_tarjeta", idTarjeta),
		}

		if req.NombreTitular != nil {
			sets = append(sets, "nombre_titular = @nombre_titular")
			args = append(args, sql.Named("nombre_titular", *req.NombreTitular))
		}

		if req.FechaExpiracion != nil {
			sets = append(sets, "fecha_expiracion = @fecha_expiracion")
			args = append(args, sql.Named("fecha_expiracion", *req.FechaExpiracion))
		}

		if req.Marca != nil {
			sets = append(sets, "marca = @marca")
			args = append(args, sql.Named("marca", *req.Marca))
		}

		query := "UPDATE tarjetas SET " + strings.Join(sets, ", ") + " WHERE id_tarjeta = @id_tarjeta"

		_, err = (*db).Exec(query, args...)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}
		utils.RegistrarLog(db, idCliente, "Actualizar tarjeta", fmt.Sprintf("Tarjeta actualizada: ID %d", idTarjeta))

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Tarjeta actualizada correctamente",
		})
	}

	/* Ejemplo de request JSON:
	{
	  "nombre_titular": "Carlos López",
	  "fecha_expiracion": "2028-05-01",
	  "marca": "VISA"
	}
	*/
}

func RecargarSaldoTarjeta(db **sql.DB) fiber.Handler {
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

		idTarjeta, err := c.ParamsInt("id_tarjeta")
		if err != nil || idTarjeta <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_tarjeta inválido",
			})
		}

		type Request struct {
			Monto float64 `json:"monto"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil || req.Monto <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "Monto inválido",
			})
		}

		res, err := (*db).Exec(`
			UPDATE t
			SET t.saldo = t.saldo + @monto
			FROM tarjetas t
			INNER JOIN metodos_pago m ON m.id_metodo = t.id_metodo
			WHERE t.id_tarjeta = @id_tarjeta
			  AND m.id_cliente = @id_cliente
			  AND m.tipo = 'TARJETA'
		`,
			sql.Named("monto", req.Monto),
			sql.Named("id_tarjeta", idTarjeta),
			sql.Named("id_cliente", idCliente),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		affected, _ := res.RowsAffected()
		if affected == 0 {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Tarjeta no encontrada para este cliente",
			})
		}
		utils.RegistrarLog(db, idCliente, "Recargar saldo tarjeta", fmt.Sprintf("Saldo recargado en tarjeta ID %d: %.2f", idTarjeta, req.Monto))

		return c.JSON(fiber.Map{
			"success":        true,
			"message":        "Saldo recargado correctamente",
			"monto_agregado": req.Monto,
		})
	}

	/*  Ejemplo de request JSON:
	{
	  "monto": 250.50
	}
	*/
}
func DesactivarTarjeta(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{"success": false, "message": "Base de datos no disponible"})
		}

		idCliente, err := c.ParamsInt("id_cliente")
		if err != nil || idCliente <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "id_cliente inválido"})
		}

		idTarjeta, err := c.ParamsInt("id_tarjeta")
		if err != nil || idTarjeta <= 0 {
			return c.Status(400).JSON(fiber.Map{"success": false, "message": "id_tarjeta inválido"})
		}

		res, err := (*db).Exec(`
			UPDATE t
			SET t.estado = 'INACTIVA'
			FROM tarjetas t
			INNER JOIN metodos_pago m ON m.id_metodo = t.id_metodo
			WHERE t.id_tarjeta = @id_tarjeta
			  AND m.id_cliente = @id_cliente
			  AND m.tipo = 'TARJETA'
			  AND t.estado = 'ACTIVA'
		`,
			sql.Named("id_tarjeta", idTarjeta),
			sql.Named("id_cliente", idCliente),
		)

		if err != nil {
			return c.Status(500).JSON(fiber.Map{"success": false, "message": err.Error()})
		}

		affected, _ := res.RowsAffected()
		if affected == 0 {
			return c.Status(404).JSON(fiber.Map{
				"success": false,
				"message": "Tarjeta no encontrada o ya está inactiva",
			})
		}
		utils.RegistrarLog(db, idCliente, "Desactivar tarjeta", fmt.Sprintf("Tarjeta desactivada: ID %d", idTarjeta))

		return c.JSON(fiber.Map{
			"success": true,
			"message": "Tarjeta desactivada correctamente",
		})
	}
}

func VerificarPinTarjeta(db **sql.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {

		if db == nil || *db == nil {
			return c.Status(503).JSON(fiber.Map{
				"success": false,
				"message": "Base de datos no disponible",
			})
		}

		idTarjeta, err := c.ParamsInt("id_tarjeta")
		if err != nil || idTarjeta <= 0 {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "id_tarjeta inválido",
			})
		}

		type Request struct {
			Pin string `json:"pin"`
		}

		var req Request
		if err := c.BodyParser(&req); err != nil || req.Pin == "" {
			return c.Status(400).JSON(fiber.Map{
				"success": false,
				"message": "PIN requerido",
			})
		}

		var pinBD string

		err = (*db).QueryRow(`
			SELECT pin
			FROM tarjetas
			WHERE id_tarjeta = @id_tarjeta
			  AND estado = 'ACTIVA'
		`,
			sql.Named("id_tarjeta", idTarjeta),
		).Scan(&pinBD)

		if err == sql.ErrNoRows {
			return c.JSON(fiber.Map{
				"success": true,
				"valido":  false,
			})
		}

		if err != nil {
			return c.Status(500).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}

		if pinBD == req.Pin {
			return c.JSON(fiber.Map{
				"success": true,
				"valido":  true,
			})
		}
		utils.RegistrarLog(db, 0, "Verificar PIN tarjeta", fmt.Sprintf("Intento de verificación de PIN en tarjeta ID %d", idTarjeta))

		return c.JSON(fiber.Map{
			"success": true,
			"valido":  false,
		})
	}

	/*	entrada:
				{
				  "pin": "1234"
				}

				saida:
				{
			      "success": true,
		  		  "valido": true
				}
	*/
}
