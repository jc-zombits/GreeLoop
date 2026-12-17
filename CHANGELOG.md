# Changelog

## v0.5.4 (2026-12-17)

### Errores corregidos
- La página de comunidad respondía 500 en bases creadas antes de que las publicaciones tuvieran tipo: faltaba la migración que añade `post_type` a `community_feed_posts`.

### Notas de actualización
- Ejecutar `alembic upgrade head` en `backend/`.

## v0.5.3 (2026-12-17)

### Seguridad
- `npm audit` completo queda sin vulnerabilidades (antes 12 en herramientas de desarrollo: 4 críticas, 5 altas y 3 moderadas). `npm audit --omit=dev` sigue a cero.
- `vitest` pasa de 3.2.7 a 5.1.2, que ya no usa `tinypool`. No hizo falta cambiar las pruebas ni `vitest.config.mts`.
- `@types/node` pasa de la versión 20 a la 22, que es la mínima que admite vitest 5 y la misma versión mayor de Node del CI.
- `tailwindcss` y `@tailwindcss/postcss` pasan de 4.1.11 a 4.3.5 (dentro del rango `^4`), que ya no depende de `tar`. El CSS generado es equivalente.
- Actualizadas las dependencias indirectas con avisos: `cross-spawn`, `flatted`, `minimatch`, `picomatch`, `ajv`, `js-yaml`, `brace-expansion` y `@humanfs/node`.

### Notas de actualización
- Las pruebas del frontend requieren ahora Node 22.13 o posterior (o Node 24).
- Parar el servidor del frontend, ejecutar `npm install` en `frontend/` y volver a arrancarlo.

## v0.5.2 (2026-12-17)

### Seguridad
- `next` y `eslint-config-next` pasan de 15.4.6 a 15.5.31. Corrige avisos críticos, entre ellos ejecución remota de código en el protocolo flight de React (GHSA-9qr9-h5gf-34mp) y SSRF en las redirecciones del middleware.
- Actualizadas las dependencias indirectas con avisos: `sharp` 0.35.6, `nanoid` 3.3.20, `source-map-js` 1.3.0 y `semver` 7.8.6.
- `overrides` en `package.json` para que Next use `postcss` 8.5.23 o posterior: Next 15.5.31 fija 8.4.31, que tiene avisos de gravedad alta. Se puede quitar al pasar a una versión de Next que ya lo incluya.
- `npm audit --omit=dev` queda sin vulnerabilidades. Siguen pendientes avisos en herramientas de desarrollo (entre ellas `vitest`).

### Notas de actualización
- Parar el servidor del frontend, ejecutar `npm install` en `frontend/` y volver a arrancarlo.

## v0.5.1 (2026-12-17)

### Pruebas e integración continua
- Nuevo flujo `.github/workflows/ci.yml`: en cada push a `main` y en cada pull request ejecuta las pruebas del backend (en SQLite y en PostgreSQL 16) y, en el frontend, tipos, lint, pruebas y build.
- Backend: 33 pruebas (antes 28). Nuevas: calificaciones, notificaciones, comunidad, contribuciones de empresas, administración y una prueba de humo que recorre todas las rutas GET. Con `TEST_DATABASE_URL` se ejecutan sobre PostgreSQL.
- Frontend: primeras pruebas con Vitest (26): renovación de sesión, mensajes de error, rutas protegidas y conversión de datos.

### Errores corregidos (los encontraron las pruebas nuevas)
- Crear, editar o listar calificaciones respondía 500 (al crear, además, la calificación sí quedaba guardada).
- La lista de calificaciones pendientes fallaba y mostraba los títulos de los ítems al revés.
- La lista de notificaciones fallaba en cuanto existía una notificación.
- El detalle de una contribución de empresa y la gestión de ítems del panel de administración respondían 500.
- Las fechas se guardaban sin zona horaria y quedaban desfasadas (5 horas en Colombia); ahora se usa UTC.

### Dependencias
- `requirements.txt` coincide con las versiones probadas (Python 3.13) y fija `bcrypt`.
- Se versiona `frontend/package-lock.json` y se declaran `date-fns` y `@types/leaflet`, que se usaban sin estar en `package.json`.

## v0.5.0 (2026-12-17)

### Frontend
- **Sesión única** (`lib/session.ts`): todos los tokens se leen y guardan en un solo sitio. `apiClient` renueva el token al caducar (una sola renovación aunque fallen varias peticiones a la vez) y, si la sesión ya no es válida, lleva al login y vuelve después a la página que se quería abrir.
- **Sin datos simulados en el flujo principal:** explorar, categorías, ítems, intercambios, mensajes, comunidad, perfil y perfil público usan `apiClient` y datos reales.
- **Intercambios:** proponer (con diferencia en efectivo), aceptar, rechazar, acordar y confirmar el encuentro, marcar como realizado y cancelar desde la página del intercambio.
- **Chat:** conversación por persona con aviso del intercambio relacionado; consulta mensajes nuevos cada 5 segundos.
- Formulario de ítems compartido entre publicar y editar. Se quitó el campo de etiquetas, que el backend no guardaba.
- Corregidos los contadores de intercambios del dashboard y la edición del perfil.
- `npm run build` vuelve a funcionar (faltaban límites `Suspense` en `/auth`, `/auth/reset-password` y `/exchanges/new`).
- Eliminados los hooks `useExchanges` y `useRatings`, que ninguna página usaba.

### Backend
- Las categorías por defecto se crean al arrancar si no existe ninguna.
- Las rutas raíz responden con y sin barra final, sin redirección 307 (que rompía las peticiones a través del proxy de Next).
- `/company-auth/refresh` y `/company-auth/logout` corregidos.
- Registrar un email o usuario repetido devuelve 400 con el motivo (antes 500).
- `/messages/conversation/{user_id}`: la página 1 trae los mensajes más recientes.
- La diferencia en efectivo se guarda como texto (PostgreSQL rechazaba el número) y la fecha del encuentro en UTC.
- `/users/me/items` ya no incluye ítems eliminados; `/users/me/exchanges` muestra los títulos y el usuario correctos.

### Notas de despliegue
- Sin migraciones de base de datos. Las sesiones abiertas deberán iniciar sesión de nuevo.

## v0.4.0 (2026-12-10)

### Seguridad
- Se dejan de versionar credenciales y datos locales: `iniciar servicios de greenloop.txt`, `backend/.env.backup` y `backend/greenloop.db`. El `.gitignore` excluye ahora `.env.*`, `*.db`, `*.sqlite3` y `backend/uploads/`.
  - **Acción requerida:** esos archivos siguen en el historial de git; hay que cambiar las contraseñas de administrador y generar un `SECRET_KEY`/`JWT_SECRET_KEY` nuevos.
- `POST /auth/verify-email` exige un token firmado cuyo email coincida con la cuenta (antes cualquiera podía verificar cualquier email). Nuevo envío de token en `/auth/request-email-verification`.
- El perfil público (`GET /users/{id}`) respeta `show_email`, `show_phone` y `show_location`.
- La respuesta al crear un ítem ya no incluye el email del dueño.
- Avatares e imágenes de ítems solo aceptan extensiones de imagen permitidas.
- En el chat de un intercambio solo pueden escribir sus dos participantes.
- Los usuarios que no son dueños no pueden ver ítems inactivos o no disponibles.

### Backend
- **Migración a SQLAlchemy async:** unos 120 usos de la API síncrona (`db.query`, `db.commit`) sobre `AsyncSession` fallaban con error 500. Se migraron `auth`, `users`, `items`, `exchanges`, `messages` y `categories`, y se ajustaron al modelo real (campos y estados que ya no existían).
- **Intercambios:** flujo completo propuesta → aceptar → encuentro → confirmación de ambas partes → completado por ambas partes. Reserva y liberación de ítems, contadores de intercambios por usuario y cancelación automática de propuestas rivales. Las acciones devuelven el detalle completo del intercambio.
- **Auth:** `/auth/refresh` respondía siempre 401 (validaba el token como access); corregido. Los tokens incluyen `jti` para que dos inicios de sesión en el mismo segundo no choquen. Nueva variable `FRONTEND_URL` para los enlaces de los correos.
- **Users:** `/users/search` y `/users/me/*` ya no quedan capturadas por `/users/{user_id}`; editar el perfil ya no falla; búsqueda alineada con su esquema.
- **Categories:** reescrito para el modelo plano (sin subcategorías); exportación real a CSV/JSON.
- **Community:** el conteo de ítems activos usaba un método como si fuera columna.

### Frontend
- Modo oscuro con `useTheme` y `ThemeToggle`; layout y componentes `ui` adaptados.
- `next.config.ts` (reemplaza a `next.config.js`) con proxy de `/api` y `/uploads` al backend.
- `apiClient` usa rutas relativas en el navegador para pasar por el proxy.

### Tests
- Nueva batería con pytest + pytest-asyncio + httpx sobre SQLite en memoria (`backend/tests/`, 22 casos). Se ejecuta con `python -m pytest -q` desde `backend/`.

### Notas de despliegue
- Sin migraciones de base de datos.
- Definir `FRONTEND_URL` en producción para que los enlaces de los correos apunten al dominio correcto.
- El frontend debe adaptarse a que las acciones de intercambio devuelven el intercambio completo (hecho en v0.5.0).

## v0.3.0 (2025-10-06)

### Mejoras de UI (Admin)
- Fondo con gradiente verdoso suave en `/admin` (`from-emerald-50` → `to-emerald-100`).
- Tarjetas de "Usuarios" e "Items" con tono verde, bordes sutiles y sombras (`card-verdoso`, `shadow-md`, `hover:shadow-lg`).
- Encabezados de tabla más legibles (`text-gray-800`, `font-semibold`).
- Texto más oscuro en la columna "Name" para mejor contraste (`text-gray-900`).
- Efecto hover verdoso suave en filas de tabla (`hover-verdoso-suave`).

### Tema "Verdoso Oscuro" (Opcional)
- Toggle de "Verdoso Oscuro" en `/settings` que aplica clase global para variante más oscura.
- Clases utilitarias añadidas en `frontend/src/app/globals.css`:
  - `admin-bg`, `card-verdoso`, `card-verdoso-oscuro`, `texto-oscuro`, `hover-verdoso-suave`.

### Backend y tipos
- Estructura inicial para endpoints y modelos de admin:
  - `backend/app/api/v1/admin.py`
  - `backend/app/models/admin_user.py`
  - `backend/app/schemas/admin.py`
- Ajustes menores en tipos y utilidades del frontend.

### Notas de despliegue
- Sin migraciones de base de datos.
- Reiniciar el frontend para ver estilos actualizados si fuera necesario.
- No se requieren cambios de configuración.

### Créditos
- Implementado por el equipo, con foco en accesibilidad y contraste.