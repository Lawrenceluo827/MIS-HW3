"""Smoke + contract tests for the analytics API."""

from __future__ import annotations

from fastapi.testclient import TestClient

YEAR = 2026


def test_health_reports_database(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"


def test_dashboard_contract(client: TestClient) -> None:
    response = client.get("/api/dashboard")
    assert response.status_code == 200

    body = response.json()
    assert body["currency"] == "USD"
    assert body["period"]["currentYear"] == YEAR
    assert len(body["monthlySales"]) == 12
    assert {row["month"] for row in body["monthlySales"]} == {
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    }
    assert body["summary"]["totalOrders"] > 0
    assert body["summary"]["totalRevenue"] > 0
    assert body["summary"]["topProduct"]

    for product in body["topProducts"]:
        assert product["revenue"] >= 0
        assert product["units"] >= 0

    assert body["demographics"]["age"]
    assert body["demographics"]["gender"]
    assert body["demographics"]["region"]


def test_top_products_is_sorted(client: TestClient) -> None:
    rows = client.get("/api/top-products", params={"limit": 5}).json()
    assert len(rows) <= 5
    revenues = [row["revenue"] for row in rows]
    assert revenues == sorted(revenues, reverse=True)


def test_create_order_is_persisted(client: TestClient) -> None:
    products = client.get("/api/products").json()
    product = products[0]

    before = client.get("/api/dashboard").json()["summary"]["totalOrders"]

    created = client.post(
        "/api/orders",
        json={
            "product_id": product["id"],
            "quantity": 2,
            "region": "Europe",
            "age_group": "25-34",
            "gender": "Female",
            "channel": "web",
            # The seeded orders stop on the 28th, so this is always the newest row.
            "ordered_on": f"{YEAR}-12-31",
        },
    )
    assert created.status_code == 201, created.text

    order = created.json()
    assert order["quantity"] == 2
    assert order["product"] == product["name"]
    assert order["amount"] == round(product["price"] * 2, 2)

    after = client.get("/api/dashboard").json()["summary"]["totalOrders"]
    assert after == before + 1

    latest = client.get("/api/orders", params={"limit": 50}).json()
    assert any(row["id"] == order["id"] for row in latest)


def test_create_order_rejects_unknown_product(client: TestClient) -> None:
    response = client.post("/api/orders", json={"product_id": 999_999, "quantity": 1})
    assert response.status_code == 404
