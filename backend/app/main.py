from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.routing import APIRoute
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select
from contextlib import asynccontextmanager
import os

from .core.config import settings
from .core.database import AsyncSessionLocal, engine, create_tables, check_database_connection, Base
from . import models  # Importar modelos para registrar tablas antes de crear
from .models.category import Category
from .api.v1 import api_router

async def seed_default_categories() -> None:
    """Crear las categorías por defecto solo si no hay ninguna: sin categorías no se
    puede publicar, e importarlas por la API requiere una cuenta admin."""
    async with AsyncSessionLocal() as db:
        if (await db.execute(select(Category.id).limit(1))).first():
            return
        db.add_all(Category(is_active=True, **data) for data in Category.get_default_categories())
        await db.commit()
        print("✅ Categorías por defecto creadas")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Gestión del ciclo de vida de la aplicación"""
    # Startup
    print("🚀 Iniciando GreenLoop API...")
    
    # Verificar conexión a la base de datos
    if await check_database_connection():
        print("✅ Conexión a la base de datos establecida")
        
        # Crear tablas
        await create_tables()
        print("✅ Tablas de la base de datos creadas/verificadas")

        await seed_default_categories()
    else:
        print("❌ Error al conectar con la base de datos")
    
    yield
    
    # Shutdown
    print("🛑 Cerrando GreenLoop API...")

# Crear la aplicación FastAPI
app = FastAPI(
    title="GreenLoop API",
    description="API para la plataforma de intercambio sostenible GreenLoop",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# Configurar CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_HOSTS if settings.ENVIRONMENT == "production" else [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://localhost:3002",
        "http://127.0.0.1:3002",
        "http://localhost:3003",
        "http://127.0.0.1:3003",
        "http://localhost:3004",
        "http://127.0.0.1:3004",
        "http://localhost:3005",
        "http://127.0.0.1:3005",
        "http://localhost:3006",
        "http://127.0.0.1:3006",
        "http://localhost:3007",
        "http://127.0.0.1:3007",
        "http://localhost:3008",
        "http://127.0.0.1:3008",
        "http://localhost:3009",
        "http://127.0.0.1:3009",
        "http://localhost:3010",
        "http://127.0.0.1:3010",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Crear directorio de uploads si no existe
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

# Servir archivos estáticos (imágenes subidas)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Incluir routers de la API
app.include_router(api_router, prefix="/api/v1")


def _add_routes_without_trailing_slash() -> None:
    """Las rutas raíz de cada módulo terminan en "/" (p. ej. /api/v1/items/). El proxy de
    Next quita esa barra y el redirect de FastAPI apunta a otro origen, donde el navegador
    descarta el header Authorization. Se atienden ambas formas sin redirigir."""
    for route in list(app.routes):
        if isinstance(route, APIRoute) and route.path != "/" and route.path.endswith("/"):
            app.add_api_route(
                route.path.rstrip("/"),
                route.endpoint,
                methods=list(route.methods),
                response_model=route.response_model,
                status_code=route.status_code,
                dependencies=route.dependencies,
                include_in_schema=False,
            )


_add_routes_without_trailing_slash()

@app.get("/")
async def root():
    """Endpoint raíz de la API"""
    return {
        "message": "Bienvenido a GreenLoop API",
        "description": "Plataforma de intercambio sostenible",
        "version": "1.0.0",
        "docs": "/docs",
        "redoc": "/redoc",
        "status": "active",
        "environment": settings.ENVIRONMENT
    }

@app.get("/health")
async def health_check():
    """Endpoint para verificar el estado de la API"""
    return {
        "status": "healthy",
        "environment": settings.ENVIRONMENT
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.DEBUG
    )
