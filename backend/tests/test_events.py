from datetime import datetime, timedelta, timezone

def auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}

def register_and_login(client, email: str, is_admin: bool = False) -> str:
    client.post("/api/auth/register", json={
        "name": "Tester",
        "email": email,
        "password": "Password123!",
        "is_admin": is_admin,
    })
    res = client.post("/api/auth/login", json={"email": email, "password": "Password123!"})
    return res.json()["access_token"]

def future_iso(days: int = 5) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()

def past_iso(days: int = 2) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()

def test_admin_can_create_event_and_non_admin_forbidden(client):
    admin_token = register_and_login(client, "admin@test.com", is_admin=True)
    user_token = register_and_login(client, "user@test.com", is_admin=False)

    payload = {
        "event_code": "EVT-101",
        "name": "Rock Fest",
        "venue": "City Arena",
        "category": "concert",
        "date_time": future_iso(10),
        "ticket_price": 75.0,
        "seats_available": 100,
    }

    res_user = client.post("/api/events", json=payload, headers=auth_header(user_token))
    assert res_user.status_code == 403

    res_admin = client.post("/api/events", json=payload, headers=auth_header(admin_token))
    assert res_admin.status_code == 201
    assert res_admin.json()["event_code"] == "EVT-101"

def test_duplicate_event_code_rejected_on_create_and_update(client):
    admin_token = register_and_login(client, "admin@test.com", is_admin=True)
    headers = auth_header(admin_token)

    ev1 = client.post("/api/events", json={
        "event_code": "UNIQ-1",
        "name": "Jazz Night",
        "venue": "Blue Note",
        "category": "concert",
        "date_time": future_iso(5),
        "ticket_price": 50.0,
        "seats_available": 40,
    }, headers=headers).json()

    dup = client.post("/api/events", json={
        "event_code": "UNIQ-1",
        "name": "Other Event",
        "venue": "Hall B",
        "category": "conference",
        "date_time": future_iso(6),
        "ticket_price": 30.0,
        "seats_available": 20,
    }, headers=headers)
    assert dup.status_code == 400

    ev2 = client.post("/api/events", json={
        "event_code": "UNIQ-2",
        "name": "Tech Summit",
        "venue": "Expo Center",
        "category": "conference",
        "date_time": future_iso(8),
        "ticket_price": 120.0,
        "seats_available": 200,
    }, headers=headers).json()

    upd_dup = client.put(f"/api/events/{ev2['id']}", json={"event_code": "UNIQ-1"}, headers=headers)
    assert upd_dup.status_code == 400
    assert ev1["id"] != ev2["id"]

def test_list_upcoming_and_search_events(client):
    admin_token = register_and_login(client, "admin@test.com", is_admin=True)
    user_token = register_and_login(client, "user@test.com", is_admin=False)
    a_headers = auth_header(admin_token)
    u_headers = auth_header(user_token)

    client.post("/api/events", json={
        "event_code": "PAST-1",
        "name": "Old Show",
        "venue": "Old Hall",
        "category": "theatre",
        "date_time": past_iso(3),
        "ticket_price": 25.0,
        "seats_available": 10,
    }, headers=a_headers)

    client.post("/api/events", json={
        "event_code": "UP-1",
        "name": "AI Conference",
        "venue": "Tech Park",
        "category": "conference",
        "date_time": future_iso(4),
        "ticket_price": 150.0,
        "seats_available": 80,
    }, headers=a_headers)

    client.post("/api/events", json={
        "event_code": "UP-2",
        "name": "Championship Finals",
        "venue": "National Stadium",
        "category": "sports",
        "date_time": future_iso(12),
        "ticket_price": 60.0,
        "seats_available": 500,
    }, headers=a_headers)

    upcoming = client.get("/api/events", headers=u_headers)
    assert upcoming.status_code == 200
    assert len(upcoming.json()) == 2

    search = client.get("/api/events/search?category=sports&max_price=100", headers=u_headers)
    assert search.status_code == 200
    results = search.json()
    assert len(results) == 1
    assert results[0]["event_code"] == "UP-2"

def test_admin_update_and_delete_event(client):
    admin_token = register_and_login(client, "admin@test.com", is_admin=True)
    headers = auth_header(admin_token)

    created = client.post("/api/events", json={
        "event_code": "DEL-1",
        "name": "Drama Play",
        "venue": "Grand Theatre",
        "category": "theatre",
        "date_time": future_iso(7),
        "ticket_price": 45.0,
        "seats_available": 60,
    }, headers=headers).json()

    updated = client.put(f"/api/events/{created['id']}", json={"ticket_price": 55.0}, headers=headers)
    assert updated.status_code == 200
    assert updated.json()["ticket_price"] == 55.0

    deleted = client.delete(f"/api/events/{created['id']}", headers=headers)
    assert deleted.status_code == 204
