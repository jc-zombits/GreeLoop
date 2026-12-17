"""Fixtures de prueba: API sobre una base vacía en cada test.

Por defecto usa SQLite en memoria. Con TEST_DATABASE_URL se usa esa base
(p. ej. PostgreSQL, como en producción). ¡Sus tablas se BORRAN en cada test!
Por seguridad, el nombre de la base debe terminar en "_test".
"""
import os

# Configurar antes de importar la app
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("DEBUG", "false")
os.environ["ADMIN_EMAILS"] = '["admin@example.com"]'
import tempfile
os.environ["UPLOAD_DIR"] = tempfile.mkdtemp(prefix="greenloop-test-uploads-")

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.engine import make_url
from sqlalchemy.pool import NullPool, StaticPool

from datetime import timezone

from sqlalchemy.dialects.sqlite.base import DATETIME as _SQLITE_DATETIME

from app import models  # noqa: F401  registra los modelos

# SQLite no guarda zona horaria: para columnas DateTime(timezone=True)
# devolvemos fechas en UTC, igual que haría PostgreSQL.
_orig_result_processor = _SQLITE_DATETIME.result_processor


def _tz_result_processor(self, dialect, coltype):
    proc = _orig_result_processor(self, dialect, coltype)
    if not getattr(self, "timezone", False):
        return proc

    def process(value):
        value = proc(value) if proc else value
        if value is not None and value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value

    return process


_SQLITE_DATETIME.result_processor = _tz_result_processor
from app.core.database import Base, get_db
from app.main import app

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")
if TEST_DATABASE_URL and not (make_url(TEST_DATABASE_URL).database or "").endswith("_test"):
    raise RuntimeError('La base de TEST_DATABASE_URL debe terminar en "_test": los tests borran sus tablas')


@pytest_asyncio.fixture
async def engine():
    if TEST_DATABASE_URL:
        # NullPool: cada test tiene su propio event loop y asyncpg no puede compartir conexiones
        eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    else:
        eng = create_async_engine(
            "sqlite+aiosqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
    async with eng.begin() as conn:
        if TEST_DATABASE_URL:
            await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield eng
    await eng.dispose()


@pytest_asyncio.fixture
async def session_maker(engine):
    return async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


@pytest_asyncio.fixture
async def client(session_maker):
    async def _get_db():
        async with session_maker() as session:
            yield session

    app.dependency_overrides[get_db] = _get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


PASSWORD = "Secreta123"


async def register(client: AsyncClient, username: str) -> dict:
    """Registra un usuario y devuelve {'id', 'headers', 'email'}."""
    email = f"{username}@example.com"
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "username": username,
            "first_name": username.capitalize(),
            "last_name": "Test",
            "email": email,
            "password": PASSWORD,
            "confirm_password": PASSWORD,
            "accept_terms": True,
            "accept_privacy": True,
        },
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    token = data["tokens"]["access_token"]
    return {
        "id": data["user"]["id"],
        "email": email,
        "headers": {"Authorization": f"Bearer {token}"},
    }


@pytest_asyncio.fixture
async def category(session_maker):
    from app.models.category import Category

    async with session_maker() as session:
        cat = Category(name="Electrónica", slug="electronica", is_active=True)
        session.add(cat)
        await session.commit()
        await session.refresh(cat)
        return str(cat.id)


async def create_item(client: AsyncClient, user: dict, category_id: str, title: str = "Bicicleta usada") -> dict:
    resp = await client.post(
        "/api/v1/items/",
        headers=user["headers"],
        json={
            "title": title,
            "description": "En buen estado, poco uso.",
            "category_id": category_id,
            "condition": "good",
            "estimated_value": 100,
            "city": "Medellín",
            "country": "Colombia",
        },
    )
    assert resp.status_code == 200, resp.text
    return resp.json()
