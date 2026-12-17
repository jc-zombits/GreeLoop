# GreenLoop - Backend

API REST de GreenLoop: FastAPI, SQLAlchemy 2.0 en modo async y PostgreSQL. La visión general del proyecto está en el [README principal](../README.md).

## Requisitos

- Python 3.13
- PostgreSQL 15 o posterior (las pruebas no lo necesitan)

## Instalación

```bash
python -m venv venv
source venv/bin/activate  # En Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Crea el archivo `.env` con, al menos:

```env
ENVIRONMENT=development
DEBUG=true
DATABASE_URL=postgresql+asyncpg://usuario:clave@localhost:5432/greenloop
SECRET_KEY=una-clave-larga-y-aleatoria
JWT_SECRET_KEY=otra-clave-larga-y-aleatoria
FRONTEND_URL=http://localhost:3009
ADMIN_EMAILS=["tu-correo@ejemplo.com"]
```

- Genera cada clave con `python -c "import secrets; print(secrets.token_urlsafe(64))"`. Nunca subas el `.env`.
- Para enviar correos, añade `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` y `SMTP_PASSWORD`. Sin `SMTP_HOST` y `SMTP_PORT` no se envía nada.
- La configuración rechaza las variables que no conoce. `.env.example` todavía incluye algunas, así que no lo copies tal cual. La lista válida está en `app/core/config.py`.

## Arranque

```bash
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API: http://localhost:8000/api/v1
- Documentación interactiva: http://localhost:8000/docs
- Estado: http://localhost:8000/health

## Base de datos y migraciones

La base indicada en `DATABASE_URL` debe existir (por ejemplo, `createdb greenloop`). Al arrancar, la API crea las tablas que falten y, si no hay ninguna, las categorías por defecto. **No añade columnas a tablas que ya existen**: para eso están las migraciones de Alembic.

| Situación | Qué ejecutar |
|---|---|
| Base nueva | Arrancar la API una vez y después `alembic stamp head` |
| Base existente, tras actualizar el código | `alembic upgrade head` |
| Cambiaste un modelo | `alembic revision --autogenerate -m "Descripción"`, revisar el archivo y `alembic upgrade head` |
| Deshacer la última migración | `alembic downgrade -1` |

`alembic upgrade head` todavía no funciona sobre una base vacía, porque las migraciones no crean todas las tablas (por ejemplo, `companies`).

Si un endpoint responde 500 después de actualizar el código, comprueba primero que no falte una migración: `alembic current` debe mostrar `(head)`.

## Pruebas

```bash
python -m pytest -q
```

Son 33 pruebas sobre SQLite en memoria: no necesitan PostgreSQL ni tocan tu base de datos. Para ejecutarlas sobre PostgreSQL, crea una base **vacía** cuyo nombre termine en `_test` (sus tablas se borran en cada prueba) y define `TEST_DATABASE_URL`.

Las pruebas crean las tablas desde los modelos, así que no detectan si falta una migración.

## Estructura

```
backend/
├── app/
│   ├── main.py         # Aplicación, CORS, archivos subidos y arranque
│   ├── api/v1/         # Endpoints, un archivo por módulo
│   ├── core/           # Configuración, base de datos, seguridad y dependencias
│   ├── models/         # Modelos SQLAlchemy
│   ├── schemas/        # Esquemas Pydantic
│   └── utils/          # Envío de correos
├── alembic/versions/   # Migraciones
├── tests/              # Pruebas (pytest)
└── requirements.txt
```

| Prefijo (`/api/v1`) | Contenido |
|---|---|
| `/auth`, `/company-auth` | Registro, login, renovación de token y sesiones de usuarios y de empresas |
| `/users` | Perfil, privacidad, estadísticas y recompensas |
| `/items`, `/categories` | Objetos, imágenes y categorías |
| `/exchanges`, `/messages` | Intercambios y chat |
| `/ratings`, `/notifications` | Calificaciones y notificaciones |
| `/community` | Publicaciones, likes y comentarios |
| `/contributions` | Contribuciones de empresas |
| `/stats`, `/admin` | Métricas y administración |

El detalle de rutas, permisos y reglas está en la [referencia de la API](../docs/API_REFERENCIA.md).

## Pendiente

- Seguridad para producción: rate limiting, CORS y revisión de autenticación y recompensas.
- Que los intercambios y mensajes generen notificaciones, y chat en tiempo real.
- Que las calificaciones actualicen la reputación.
- Migraciones que funcionen desde una base vacía.
- `Dockerfile` (hoy está vacío).
