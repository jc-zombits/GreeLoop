from datetime import datetime, timedelta, timezone

import pytest

from tests.conftest import create_item, register

pytestmark = pytest.mark.asyncio
API = "/api/v1/exchanges"


async def setup_exchange(client, category):
    ana = await register(client, "ana")    # propietaria del ítem pedido
    beto = await register(client, "beto")  # propone el intercambio
    bici = await create_item(client, ana, category, title="Bicicleta")
    patineta = await create_item(client, beto, category, title="Patineta")
    r = await client.post(f"{API}/", headers=beto["headers"], json={
        "owner_item_id": bici["id"],
        "requester_item_id": patineta["id"],
        "message": "¿Cambiamos?",
        "proposed_cash_difference": 20,
    })
    assert r.status_code == 200, r.text
    return ana, beto, bici, patineta, r.json()["id"]


def future(days=2):
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


async def test_full_flow_requires_both_parties(client, category):
    ana, beto, bici, patineta, ex = await setup_exchange(client, category)

    # Solo la propietaria acepta
    assert (await client.post(f"{API}/{ex}/accept", headers=beto["headers"])).status_code == 400
    r = await client.post(f"{API}/{ex}/accept", headers=ana["headers"])
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "accepted"
    item = (await client.get(f"/api/v1/items/{bici['id']}", headers=ana["headers"])).json()
    assert item["status"] == "reserved"

    # No se puede completar antes de acordar y confirmar el encuentro
    r = await client.post(f"{API}/{ex}/complete", headers=ana["headers"], json={"completed": True})
    assert r.status_code == 400

    r = await client.post(f"{API}/{ex}/meeting", headers=beto["headers"], json={
        "meeting_date": future(), "meeting_location": "Parque Lleras", "meeting_notes": "Llevo casco",
    })
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "confirmed"
    assert r.json()["requester_meeting_confirmed"] is True

    r = await client.post(f"{API}/{ex}/confirm", headers=ana["headers"], json={})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "in_progress"

    # Una sola parte no completa el intercambio
    r = await client.post(f"{API}/{ex}/complete", headers=ana["headers"], json={"completed": True})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "in_progress"
    r = await client.post(f"{API}/{ex}/complete", headers=beto["headers"],
                          json={"completed": True, "completion_notes": "Todo bien"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "completed"
    assert body["requester_item"]["title"] == "Patineta"
    assert body["owner_item"]["title"] == "Bicicleta"

    for item_id in (bici["id"], patineta["id"]):
        owner = ana if item_id == bici["id"] else beto
        item = (await client.get(f"/api/v1/items/{item_id}", headers=owner["headers"])).json()
        assert item["status"] == "exchanged"

    r = await client.get(f"{API}/{ex}/timeline", headers=ana["headers"])
    assert r.status_code == 200, r.text
    assert [e["event_type"] for e in r.json()] == ["created", "accepted", "meeting_confirmed", "completed"]

    r = await client.get(f"{API}/stats/user", headers=ana["headers"])
    assert r.status_code == 200, r.text
    assert r.json()["completed_exchanges"] == 1

    # Los puntos de recompensa ya cuentan el intercambio completado
    r = await client.get("/api/v1/users/profile/rewards", headers=ana["headers"])
    assert r.status_code == 200, r.text


async def test_reject_cancel_and_access(client, category):
    ana, beto, bici, patineta, ex = await setup_exchange(client, category)
    intrusa = await register(client, "carla")

    assert (await client.get(f"{API}/{ex}", headers=intrusa["headers"])).status_code == 404
    r = await client.get(f"{API}/{ex}", headers=ana["headers"])
    assert r.status_code == 200, r.text
    assert float(r.json()["proposed_cash_difference"]) == 20

    r = await client.put(f"{API}/{ex}", headers=beto["headers"], json={"message": "Nueva oferta"})
    assert r.status_code == 200 and r.json()["initial_message"] == "Nueva oferta"
    assert (await client.put(f"{API}/{ex}", headers=ana["headers"], json={"message": "x"})).status_code == 400

    r = await client.post(f"{API}/{ex}/reject", headers=ana["headers"], json={"message": "No me interesa"})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "rejected"

    # Nueva propuesta, aceptada y cancelada: los ítems vuelven a estar disponibles
    r = await client.post(f"{API}/", headers=beto["headers"], json={
        "owner_item_id": bici["id"], "requester_item_id": patineta["id"],
    })
    ex2 = r.json()["id"]
    await client.post(f"{API}/{ex2}/accept", headers=ana["headers"])
    r = await client.post(f"{API}/{ex2}/cancel", headers=beto["headers"], json={"message": "Cambié de idea"})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "cancelled"
    item = (await client.get(f"/api/v1/items/{bici['id']}", headers=ana["headers"])).json()
    assert item["status"] == "available"
    assert (await client.post(f"{API}/{ex2}/cancel", headers=beto["headers"])).status_code == 400


async def test_list_suggestions_report(client, category):
    ana, beto, bici, patineta, ex = await setup_exchange(client, category)
    r = await client.get(f"{API}/", headers=ana["headers"])
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["total"] == 1 and data["pending_actions"] == 1
    assert data["exchanges"][0]["other_user_username"] == "beto"
    assert data["exchanges"][0]["owner_item_title"] == "Bicicleta"

    r = await client.get(f"{API}/suggestions/{bici['id']}", headers=ana["headers"])
    assert r.status_code == 200, r.text
    assert r.json()[0]["suggested_item_title"] == "Patineta"

    r = await client.post(f"{API}/{ex}/report", headers=ana["headers"], json={
        "issue_type": "no_show", "description": "La otra persona no llegó al encuentro acordado.",
    })
    assert r.status_code == 200, r.text
