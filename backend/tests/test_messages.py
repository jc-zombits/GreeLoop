import pytest

from tests.conftest import create_item, register

pytestmark = pytest.mark.asyncio
API = "/api/v1/messages"


async def test_send_conversations_read_and_stats(client):
    ana = await register(client, "ana")
    beto = await register(client, "beto")

    assert (await client.post(f"{API}/send", headers=ana["headers"],
                              json={"receiver_id": ana["id"], "content": "hola"})).status_code == 400
    for text in ("Hola Beto", "¿Sigue disponible?"):
        r = await client.post(f"{API}/send", headers=ana["headers"], json={"receiver_id": beto["id"], "content": text})
        assert r.status_code == 200, r.text
    assert r.json()["sender"]["username"] == "ana"

    r = await client.get(f"{API}/conversations", headers=beto["headers"])
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["total"] == 1 and data["total_unread_messages"] == 2
    # (SQLite guarda segundos: no se compara cuál de los dos quedó de último)
    assert data["conversations"][0]["last_message"]["content"] in ("Hola Beto", "¿Sigue disponible?")

    r = await client.get(f"{API}/conversation/{ana['id']}", headers=beto["headers"])
    assert r.status_code == 200, r.text
    assert sorted(m["content"] for m in r.json()) == ["Hola Beto", "¿Sigue disponible?"]
    r = await client.get(f"{API}/conversations", headers=beto["headers"])
    assert r.json()["total_unread_messages"] == 0

    await client.post(f"{API}/send", headers=ana["headers"], json={"receiver_id": beto["id"], "content": "Otro"})
    r = await client.put(f"{API}/mark-read", headers=beto["headers"], json={"conversation_with": ana["id"]})
    assert r.status_code == 200 and r.json()["marked_count"] == 1

    r = await client.get(f"{API}/search", headers=ana["headers"], params={"query": "disponible"})
    assert r.status_code == 200, r.text
    assert r.json()["total"] == 1

    r = await client.get(f"{API}/stats", headers=ana["headers"])
    assert r.status_code == 200, r.text
    assert r.json()["total_messages_sent"] == 3 and r.json()["messages_today"] == 3


async def test_exchange_messages_only_between_participants(client, category):
    ana = await register(client, "ana")
    beto = await register(client, "beto")
    carla = await register(client, "carla")
    bici = await create_item(client, ana, category, title="Bicicleta")
    patineta = await create_item(client, beto, category, title="Patineta")
    ex = (await client.post("/api/v1/exchanges/", headers=beto["headers"], json={
        "owner_item_id": bici["id"], "requester_item_id": patineta["id"],
    })).json()["id"]

    r = await client.post(f"{API}/send", headers=carla["headers"],
                          json={"receiver_id": ana["id"], "content": "Me meto", "exchange_id": ex})
    assert r.status_code == 403
    r = await client.post(f"{API}/send", headers=beto["headers"],
                          json={"receiver_id": ana["id"], "content": "Te escribo por el cambio", "exchange_id": ex})
    assert r.status_code == 200, r.text
