"""Deterministic demo dataset.

The dataset is generated from a fixed seed and loaded into Postgres only when the
tables are empty, so `docker compose up` always produces the same dashboard.
Rows are inserted with bulk `INSERT` statements, which keeps the first start of
the stack at a couple of seconds even for tens of thousands of orders.
"""

from __future__ import annotations

import logging
import random
from datetime import date

from sqlalchemy import func, insert, select
from sqlalchemy.orm import Session

from .config import settings
from .models import Customer, Order, Product

logger = logging.getLogger(__name__)

PRODUCT_CATALOG: list[tuple[str, str, float]] = [
    ("Aurora Pro Wireless Earbuds", "Audio", 189.0),
    ("Nimbus Smart Watch S3", "Wearables", 249.0),
    ('Vertex 27" 4K Monitor', "Displays", 429.0),
    ("Pulse Fitness Tracker", "Wearables", 129.0),
    ("Echo Bluetooth Speaker", "Audio", 99.0),
    ("Orbit Mechanical Keyboard", "Accessories", 149.0),
    ("Nova 20K Portable Charger", "Accessories", 45.0),
    ("Halo Smart Thermostat", "Smart Home", 199.0),
    ("Lumen LED Desk Lamp", "Home", 79.0),
    ("Zenith Aluminium Laptop Stand", "Accessories", 59.0),
]

REGIONS = ["North America", "Europe", "Asia Pacific", "Latin America", "Middle East & Africa"]
REGION_WEIGHTS = [0.36, 0.27, 0.22, 0.09, 0.06]

AGE_GROUPS = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"]
AGE_WEIGHTS = [0.11, 0.29, 0.26, 0.17, 0.11, 0.06]

GENDERS = ["Female", "Male", "Other / Undisclosed"]
GENDER_WEIGHTS = [0.482, 0.443, 0.075]

CHANNELS = ["web", "mobile app", "retail store", "partner"]
CHANNEL_WEIGHTS = [0.34, 0.29, 0.23, 0.14]

FIRST_NAMES = [
    "Ava", "Noah", "Mia", "Liam", "Zoe", "Ethan", "Iris", "Lucas", "Nina", "Owen",
    "Rita", "Hugo", "Elsa", "Kai", "Maya", "Leo", "Sara", "Finn", "Ada", "Theo",
]
LAST_NAMES = [
    "Chen", "Garcia", "Muller", "Smith", "Nguyen", "Rossi", "Kim", "Silva", "Dubois",
    "Haddad", "Novak", "Ivanov", "Tanaka", "Okafor", "Brown", "Wilson", "Costa", "Lee",
]

# Revenue is seasonally weighted: Q4 holiday spike, mild spring bump, flat H1.
MONTH_WEIGHTS = [0.72, 0.70, 0.78, 0.86, 0.92, 0.88, 0.90, 0.94, 0.98, 1.10, 1.28, 1.36]


def _month_weight(year: int, month: int, current_year: int) -> float:
    """Newer years grow; the demo year keeps its seasonality shape."""
    trend = 1.0 if year == current_year else 0.78
    return MONTH_WEIGHTS[month - 1] * trend


def _make_customers(rng: random.Random, count: int) -> list[dict]:
    rows: list[dict] = []
    for index in range(count):
        first = rng.choice(FIRST_NAMES)
        last = rng.choice(LAST_NAMES)
        rows.append(
            {
                "name": f"{first} {last} {index + 1:05d}",
                "age_group": rng.choices(AGE_GROUPS, weights=AGE_WEIGHTS, k=1)[0],
                "gender": rng.choices(GENDERS, weights=GENDER_WEIGHTS, k=1)[0],
                "region": rng.choices(REGIONS, weights=REGION_WEIGHTS, k=1)[0],
            }
        )
    return rows


def _make_orders(
    rng: random.Random,
    customer_ids: list[int],
    products: list[Product],
    count: int,
    current_year: int,
) -> list[dict]:
    years = [current_year - 1, current_year]
    rows: list[dict] = []

    for _ in range(count):
        year = rng.choices(years, weights=[0.42, 0.58], k=1)[0]
        month = rng.choices(
            range(1, 13),
            weights=[_month_weight(year, m, current_year) for m in range(1, 13)],
            k=1,
        )[0]
        product = rng.choice(products)
        base_price = float(product.unit_price)

        rows.append(
            {
                "customer_id": rng.choice(customer_ids),
                "product_id": product.id,
                "quantity": rng.choices([1, 2, 3, 4], weights=[0.55, 0.26, 0.13, 0.06], k=1)[0],
                "unit_price": round(base_price * rng.uniform(0.9, 1.08), 2),
                "ordered_on": date(year, month, rng.randint(1, 28)),
                "channel": rng.choices(CHANNELS, weights=CHANNEL_WEIGHTS, k=1)[0],
            }
        )
    return rows


def seed_database(db: Session, force: bool = False) -> bool:
    """Populate the demo dataset. Returns True when rows were inserted."""
    existing = db.scalar(select(func.count(Product.id))) or 0
    if existing and not force:
        logger.info("Dataset already present (%s products), skipping seed", existing)
        return False

    if force:
        db.query(Order).delete()
        db.query(Customer).delete()
        db.query(Product).delete()
        db.commit()

    rng = random.Random(settings.seed)

    products = [
        Product(name=name, category=category, unit_price=price)
        for name, category, price in PRODUCT_CATALOG
    ]
    db.add_all(products)
    db.flush()

    customer_rows = _make_customers(rng, settings.seed_customers)
    customer_ids = [
        row[0]
        for row in db.execute(insert(Customer).returning(Customer.id), customer_rows)
    ]

    order_rows = _make_orders(
        rng, customer_ids, products, settings.seed_orders, settings.current_year
    )
    db.execute(insert(Order), order_rows)
    db.commit()

    logger.info(
        "Seeded %s products, %s customers and %s orders",
        len(products),
        len(customer_ids),
        len(order_rows),
    )
    return True
