import pytest

from tests.conftest import create_item, register
from tests.test_exchanges import API as EXCHANGES, future, setup_exchange

pytestmark = pytest.mark.asyncio
API = "/api/v1"


async def complete_exchange(client, ana, beto, exchange_id):
    for who, action, body in (
        (ana, "accept", None),
        (ana, "meeting", {"meeting_date": future(), "meeting_location": "Parque central"}),
        (beto, "confirm", {"confirmed": True}),
        (ana, "complete", {"completed": True}),
        (beto, "complete", {"completed": True}),
    ):
        r = await client.post(f"{EXCHANGES}/{exchange_id}/{action}", headers=who["headers"], json=body)
        assert r.status_code == 200, r.text
    assert r.json()["status"] == "completed"


async def test_rating_lifecycle_and_notification(client, category):
    ana, beto, bici, patineta, exchange_id = await setup_exchange(client, category)
    body = {"exchange_id": exchange_id, "rated_user_id": ana["id"], "overall_rating": 5,
            "comment": "Muy puntual", "would_exchange_again": True}

    # No se puede calificar antes de completar
    r = await client.post(f"{API}/ratings", headers=beto["headers"], json=body)
    assert r.status_code == 400

    await complete_exchange(client, ana, beto, exchange_id)

    r = await client.get(f"{API}/ratings/pending", headers=beto["headers"])
    assert r.status_code == 200, r.text
    pending = r.json()["pending_ratings"][0]
    assert (pending["my_item_title"], pending["other_item_title"]) == ("Patineta", "Bicicleta")
    assert pending["days_since_completion"] == 0

    r = await client.post(f"{API}/ratings", headers=beto["headers"], json=body)
    assert r.status_code == 200, r.text
    rating = r.json()
    assert rating["rater"]["username"] == "beto" and rating["rated_user"]["username"] == "ana"
    assert rating["rating_stars"] == "★★★★★"

    r = await client.post(f"{API}/ratings", headers=beto["headers"], json=body)
    assert r.status_code == 400  # solo una por intercambio
    assert (await client.get(f"{API}/ratings/pending", headers=beto["headers"])).json()["total"] == 0

    r = await client.put(f"{API}/ratings/{rating['id']}", headers=ana["headers"], json={"overall_rating": 1})
    assert r.status_code == 403
    r = await client.put(f"{API}/ratings/{rating['id']}", headers=beto["headers"], json={"overall_rating": 4})
    assert r.status_code == 200, r.text
    assert r.json()["overall_rating"] == 4

    r = await client.get(f"{API}/ratings", headers=ana["headers"], params={"user_id": ana["id"]})
    assert r.status_code == 200, r.text
    assert r.json()["ratings"][0]["comment"] == "Muy puntual"
    r = await client.get(f"{API}/ratings/stats/{ana['id']}", headers=ana["headers"])
    assert r.status_code == 200, r.text

    # La calificación avisa a la persona calificada
    r = await client.get(f"{API}/notifications", headers=ana["headers"])
    assert r.status_code == 200, r.text
    assert r.json()["unread_count"] == 1
    r = await client.post(f"{API}/notifications/mark-read", headers=ana["headers"], json={"mark_all": True})
    assert r.status_code == 200 and r.json()["marked_count"] == 1, r.text
    assert (await client.get(f"{API}/notifications", headers=ana["headers"])).json()["unread_count"] == 0
    assert (await client.get(f"{API}/notifications/stats", headers=ana["headers"])).status_code == 200
    notification = (await client.get(f"{API}/notifications", headers=ana["headers"])).json()["notifications"][0]
    r = await client.delete(f"{API}/notifications/{notification['id']}", headers=beto["headers"])
    assert r.status_code in (403, 404)
    r = await client.delete(f"{API}/notifications/{notification['id']}", headers=ana["headers"])
    assert r.status_code == 200, r.text


async def test_community_feed(client):
    ana, beto = await register(client, "ana"), await register(client, "beto")
    body = {"title": "Mi trueque", "content": "Salió genial", "post_type": "general", "media_type": "none"}
    assert (await client.post(f"{API}/community/feed", json=body)).status_code in (401, 403)
    r = await client.post(f"{API}/community/feed", headers=ana["headers"], json=body)
    assert r.status_code == 200, r.text
    post = f"{API}/community/feed/{r.json()['id']}"

    r = await client.post(f"{post}/like", headers=beto["headers"])
    assert r.status_code == 200 and r.json()["likes_count"] == 1, r.text
    r = await client.post(f"{post}/comments", headers=beto["headers"], json={"content": "¡Qué bien!"})
    assert r.status_code == 200 and r.json()["author"]["username"] == "beto", r.text
    assert (await client.post(f"{post}/share")).json()["shares_count"] == 1
    assert len((await client.get(f"{post}/comments")).json()["comments"]) == 1

    feed = (await client.get(f"{API}/community/feed", headers=beto["headers"])).json()["posts"]
    assert feed[0]["is_liked"] is True and feed[0]["comments_count"] == 1
    r = await client.post(f"{post}/like", headers=beto["headers"])
    assert r.json()["likes_count"] == 0


async def test_company_contributions(client, session_maker):
    from app.models.contribution_category import ContributionCategory
    from tests.test_smoke import register_company

    async with session_maker() as db:
        cat = ContributionCategory(name="Alimentos", is_active=True)
        db.add(cat)
        await db.commit()
        category_id = str(cat.id)

    company = await register_company(client)
    body = {"title": "Excedente de pan", "description": "Pan del día para donar", "category_id": category_id,
            "delivery_method": "pickup", "available_from": future(1), "available_until": future(3)}
    ana = await register(client, "ana")
    assert (await client.post(f"{API}/contributions", headers=ana["headers"], json=body)).status_code in (401, 403)

    r = await client.post(f"{API}/contributions", headers=company, json=body)
    assert r.status_code == 200, r.text
    url = f"{API}/contributions/{r.json()['id']}"
    r = await client.put(url, headers=company, json={"title": "Pan artesanal", "status": "active"})
    assert r.status_code == 200 and r.json()["title"] == "Pan artesanal", r.text
    assert (await client.get(url)).status_code == 200
    r = await client.delete(url, headers=company)
    assert r.status_code in (200, 204), r.text


async def test_admin_manages_users_and_items(client, category):
    admin, ana = await register(client, "admin"), await register(client, "ana")
    item = await create_item(client, ana, category)
    for path in ("users", "items"):
        assert (await client.get(f"{API}/admin/{path}", headers=ana["headers"])).status_code == 403

    r = await client.get(f"{API}/admin/items", headers=admin["headers"])
    assert r.status_code == 200, r.text
    assert r.json()[0]["owner_username"] == "ana"
    r = await client.put(f"{API}/admin/items/{item['id']}/status", headers=admin["headers"],
                         json={"status": "inactive", "reason": "Contenido inadecuado"})
    assert r.status_code == 200 and r.json()["status"] == "inactive", r.text

    r = await client.put(f"{API}/admin/users/{ana['id']}", headers=admin["headers"], json={"city": "Cali"})
    assert r.status_code == 200 and r.json()["city"] == "Cali", r.text
    assert (await client.delete(f"{API}/admin/users/{ana['id']}", headers=admin["headers"])).status_code == 204
    assert (await client.get(f"{API}/auth/me", headers=ana["headers"])).status_code in (400, 401, 403)
