from datetime import datetime, timedelta, timezone

def auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}

def register_and_login(client, email: str, is_admin: bool = False) -> str:
    client.post("/api/auth/register", json={
        "name": email.split("@")[0],
        "email": email,
        "password": "Password123!",
        "is_admin": is_admin,
    })
    res = client.post("/api/auth/login", json={"email": email, "password": "Password123!"})
    return res.json()["access_token"]

def future_iso(days: int = 5) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()

def past_iso(days: int = 1) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()

def test_book_tickets_and_price_snapshot(client):
    admin = auth_header(register_and_login(client, "admin@test.com", is_admin=True))
    user = auth_header(register_and_login(client, "buyer@test.com"))

    ev = client.post("/api/events", json={
        "event_code": "BK-1",
        "name": "Symphony",
        "venue": "Opera House",
        "category": "concert",
        "date_time": future_iso(5),
        "ticket_price": 100.0,
        "seats_available": 10,
    }, headers=admin).json()

    book_res = client.post(f"/api/events/{ev['id']}/book", json={"tickets": 3}, headers=user)
    assert book_res.status_code == 201
    booking = book_res.json()
    assert booking["tickets"] == 3
    assert booking["total_price"] == 300.0
    assert booking["status"] == "confirmed"

    client.put(f"/api/events/{ev['id']}", json={"ticket_price": 250.0}, headers=admin)
    my_bookings = client.get("/api/bookings/me", headers=user).json()
    assert len(my_bookings) == 1
    assert my_bookings[0]["total_price"] == 300.0

    events_list = client.get("/api/events", headers=user).json()
    assert events_list[0]["seats_available"] == 7

def test_booking_validation_rules(client):
    admin = auth_header(register_and_login(client, "admin@test.com", is_admin=True))
    user = auth_header(register_and_login(client, "buyer@test.com"))

    ev = client.post("/api/events", json={
        "event_code": "BK-2",
        "name": "Comedy Night",
        "venue": "Club Laugh",
        "category": "theatre",
        "date_time": future_iso(3),
        "ticket_price": 40.0,
        "seats_available": 2,
    }, headers=admin).json()

    past_ev = client.post("/api/events", json={
        "event_code": "BK-PAST",
        "name": "Past Gig",
        "venue": "Old Club",
        "category": "concert",
        "date_time": past_iso(2),
        "ticket_price": 40.0,
        "seats_available": 10,
    }, headers=admin).json()

    assert client.post(f"/api/events/{ev['id']}/book", json={"tickets": 0}, headers=user).status_code == 422
    assert client.post(f"/api/events/{ev['id']}/book", json={"tickets": -2}, headers=user).status_code == 422
    assert client.post(f"/api/events/{ev['id']}/book", json={"tickets": 3}, headers=user).status_code == 400
    assert client.post(f"/api/events/{past_ev['id']}/book", json={"tickets": 1}, headers=user).status_code == 400

def test_add_seats_and_cancellation_rules(client):
    admin = auth_header(register_and_login(client, "admin@test.com", is_admin=True))
    user1 = auth_header(register_and_login(client, "u1@test.com"))
    user2 = auth_header(register_and_login(client, "u2@test.com"))

    ev = client.post("/api/events", json={
        "event_code": "BK-3",
        "name": "Championship",
        "venue": "Arena",
        "category": "sports",
        "date_time": future_iso(6),
        "ticket_price": 80.0,
        "seats_available": 5,
    }, headers=admin).json()

    assert client.post(f"/api/events/{ev['id']}/add-seats", json={"seats": 10}, headers=user1).status_code == 403
    add_res = client.post(f"/api/events/{ev['id']}/add-seats", json={"seats": 10}, headers=admin)
    assert add_res.status_code == 200
    assert add_res.json()["seats_available"] == 15

    booking = client.post(f"/api/events/{ev['id']}/book", json={"tickets": 4}, headers=user1).json()

    assert client.post(f"/api/bookings/{booking['id']}/cancel", headers=user2).status_code == 403

    cancel1 = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user1)
    assert cancel1.status_code == 200
    assert cancel1.json()["status"] == "cancelled"

    ev_after = client.get("/api/events", headers=user1).json()[0]
    assert ev_after["seats_available"] == 15

    cancel2 = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user1)
    assert cancel2.status_code == 400
