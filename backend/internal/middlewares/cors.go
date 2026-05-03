package middlewares

import "github.com/gofiber/fiber/v2"

func CORS(handler fiber.Handler) fiber.Handler {
	return func(c *fiber.Ctx) error {

		c.Set("Access-Control-Allow-Origin", "*")
		c.Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		c.Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")

		if c.Method() == fiber.MethodOptions {
			return c.SendStatus(fiber.StatusNoContent)
		}

		return handler(c)
	}
}
