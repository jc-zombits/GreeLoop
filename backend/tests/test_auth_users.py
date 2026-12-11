import pytest

from app.core.security import create_email_verification_token, create_password_reset_token
from tests.conftest import PASSWORD, register

pytestmark = pytest.mark.asyncio
API = "/api/v1"


async def test_login_refresh_logout(client):
    await register(client, "ana")
    r = await client.post(f"{API}/auth/login", json={"email": "ana@example.com", "password": PASSWORD})
    assert r.status_code == 200, r.text
    tokens = r.json()["tokens"]

    r = await client.post(f"{API}/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert r.status_code == 200, r.text
    new = r.json()
    headers = {"Authorization": f"Bearer {new['access_token']}"}

    r = await client.get(f"{API}/auth/sessions", headers=headers)
    assert r.status_code == 200, r.text
    assert r.json()["total_sessions"] >= 1

    r = await client.post(f"{API}/auth/logout", headers=headers, json={"refresh_token": new["refresh_token"]})
    assert r.status_code == 200, r.text
    # El refresh token revocado ya no sirve
    r = await client.post(f"{API}/auth/refresh", json={"refresh_token": new["refresh_token"]})
    assert r.status_code == 401


async def test_access_token_cannot_be_used_as_refresh(client):
    u = await register(client, "ana")
    access = u["headers"]["Authorization"].split()[1]
    r = await client.post(f"{API}/auth/refresh", json={"refresh_token": access})
    assert r.status_code == 401


async def test_availability_checks(client):
    await register(client, "ana")
    r = await client.post(f"{API}/auth/check-username", json={"username": "ana"})
    assert r.status_code == 200 and r.json()["available"] is False
    r = await client.post(f"{API}/auth/check-email", json={"email": "nadie@example.com"})
    assert r.status_code == 200 and r.json()["available"] is True


async def test_verify_email_requires_valid_token(client):
    u = await register(client, "ana")
    r = await client.post(f"{API}/auth/verify-email", json={"email": u["email"], "token": "falso"})
    assert r.status_code == 400
    # Token de otro email no sirve
    other = create_email_verification_token("otro@example.com")
    r = await client.post(f"{API}/auth/verify-email", json={"email": u["email"], "token": other})
    assert r.status_code == 400

    r = await client.post(f"{API}/auth/request-email-verification", headers=u["headers"])
    assert r.status_code == 200, r.text
    token = create_email_verification_token(u["email"])
    r = await client.post(f"{API}/auth/verify-email", json={"email": u["email"], "token": token})
    assert r.status_code == 200, r.text
    me = (await client.get(f"{API}/auth/me", headers=u["headers"])).json()
    assert me["email_verified"] is True


async def test_password_reset_flow(client):
    u = await register(client, "ana")
    r = await client.post(f"{API}/auth/request-password-reset", json={"email": u["email"]})
    assert r.status_code == 200, r.text
    token = create_password_reset_token(u["email"])
    new_pw = "NuevaClave456"
    r = await client.post(f"{API}/auth/reset-password", json={
        "token": token, "email": u["email"], "new_password": new_pw, "confirm_password": new_pw,
    })
    assert r.status_code == 200, r.text
    r = await client.post(f"{API}/auth/login", json={"email": u["email"], "password": new_pw})
    assert r.status_code == 200, r.text


async def test_change_password(client):
    u = await register(client, "ana")
    new_pw = "OtraClave789"
    r = await client.post(f"{API}/auth/change-password", headers=u["headers"], json={
        "current_password": PASSWORD, "new_password": new_pw, "confirm_password": new_pw,
    })
    assert r.status_code == 200, r.text


async def test_profile_update_and_public_routes(client):
    ana = await register(client, "ana")
    await register(client, "beto")
    r = await client.put(f"{API}/users/profile", headers=ana["headers"], json={"city": "Medellín"})
    assert r.status_code == 200, r.text
    assert r.json()["city"] == "Medellín"

    r = await client.get(f"{API}/users/{ana['id']}")
    assert r.status_code == 200, r.text
    r = await client.get(f"{API}/users/{ana['id']}/items")
    assert r.status_code == 200, r.text


async def test_users_search_and_me_routes_are_reachable(client):
    ana = await register(client, "ana")
    await register(client, "beto")
    r = await client.get(f"{API}/users/search", params={"query": "bet"})
    assert r.status_code == 200, r.text
    assert r.json()["total"] == 1
    r = await client.get(f"{API}/users/me/items", headers=ana["headers"])
    assert r.status_code == 200, r.text
    r = await client.get(f"{API}/users/me/exchanges", headers=ana["headers"])
    assert r.status_code == 200, r.text


async def test_settings_rewards_and_delete_account(client):
    ana = await register(client, "ana")
    h = ana["headers"]
    assert (await client.put(f"{API}/users/me/settings/privacy", headers=h, params={"show_email": True})).status_code == 200
    assert (await client.put(f"{API}/users/me/settings/notifications", headers=h, params={"email_messages": False})).status_code == 200
    r = await client.put(f"{API}/users/profile/rewards/recompute", headers=h)
    assert r.status_code == 200, r.text
    r = await client.delete(f"{API}/users/me/account", headers=h)
    assert r.status_code == 200, r.text
    r = await client.get(f"{API}/auth/me", headers=h)
    assert r.status_code == 401


async def test_avatar_rejects_non_image_extension(client):
    ana = await register(client, "ana")
    files = {"file": ("evil.html", b"<script>alert(1)</script>", "image/png")}
    r = await client.post(f"{API}/users/profile/avatar", headers=ana["headers"], files=files)
    assert r.status_code == 400


async def test_public_profile_respects_privacy(client):
    ana = await register(client, "ana")
    r = await client.get(f"{API}/users/{ana['id']}")
    assert r.status_code == 200, r.text
    assert r.json()["email"] is None  # show_email es False por defecto
    await client.put(f"{API}/users/profile", headers=ana["headers"], json={"show_email": True})
    r = await client.get(f"{API}/users/{ana['id']}")
    assert r.json()["email"] == ana["email"]
