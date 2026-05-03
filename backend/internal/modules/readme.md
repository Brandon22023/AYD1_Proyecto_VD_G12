## AQUI VA EL CODIGO

### ejemplo
modules/
├── auth/
├── usuario/
└── admin/

### adentro de cada carpeta deberia ser estructurada asi:

users/
├── routes.go     # define endpoints /users
├── handler.go    # HTTP request/response
├── service.go    # lógica de negocio
├── repo.go       # DB
└── dto.go        # request/response structs

routes.go:
define endpoints
conecta con handlers