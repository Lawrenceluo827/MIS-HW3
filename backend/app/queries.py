"""Analytics queries.

Every number returned by the API is aggregated by PostgreSQL from the `orders`,
`customers` and `products` tables - nothing is computed from in-memory mock data.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import case, desc, extract, func, select
from sqlalchemy.orm import Session

from .config import settings
from .models import Customer, Order, Product

MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

REVENUE = Order.quantity * Order.unit_price


def _year(column: Any, year: int) -> Any:
    return extract("year", column) == year


def _growth(current: float, previous: float) -> float:
    if not previous:
        return 0.0
    return round((current / previous - 1) * 100, 1)


def monthly_sales(db: Session, year: int) -> list[dict[str, Any]]:
    """Revenue, orders and AOV per month, with the same months a year earlier."""
    rows = db.execute(
        select(
            extract("year", Order.ordered_on).label("year"),
            extract("month", Order.ordered_on).label("month"),
            func.coalesce(func.sum(REVENUE), 0).label("revenue"),
            func.count(Order.id).label("orders"),
        )
        .where(extract("year", Order.ordered_on).in_([year - 1, year]))
        .group_by("year", "month")
        .order_by("year", "month")
    ).all()

    buckets: dict[tuple[int, int], tuple[float, int]] = {
        (int(row.year), int(row.month)): (float(row.revenue), int(row.orders)) for row in rows
    }

    series: list[dict[str, Any]] = []
    for index, label in enumerate(MONTH_LABELS, start=1):
        revenue, orders = buckets.get((year, index), (0.0, 0))
        last_year_revenue, _ = buckets.get((year - 1, index), (0.0, 0))
        series.append(
            {
                "month": label,
                "revenue": round(revenue, 2),
                "lastYear": round(last_year_revenue, 2),
                "orders": orders,
                "avgOrderValue": round(revenue / orders, 2) if orders else 0.0,
            }
        )
    return series


def top_products(db: Session, year: int, limit: int = 10) -> list[dict[str, Any]]:
    """Product leaderboard by revenue, with year-over-year growth."""
    current_revenue = func.coalesce(
        func.sum(case((_year(Order.ordered_on, year), REVENUE), else_=0)), 0
    ).label("revenue")
    previous_revenue = func.coalesce(
        func.sum(case((_year(Order.ordered_on, year - 1), REVENUE), else_=0)), 0
    ).label("previous_revenue")
    units = func.coalesce(
        func.sum(case((_year(Order.ordered_on, year), Order.quantity), else_=0)), 0
    ).label("units")

    rows = db.execute(
        select(
            Product.name,
            Product.category,
            Product.unit_price,
            current_revenue,
            previous_revenue,
            units,
        )
        .join(Order, Order.product_id == Product.id)
        .group_by(Product.id, Product.name, Product.category, Product.unit_price)
        .order_by(desc("revenue"))
        .limit(limit)
    ).all()

    return [
        {
            "name": row.name,
            "category": row.category,
            "units": int(row.units),
            "price": round(float(row.unit_price), 2),
            "revenue": round(float(row.revenue), 2),
            "growth": _growth(float(row.revenue), float(row.previous_revenue)),
        }
        for row in rows
    ]


def _breakdown(db: Session, year: int, column: Any, label_key: str) -> list[dict[str, Any]]:
    """Group customers and revenue by one demographic attribute."""
    customers = func.count(
        func.distinct(case((_year(Order.ordered_on, year), Customer.id), else_=None))
    ).label("customers")
    revenue = func.coalesce(
        func.sum(case((_year(Order.ordered_on, year), REVENUE), else_=0)), 0
    ).label("revenue")

    rows = db.execute(
        select(column.label("label"), customers, revenue)
        .select_from(Customer)
        .outerjoin(Order, Order.customer_id == Customer.id)
        .group_by(column)
        .order_by(desc("customers"))
    ).all()

    return [
        {
            label_key: row.label,
            # `value` is what the pie chart reads; `customers` is the same number
            # under an explicit name for the tables and tooltips.
            "value": int(row.customers),
            "customers": int(row.customers),
            "revenue": round(float(row.revenue), 2),
        }
        for row in rows
    ]


def demographics(db: Session, year: int) -> dict[str, list[dict[str, Any]]]:
    age = _breakdown(db, year, Customer.age_group, "group")
    # Keep the natural age order instead of sorting by size.
    age.sort(key=lambda row: ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"].index(row["group"]))

    gender = _breakdown(db, year, Customer.gender, "name")
    region = _breakdown(db, year, Customer.region, "region")
    return {"age": age, "gender": gender, "region": region}


def _period_totals(db: Session, year: int) -> tuple[float, int, int]:
    row = db.execute(
        select(
            func.coalesce(func.sum(REVENUE), 0),
            func.count(Order.id),
            func.count(func.distinct(Order.customer_id)),
        ).where(_year(Order.ordered_on, year))
    ).one()
    return float(row[0]), int(row[1]), int(row[2])


def summary(db: Session, year: int) -> dict[str, Any]:
    revenue, orders, customers = _period_totals(db, year)
    prev_revenue, prev_orders, prev_customers = _period_totals(db, year - 1)

    avg_order = revenue / orders if orders else 0.0
    prev_avg_order = prev_revenue / prev_orders if prev_orders else 0.0

    best = db.execute(
        select(Product.name)
        .join(Order, Order.product_id == Product.id)
        .where(_year(Order.ordered_on, year))
        .group_by(Product.name)
        .order_by(desc(func.sum(REVENUE)))
        .limit(1)
    ).scalar_one_or_none()

    return {
        "totalRevenue": round(revenue, 2),
        "revenueGrowth": _growth(revenue, prev_revenue),
        "totalOrders": orders,
        "ordersGrowth": _growth(orders, prev_orders),
        "avgOrderValue": round(avg_order, 2),
        "avgOrderGrowth": _growth(avg_order, prev_avg_order),
        "activeCustomers": customers,
        "customersGrowth": _growth(customers, prev_customers),
        "topProduct": best or "n/a",
    }


def dashboard(db: Session) -> dict[str, Any]:
    """Single payload consumed by the dashboard UI."""
    year = settings.current_year
    monthly = monthly_sales(db, year)

    return {
        "generatedAt": datetime.now(tz=timezone.utc).isoformat(timespec="seconds"),
        "currency": "USD",
        "period": {"currentYear": year, "comparisonYear": year - 1},
        "summary": summary(db, year),
        "monthlySales": monthly,
        "topProducts": top_products(db, year, limit=10),
        "demographics": demographics(db, year),
    }


def recent_orders(db: Session, limit: int = 8) -> list[dict[str, Any]]:
    rows = db.execute(
        select(
            Order.id,
            Order.quantity,
            Order.unit_price,
            Order.ordered_on,
            Order.channel,
            Product.name.label("product"),
            Product.category,
            Customer.region,
            Customer.name.label("customer"),
        )
        .join(Product, Product.id == Order.product_id)
        .join(Customer, Customer.id == Order.customer_id)
        .order_by(desc(Order.ordered_on), desc(Order.id))
        .limit(limit)
    ).all()

    return [
        {
            "id": row.id,
            "product": row.product,
            "category": row.category,
            "customer": row.customer,
            "region": row.region,
            "quantity": row.quantity,
            "channel": row.channel,
            "orderedOn": row.ordered_on.isoformat(),
            "amount": round(float(row.unit_price) * row.quantity, 2),
        }
        for row in rows
    ]
