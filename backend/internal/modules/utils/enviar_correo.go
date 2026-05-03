package utils

import (
	"database/sql"
	"fmt"
	"log"
	"net/smtp"
	"os"
)

func NotificarUsuarioPorID(
	db **sql.DB,
	idUsuario int,
	asunto string,
	mensaje string,
) {

	var (
		correo   string
		nombre   string
		apellido string
	)

	err := (*db).QueryRow(`
		SELECT 
			u.email,
			ISNULL(c.nombre, s.nombre),
			ISNULL(c.apellido, s.apellido)
		FROM usuarios u
		LEFT JOIN clientes c ON c.id_cliente = u.id_usuario
		LEFT JOIN socios_alojamiento s ON s.id_socio = u.id_usuario
		WHERE u.id_usuario = @id
	`, sql.Named("id", idUsuario)).Scan(&correo, &nombre, &apellido)

	if err != nil {
		log.Println("NotificarUsuarioPorID → error obteniendo datos:", err)
		return
	}

	usuarioCorreo := os.Getenv("CorreoSistema")
	passwordCorreo := os.Getenv("ContraCorreoSistema")

	host := "smtp.gmail.com"
	port := "587"

	headers := fmt.Sprintf(
		"From: %s\r\nTo: %s\r\nSubject: %s\r\n\r\n",
		usuarioCorreo,
		correo,
		asunto,
	)

	body := fmt.Sprintf(
		"Hola %s %s,\n\n%s\n\nSaludos.",
		nombre,
		apellido,
		mensaje,
	)

	msg := []byte(headers + body)

	auth := smtp.PlainAuth("", usuarioCorreo, passwordCorreo, host)

	if err := smtp.SendMail(
		host+":"+port,
		auth,
		usuarioCorreo,
		[]string{correo},
		msg,
	); err != nil {
		log.Println("NotificarUsuarioPorID → error enviando correo:", err)
	}

	RegistrarLog(db, idUsuario, "Notificación enviada", fmt.Sprintf("Asunto: %s", asunto))
}
func EnviarCorreo(correoDestino, asunto, mensaje string) error {
	if correoDestino == "" || asunto == "" || mensaje == "" {
		return fmt.Errorf("correoDestino, asunto y mensaje son obligatorios")
	}

	usuario := os.Getenv("CorreoSistema")
	password := os.Getenv("ContraCorreoSistema")

	if usuario == "" || password == "" {
		return fmt.Errorf("faltan variables de entorno: CorreoSistema o ContraCorreoSistema")
	}

	host := "smtp.gmail.com"
	port := "587"

	headers := fmt.Sprintf(
		"From: %s\r\nTo: %s\r\nSubject: %s\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=\"UTF-8\"\r\n\r\n",
		usuario, correoDestino, asunto,
	)

	body := mensaje + "\r\n"

	msg := []byte(headers + body)

	auth := smtp.PlainAuth("", usuario, password, host)

	if err := smtp.SendMail(host+":"+port, auth, usuario, []string{correoDestino}, msg); err != nil {
		return fmt.Errorf("error enviando correo: %w", err)
	}

	return nil
}
