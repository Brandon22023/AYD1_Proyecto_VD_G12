package utils

import (
	"database/sql"
	"time"
)

func PuedeAccederUsuario(db **sql.DB, idUsuario int) (bool, error) {

	type Veto struct {
		IdVeto   int
		Tipo     string
		FechaFin sql.NullTime
	}

	var veto Veto

	err := (*db).QueryRow(`
		SELECT TOP 1
			id_veto,
			tipo,
			fecha_fin
		FROM vetos
		WHERE id_usuario = @id_usuario
		  AND estado = 'ACTIVO'
		ORDER BY fecha_inicio DESC
	`,
		sql.Named("id_usuario", idUsuario),
	).Scan(&veto.IdVeto, &veto.Tipo, &veto.FechaFin)

	if err == sql.ErrNoRows {
		return true, nil
	}

	if err != nil {
		return false, err
	}

	if veto.Tipo == "PERMANENTE" {
		return false, nil
	}

	if veto.Tipo == "TEMPORAL" {

		if !veto.FechaFin.Valid {
			return false, nil
		}

		if time.Now().Before(veto.FechaFin.Time) {
			return false, nil
		}

		tx, err := (*db).Begin()
		if err != nil {
			return false, err
		}
		defer tx.Rollback()

		_, err = tx.Exec(`
			UPDATE vetos
			SET estado = 'EXPIRADO'
			WHERE id_veto = @id_veto
		`, sql.Named("id_veto", veto.IdVeto))
		if err != nil {
			return false, err
		}

		_, err = tx.Exec(`
			UPDATE usuarios
			SET estado = 'ACTIVO'
			WHERE id_usuario = @id_usuario
		`, sql.Named("id_usuario", idUsuario))
		if err != nil {
			return false, err
		}

		if err := tx.Commit(); err != nil {
			return false, err
		}

		return true, nil
	}

	return false, nil
}
