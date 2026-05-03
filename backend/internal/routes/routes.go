package routes

import (
	"database/sql"

	"github.com/gofiber/fiber/v2"

	"backend/internal/middlewares"
	"backend/internal/modules/admin"
	"backend/internal/modules/alojamientos"
	"backend/internal/modules/cliente"
	"backend/internal/modules/cupones"
	"backend/internal/modules/generardatos"
	"backend/internal/modules/gestionvuelos"
	"backend/internal/modules/health"
	"backend/internal/modules/login"
	"backend/internal/modules/register"
	"backend/internal/modules/reportegenerales"
	"backend/internal/modules/reportes"
	reportesaerolineas "backend/internal/modules/reportes_aerolineas"
	reportessocios "backend/internal/modules/reportes_socios"
	"backend/internal/modules/reservas"
	"backend/internal/modules/solicitudes_cambio"
	"backend/internal/modules/tarjeta"
	"backend/internal/modules/user"
)

func SetupRoutes(app *fiber.App, db **sql.DB) {

	api := app.Group("/")

	api.Get("/health", middlewares.CORS(health.Handler))

	api.Post("/register", middlewares.CORS(register.RegistrarUsuario(db)))

	api.Post("/login", middlewares.CORS(login.Login(db)))

	api.Post("/confirmar_correo", middlewares.CORS(login.ConfirmarCorreo(db)))

	api.Post("/register/test", middlewares.CORS(register.RegistrarClienteTest(db)))

	// ================= AEROLÍNEAS =================
	api.Get(
		"/aerolineas/:id",
		middlewares.CORS(register.GetAerolineaByID(db)),
	)

	// ================= SOCIOS =================
	api.Get(
		"/socios/:id",
		middlewares.CORS(register.GetSocioByID(db)),
	)

	// ================= CLIENTES =================
	api.Get(
		"/clientes/:id",
		middlewares.CORS(register.GetClienteByID(db)),
	)

	api.Get("/ver/usuarios", middlewares.CORS(register.GetUsuarios(db)))

	api.Get("/admin/creacion", middlewares.CORS(admin.CrearAdmin(db)))

	api.Get("/admin/socios/pendientes", middlewares.CORS(admin.GetSociosPendientes(db)))

	api.Put("/admin/socios/:id/aprobar", middlewares.CORS(admin.AprobarSocio(db)))

	api.Put("/admin/socios/:id/rechazar", middlewares.CORS(admin.RechazarSocio(db)))

	api.Get("/aerolineas_pendientes", middlewares.CORS(login.AerolineasPendientesAprobacion(db)))

	api.Post("/crear_cita_aerolinea", middlewares.CORS(login.GuardarCita(db)))

	api.Get("/ver_citas_aerolineas", middlewares.CORS(login.ObtenerCitas(db)))

	api.Post("/aceptar_aerolineas", middlewares.CORS(login.AceptarAerolinea(db)))
	api.Put("/usuarios/:id/contrasena", middlewares.CORS(login.ActualizarContraseñaSocio(db)))

	api.Post("/rechazar_aerolineas", middlewares.CORS(login.RechazarAerolinea(db)))
	api.Post("/socios/pendientes/validar", middlewares.CORS(login.ValidarSocioPendienteContra(db)))

	api.Get("/clientes/:id/perfil", middlewares.CORS(cliente.Mostrar_Cliente(db)))

	api.Put("/clientes/:id/perfil", middlewares.CORS(cliente.EditarCliente(db)))

	// crud carrito

	app.Get("/carrito/:id_cliente", middlewares.CORS(user.ObtenerCarritoCliente(db)))

	app.Post("/carrito", middlewares.CORS(user.CrearOCarritoActivo(db)))

	app.Post("/carrito/detalle", middlewares.CORS(user.AgregarDetalleCarrito(db)))

	app.Delete("/carrito/detalle/eliminar/:id_detalle", middlewares.CORS(user.EliminarDetalleCarrito(db)))

	app.Post("/carrito/pagar/:id_cliente", middlewares.CORS(user.PagarCarrito(db)))

	// cerud alojamientos

	app.Post("/socio/alojamientos/crear", middlewares.CORS(alojamientos.CrearAlojamiento(db)))

	app.Put("/socio/alojamientos/actualizar/:id_alojamiento", middlewares.CORS(alojamientos.ActualizarAlojamiento(db)))

	app.Delete("/socio/alojamientos/eliminar/:id_alojamiento", middlewares.CORS(alojamientos.EliminarAlojamiento(db)))

	app.Put("/socio/alojamientos/ocultar/:id_alojamiento", middlewares.CORS(alojamientos.OcultarAlojamiento(db)))

	app.Put("/socio/alojamientos/activar/:id_alojamiento", middlewares.CORS(alojamientos.ActivarAlojamiento(db)))

	app.Get("/socio/ver/alojamientos/:id_socio", middlewares.CORS(alojamientos.ObtenerAlojamientosSocio(db)))

	app.Get("/socio/alojamientos/verTodos", middlewares.CORS(alojamientos.ObtenerTodosAlojamientos(db)))

	// RESEÑAS

	app.Post("/cliente/resena/crear", middlewares.CORS(user.CrearResena(db)))

	app.Put("/socio/resenas/responder/:id_resena", middlewares.CORS(user.ResponderResena(db)))

	app.Get("/cliente/resenas/alojamiento/:id_alojamiento", middlewares.CORS(user.ObtenerResenasAlojamiento(db)))

	app.Get("/cliente/resenas/aerolinea/:id_aerolinea", middlewares.CORS(user.ObtenerResenasAerolinea(db)))

	app.Get("/socio/ver/alojamientos/:id_socio",
		middlewares.CORS(alojamientos.ObtenerAlojamientosSocio(db)),
	)
	api.Post("/cliente/tarjetas", middlewares.CORS(tarjeta.CrearMetodoPago(db)))

	api.Get("/clientes/:id_cliente/tarjetas", middlewares.CORS(tarjeta.GetTarjetasCliente(db)))

	api.Get("/clientes/:id_cliente/tarjetas/:id_tarjeta", middlewares.CORS(tarjeta.GetTarjetaCliente(db)))

	api.Put("/clientes/:id_cliente/tarjetas/:id_tarjeta", middlewares.CORS(tarjeta.ActualizarTarjeta(db)))

	api.Put("/clientes/:id_cliente/tarjetas/:id_tarjeta/recargar", middlewares.CORS(tarjeta.RecargarSaldoTarjeta(db)))

	api.Delete("/clientes/:id_cliente/tarjetas/:id_tarjeta", middlewares.CORS(tarjeta.DesactivarTarjeta(db)))
	app.Post("/vuelos_csv", middlewares.CORS(gestionvuelos.ProcesarCSV(db)))

	app.Post("/registrar_vuelo_manual", middlewares.CORS(gestionvuelos.RegistrarVuelos(db)))

	app.Get("/obtener_vuelos", middlewares.CORS(gestionvuelos.ObtenerVuelos(db)))

	api.Get("/cliente/:id_usuario/pagos-activos", middlewares.CORS(user.GetPagosActivosSinReembolso(db)))

	api.Post("/cliente/reembolsos", middlewares.CORS(user.SolicitarReembolso(db)))

	api.Get("/cliente/reembolsos/:id_usuario", middlewares.CORS(user.ListarReembolsosSolicitados(db)))

	api.Get("/admin/aceptar-reembolso/:id_reembolso", middlewares.CORS(user.AceptarReembolso(db)))
	api.Get("/admin/rechazar-reembolso/:id_reembolso", middlewares.CORS(user.RechazarReembolso(db)))
	api.Get("/admin/verTodosReembolsos", middlewares.CORS(user.ObtenerTodosReembolsos(db)))

	app.Get("/cliente/pagos/:id_usuario",
		middlewares.CORS(user.ListarPagosCliente(db)),
	)

	api.Post("/cliente/tarjeta/validar", middlewares.CORS(tarjeta.VerificarPinTarjeta(db)))

	//RESERVAS ALOJAMIENTO ENDPOINTS
	//AGREGAR ALOJAMIENTO AL CARRITO
	app.Post("/cliente/carrito/agregar-alojamiento", middlewares.CORS(reservas.AgregarAlojamientoAlCarrito(db)))
	//VERIFICAR DISPONIBILIDAD DE RESERVA
	app.Post("/cliente/reservas/verificar-disponibilidad", middlewares.CORS(reservas.VerificarDisponibilidad(db)))
	//RESERVAS DE UN CLIENTE EN ESPECIFICO
	app.Get("/cliente/reservas/cliente/:id_cliente", middlewares.CORS(reservas.ObtenerReservasCliente(db)))
	//DETALLE DE UNA RESERVA
	app.Get("/cliente/reservas/:id_reserva/detalle", middlewares.CORS(reservas.ObtenerDetalleReserva(db)))
	//OBTENER DETALLE DE ALOJAMIENTO EN ESPECIFICO
	app.Get("/cliente/alojamientos/:id_alojamiento/detalle", middlewares.CORS(alojamientos.ObtenerDetalleAlojamiento(db)))
	//OBTENER VUELOS SUGERIDOS PARA UN ALOJAMIENTO
	app.Get("/cliente/alojamientos/:id_alojamiento/vuelos-sugeridos", middlewares.CORS(alojamientos.ObtenerVuelosSugeridos(db)))

	app.Get("/socio/:id_socio/clientes-alojados", middlewares.CORS(reservas.ObtenerClientesAlojadosPorSocio(db)))
	//REPORTES
	//PARA QUE PUEDA VER LOS SERVICIOS QUE TIENE ) SE TOMA DE LA TABLA COMPRA)
	api.Get("/clientes/:id_cliente/servicios-adquiridos", middlewares.CORS(reportes.ObtenerServiciosAdquiridos(db)))

	//PARA HACER EL REPORTE
	api.Post("/clientes/:id_cliente/reportes", middlewares.CORS(reportes.CrearReporte(db)))

	//HISTORIAL DE TODOS SUS REPORTES
	api.Get("/clientes/:id_cliente/reportes", middlewares.CORS(reportes.ObtenerHistorialReportes(db)))

	api.Put("/admin/reporte/aceptar/:id_reporte", middlewares.CORS(reportes.AprobarReporte(db)))

	api.Put("/admin/reporte/rechazar/:id_reporte", middlewares.CORS(reportes.RechazarReporte(db)))

	//CREAR PAYPAL
	api.Post("/cliente/paypal", middlewares.CORS(tarjeta.CrearPaypal(db)))

	//PIN PAYPAL
	api.Post("/cliente/paypal/validar", middlewares.CORS(tarjeta.EnviarPinCorreo(db)))

	//ELIMINAR PAYPAL
	api.Delete("/clientes/:id_cliente/paypal/:id_paypal", middlewares.CORS(tarjeta.EliminarPaypal(db)))

	//VERIFICAR PIN PAYPAL
	api.Post("/cliente/paypal/verificar", middlewares.CORS(tarjeta.ValidarPinCorreo(db)))

	//VER PAYPALS DEL CLIENTE
	api.Get("/clientes/:id_cliente/paypal", middlewares.CORS(tarjeta.GetPaypalsCliente(db)))

	//PAGAR CARRITO CON PAYPAL
	api.Post("/clientes/:id_cliente/pagar/paypal", user.PagarCarritoPaypal(db))

	// SOLICITUDES DE CAMBIO DE PERFIL

	api.Post("/socio/:id/perfil/solicitar-cambio", middlewares.CORS(solicitudes_cambio.CrearSolicitudCambioSocio(db)))
	api.Get("/socio/:id/perfil/solicitudes", middlewares.CORS(solicitudes_cambio.ObtenerSolicitudesPorUsuario(db)))

	api.Post("/aerolinea/:id/perfil/solicitar-cambio", middlewares.CORS(solicitudes_cambio.CrearSolicitudCambioAerolinea(db)))
	api.Get("/aerolinea/:id/perfil/solicitudes", middlewares.CORS(solicitudes_cambio.ObtenerSolicitudesPorUsuario(db)))

	api.Get("/admin/solicitudes-cambio/pendientes", middlewares.CORS(admin.ObtenerSolicitudesPendientes(db)))
	api.Get("/admin/solicitudes-cambio/:id/detalle", middlewares.CORS(admin.ObtenerSolicitudDetalle(db)))
	api.Put("/admin/solicitudes-cambio/:id/aprobar/:id_admin", middlewares.CORS(admin.AprobarSolicitudCambio(db)))
	api.Put("/admin/solicitudes-cambio/:id/rechazar/:id_admin", middlewares.CORS(admin.RechazarSolicitudCambio(db)))

	app.Post("/sugerir_alojamientos", middlewares.CORS(gestionvuelos.SugerirAlojamientosPorVuelo(db)))

	app.Get("/ws/vuelos", gestionvuelos.WebSocketVuelos(db))

	app.Post("/generar_alojamientos", middlewares.CORS(generardatos.CrearAlojamiento(db)))

	app.Post("/generar_resenas", middlewares.CORS(generardatos.CrearResena(db)))

	app.Delete("/limpiar_datos_automaticos", middlewares.CORS(generardatos.LimpiarDatos(db)))

	app.Get("/vuelos_por_aerolinea", middlewares.CORS(gestionvuelos.ObtenerVuelosPorID(db)))

	// Veto PERMANENTE
	app.Post("/admin/vetar-usuario", middlewares.CORS(admin.VetarUsuario(db)))

	// Veto TEMPORAL
	app.Post("/admin/veto-temporal", middlewares.CORS(admin.CrearVetoTemporal(db)))

	//BUSQUEDA
	//BUSQUEDA Y FILTRADO DE ALOJAMIENTOS
	app.Get("/cliente/alojamientos/buscar", middlewares.CORS(alojamientos.BuscarYFiltrarAlojamientos(db)))

	app.Put("/editar_vuelo", middlewares.CORS(gestionvuelos.EditarVuelo(db)))

	app.Delete("/eliminar_vuelo/:id_vuelo", middlewares.CORS(gestionvuelos.EliminarVuelo(db)))

	app.Put("/atrasar_vuelo", middlewares.CORS(gestionvuelos.AtrasarVuelo(db)))

	app.Get("/alojamientos_usos/:id_alojamiento", middlewares.CORS(reportessocios.UsuariosQueUsaronAlojamiento(db)))

	app.Get("/alojamientos_reporte_comentarios/:id_alojamiento", middlewares.CORS(reportessocios.ReporteResenasAlojamiento(db)))

	//CUPONES CREAR
	app.Post("/cupones", middlewares.CORS(cupones.CrearCupon(db)))

	//VER CUPONES USADOS
	app.Get("/cupones/usados/:id_cliente", middlewares.CORS(cupones.GetCuponesUsadosCliente(db)))

	//VER CUPONES DE VUELO
	app.Get("/cupones/vuelo", middlewares.CORS(cupones.GetCuponesVuelo(db)))

	//VER CUPONES DE ALOJAMIENTO
	app.Get("/cupones/alojamiento", middlewares.CORS(cupones.GetCuponesAlojamiento(db)))

	app.Post("/socio_reportar_usuario", middlewares.CORS(reportessocios.ReportarUsuario(db)))

	app.Get("/reportes_de_usuarios_a_alojamiento/:id_alojamiento", middlewares.CORS(reportessocios.ReportesDeUsuarioAlojamiento(db)))

	app.Get("/ganancias_alojamiento", middlewares.CORS(reportessocios.ReportesGananciasAlojamiento(db)))

	app.Get("/ganancias_aerolinea", middlewares.CORS(reportesaerolineas.ReportesGananciasAerolineas(db)))

	api.Get("/aerolineas/:id_aerolinea/reportes", middlewares.CORS(reportes.ObtenerReportesAerolinea(db)))

	//REPORTES AEROLINEA
	api.Get("/aerolineas/:id_aerolinea/vuelos-vendidos", middlewares.CORS(reportesaerolineas.HistorialVuelosVendidos(db)))
	api.Get("/aerolineas/:id_aerolinea/calificaciones", middlewares.CORS(reportesaerolineas.ReporteCalificacionesAerolinea(db)))
	api.Get("/aerolineas/:id_aerolinea/estado-vuelos", middlewares.CORS(reportesaerolineas.ReporteEstadoVuelos(db)))

	//REPORTES ADMIN
	api.Get("/admin/reportes/usuarios-gastaron", middlewares.CORS(admin.HistorialUsuariosGastaron(db)))
	api.Get("/admin/reportes/historial-vuelos", middlewares.CORS(admin.HistorialVuelos(db)))
	api.Get("/admin/reportes/historial-alojamientos", middlewares.CORS(admin.HistorialAlojamientos(db)))
	api.Get("/admin/reportes/destinos-visitados", middlewares.CORS(admin.DestinosMasVisitados(db)))
	api.Get("/admin/reportes/uso-clientes", middlewares.CORS(admin.GraficaUsoClientes(db)))

	api.Get("/logs_registro_vetos", middlewares.CORS(reportegenerales.LogsRegistroVetos(db)))

	api.Get("/usuarios_aceptados_rechazados", middlewares.CORS(reportegenerales.UsuariosAceptadosRechazados(db)))

	api.Get("/destinos_mas_utilizados", middlewares.CORS(reportegenerales.DestinosMasUtilizados(db)))

	api.Get("/ingresos_alojamiento_vuelo", middlewares.CORS(reportegenerales.IngresosAlojamientoVuelo(db)))

	api.Get("/resumen_reportes", middlewares.CORS(reportegenerales.ResumenReportes(db)))

	api.Put("/admin/editar_usuarios/:id", middlewares.CORS(register.EditarUsuario(db)))

	api.Get("/admin/verTodos", middlewares.CORS(register.VerUsuarios(db)))

}
