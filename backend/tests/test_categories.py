import pytest

from tests.conftest import create_item, register

pytestmark = pytest.mark.asyncio
API = "/api/v1/categories"


async def test_admin_crud_and_public_reads(client):
    admin = await register(client, "admin")
    ana = await register(client, "ana")

    payload = {"name": "hogar y jardín", "description": "Cosas de casa", "color": "#10B981"}
    assert (await client.post(f"{API}/", headers=ana["headers"], json=payload)).status_code == 403
    r = await client.post(f"{API}/", headers=admin["headers"], json=payload)
    assert r.status_code == 200, r.text
    cat = r.json()
    assert cat["name"] == "Hogar Y Jardín" and cat["slug"] == "hogar-y-jardin"
    assert (await client.post(f"{API}/", headers=admin["headers"], json=payload)).status_code == 400

    r = await client.post(f"{API}/check-slug", headers=admin["headers"], json={"name": "Hogar y jardín"})
    assert r.status_code == 200 and r.json() == {
        "available": False, "suggested_slug": "hogar-y-jardin-2",
        "message": "El slug ya existe; se sugiere una alternativa"}

    await create_item(client, ana, cat["id"], title="Silla de madera")

    r = await client.get(f"{API}/")
    assert r.status_code == 200, r.text
    assert r.json()["categories"][0]["item_count"] == 1
    r = await client.get(f"{API}/popular")
    assert r.status_code == 200 and r.json()[0]["recent_items_count"] == 1
    assert (await client.get(f"{API}/hierarchy")).status_code == 200

    r = await client.get(f"{API}/{cat['id']}")
    assert r.status_code == 200, r.text
    assert r.json()["stats"]["active_items"] == 1
    assert r.json()["recent_items"][0]["title"] == "Silla de madera"

    r = await client.put(f"{API}/{cat['id']}", headers=admin["headers"], json={"sort_order": 3})
    assert r.status_code == 200 and r.json()["sort_order"] == 3
    assert (await client.post(f"{API}/reorder", headers=admin["headers"],
                              json={"category_orders": [{"id": cat["id"], "sort_order": 1}]})).status_code == 200

    # Con ítems activos no se puede eliminar
    assert (await client.delete(f"{API}/{cat['id']}", headers=admin["headers"])).status_code == 400


async def test_import_and_export(client):
    admin = await register(client, "admin")
    r = await client.post(f"{API}/import-defaults", headers=admin["headers"], json={})
    assert r.status_code == 200, r.text
    imported = r.json()["imported_count"]
    assert imported > 0
    r = await client.post(f"{API}/import-defaults", headers=admin["headers"], json={})
    assert r.json()["imported_count"] == 0 and r.json()["skipped_count"] == imported

    r = await client.get(f"{API}/export/csv", headers=admin["headers"])
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    assert len(r.text.strip().splitlines()) == imported + 1
    r = await client.get(f"{API}/export/json", headers=admin["headers"])
    assert r.status_code == 200 and len(r.json()) == imported
    assert (await client.get(f"{API}/export/xml", headers=admin["headers"])).status_code == 400
