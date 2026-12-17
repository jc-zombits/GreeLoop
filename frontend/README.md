# GreenLoop - Frontend

Aplicación web de GreenLoop: Next.js 15 (App Router), React 19, TypeScript y Tailwind CSS 4. La visión general del proyecto está en el [README principal](../README.md).

## Requisitos

- Node.js 22.13 o posterior (lo piden las pruebas, que usan Vitest 5)
- El [backend](../backend/README.md) en marcha en el puerto 8000

## Arranque

```bash
npm ci
npm run dev
```

Abre http://localhost:3009.

En local no hace falta configurar nada. Si el backend está en otra dirección, crea `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

Después de actualizar el código, si cambió `package-lock.json`, para el servidor, ejecuta `npm ci` y vuelve a arrancarlo.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo (puerto 3009) |
| `npm run build` | Build de producción |
| `npm start` | Sirve el build (puerto 3009) |
| `npm run typecheck` | Comprueba los tipos |
| `npm run lint` | ESLint |
| `npm test` | Pruebas (26, con Vitest) |
| `npx vitest` | Pruebas en modo watch |

## Estructura

```
frontend/
├── src/
│   ├── app/            # Páginas (App Router)
│   ├── components/     # Componentes; los reutilizables, en ui/
│   ├── hooks/          # useAuth, useItems, useCategories, useNotifications, useTheme
│   ├── lib/            # API, sesión, rutas y utilidades
│   ├── types/          # Tipos de la API y de la aplicación
│   └── middleware.ts   # Redirige al login en las rutas protegidas
├── tests/              # Pruebas (Vitest)
└── next.config.ts      # Proxy de /api y /uploads al backend
```

## Cómo se conecta con la API

- **`lib/api.ts`**: todas las peticiones pasan por `api` / `apiClient`, que añade el token, lo renueva al caducar y convierte los errores en `ApiError`. No uses `fetch` directamente en las páginas.
- **`lib/session.ts`**: es el único módulo que lee o guarda los tokens.
- **`lib/routes.ts`**: lista de rutas que requieren sesión. Si creas una página privada, añádela aquí.
- **`next.config.ts`**: en el navegador, `/api/*` y `/uploads/*` se redirigen al backend, así que no hay problemas de CORS en desarrollo.

El aviso «Error interno del servidor» significa que el backend respondió 500: la causa está en la terminal del backend, no en la página.

## Dependencias

- `npm audit` está a cero desde la v0.5.3.
- El `overrides` de `postcss` en `package.json` es intencionado: Next 15.5.31 fija una versión con avisos de seguridad. Se puede quitar cuando Next incluya una corregida.

## Pendiente

- `/settings` no guarda los cambios.
- Las páginas de contribuciones no usan la API, y los eventos se guardan solo en el navegador.
- Faltan la página `/auth/verify-email` y la pantalla para calificar.
- Los botones de Google y Facebook del login no tienen función.
- El pie de página enlaza a páginas que aún no existen.
- `/map` muestra un mapa de prueba, sin ítems reales.
