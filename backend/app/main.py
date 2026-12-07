"""FastAPI application: analytics read endpoints plus a small write path.

The service is stateless apart from PostgreSQL, which is what makes it a clean
container to scale or redeploy.
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import date, datetime, timezone
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from . import queries
from .config import settings
from .db import SessionLocal, get_db, init_db, wait_for_db
from .models import Customer, Order, Product
from .schemas import OrderCreate, OrderCreated
from .seed import seed_database

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Wait for Postgres, create tables, load the demo dataset once."""
    wait_for_db()
    init_db()
    if settings.seed_on_startup:
        with SessionLocal() as db:
            seed_database(db)
    logger.info("API ready (environment=%s)", settings.environment)
    yield


app = FastAPI(
    title=settings.app_name,
    description="Monthly sales, top products and customer demographics, served from PostgreSQL.",
    version=settings.app_version,
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["meta"])
def root() -> dict[str, str]:
    return {"service": settings.app_name, "docs": "/api/docs"}


@app.get("/api/health", tags=["meta"])
def health(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Liveness + readiness probe used by docker-compose and the CD job."""
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:  # noqa: BLE001 - surfaced as a 503 below
        db_ok = False

    tables = db.execute(
        text("SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'")
    ).scalar()

    payload = {
        "status": "ok" if db_ok else "degraded",
        "version": settings.app_version,
        "environment": settings.environment,
        "database": "ok" if db_ok else "unreachable",
        "tables": int(tables or 0),
        "timestamp": datetime.now(tz=timezone.utc).isoformat(timespec="seconds"),
    }
    if not db_ok:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=payload)
    return payload


@app.get("/api/dashboard", tags=["analytics"])
def dashboard(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Everything the UI needs in a single round trip."""
    return queries.dashboard(db)


@app.get("/api/summary", tags=["analytics"])
def summary(db: Session = Depends(get_db)) -> dict[str, Any]:
    return queries.summary(db, settings.current_year)


@app.get("/api/monthly-sales", tags=["analytics"])
def monthly_sales(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return queries.monthly_sales(db, settings.current_year)


@app.get("/api/top-products", tags=["analytics"])
def top_products(
    limit: int = Query(default=10, ge=1, le=50), db: Session = Depends(get_db)
) -> list[dict[str, Any]]:
    return queries.top_products(db, settings.current_year, limit=limit)


@app.get("/api/demographics", tags=["analytics"])
def demographics(db: Session = Depends(get_db)) -> dict[str, list[dict[str, Any]]]:
    return queries.demographics(db, settings.current_year)


@app.get("/api/products", tags=["analytics"])
def products(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.execute(select(Product).order_by(Product.name)).scalars()
    return [
        {"id": item.id, "name": item.name, "category": item.category, "price": float(item.unit_price)}
        for item in rows
    ]


@app.get("/api/orders", tags=["orders"])
def list_orders(
    limit: int = Query(default=8, ge=1, le=50), db: Session = Depends(get_db)
) -> list[dict[str, Any]]:
    return queries.recent_orders(db, limit=limit)


@app.post("/api/orders", tags=["orders"], status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderCreate, db: Session = Depends(get_db)) -> OrderCreated:
    """Write path: proves the API genuinely talks to the database."""
    product = db.get(Product, payload.product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unknown product_id")

    customer = db.scalar(
        select(Customer)
        .where(
            Customer.region == payload.region,
            Customer.age_group == payload.age_group,
            Customer.gender == payload.gender,
        )
        .limit(1)
    )
    if customer is None:
        customer = Customer(
            name=f"Guest {payload.region[:3].upper()}-{payload.age_group}",
            age_group=payload.age_group,
            gender=payload.gender,
            region=payload.region,
        )
        db.add(customer)
        db.flush()

    order = Order(
        customer_id=customer.id,
        product_id=product.id,
        quantity=payload.quantity,
        unit_price=product.unit_price,
        ordered_on=payload.ordered_on or date.today(),
        channel=payload.channel,
    )
    db.add(order)
    db.commit()
    db.refresh(order)

    return OrderCreated(
        id=order.id,
        product=product.name,
        quantity=order.quantity,
        amount=round(float(order.unit_price) * order.quantity, 2),
        orderedOn=order.ordered_on,
        channel=order.channel,
        customer=customer.name,
    )
