package utils

import (
	"database/sql"
	"log"
	"time"
)

func RegistrarLog(
	db **sql.DB,
	idUsuario int,
	accion string,
	detalle string,
) {

	if db == nil || *db == nil {
		log.Println("RegistrarLog → DB no disponible")
		return
	}

	fechaHora := time.Now()

	_, err := (*db).Exec(`
		INSERT INTO log (id_usuario, accion, detalle, fecha_hora)
		VALUES (@id_usuario, @accion, @detalle, @fecha_hora)
	`,
		sql.Named("id_usuario", idUsuario),
		sql.Named("accion", accion),
		sql.Named("detalle", detalle),
		sql.Named("fecha_hora", fechaHora),
	)

	if err != nil {
		log.Println("RegistrarLog → error insertando log:", err)
	}
}
