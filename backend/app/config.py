"""Application settings, loaded from environment variables (12-factor style)."""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Every knob that differs between local, CI and production lives here."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Sales Analytics API"
    app_version: str = "1.0.0"
    environment: str = "development"

    # SQLAlchemy URL. Inside docker-compose the host is the `db` service name.
    database_url: str = "postgresql+psycopg://sales:sales@localhost:5432/sales"

    # Comma separated list; the browser never calls the API cross-origin when the
    # nginx frontend proxies /api, but keeping CORS makes direct calls to :8000 work.
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080"

    # Demo dataset: generated once, only when the products table is empty.
    seed_on_startup: bool = True
    seed_customers: int = 15_000
    seed_orders: int = 48_000
    seed: int = 20250910

    # Years covered by the generated dataset (current + comparison year).
    current_year: int = 2026

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
