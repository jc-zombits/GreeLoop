# Referencia de la API - GreenLoop

Endpoints reales del backend (FastAPI), con prefijo `/api/v1`. La documentación interactiva siempre actualizada está en `http://localhost:8000/docs`.

**Autenticación:** los endpoints marcados con 🔒 requieren el header `Authorization: Bearer <access_token>`. Los marcados con 👑 requieren además un usuario administrador (email en `ADMIN_EMAILS` o registro en `admin_users`).

## Auth (`/auth`)

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/auth/register` | Registrar usuario |
| POST | `/auth/login` | Iniciar sesión; devuelve `access_token` y `refresh_token` |
| POST | `/auth/refresh` | Nuevo access token a partir de un **refresh token** (un access token se rechaza) |
| POST | `/auth/logout` 🔒 | Cerrar la sesión actual |
| GET | `/auth/me` 🔒 | Usuario actual |
| GET | `/auth/status` | Estado de autenticación |
| POST | `/auth/check-username` · `/auth/check-email` | Disponibilidad |
| GET | `/auth/sessions` 🔒 | Sesiones activas |
| POST | `/auth/revoke-session` 🔒 | Revocar una sesión propia |
| POST | `/auth/change-password` 🔒 | Cambiar contraseña (revoca todas las sesiones abiertas) |
| POST | `/auth/request-email-verification` 🔒 | Enviar correo con token de verificación (48 h) |
| POST | `/auth/verify-email` 🔒 | Verificar email; exige el token y que su email coincida |
| POST | `/auth/request-password-reset` | Enviar correo de recuperación |
| POST | `/auth/reset-password` | Restablecer contraseña con `{token, email, new_password, confirm_password}` |

Los enlaces de los correos se construyen con `FRONTEND_URL` (`/auth/verify-email` y `/auth/reset-password`).

## Usuarios (`/users`)

| Método | Ruta | Descripción |
|---|---|---|
| GET / PUT | `/users/profile` 🔒 | Ver / editar el perfil propio |
| POST / DELETE | `/users/profile/avatar` 🔒 | Subir (jpg, png, webp…) / quitar avatar |
| GET | `/users/profile/stats` 🔒 | Estadísticas propias |
| GET | `/users/profile/rewards`, `/rewards/catalog`, `/rewards/redemptions` 🔒 | Recompensas |
| PUT | `/users/profile/rewards/recompute` 🔒 | Recalcular puntos |
| POST | `/users/profile/rewards/redeem` 🔒 | Canjear recompensa |
| GET | `/users/search` | Buscar usuarios (`query`, `min_reputation`, `min_exchanges`, `sort_by`, `skip`, `limit`) |
| GET | `/users/me/items` · `/users/me/exchanges` 🔒 | Ítems e intercambios propios |
| PUT | `/users/me/settings/privacy` · `/notifications` 🔒 | Preferencias |
| DELETE | `/users/me/account` 🔒 | Desactivar cuenta |
| GET | `/users/{user_id}` | Perfil público (respeta `show_email`, `show_phone`, `show_location`) |
| GET | `/users/{user_id}/items` | Ítems disponibles de un usuario |

## Ítems (`/items`)

Estados: `available` → `reserved` (en un intercambio aceptado) → `exchanged`; `inactive` = eliminado o pausado.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/items/` | Buscar (texto, categoría, condición, valor, ubicación, orden, paginación) |
| POST | `/items/` 🔒 | Crear ítem |
| GET | `/items/{id}` | Detalle; los no dueños solo ven ítems disponibles y activos |
| PUT | `/items/{id}` 🔒 | Editar (dueño) |
| DELETE | `/items/{id}` 🔒 | Desactivar (dueño); bloqueado si tiene intercambios activos |
| POST | `/items/{id}/images` 🔒 | Subir imagen (solo extensiones de imagen) |
| PUT / DELETE | `/items/{id}/images/{image_id}` 🔒 | Editar (principal, texto alternativo) / borrar imagen |
| POST | `/items/{id}/images/reorder` 🔒 | Reordenar imágenes |
| PUT | `/items/{id}/status` 🔒 | Cambiar estado (dueño) |
| POST | `/items/{id}/duplicate` 🔒 | Duplicar |
| GET | `/items/{id}/related` | Ítems relacionados |
| GET | `/items/{id}/stats` 🔒 | Estadísticas (dueño) |
| POST | `/items/{id}/interest` · `/report` · `/favorite` 🔒 | Interés, reporte, favorito (*favorito aún simulado*) |

## Intercambios (`/exchanges`) 🔒

Solo los dos participantes pueden ver o actuar sobre un intercambio. Todas las acciones devuelven el detalle completo del intercambio.

```
pending ──accept──▶ accepted ──meeting──▶ confirmed ──(ambos confirman)──▶ in_progress ──(ambos completan)──▶ completed
   │                   │                     │                                 │
   └─reject─▶ rejected └──────────── cancel (cualquier parte) ─────────────────┴──▶ cancelled
```

| Método | Ruta | Quién | Descripción |
|---|---|---|---|
| POST | `/exchanges/` | Solicitante | Proponer intercambio ofreciendo un ítem propio |
| GET | `/exchanges/` | Participantes | Listar con filtros, conteo por estado y acciones pendientes |
| GET | `/exchanges/{id}` | Participantes | Detalle (marca sus mensajes como leídos) |
| PUT | `/exchanges/{id}` | Solicitante | Modificar la propuesta mientras está `pending` |
| POST | `/exchanges/{id}/accept` | Dueño | Aceptar; ambos ítems deben estar disponibles y pasan a `reserved` |
| POST | `/exchanges/{id}/reject` | Dueño | Rechazar mientras está `pending` (`{message}` opcional) |
| POST | `/exchanges/{id}/meeting` | Ambos | Proponer fecha y lugar; quien propone queda confirmado; las notas van al chat |
| POST | `/exchanges/{id}/confirm` | Ambos | Confirmar el encuentro; con las dos confirmaciones pasa a `in_progress` |
| POST | `/exchanges/{id}/complete` | Ambos | Marcar como realizado; con las dos marcas pasa a `completed` |
| POST | `/exchanges/{id}/cancel` | Ambos | Cancelar un intercambio activo; libera los ítems reservados |
| GET | `/exchanges/{id}/timeline` | Participantes | Línea de tiempo |
| POST | `/exchanges/{id}/report` | Participantes | Reportar un problema |
| GET | `/exchanges/stats/user` | Usuario | Estadísticas propias |
| GET | `/exchanges/suggestions/{item_id}` | Dueño del ítem | Sugerencias de intercambio |

Al completar: los ítems pasan a `exchanged`, se suma `total_exchanges`/`successful_exchanges` a ambos usuarios y se cancelan las demás propuestas activas sobre esos ítems.

## Mensajes (`/messages`) 🔒

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/messages/conversations` | Conversaciones del usuario |
| GET | `/messages/conversation/{user_id}` | Mensajes con un usuario (los marca como leídos); la página 1 trae los más recientes |
| POST | `/messages/send` | Enviar (`text` o `image`); con `exchange_id` solo entre sus participantes |
| PUT | `/messages/mark-read` | Marcar como leídos |
| GET | `/messages/search` | Buscar mensajes |
| GET | `/messages/stats` | Estadísticas |

## Categorías (`/categories`)

Las categorías son planas (sin subcategorías).

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/categories/` | Listar con búsqueda, filtros y paginación |
| GET | `/categories/popular` | Más ítems, con los agregados en los últimos 30 días |
| GET | `/categories/hierarchy` | Todas en primer nivel (compatibilidad) |
| GET | `/categories/{id}` | Detalle con estadísticas e ítems recientes |
| POST | `/categories/` 👑 | Crear (el slug se genera del nombre) |
| PUT | `/categories/{id}` 👑 | Editar |
| DELETE | `/categories/{id}` 👑 | Desactivar; bloqueado si tiene ítems activos |
| POST | `/categories/check-slug` 👑 | Sugerir slug libre |
| POST | `/categories/reorder` 👑 | Reordenar |
| POST | `/categories/import-defaults` 👑 | Importar categorías por defecto |
| GET | `/categories/export/{json\|csv}` 👑 | Descargar archivo |

## Otros módulos

| Módulo | Rutas principales |
|---|---|
| Notificaciones 🔒 | `GET /notifications/`, `POST /notifications/mark-read`, `GET /notifications/stats`, `GET/PUT /notifications/settings`, `DELETE /notifications/{id}` |
| Calificaciones | `POST/GET /ratings/`, `GET /ratings/stats/{user_id}`, `GET /ratings/pending`, `PUT /ratings/{id}` |
| Comunidad | `GET /community/stats`, `GET /community/top-users`, `GET/POST /community/posts`, `/community/feed` (posts, likes, compartir, comentarios) |
| Empresas | `/company-auth/register`, `/login`, `/refresh`, `/me`, `/me/rewards`, `/logout` |
| Contribuciones | `GET /contributions/categories`, CRUD en `/contributions/`, `GET /contributions/my` |
| Estadísticas | `GET /stats/education-impact`, `GET /stats/platform-metrics` |
| Admin 👑 | `/admin/users`, `/admin/users/{id}`, `/admin/users/{id}/admin`, `/admin/items`, `/admin/items/{id}/status` |
| Salud | `GET /` y `GET /health` (sin prefijo) |

## Limitaciones conocidas

- Las notificaciones existen como endpoints, pero los eventos (intercambios, mensajes) todavía no las crean.
- `POST /items/{id}/favorite` no persiste nada todavía.
- Las preferencias de `/users/me/settings/*` que no tienen columna en el modelo no se guardan.
- No hay rate limiting en login ni en los endpoints de correo.
- Los tokens de recuperación de contraseña pueden reutilizarse mientras no expiren.
- El router de admin está registrado dos veces en `app/api/v1/__init__.py` (las rutas aparecen duplicadas en `/docs`).
