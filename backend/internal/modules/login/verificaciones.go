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
)

func EnviarCorreoConfirmacion(correo string, db *sql.DB, sesionAdmin bool) error {
	email := os.Getenv("CorreoSistema")
	password := os.Getenv("ContraCorreoSistema")

	if email == "" || password == "" {
		return fmt.Errorf("no se encontraron credenciales en .env")
	}

	codigo := GenerarCodigo()

	smtpHost := "smtp.gmail.com"
	smtpPort := "587"
	auth := smtp.PlainAuth("", email, password, smtpHost)

	var mensaje string

	if sesionAdmin {
		mensaje = fmt.Sprintf(`Subject: Confirmación de inicio de sesión en BKNG-HUB
		To: %s
		From: %s
		MIME-version: 1.0;
		Content-Type: text/plain; charset="UTF-8";

		Hola,

		Gracias por iniciar sesión. Tu código de inicio de sesión es: %s

		Por favor, ingrésalo para iniciar sesión, el código expira en 2 minutos.
		`, correo, email, codigo)
	} else {
		mensaje = fmt.Sprintf(`Subject: Confirmación de correo en BKNG-HUB
		To: %s
		From: %s
		MIME-version: 1.0;
		Content-Type: text/plain; charset="UTF-8";

		Hola,

		Gracias por registrarte. Tu código de confirmación es: %s

		Por favor, ingrésalo para confirmar tu correo, el código expira en 2 minutos.
		`, correo, email, codigo)
	}

	err := smtp.SendMail(smtpHost+":"+smtpPort, auth, email, []string{correo}, []byte(mensaje))
	if err != nil {
		log.Println("Error enviando correo:", err)
		return err
	}

	log.Println("Correo enviado a", correo, "con codigo", codigo)

	err = RegistrarCodigo(correo, codigo, db)
	if err != nil {
		log.Fatal(err)
	}

	return nil
}

func GenerarCodigo() string {
	const longitud = 6
	const conjuntoCaracteres = "abcdefghijklmnopqrstuvwxyz" +
		"ABCDEFGHIJKLMNOPQRSTUVWXYZ" +
		"0123456789"

	codigo := make([]byte, longitud)

	for i := range codigo {
		numeroAleatorio, err := rand.Int(
			rand.Reader,
			big.NewInt(int64(len(conjuntoCaracteres))),
		)
		if err != nil {
			return ""
		}
		codigo[i] = conjuntoCaracteres[numeroAleatorio.Int64()]
	}

	return string(codigo)
}

func RegistrarCodigo(correo, codigo string, db *sql.DB) error {
	ahora := time.Now()
	expiracion := ahora.Add(2 * time.Minute)

	updateQuery := `
		UPDATE codigos_confirmacion
		SET codigo = @p1,
		    creado_en = @p2,
		    expiracion = @p3,
		    usado = 0
		WHERE correo = @p4 AND usado = 0
	`

	res, err := db.Exec(updateQuery, codigo, ahora, expiracion, correo)
	if err != nil {
		return fmt.Errorf("error actualizando el código en la base: %w", err)
	}

	rowsAffected, err := res.RowsAffected()
	if err != nil {
		return fmt.Errorf("error obteniendo filas afectadas: %w", err)
	}

	if rowsAffected == 0 {
		insertQuery := `
			INSERT INTO codigos_confirmacion (correo, codigo, creado_en, expiracion, usado)
			VALUES (@p1, @p2, @p3, @p4, 0)
		`

		_, err := db.Exec(insertQuery, correo, codigo, ahora, expiracion)
		if err != nil {
			return fmt.Errorf("error guardando el código en la base: %w", err)
		}
	}

	return nil
}
