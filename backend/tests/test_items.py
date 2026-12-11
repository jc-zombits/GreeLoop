import io

import pytest
from PIL import Image

from tests.conftest import create_item, register

pytestmark = pytest.mark.asyncio
API = "/api/v1/items"


def png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (4, 3), "green").save(buf, format="PNG")
    return buf.getvalue()


async def test_create_get_and_search(client, category):
    ana = await register(client, "ana")
    beto = await register(client, "beto")
    item = await create_item(client, ana, category)
    assert "email" not in item["owner"]
    assert item["location_description"] == "Medellín, Colombia"

    r = await client.get(f"{API}/{item['id']}", headers=beto["headers"])
    assert r.status_code == 200, r.text
    assert r.json()["view_count"] == 1

    r = await client.get(f"{API}/", params={"query": "bici", "city": "Medell"}, headers=beto["headers"])
    assert r.status_code == 200, r.text
    assert r.json()["total"] == 1
    # El dueño no ve sus propios ítems en la búsqueda
    r = await client.get(f"{API}/", headers=ana["headers"])
    assert r.json()["total"] == 0


async def test_update_status_and_visibility(client, category):
    ana = await register(client, "ana")
    beto = await register(client, "beto")
    item = await create_item(client, ana, category)

    r = await client.put(f"{API}/{item['id']}", headers=beto["headers"], json={"title": "Robado"})
    assert r.status_code == 404
    r = await client.put(f"{API}/{item['id']}", headers=ana["headers"],
                         json={"title": "bicicleta roja", "city": "Bogotá", "accepts_cash_difference": True})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["title"] == "Bicicleta Roja"
    assert body["location_description"] == "Bogotá"
    assert body["allow_partial_exchange"] is True

    r = await client.put(f"{API}/{item['id']}/status", headers=ana["headers"],
                         json={"status": "inactive", "reason": "De viaje"})
    assert r.status_code == 200, r.text
    # Inactivo: los demás (incluido anónimo) no lo ven; el dueño sí
    assert (await client.get(f"{API}/{item['id']}")).status_code == 404
    assert (await client.get(f"{API}/{item['id']}", headers=beto["headers"])).status_code == 404
    assert (await client.get(f"{API}/{item['id']}", headers=ana["headers"])).status_code == 200


async def test_images_lifecycle(client, category):
    ana = await register(client, "ana")
    item = await create_item(client, ana, category)
    url = f"{API}/{item['id']}/images"

    r = await client.post(url, headers=ana["headers"], files={"file": ("x.html", b"<b>", "image/png")})
    assert r.status_code == 400

    ids = []
    for name in ("a.png", "b.png"):
        r = await client.post(url, headers=ana["headers"], files={"file": (name, png_bytes(), "image/png")})
        assert r.status_code == 200, r.text
        ids.append(r.json()["id"])
    assert r.json()["width"] == 4

    r = await client.put(f"{url}/{ids[1]}", headers=ana["headers"], json={"is_primary": True})
    assert r.status_code == 200, r.text and r.json()["is_primary"] is True

    r = await client.post(f"{url}/reorder", headers=ana["headers"],
                          json={"image_orders": [{"id": ids[0], "sort_order": 1}, {"id": ids[1], "sort_order": 0}]})
    assert r.status_code == 200, r.text

    r = await client.delete(f"{url}/{ids[1]}", headers=ana["headers"])
    assert r.status_code == 200, r.text
    detail = (await client.get(f"{API}/{item['id']}", headers=ana["headers"])).json()
    assert len(detail["images"]) == 1 and detail["images"][0]["is_primary"] is True


async def test_related_stats_interest_duplicate_delete(client, category):
    ana = await register(client, "ana")
    beto = await register(client, "beto")
    item = await create_item(client, ana, category)
    await create_item(client, ana, category, title="Casco de bici")
    beto_item = await create_item(client, beto, category, title="Patineta")

    r = await client.get(f"{API}/{item['id']}/related")
    assert r.status_code == 200, r.text
    assert len(r.json()["similar_items"]) == 2

    r = await client.get(f"{API}/{item['id']}/stats", headers=ana["headers"])
    assert r.status_code == 200, r.text
    assert (await client.get(f"{API}/{item['id']}/stats", headers=beto["headers"])).status_code == 404

    r = await client.post(f"{API}/{item['id']}/interest", headers=beto["headers"],
                          json={"proposed_items": [beto_item["id"]]})
    assert r.status_code == 200, r.text
    assert (await client.post(f"{API}/{item['id']}/report", headers=beto["headers"],
                              json={"reason": "spam", "description": "Parece un anuncio falso"})).status_code == 200
    assert (await client.post(f"{API}/{item['id']}/favorite", headers=beto["headers"])).status_code == 200

    r = await client.post(f"{API}/{item['id']}/duplicate", headers=ana["headers"], json={})
    assert r.status_code == 200, r.text
    assert r.json()["title"].endswith("- Copia")

    r = await client.delete(f"{API}/{item['id']}", headers=ana["headers"])
    assert r.status_code == 200, r.text
