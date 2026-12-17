"""Ninguna ruta GET debe responder 500, sea cual sea el tipo de cuenta."""
import re
from uuid import uuid4

from fastapi.routing import APIRoute

from app.main import app
from tests.conftest import PASSWORD, create_item, register

API = "/api/v1"


async def register_company(client) -> dict:
    r = await client.post(f"{API}/company-auth/register", json={
        "email": "eco@example.com", "username": "eco", "company_name": "Eco SAS",
        "password": PASSWORD, "confirm_password": PASSWORD, "accept_terms": True, "accept_privacy": True,
    })
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


async def test_get_routes_never_return_500(client, category):
    admin = await register(client, "admin")  # admin@example.com está en ADMIN_EMAILS
    ana = await register(client, "ana")
    item = await create_item(client, ana, category)
    mine = await create_item(client, admin, category, "Guitarra")
    exchange = (await client.post(f"{API}/exchanges", headers=admin["headers"], json={
        "requester_item_id": mine["id"], "owner_item_id": item["id"], "message": "Hola",
    })).json()
    company = await register_company(client)

    known = {
        "item_id": item["id"], "user_id": ana["id"], "category_id": category, "exchange_id": exchange["id"],
        "username": "ana", "email": "ana@example.com", "slug": "electronics",
    }
    query = {"q": "bici", "query": "bici", "user_id": ana["id"]}
    paths = {r.path for r in app.routes if isinstance(r, APIRoute) and "GET" in r.methods}
    assert len(paths) > 50

    failures = []
    for path in sorted(paths):
        url = re.sub(r"{(\w+)(:\w+)?}", lambda m: str(known.get(m[1], uuid4())), path)
        for who, headers in {
            "anonimo": {}, "usuario": ana["headers"], "admin": admin["headers"], "empresa": company,
        }.items():
            try:
                r = await client.get(url, headers=headers, params=query)
            except Exception as exc:  # el cliente de pruebas propaga los errores no controlados
                failures.append(f"{who} GET {path}: {type(exc).__name__}: {str(exc)[:150]}")
                continue
            if r.status_code >= 500:
                failures.append(f"{who} GET {path}: {r.status_code} {r.text[:150]}")
    assert not failures, "\n".join(failures)
