## Aqui solo se ponen las rutas, los endpoints estaran en cada modulo, 

# ejemplo

func RegisterRoutes(app *fiber.App) {
    app.Mount("/auth", auth.Routes())
    app.Mount("/users", users.Routes())
}
