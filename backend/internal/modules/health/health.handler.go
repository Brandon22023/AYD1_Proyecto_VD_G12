package health

import (
	"time"

	"github.com/gofiber/fiber/v2"
)

func Handler(c *fiber.Ctx) error {
	return c.JSON(fiber.Map{
		"status": "si esta vivo el backedn jalaos",
		"time":   time.Now().Format(time.RFC3339),
	})
}
