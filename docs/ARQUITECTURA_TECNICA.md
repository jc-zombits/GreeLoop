# Arquitectura Técnica - Trueque Verde 2.0

## Visión General

Trueque Verde 2.0 es una plataforma de economía circular que facilita el intercambio sostenible de objetos, ropa, alimentos no perecederos y servicios ecológicos, promoviendo la reducción de desechos y el fortalecimiento de comunidades autosuficientes.

## Stack Tecnológico

### Backend
- **Framework**: FastAPI (Python)
- **Base de Datos**: PostgreSQL
- **ORM**: SQLAlchemy 2.0 async (`AsyncSession` + asyncpg) + Alembic (migraciones)
- **Cache**: Redis *(previsto, aún no se usa)*
- **Tareas Asíncronas**: Celery *(previsto, aún no se usa)*
- **Tests**: pytest + pytest-asyncio + httpx sobre SQLite en memoria (`backend/tests/`)
- **Autenticación**: JWT + OAuth2
- **Contenedores**: Docker
- **Correo electrónico**: SMTP (STARTTLS) vía `app/utils/email.py`

### Frontend
- **Framework**: Next.js 15 (App Router) + React 19
- **HTTP Client**: `fetch` con el envoltorio `apiClient` (`frontend/src/lib/api.ts`)
- **Estilos**: TailwindCSS 4 + componentes propios, con modo oscuro
- **Estado Global**: hooks y contexto (`useAuth`, `useTheme`)
- **Mapas**: Leaflet/Google Maps

### DevOps (Por definir)
- **Orquestación**: Kubernetes
- **CI/CD**: GitHub Actions
- **Monitoreo**: Prometheus + Grafana
- **Logs**: ELK Stack

## Arquitectura del Sistema

### Arquitectura de Alto Nivel

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   API Gateway   │    │   Backend       │
│   (Next.js)     │◄──►│   (FastAPI)     │◄──►│   Services      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │                        │
                                ▼                        ▼
                       ┌─────────────────┐    ┌─────────────────┐
                       │     Redis       │    │   PostgreSQL    │
                       │    (Cache)      │    │   (Database)    │
                       └─────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │     Celery      │
                       │   (Workers)     │
                       └─────────────────┘
```

### Microservicios Propuestos

1. **User Service**: Gestión de usuarios, autenticación y perfiles
2. **Item Service**: Gestión de objetos para intercambio
3. **Exchange Service**: Lógica de intercambios y transacciones
4. **Reputation Service**: Sistema de reputación y recompensas
5. **Notification Service**: Notificaciones en tiempo real
6. **Location Service**: Gestión de ubicaciones y mapas
7. **NGO Service**: Integración con ONGs para donaciones

## Patrones de Diseño

### Backend
- **Repository Pattern**: Para abstracción de datos
- **Service Layer**: Lógica de negocio
- **Dependency Injection**: Para testing y flexibilidad
- **Event-Driven Architecture**: Para comunicación entre servicios

### Frontend
- **Component-Based Architecture**: Componentes reutilizables
- **Container/Presentational Pattern**: Separación de lógica y UI
- **Redux Pattern**: Gestión de estado predecible

## Seguridad

### Autenticación y Autorización
- ✅ JWT con access y refresh tokens; cada token lleva `jti` único y se guarda en `user_sessions` (logout y revocación)
- ✅ Recuperación de contraseña y verificación de email con tokens firmados ligados al email
- ✅ Roles básicos: usuario, empresa y administrador (`ADMIN_EMAILS` / `admin_users`)
- ✅ Autorización por recurso: solo dueños editan sus ítems; solo participantes ven y actúan sobre un intercambio
- ⏳ OAuth2 para login social
- ⏳ Rate limiting (login, correos)
- ⏳ Tokens de recuperación de un solo uso

### Protección de Datos
- Encriptación en tránsito (HTTPS/TLS)
- Encriptación en reposo
- Validación y sanitización de inputs (Pydantic; solo extensiones de imagen en subidas)
- Perfil público que respeta las preferencias de privacidad del usuario
- Secretos fuera del repositorio (`.env`, bases locales y credenciales en `.gitignore`)
- CORS configurado apropiadamente (⏳ revisar `ALLOWED_HOSTS` para producción)

## Escalabilidad

### Horizontal Scaling
- Load balancers para distribución de carga
- Réplicas de base de datos (read replicas)
- Cache distribuido con Redis Cluster
- CDN para assets estáticos

### Performance
- Lazy loading en frontend
- Paginación en APIs
- Índices optimizados en base de datos
- Compresión de respuestas

## Monitoreo y Observabilidad

### Métricas
- Métricas de aplicación (intercambios, usuarios activos)
- Métricas de infraestructura (CPU, memoria, red)
- Métricas de negocio (KPIs de sostenibilidad)

### Logging
- Logs estructurados (JSON)
- Correlación de requests
- Diferentes niveles de log por ambiente

### Alertas
- Alertas por errores críticos
- Alertas por performance degradada
- Alertas por métricas de negocio

## Ambientes

### Desarrollo
- Docker Compose para servicios locales
- Base de datos local PostgreSQL
- Redis local

### Testing
- ✅ Tests de API con base SQLite en memoria (`cd backend && python -m pytest -q`)
- ⏳ Ambiente de integración continua (ejecutar los tests en cada push)
- Mocks para servicios externos (correo)

### Staging
- Réplica del ambiente de producción
- Datos sintéticos para testing

### Producción
- Alta disponibilidad
- Backups automáticos
- Monitoreo 24/7

## Consideraciones de Sostenibilidad

### Eficiencia Energética
- Optimización de queries para reducir carga de CPU
- Uso eficiente de cache para reducir I/O
- Compresión de datos para reducir transferencia

### Green Computing
- Hosting en proveedores con energía renovable
- Optimización de recursos para minimizar huella de carbono
- Métricas de impacto ambiental de la plataforma