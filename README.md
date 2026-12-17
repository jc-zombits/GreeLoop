# Trueque Verde 2.0 - GreenLoop

## 🌱 Descripción del Proyecto

Trueque Verde 2.0 es una plataforma global de intercambio sostenible que facilita el trueque de objetos, ropa, alimentos no perecederos y servicios ecológicos. Nuestro objetivo es promover la economía circular, reducir el consumo innecesario y fortalecer las comunidades autosuficientes.

### 🎯 Impacto Esperado
- **Reducción del consumo innecesario**: Fomenta la reutilización de objetos
- **Comunidades autosuficientes**: Fortalece los lazos locales
- **Reducción de desechos**: Evita toneladas de residuos y emisiones
- **Economía circular**: Promueve un modelo económico sostenible

## 🚀 Características Principales

### MVP (Versión 1.0)
- ✅ **Gestión de usuarios** con autenticación JWT
- ✅ **Publicación de objetos** con categorización
- ✅ **Sistema de búsqueda** con filtros geográficos
- ✅ **Intercambios** con flujo completo (propuesta → encuentro → confirmación y cierre por ambas partes) y chat por intercambio
- ✅ **Comunidad** con posts, likes, comentarios y compartir
- ✅ **Recompensas**: puntos, niveles, catálogo y canje
- ✅ **Educación**: módulos de sostenibilidad con cuestionarios
- ✅ **Modo oscuro** con `ThemeToggle`
- 🟡 **Reputación**: la API de calificaciones funciona, pero falta la pantalla para calificar y que las calificaciones actualicen la reputación
- 🟡 **Empresas**: registro, panel y API de contribuciones; las páginas de contribuciones aún no usan la API
- 🟡 **Eventos**: se guardan solo en el navegador
- 🟡 **Configuración**: la página `/settings` aún no guarda los cambios
- 🟡 **Mapa interactivo**: `/map` muestra un mapa de prueba, sin ítems reales
- 🟡 **Notificaciones**: existen los endpoints, pero los eventos aún no las generan (no son en tiempo real)

### Funcionalidades Futuras
- 🤝 **Integración con ONGs** para donaciones
- 🛠️ **Servicios ecológicos** (compostaje, reparaciones)
- 📱 **App móvil nativa**
- 🎯 **Recomendaciones personalizadas**

## 🛠️ Stack Tecnológico

### Backend
- **Framework**: FastAPI (Python)
- **Base de Datos**: PostgreSQL
- **ORM**: SQLAlchemy 2.0 en modo **async** (`AsyncSession` + `asyncpg`) + Alembic
- **Autenticación**: JWT (access + refresh) con sesiones guardadas en `user_sessions`
- **Tests**: pytest + httpx (SQLite en memoria o PostgreSQL)
- *Redis y Celery están previstos pero todavía no se usan*

### Frontend
- **Framework**: Next.js 15 (App Router) + React 19
- **HTTP Client**: `fetch` con envoltorio `apiClient` (`frontend/src/lib/api.ts`)
- **Estilos**: TailwindCSS 4 + componentes propios en `components/ui` (con modo oscuro)
- **Sesión**: única para toda la app (`frontend/src/lib/session.ts`), con renovación automática del token
- **Estado**: Hooks y estado local por página
- **Tests**: Vitest 5
- **Mapas**: Leaflet

### DevOps
- **Base de Datos**: PostgreSQL 15 o posterior
- **CI**: GitHub Actions, por ahora solo con ejecución manual (*Actions > CI > Run workflow*)
- **Contenedores**: pendiente (`backend/Dockerfile` y `docker-compose.yml` todavía están vacíos)

## 📁 Estructura del Proyecto

```
greenloop/
├── backend/                 # API FastAPI
│   ├── app/
│   │   ├── api/            # Endpoints REST
│   │   ├── core/           # Configuración y seguridad
│   │   ├── models/         # Modelos SQLAlchemy
│   │   ├── schemas/        # Esquemas Pydantic
│   │   └── utils/          # Utilidades (email, etc.)
│   ├── alembic/            # Migraciones de BD
│   ├── tests/              # Tests de la API (pytest)
│   ├── pytest.ini
│   ├── requirements.txt
│   ├── Dockerfile          # Pendiente (vacío)
│   └── README.md
├── frontend/               # App Next.js
│   ├── src/
│   │   ├── app/            # Páginas (App Router)
│   │   ├── components/     # Componentes React (ui/, layout/, ...)
│   │   ├── hooks/          # Hooks (useAuth, useTheme, ...)
│   │   ├── lib/            # apiClient, sesión, rutas protegidas y utilidades
│   │   └── types/          # Tipos TypeScript
│   ├── tests/              # Tests (Vitest)
│   ├── package.json
│   └── README.md
├── docs/                   # Documentación técnica
│   ├── API_REFERENCIA.md
│   ├── ARQUITECTURA_TECNICA.md
│   ├── MVP_TECNICO.md
│   ├── FLUJO_APLICACION.md
│   ├── DISEÑO_BASE_DATOS.md
│   └── ESPECIFICACIONES_TECNICAS.md
├── CHANGELOG.md
├── docker-compose.yml      # Pendiente (vacío)
└── README.md
```

## 🚀 Inicio Rápido

### Prerrequisitos
- Node.js 22.13 o posterior (lo piden las pruebas del frontend)
- Python 3.13 (versión con la que se prueba el backend)
- PostgreSQL 15 o posterior

### 1. Clonar el Repositorio
```bash
git clone https://github.com/jc-zombits/GreeLoop.git
cd GreeLoop
```

### 2. Configurar Variables de Entorno
Crea `backend/.env` con, al menos:

```env
ENVIRONMENT=development
DEBUG=true
DATABASE_URL=postgresql+asyncpg://usuario:clave@localhost:5432/greenloop
SECRET_KEY=una-clave-larga-y-aleatoria
JWT_SECRET_KEY=otra-clave-larga-y-aleatoria
FRONTEND_URL=http://localhost:3009
ADMIN_EMAILS=["tu-correo@ejemplo.com"]
```

> No copies `backend/.env.example` tal cual: incluye variables que la configuración actual no admite (`DATABASE_HOST`, `EMAILS_FROM_EMAIL`, `RELOAD`, `LOG_LEVEL`…) y la API no arrancaría.

El frontend no necesita configuración en local. Si el backend no está en `http://127.0.0.1:8000`, crea `frontend/.env.local` con `NEXT_PUBLIC_API_URL`.

> ⚠️ **Nunca subas `.env`, `.env.backup`, bases de datos locales (`*.db`) ni archivos con credenciales.** El `.gitignore` ya los excluye. Genera un `SECRET_KEY` propio para cada entorno, por ejemplo con `python -c "import secrets; print(secrets.token_urlsafe(64))"`.

#### Variables importantes del backend
| Variable | Para qué sirve |
|---|---|
| `DATABASE_URL` | Conexión a Postgres (`postgresql+asyncpg://...`) |
| `SECRET_KEY` / `JWT_SECRET_KEY` | Firma de los tokens; deben ser largos, aleatorios y privados |
| `FRONTEND_URL` | Base de los enlaces de los correos (verificación de email y recuperación de contraseña). Por defecto `http://localhost:3009` |
| `ADMIN_EMAILS` | Lista JSON de emails con acceso de administrador |
| `ACCESS_TOKEN_EXPIRE_MINUTES` / `REFRESH_TOKEN_EXPIRE_DAYS` | Duración de los tokens (por defecto 30 minutos y 7 días) |
| `UPLOAD_DIR` | Carpeta donde se guardan avatares e imágenes de ítems |

#### Configuración de SMTP (backend)
Para habilitar el envío de correos (verificación de email y recuperación de contraseña), define estas variables en `backend/.env`:

```env
SMTP_HOST=smtp.tu-proveedor.com
SMTP_PORT=587
SMTP_USER=tu_usuario_smtp
SMTP_PASSWORD=tu_password_smtp
```

El módulo `backend/app/utils/email.py` utilizará estas credenciales y realizará `STARTTLS`. Si no se configuran `SMTP_HOST` y `SMTP_PORT`, el envío se desactiva.

### 3. Instalar dependencias
```bash
# Backend
cd backend
python -m venv venv
source venv/bin/activate  # En Windows: venv\Scripts\activate
pip install -r requirements.txt

# Frontend (en otra terminal)
cd frontend
npm ci
```

### 4. Iniciar los servicios
```bash
# Backend (con el entorno virtual activado)
cd backend
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Frontend (en otra terminal)
cd frontend
npm run dev
```

### 5. Preparar la base de datos
La base indicada en `DATABASE_URL` debe existir (por ejemplo, `createdb greenloop`). Al arrancar, la API crea las tablas que falten y las categorías por defecto.

- **Base nueva:** con la API arrancada al menos una vez, marca las migraciones como aplicadas (solo la primera vez):
  ```bash
  cd backend && alembic stamp head
  ```
- **Base ya existente**, después de actualizar el código:
  ```bash
  cd backend && alembic upgrade head
  ```

> `alembic upgrade head` todavía no funciona sobre una base vacía: las migraciones no crean todas las tablas (por ejemplo, `companies`).

### 6. Acceder a la Aplicación
- **Frontend**: http://localhost:3009
- **Backend API**: http://localhost:8000
- **Documentación API**: http://localhost:8000/docs

## 🌟 Funcionalidades en detalle

#### Sección de Comunidad
- **Posts de comunidad**: Los usuarios pueden crear posts para compartir experiencias, consejos y discusiones sobre sostenibilidad
- **Interacción social**: Sistema de posts con autor, fecha y contenido
- **Navegación integrada**: Acceso directo desde el navbar principal
- **Membresía contextual**: Botones dinámicos según estado de autenticación:
  - Usuarios no logueados: "Crear cuenta gratis"
  - Usuarios logueados no miembros: "Unirme a la comunidad" (funcional)
  - Usuarios miembros: "Miembro activo" (estado confirmado)
- **Persistencia de membresía**: Estado de membresía almacenado en localStorage
- **Interacciones**: likes, comentarios y compartir, para usuarios y empresas
- **API endpoints**: `/api/v1/community/feed` para publicar y consultar el feed

#### Sesión y conexión con la API
- **Sesión única**: usuarios y empresas comparten el mismo manejo de tokens; si el token caduca se renueva solo, y si la sesión ya no es válida se vuelve a la página que se quería abrir tras iniciar sesión
- **Rutas protegidas**: definidas en un solo sitio (`frontend/src/lib/routes.ts`)
- **Puertos estables**: Frontend siempre en puerto 3009, backend en puerto 8000
- **Proxy configurado**: Redirección automática de `/api/*` al backend

#### Recuperación de contraseña
- **Frontend**: Páginas `/auth/forgot-password` y `/auth/reset-password` con validaciones y feedback de estado
- **Backend**: Endpoints
  - `POST /api/v1/auth/request-password-reset` con cuerpo `{ email }`, envía enlace con token
  - `POST /api/v1/auth/reset-password` con cuerpo `{ token, email, new_password, confirm_password }`
- **Correo**: Enlace generado apunta por defecto a `http://localhost:3009/auth/reset-password`
- **Seguridad**: Tokens firmados y verificación de email asociada al token

#### Verificación de email
- `POST /api/v1/auth/request-email-verification` envía un correo con un token firmado (válido 48 h).
- `POST /api/v1/auth/verify-email` exige ese token y que su email coincida con el de la cuenta.
- Falta la página `/auth/verify-email` del frontend, a la que apunta el enlace del correo.

#### Flujo de intercambio
1. **Propuesta** (`POST /exchanges/`): quien pide ofrece uno de sus ítems a cambio.
2. **Aceptar o rechazar**: solo el dueño del ítem pedido. Al aceptar, ambos ítems quedan **reservados**.
3. **Encuentro** (`/meeting`): cualquiera de los dos propone fecha y lugar; las notas quedan como mensaje en el chat.
4. **Confirmar** (`/confirm`): cuando **ambas partes** confirman, el intercambio pasa a *en progreso*.
5. **Completar** (`/complete`): cuando **ambas partes** lo marcan, los ítems quedan *intercambiados*, se suma el intercambio a cada usuario y se cancelan las demás propuestas sobre esos ítems.
6. **Cancelar** en cualquier etapa activa libera los ítems reservados.

Solo los dos participantes pueden ver el intercambio y escribir en su chat. Detalle de todos los endpoints en [docs/API_REFERENCIA.md](docs/API_REFERENCIA.md).

## 🧪 Desarrollo Local

La instalación y el arranque están en [Inicio Rápido](#-inicio-rápido). El detalle de cada parte, en [backend/README.md](backend/README.md) y [frontend/README.md](frontend/README.md).

## 📊 Base de Datos

### Entidades Principales
- **Users**: Usuarios de la plataforma
- **Items**: Objetos para intercambio
- **Categories**: Categorías de objetos
- **Exchanges**: Intercambios entre usuarios
- **Messages**: Chat de intercambios
- **Ratings**: Sistema de calificaciones
- **Notifications**: Notificaciones del sistema
- **CommunityFeedPosts**: Publicaciones de la comunidad, con sus likes y comentarios
- **Companies** y **Contributions**: Empresas y sus contribuciones
- **RewardEvents**: Movimientos de puntos de recompensa

### Migraciones
Si cambias un modelo, crea también su migración: al arrancar, la API crea tablas nuevas, pero no añade columnas a las que ya existen.

```bash
cd backend

# Crear nueva migración (revisa el archivo generado antes de aplicarla)
alembic revision --autogenerate -m "Descripción"

# Aplicar migraciones
alembic upgrade head

# Deshacer la última
alembic downgrade -1
```

## 🧪 Testing

### Backend
Los tests usan SQLite en memoria, así que no necesitan Postgres ni tocan tu base de datos.

```bash
cd backend
pip install -r requirements.txt

# Todos los tests
python -m pytest -q

# Un archivo concreto
python -m pytest tests/test_exchanges.py -q
```

| Archivo | Qué cubre |
|---|---|
| `tests/test_auth_users.py` | Registro, login, refresh, logout, verificación de email, contraseñas, perfil, privacidad del perfil público |
| `tests/test_items.py` | CRUD de ítems, imágenes, visibilidad y estados |
| `tests/test_exchanges.py` | Flujo completo de intercambio, rechazo, cancelación y permisos |
| `tests/test_messages.py` | Conversaciones, chat de intercambio y permisos |
| `tests/test_categories.py` | CRUD de categorías (admin), importación y exportación |
| `tests/test_ratings_community.py` | Calificaciones, notificaciones, comunidad, contribuciones y administración |
| `tests/test_frontend_contract.py` | Formatos y rutas de los que depende el frontend |
| `tests/test_smoke.py` | Ninguna ruta GET responde 500 |

Para probar sobre PostgreSQL, como en producción, crea una base **vacía** cuyo nombre termine en `_test` (sus tablas se borran en cada prueba) y define `TEST_DATABASE_URL`, por ejemplo `postgresql+asyncpg://usuario:clave@localhost:5432/greenloop_test`.

### Frontend
```bash
cd frontend

npm test             # Pruebas (Vitest)
npx vitest           # Pruebas en modo watch
npm run typecheck    # Tipos
npm run lint         # ESLint
npm run build        # Build de producción
```

Las pruebas cubren la renovación de sesión, los mensajes de error, las rutas protegidas y la conversión de datos.

### CI
`.github/workflows/ci.yml` ejecuta las pruebas del backend (SQLite y PostgreSQL 16) y, en el frontend, tipos, lint, pruebas y build. Por ahora solo se lanza a mano.

## 📚 Documentación

- **[Referencia de la API](docs/API_REFERENCIA.md)**: Endpoints reales, permisos y reglas
- **[README del backend](backend/README.md)** y **[README del frontend](frontend/README.md)**: Guías de desarrollo
- **[Changelog](CHANGELOG.md)**: Historial de cambios
- **[Arquitectura Técnica](docs/ARQUITECTURA_TECNICA.md)**: Diseño del sistema y patrones
- **[MVP Técnico](docs/MVP_TECNICO.md)**: Funcionalidades del producto mínimo viable
- **[Flujo de Aplicación](docs/FLUJO_APLICACION.md)**: User journeys y procesos
- **[Diseño de Base de Datos](docs/DISEÑO_BASE_DATOS.md)**: Esquemas y relaciones
- **[Especificaciones Técnicas](docs/ESPECIFICACIONES_TECNICAS.md)**: APIs y componentes

## 🤝 Contribución

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

### Convenciones de Código
- **Backend**: Seguir PEP 8 para Python
- **Frontend**: Usar ESLint (`npm run lint`)
- **Commits**: Usar Conventional Commits
- **Branches**: `feature/`, `bugfix/`, `hotfix/`

#### Convenciones de Frontend
- Usar `next/image` para imágenes optimizadas cuando sea posible
- Encapsular llamadas HTTP con `apiClient` y `API_ENDPOINTS` (`frontend/src/lib/constants.ts`)
- Evitar `any`; usar tipos y guards (ej. en edición de ítems)
- Memorizar handlers con `useCallback` en componentes interactivos
- Priorizar componentes reutilizables en `components/ui` para consistencia

### Convenciones de Commits (Conventional Commits)

Usamos [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) para que las notas de cada release se generen automáticamente:

- `feat: ...` nuevas funcionalidades
- `fix: ...` correcciones de bugs
- `docs: ...` documentación
- `style: ...` formato o estilo sin cambios de lógica
- `refactor: ...` cambios internos sin nuevas features o fixes
- `perf: ...` mejoras de rendimiento
- `test: ...` añadir o corregir tests
- `chore: ...` mantenimiento (build, dependencias, tooling)

Ejemplos:
- `feat(admin): mejorar contraste y añadir modo verdoso`
- `fix(auth): corregir expiración de token`

Para publicar una versión, lanza a mano el workflow `Release (manual)` desde GitHub Actions indicando el tag (`vX.Y.Z`); las notas se generan solas. El [CHANGELOG.md](CHANGELOG.md) se actualiza a mano.

## 📝 Roadmap

### Fase 1: MVP (14 semanas)
- [x] Configuración inicial del proyecto
- [x] Backend core (autenticación, usuarios, objetos)
- [x] Frontend core (páginas principales, componentes)
- [x] Interfaz para empresas y usuarios
- [x] Sistema de intercambios y chat
- [x] API de contribuciones de empresas
- [x] Backend 100 % async y alineado con los modelos
- [x] Sesión única en el frontend (`apiClient` en todas las llamadas)
- [x] Tests automáticos del backend y del frontend
- [x] Flujo de CI (por ahora, manual)
- [x] Dependencias del frontend sin vulnerabilidades conocidas (`npm audit`)
- [ ] **Siguiente:** seguridad para producción (rate limiting, CORS y revisión de autenticación y recompensas)
- [ ] **Después:** notificaciones generadas por los eventos y chat en tiempo real
- [ ] Impacto de CO₂ con un único cálculo y panel de empresas
- [ ] Conectar a la API los ajustes, las contribuciones y los eventos
- [ ] Página de verificación de email
- [ ] Pantalla de calificaciones y reputación calculada a partir de ellas
- [ ] Integración de mapas con ítems reales
- [ ] Migraciones que funcionen desde una base vacía
- [ ] Docker (`Dockerfile` y `docker-compose.yml`)
- [ ] CI automático en cada push
- [ ] Deploy automático

### Fase 2: Mejoras (8 semanas)
- [x] Sistema de recompensas
- [ ] Integración con ONGs
- [ ] Servicios ecológicos
- [ ] App móvil
- [ ] Analytics avanzados

### Fase 3: Escalabilidad (6 semanas)
- [ ] Microservicios
- [ ] Kubernetes
- [ ] CI/CD avanzado
- [ ] Monitoreo y alertas

## 📄 Licencia

Este proyecto está bajo la Licencia MIT (pendiente de añadir el archivo `LICENSE`).

## 👥 Equipo

- **Desarrollador Principal**: Juan Camilo Cardona Pizarro
- **Arquitecto de Software**: Juan Camilo Cardona Pizarro
- **DevOps Engineer**: Juan Camilo Cardona Pizarro

## 📞 Contacto

- **Email**: jucampuca@gmail.com
- **LinkedIn**: https://www.linkedin.com/in/jcardonapizarro/
- **GitHub**: https://github.com/jucampuca

---

**¡Juntos construyamos un futuro más sostenible! 🌍♻️**
