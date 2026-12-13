def test_register_user_success(client):
    res = client.post("/api/auth/register", json={
        "name": "Alice",
        "email": "alice@example.com",
        "password": "StrongPassword123!"
    })
    assert res.status_code == 201
    data = res.json()
    assert data["email"] == "alice@example.com"
    assert "password" not in data
    assert "hashed_password" not in data

def test_register_duplicate_email_fails(client):
    payload = {"name": "Alice", "email": "alice@example.com", "password": "StrongPassword123!"}
    client.post("/api/auth/register", json=payload)
    res = client.post("/api/auth/register", json=payload)
    assert res.status_code == 400

def test_login_returns_jwt_token(client):
    client.post("/api/auth/register", json={
        "name": "Alice",
        "email": "alice@example.com",
        "password": "StrongPassword123!"
    })
    res = client.post("/api/auth/login", json={
        "email": "alice@example.com",
        "password": "StrongPassword123!"
    })
    assert res.status_code == 200
    body = res.json()
    assert "access_token" in body
    assert body["token_type"] == "bearer"

def test_login_invalid_credentials_fails(client):
    res = client.post("/api/auth/login", json={
        "email": "nobody@example.com",
        "password": "WrongPassword!"
    })
    assert res.status_code == 401
