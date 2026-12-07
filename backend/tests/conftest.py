"""Test bootstrap: shrink the demo dataset so the suite stays fast.

`DATABASE_URL` is injected by CI (a postgres service container). Locally it
defaults to the compose database on localhost.
"""

from __future__ import annotations

import os

os.environ.setdefault("SEED_ON_STARTUP", "true")
os.environ.setdefault("SEED_CUSTOMERS", "200")
os.environ.setdefault("SEED_ORDERS", "1500")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client() -> TestClient:
    # Entering the context runs the lifespan hook (wait for DB, create tables, seed).
    with TestClient(app) as test_client:
        yield test_client
