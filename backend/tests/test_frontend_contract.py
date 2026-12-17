"""Contratos de los que depende el frontend."""
import pytest

from tests.conftest import PASSWORD, create_item, register

pytestmark = pytest.mark.asyncio
API = "/api/v1"


async def _register_company(client):
    r = await client.post(f"{API}/company-auth/register", json={
        "username": "ecocorp", "email": "ecocorp@example.com", "password": PASSWORD,
        "confirm_password": PASSWORD, "company_name": "EcoCorp",
        "accept_terms": True, "accept_privacy": True,
    })
    assert r.status_code in (200, 201), r.text
    return r.json()


async def test_list_routes_work_with_and_without_trailing_slash(client, category):
    ana = await register(client, "ana")
    for path in ("items", "categories", "exchanges", "notifications"):
        for url in (f"{API}/{path}", f"{API}/{path}/"):
            r = await client.get(url, headers=ana["headers"], follow_redirects=False)
            assert r.status_code == 200, (url, r.status_code, r.text)


async def test_company_refresh_rotates_tokens_and_logout(client):
    tokens = await _register_company(client)

    r = await client.post(f"{API}/company-auth/refresh", json={"refresh_token": tokens["access_token"]})
    assert r.status_code == 401

    r = await client.post(f"{API}/company-auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert r.status_code == 200, r.text
    new = r.json()
    assert new["access_token"] and new["refresh_token"]

    headers = {"Authorization": f"Bearer {new['access_token']}"}
    r = await client.get(f"{API}/company-auth/me", headers=headers)
    assert r.status_code == 200, r.text

    r = await client.post(f"{API}/company-auth/logout", headers=headers, json={"refresh_token": new["refresh_token"]})
    assert r.status_code == 200, r.text
    r = await client.post(f"{API}/company-auth/refresh", json={"refresh_token": new["refresh_token"]})
    assert r.status_code == 401


async def test_my_exchanges_shows_both_sides(client, category):
    ana = await register(client, "ana")
    beto = await register(client, "beto")
    bici = await create_item(client, ana, category, title="Bicicleta")
    guitarra = await create_item(client, beto, category, title="Guitarra")
    r = await client.post(f"{API}/exchanges", headers=beto["headers"], json={
        "requester_item_id": guitarra["id"], "owner_item_id": bici["id"],
        "message": "¿Cambiamos?", "proposed_cash_difference": 15,
    })
    assert r.status_code == 200, r.text
    exchange_id = r.json()["id"]

    r = await client.get(f"{API}/users/me/exchanges", headers=ana["headers"])
    assert r.status_code == 200, r.text
    mine = r.json()[0]
    assert (mine["requester_item_title"], mine["owner_item_title"]) == ("Guitarra", "Bicicleta")
    assert mine["other_user_username"] == "beto"

    # Cambiar la diferencia en efectivo de la propuesta
    r = await client.put(f"{API}/exchanges/{exchange_id}", headers=beto["headers"],
                         json={"proposed_cash_difference": 30})
    assert r.status_code == 200, r.text
    assert float(r.json()["proposed_cash_difference"]) == 30


async def test_deleted_items_disappear_from_my_items(client, category):
    ana = await register(client, "ana")
    bici = await create_item(client, ana, category)
    r = await client.delete(f"{API}/items/{bici['id']}", headers=ana["headers"])
    assert r.status_code in (200, 204), r.text
    r = await client.get(f"{API}/users/me/items", headers=ana["headers"])
    assert r.json() == []


async def test_default_categories_seeded_only_when_empty(session_maker, monkeypatch):
    from sqlalchemy import func, select

    from app import main
    from app.models.category import Category

    monkeypatch.setattr(main, "AsyncSessionLocal", session_maker)
    await main.seed_default_categories()
    await main.seed_default_categories()
    async with session_maker() as db:
        total = (await db.execute(select(func.count(Category.id)))).scalar()
    assert total == len(Category.get_default_categories())


async def test_duplicate_registration_is_a_client_error(client):
    body = {
        "username": "ana", "first_name": "Ana", "last_name": "Test", "email": "ana@example.com",
        "password": PASSWORD, "confirm_password": PASSWORD, "accept_terms": True, "accept_privacy": True,
    }
    assert (await client.post(f"{API}/auth/register", json=body)).status_code == 200
    r = await client.post(f"{API}/auth/register", json=body)
    assert r.status_code == 400, r.text
    assert "registrado" in r.json()["detail"]
