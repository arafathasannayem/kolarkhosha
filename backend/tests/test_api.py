import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.database import SessionLocal
from app.main import app
from app.models import User

SEED_PASSWORD = "TestPass123!"
CUSTOMER = ("customer@kolarkhosha.dev", "Customer123!")
SELLER1 = ("seller1@kolarkhosha.dev", "Seller123!")
SELLER2 = ("seller2@kolarkhosha.dev", "Seller123!")
ADMIN = ("admin@kolarkhosha.dev", "Admin123!")


@pytest.fixture(autouse=True)
def reset_rate_limiter():
    from app.security import auth_limiter

    auth_limiter._hits.clear()
    yield
    auth_limiter._hits.clear()


def new_client() -> TestClient:
    return TestClient(app)


def unique_email(prefix: str = "test") -> str:
    return f"{prefix}_{uuid.uuid4().hex[:10]}@example.com"


def delete_user_by_email(email: str) -> None:
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user is not None:
            db.delete(user)
            db.commit()


def register_user(prefix: str = "test") -> tuple[TestClient, str, dict]:
    client = new_client()
    email = unique_email(prefix)
    response = client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": SEED_PASSWORD},
    )
    assert response.status_code == 201, response.text
    return client, email, response.json()


def login_as(email: str, password: str) -> TestClient:
    client = new_client()
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return client


def test_register_login_session_logout_and_password_hashing():
    client, email, user = register_user("auth")
    try:
        assert user["role"] == "customer"
        assert "password" not in user
        set_cookie = client.post(
            "/api/auth/logout"
        ).headers.get("set-cookie", "")
        assert "HttpOnly" in set_cookie
        assert "SameSite=lax" in set_cookie

        with SessionLocal() as db:
            stored = db.scalar(select(User).where(User.email == email))
            assert stored is not None
            assert stored.password_hash != SEED_PASSWORD
            assert stored.password_hash.startswith("$2")

        assert client.get("/api/auth/me").status_code == 401

        bad_login = client.post(
            "/api/auth/login", json={"email": email, "password": "wrong-password"}
        )
        assert bad_login.status_code == 401

        good_login = client.post(
            "/api/auth/login", json={"email": email, "password": SEED_PASSWORD}
        )
        assert good_login.status_code == 200
        me = client.get("/api/auth/me")
        assert me.status_code == 200
        assert me.json()["email"] == email

        logout = client.post("/api/auth/logout")
        assert logout.status_code == 204
        assert client.get("/api/auth/me").status_code == 401
    finally:
        delete_user_by_email(email)


def test_duplicate_email_and_validation_errors():
    client, email, _ = register_user("dup")
    try:
        duplicate = new_client().post(
            "/api/auth/register",
            json={"full_name": "Another", "email": email, "password": SEED_PASSWORD},
        )
        assert duplicate.status_code == 409

        short_password = new_client().post(
            "/api/auth/register",
            json={"full_name": "Short", "email": unique_email("short"), "password": "123"},
        )
        assert short_password.status_code == 422

        role_attempt = new_client().post(
            "/api/auth/register",
            json={
                "full_name": "Sneaky",
                "email": unique_email("sneaky"),
                "password": SEED_PASSWORD,
                "role": "admin",
            },
        )
        assert role_attempt.status_code == 422
    finally:
        delete_user_by_email(email)


def test_profile_editing_and_role_boundaries():
    client, email, _ = register_user("profile")
    try:
        updated_email = unique_email("profile_new")
        response = client.patch(
            "/api/users/me", json={"full_name": "Updated Name", "email": updated_email}
        )
        assert response.status_code == 200
        assert response.json()["full_name"] == "Updated Name"
        assert response.json()["email"] == updated_email

        escalation = client.patch("/api/users/me", json={"role": "admin"})
        assert escalation.status_code == 422
        shop_fields = client.patch("/api/users/me", json={"shop_name": "Nope"})
        assert shop_fields.status_code == 400

        with SessionLocal() as db:
            stored = db.scalar(select(User).where(User.email == updated_email))
            assert stored.role == "customer"

        assert client.get("/api/seller/products").status_code == 403
        assert client.get("/api/admin/users").status_code == 403
        email = updated_email
    finally:
        delete_user_by_email(email)


def test_catalog_search_filter_sort_and_pagination():
    client = new_client()

    page_one = client.get("/api/products", params={"limit": 5, "page": 1})
    assert page_one.status_code == 200
    data_one = page_one.json()
    assert data_one["total"] >= 20
    assert len(data_one["items"]) == 5
    assert data_one["has_more"] is True
    assert "max-age" in page_one.headers.get("cache-control", "")

    page_two = client.get("/api/products", params={"limit": 5, "page": 2}).json()
    ids_one = {item["id"] for item in data_one["items"]}
    ids_two = {item["id"] for item in page_two["items"]}
    assert ids_one.isdisjoint(ids_two)

    search = client.get("/api/products", params={"search": "nvme"}).json()
    assert search["total"] >= 1
    assert all(
        "nvme" in f"{item['name']} {item['description']}".lower()
        for item in search["items"]
    )

    gpus = client.get("/api/products", params={"category": "GPU"}).json()
    assert gpus["total"] >= 1
    assert all(item["category"] == "GPU" for item in gpus["items"])

    expensive = client.get(
        "/api/products", params={"min_price": 300, "max_price": 650, "category": "GPU"}
    ).json()
    assert expensive["total"] >= 1
    for item in expensive["items"]:
        assert 300 <= float(item["price"]) <= 650

    rated = client.get("/api/products", params={"min_rating": 4.5, "limit": 48}).json()
    assert rated["total"] >= 1
    assert all(item["rating"] >= 4.5 for item in rated["items"])

    sorted_products = client.get(
        "/api/products", params={"sort": "price_asc", "limit": 10}
    ).json()["items"]
    prices = [float(item["price"]) for item in sorted_products]
    assert prices == sorted(prices)

    invalid_range = client.get("/api/products", params={"min_price": 500, "max_price": 100})
    assert invalid_range.status_code == 422

    categories = client.get("/api/products/categories")
    assert categories.status_code == 200
    names = {category["name"] for category in categories.json()}
    assert {"CPU", "GPU", "Storage"}.issubset(names)

    product_id = data_one["items"][0]["id"]
    detail = client.get(f"/api/products/{product_id}")
    assert detail.status_code == 200
    assert detail.json()["id"] == product_id
    assert client.get("/api/products/99999999").status_code == 404


def test_seller_crud_and_ownership_boundaries():
    seller1 = login_as(*SELLER1)
    seller2 = login_as(*SELLER2)
    customer, customer_email, _ = register_user("customer")

    created_id = None
    try:
        created = seller1.post(
            "/api/seller/products",
            json={
                "name": "Test Listing GPU",
                "description": "Created by automated test",
                "category": "GPU",
                "price": "199.99",
                "stock": 4,
            },
        )
        assert created.status_code == 201, created.text
        created_id = created.json()["id"]
        assert created.json()["seller_id"] == 2
        assert created.json()["rating"] == 0.0

        assert customer.post(
            "/api/seller/products",
            json={"name": "Nope", "category": "CPU", "price": "10.00", "stock": 1},
        ).status_code == 403

        assert seller2.patch(
            f"/api/seller/products/{created_id}", json={"stock": 1}
        ).status_code == 404
        assert seller2.delete(f"/api/seller/products/{created_id}").status_code == 404

        updated = seller1.patch(
            f"/api/seller/products/{created_id}", json={"stock": 9, "price": "189.50"}
        )
        assert updated.status_code == 200
        assert updated.json()["stock"] == 9
        assert updated.json()["price"] == "189.50"

        public = customer.get("/api/products", params={"search": "Test Listing GPU"}).json()
        assert any(item["id"] == created_id for item in public["items"])

        deleted = seller1.delete(f"/api/seller/products/{created_id}")
        assert deleted.status_code == 204
        assert customer.get(f"/api/products/{created_id}").status_code == 404
        created_id = None
    finally:
        if created_id:
            seller1.delete(f"/api/seller/products/{created_id}")
        delete_user_by_email(customer_email)


def test_admin_role_management_and_product_moderation():
    admin = login_as(*ADMIN)
    seller1 = login_as(*SELLER1)
    customer, customer_email, customer_data = register_user("promote")

    created_id = None
    try:
        assert customer.get("/api/admin/users").status_code == 403
        assert customer.delete("/api/admin/products/1").status_code == 403

        users = admin.get("/api/admin/users")
        assert users.status_code == 200
        assert users.json()["total"] >= 4

        promote = admin.patch(
            f"/api/admin/users/{customer_data['id']}/role", json={"role": "seller"}
        )
        assert promote.status_code == 200
        assert promote.json()["role"] == "seller"
        assert customer.get("/api/seller/products").status_code == 200

        admin_me = admin.get("/api/auth/me").json()
        self_change = admin.patch(
            f"/api/admin/users/{admin_me['id']}/role", json={"role": "customer"}
        )
        assert self_change.status_code == 400

        created = seller1.post(
            "/api/seller/products",
            json={
                "name": "Moderation Test Item",
                "category": "RAM",
                "price": "49.99",
                "stock": 2,
            },
        )
        assert created.status_code == 201
        created_id = created.json()["id"]

        all_products = admin.get("/api/admin/products", params={"search": "Moderation Test"})
        assert all_products.status_code == 200
        assert any(item["id"] == created_id for item in all_products.json()["items"])

        removed = admin.delete(f"/api/admin/products/{created_id}")
        assert removed.status_code == 204
        # Promoted seller accounts are blocked from the public marketplace API.
        assert customer.get(f"/api/products/{created_id}").status_code == 403
        assert new_client().get(f"/api/products/{created_id}").status_code == 404
        created_id = None
    finally:
        if created_id:
            seller1.delete(f"/api/seller/products/{created_id}")
        delete_user_by_email(customer_email)


def test_health_security_headers_and_https_redirect_configuration():
    client = new_client()
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert health.headers["x-content-type-options"] == "nosniff"
    assert health.headers["x-frame-options"] == "DENY"
    assert client.get("/api/does-not-exist").status_code == 404

    from app import middleware
    from app.config import settings

    original_enforce = settings.enforce_https
    settings.enforce_https = True
    try:
        redirect = client.get("/api/health", follow_redirects=False)
        assert redirect.status_code == 308
        assert redirect.headers["location"].startswith("https://")
    finally:
        settings.enforce_https = original_enforce
        middleware.settings.enforce_https = original_enforce


def test_role_marketplace_boundaries_and_catalog_images():
    guest = new_client()
    customer = login_as(*CUSTOMER)
    seller = login_as(*SELLER1)
    admin = login_as(*ADMIN)

    products = guest.get("/api/products", params={"limit": 48})
    assert products.status_code == 200
    items = products.json()["items"]
    assert items
    assert all(item["image_url"] for item in items)

    # Seed product images and category fallbacks resolve with a valid image content type.
    for url in {items[0]["image_url"], "/api/product-images/gpu.svg"}:
        image = guest.get(url)
        assert image.status_code == 200
        assert image.headers["content-type"].startswith("image/")
        assert len(image.content) > 100

    product_id = items[0]["id"]
    for client in (seller, admin):
        assert client.get("/api/products").status_code == 403
        assert client.get("/api/products/categories").status_code == 403
        assert client.get(f"/api/products/{product_id}").status_code == 403

    assert customer.get("/api/products").status_code == 200
    assert customer.get(f"/api/products/{product_id}").status_code == 200
    assert customer.get("/api/products/categories").status_code == 200
    guest_products = guest.get("/api/products")
    assert "Cookie" in guest_products.headers.get("vary", "")
    assert "private" in guest_products.headers.get("cache-control", "")


def test_seller_stats_sales_history_and_media_upload():
    import os

    from app.config import settings

    seller = login_as(*SELLER1)
    customer = login_as(*CUSTOMER)

    stats = seller.get("/api/seller/stats")
    assert stats.status_code == 200
    stats_data = stats.json()
    assert stats_data["total_sales"] > 0
    assert float(stats_data["total_revenue"]) > 0
    assert stats_data["units_sold"] > 0
    assert stats_data["products_count"] >= 1

    sales = seller.get("/api/seller/sales", params={"limit": 5})
    assert sales.status_code == 200
    sales_data = sales.json()
    assert len(sales_data["items"]) <= 5
    assert sales_data["total"] == stats_data["total_sales"]
    assert all("product_name" in item and "total_amount" in item for item in sales_data["items"])
    assert customer.get("/api/seller/stats").status_code == 403
    assert customer.get("/api/seller/sales").status_code == 403

    png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
    uploaded = seller.post(
        "/api/uploads/product",
        files={"file": ("photo.png", png, "image/png")},
    )
    assert uploaded.status_code == 201, uploaded.text
    uploaded_data = uploaded.json()
    assert uploaded_data["content_type"] == "image/png"
    assert uploaded_data["url"].startswith("/api/uploads/")
    try:
        fetched = new_client().get(uploaded_data["url"])
        assert fetched.status_code == 200
        assert fetched.headers["content-type"] == "image/png"

        updated = seller.patch(
            "/api/seller/products/1", json={"image_url": uploaded_data["url"]}
        )
        assert updated.status_code == 200
        assert updated.json()["image_url"] == uploaded_data["url"]

        profile = seller.post(
            "/api/uploads/profile",
            files={"file": ("avatar.jpg", b"\xff\xd8\xff\xe0" + b"\x00" * 48, "image/jpeg")},
        )
        assert profile.status_code == 201
        try:
            saved = seller.patch("/api/users/me", json={"avatar_url": profile.json()["url"]})
            assert saved.status_code == 200
            assert saved.json()["avatar_url"] == profile.json()["url"]
            assert seller.patch("/api/users/me", json={"avatar_url": None}).status_code == 200
        finally:
            os.remove(os.path.join(settings.upload_dir, profile.json()["filename"]))
    finally:
        # Restore seeded product image and remove the temporary upload file.
        seller.patch("/api/seller/products/1", json={"image_url": "/api/product-images/amd-ryzen-7-7800x3d.svg"})
        os.remove(os.path.join(settings.upload_dir, uploaded_data["filename"]))

    assert customer.post(
        "/api/uploads/product",
        files={"file": ("photo.png", png, "image/png")},
    ).status_code == 403
    invalid = seller.post(
        "/api/uploads/product",
        files={"file": ("notes.txt", b"not an image", "text/plain")},
    )
    assert invalid.status_code == 415
    empty = seller.post(
        "/api/uploads/product",
        files={"file": ("empty.png", b"", "image/png")},
    )
    assert empty.status_code == 400
    assert seller.patch("/api/users/me", json={"avatar_url": "javascript:alert(1)"}).status_code == 422


def test_reporting_seller_only_and_admin_review_with_strikes():
    admin = login_as(*ADMIN)
    reporter, reporter_email, reporter_data = register_user("reporter")
    target, target_email, target_data = register_user("targetseller")
    customer_target, customer_target_email, customer_target_data = register_user("targetcust")

    try:
        promote = admin.patch(
            f"/api/admin/users/{target_data['id']}/role", json={"role": "seller"}
        )
        assert promote.status_code == 200

        reportable = reporter.get("/api/reports/sellers")
        assert reportable.status_code == 200
        seller_ids = {seller["id"] for seller in reportable.json()}
        assert target_data["id"] in seller_ids
        assert customer_target_data["id"] not in seller_ids
        assert all("email" not in seller for seller in reportable.json())

        payload = {
            "target_user_id": target_data["id"],
            "reason": "fraud",
            "description": "Seller took payment and never shipped the listed CPU.",
        }
        created = reporter.post("/api/reports", json=payload)
        assert created.status_code == 201, created.text
        report_id = created.json()["id"]
        assert created.json()["status"] == "pending"
        assert created.json()["target"]["id"] == target_data["id"]

        # Duplicate pending report against same seller is blocked.
        assert reporter.post("/api/reports", json=payload).status_code == 409
        # Non-seller targets (customer and admin) and malformed descriptions are rejected.
        assert reporter.post(
            "/api/reports",
            json={**payload, "target_user_id": customer_target_data["id"]},
        ).status_code == 400
        admin_me = admin.get("/api/auth/me").json()
        assert reporter.post(
            "/api/reports", json={**payload, "target_user_id": admin_me["id"]}
        ).status_code == 400
        assert reporter.post(
            "/api/reports", json={**payload, "description": "short"}
        ).status_code == 422
        assert reporter.post(
            "/api/reports", json={**payload, "target_user_id": 99999999}
        ).status_code == 404
        # Admin accounts cannot submit reports; sellers cannot report themselves.
        assert admin.post("/api/reports", json=payload).status_code == 403

        # Sellers can report other sellers but not their own account.
        seller1 = login_as(*SELLER1)
        assert any(
            seller["id"] == target_data["id"]
            for seller in seller1.get("/api/reports/sellers").json()
        )
        assert all(
            seller["id"] != 2 for seller in seller1.get("/api/reports/sellers").json()
        )
        assert target.post("/api/reports", json=payload).status_code == 400

        # Only admins can review reports.
        assert reporter.get("/api/admin/reports").status_code == 403
        assert seller1.patch(
            f"/api/admin/reports/{report_id}", json={"action": "strike"}
        ).status_code == 403

        pending = admin.get("/api/admin/reports", params={"status": "pending"})
        assert pending.status_code == 200
        assert any(item["id"] == report_id for item in pending.json()["items"])

        wrong_action = admin.patch(
            f"/api/admin/reports/{report_id}", json={"action": "ban"}
        )
        assert wrong_action.status_code == 422

        upheld = admin.patch(
            f"/api/admin/reports/{report_id}",
            json={"action": "strike", "note": "Confirmed fraudulent listing."},
        )
        assert upheld.status_code == 200
        assert upheld.json()["status"] == "upheld"
        assert upheld.json()["strike_awarded"] is True
        assert upheld.json()["target"]["strike_count"] == 1
        assert admin.patch(
            f"/api/admin/reports/{report_id}", json={"action": "dismiss"}
        ).status_code == 409

        second = reporter.post(
            "/api/reports",
            json={**payload, "reason": "spam", "description": "Seller is spamming my inbox daily."},
        )
        assert second.status_code == 201
        dismissed = admin.patch(
            f"/api/admin/reports/{second.json()['id']}",
            json={"action": "dismiss", "note": "No breach found."},
        )
        assert dismissed.status_code == 200
        assert dismissed.json()["status"] == "dismissed"
        assert dismissed.json()["strike_awarded"] is False

        stats = admin.get("/api/admin/stats").json()
        assert stats["pending_reports"] == 0
        assert stats["total_reports"] >= 2
    finally:
        delete_user_by_email(reporter_email)
        delete_user_by_email(target_email)
        delete_user_by_email(customer_target_email)


def test_ban_unban_blocks_login_and_existing_sessions():
    admin = login_as(*ADMIN)
    user_client, email, user_data = register_user("banned")

    try:
        assert user_client.get("/api/auth/me").status_code == 200
        assert user_client.patch(
            f"/api/admin/users/{user_data['id']}/ban", json={"banned": True}
        ).status_code == 403
        admin_me = admin.get("/api/auth/me").json()
        assert admin.patch(
            f"/api/admin/users/{admin_me['id']}/ban", json={"banned": True}
        ).status_code == 400

        banned = admin.patch(
            f"/api/admin/users/{user_data['id']}/ban",
            json={"banned": True, "reason": "Repeated spam"},
        )
        assert banned.status_code == 200
        assert banned.json()["is_banned"] is True
        assert banned.json()["ban_reason"] == "Repeated spam"

        # Existing session is blocked immediately.
        assert user_client.get("/api/auth/me").status_code == 403
        assert user_client.get("/api/products").status_code == 403
        blocked_login = new_client().post(
            "/api/auth/login", json={"email": email, "password": SEED_PASSWORD}
        )
        assert blocked_login.status_code == 403
        assert "banned" in blocked_login.json()["detail"].lower()

        users = admin.get("/api/admin/users", params={"search": email}).json()
        assert users["items"][0]["is_banned"] is True
        assert admin.get("/api/admin/stats").json()["banned_users"] >= 1

        unbanned = admin.patch(
            f"/api/admin/users/{user_data['id']}/ban", json={"banned": False}
        )
        assert unbanned.status_code == 200
        assert unbanned.json()["is_banned"] is False
        assert unbanned.json()["ban_reason"] is None
        assert user_client.get("/api/auth/me").status_code == 200
        assert new_client().post(
            "/api/auth/login", json={"email": email, "password": SEED_PASSWORD}
        ).status_code == 200
    finally:
        with SessionLocal() as db:
            stored = db.scalar(select(User).where(User.email == email))
            if stored is not None:
                stored.is_banned = False
                stored.ban_reason = None
                db.commit()
        delete_user_by_email(email)
