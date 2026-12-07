"""Request / response models for the write endpoint."""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field


class OrderCreate(BaseModel):
    """Payload used by the dashboard's "record an order" form."""

    product_id: int = Field(gt=0, description="Foreign key of an existing product")
    quantity: int = Field(default=1, ge=1, le=99)
    region: Literal[
        "North America",
        "Europe",
        "Asia Pacific",
        "Latin America",
        "Middle East & Africa",
    ] = "Asia Pacific"
    age_group: Literal["18-24", "25-34", "35-44", "45-54", "55-64", "65+"] = "25-34"
    gender: Literal["Female", "Male", "Other / Undisclosed"] = "Female"
    channel: Literal["web", "mobile app", "retail store", "partner"] = "web"
    ordered_on: date | None = Field(default=None, description="Defaults to today (UTC)")


class OrderCreated(BaseModel):
    id: int
    product: str
    quantity: int
    amount: float
    orderedOn: date
    channel: str
    customer: str
